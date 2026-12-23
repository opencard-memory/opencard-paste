/*
 * OpenCard Paste — paste.opencard.uk
 * Cloudflare Workers + Workers KV.
 *
 * An independent, serverless code & text sharing service:
 *   - Runs completely outside the opencard home server (Cloudflare edge + KV).
 *   - Public / Unlisted / Private (password or author-only) visibility.
 *   - Expiry (10m / 1h / 1d / 7d / 30d / never) via KV expiration + read checks.
 *   - Burn after reading (deleted on first content view).
 *   - Optional password protection: PBKDF2-SHA256 (salt + derived key stored, never plaintext).
 *   - Anonymous creation with a one-time management token; optional OpenCard One sign-in
 *     (OAuth 2.0 Authorization Code + PKCE, public first-party client "opencard-paste")
 *     to list and delete your pastes across devices.
 *
 * Build step (scripts/build.py) injects the static files into `ASSETS` below.
 */

/*__ASSETS__*/

const SITE_URL = "https://paste.opencard.uk";
const ONE_ISSUER = "https://account.opencard.uk";
const ONE_CLIENT_ID = "opencard-paste";

const MAX_CONTENT_BYTES = 256 * 1024; // 256 KiB
const MAX_TITLE_CHARS = 120;
const MIN_PASSWORD_CHARS = 4;
const MAX_PASSWORD_CHARS = 128;
const PBKDF2_ITERATIONS = 15000; // WebCrypto native; kept modest for the Workers Free CPU limit

const ID_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const ID_LEN = 8;

const EXPIRY_MS = {
  "10m": 10 * 60 * 1000,
  "1h": 60 * 60 * 1000,
  "1d": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
  never: 0,
};
const LANGS = ["text", "javascript", "typescript", "python", "json", "html", "css", "bash", "sql", "markdown", "yaml", "c", "java", "go", "rust", "diff"];
const VISIBILITIES = ["public", "unlisted", "private"];
const ACCESS_MODES = ["public", "password", "owner"];
const LANG_EXT = {
  text: "txt", javascript: "js", typescript: "ts", python: "py", json: "json", html: "html", css: "css",
  bash: "sh", sql: "sql", markdown: "md", yaml: "yml", c: "c", java: "java", go: "go", rust: "rs", diff: "diff",
};

const CREATE_LIMIT_PER_HOUR = 60;
const UNLOCK_LIMIT_PER_MIN = 20;

const ASSET_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
};

const PAGE_CSP =
  "default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; " +
  "connect-src 'self' https://koreabrawl.duckdns.org https://account.opencard.uk https://cloudflareinsights.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'";

const enc = new TextEncoder();

/* ---------- small helpers ---------- */

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}

function bytesToB64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function b64url(bytes) {
  return bytesToB64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function sha256Hex(input) {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(input));
  const arr = new Uint8Array(digest);
  let out = "";
  for (let i = 0; i < arr.length; i++) out += arr[i].toString(16).padStart(2, "0");
  return out;
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function randomToken(byteLen) {
  const b = new Uint8Array(byteLen);
  crypto.getRandomValues(b);
  return b64url(b);
}

function randomId() {
  const b = new Uint8Array(ID_LEN);
  crypto.getRandomValues(b);
  let s = "";
  for (let i = 0; i < ID_LEN; i++) s += ID_ALPHABET[b[i] % ID_ALPHABET.length];
  return s;
}

function validId(id) {
  return typeof id === "string" && /^[A-Za-z0-9]{6,16}$/.test(id);
}

function clientIp(request) {
  return request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For") || "0.0.0.0";
}

async function pbkdf2(password, saltBytes, iterations) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: saltBytes, iterations }, key, 256);
  return new Uint8Array(bits);
}

async function readJson(request) {
  try {
    const data = await request.json();
    return data && typeof data === "object" ? data : {};
  } catch (e) {
    return {};
  }
}

function publicIndexKey(createdAt, id) {
  return "pub:" + String(createdAt).padStart(15, "0") + ":" + id;
}

function subHashOf(sub) {
  return sha256Hex("sub:" + sub).then((h) => h.slice(0, 40));
}

function sanitizeFilename(paste) {
  const ext = LANG_EXT[paste.lang] || "txt";
  let base = String(paste.title || "").trim().replace(/[\\/:*?"<>|\x00-\x1f\r\n]+/g, "_").replace(/\s+/g, " ").slice(0, 80).trim();
  if (!base) base = "paste-" + paste.id;
  else if (!/\.[A-Za-z0-9]{1,8}$/.test(base)) base = base + "." + ext;
  return base;
}

function asciiFilename(name) {
  return name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_") || "paste.txt";
}

/* ---------- Upstash Redis (REST) — burn claims + rate limits ---------- */

const REDIS_TIMEOUT_MS = 2500;
const BURN_MARKER_MAX_TTL = 30 * 24 * 60 * 60;

function redisConfigured(env) {
  return !!(env && env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN);
}

// Pipelined POST to `<url>/pipeline`. Returns an array of results, or null on any failure
// (not configured, network/timeout, HTTP error, Upstash quota, Redis command error) so the
// caller can fall back to Workers KV. A Redis null reply is preserved as null in the array.
async function redisPipeline(env, commands) {
  if (!redisConfigured(env)) return null;
  const base = String(env.UPSTASH_REDIS_REST_URL).replace(/\/+$/, "");
  try {
    const res = await fetch(base + "/pipeline", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.UPSTASH_REDIS_REST_TOKEN,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(commands.map((c) => c.map(String))),
      signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || data.length !== commands.length) return null;
    const out = [];
    for (const item of data) {
      if (!item || typeof item !== "object" || Object.prototype.hasOwnProperty.call(item, "error")) return null;
      out.push(item.result === undefined ? null : item.result);
    }
    return out;
  } catch (e) {
    return null;
  }
}

/* Atomic burn-after-reading claim: the first viewer wins `SET <key> 1 NX EX <ttl>`.
 * Returns "claimed" (first view), "already" (someone else already read it) or
 * "unavailable" (Upstash not configured / failed -> use the legacy KV behavior). */
async function claimBurnView(env, paste) {
  if (!redisConfigured(env)) return "unavailable";
  const now = Date.now();
  let ttl = 7 * 24 * 60 * 60;
  if (paste.expiresAt) {
    const sec = Math.ceil((paste.expiresAt - now) / 1000);
    if (Number.isFinite(sec) && sec > 0) ttl = Math.min(Math.max(sec, 60), BURN_MARKER_MAX_TTL);
  }
  const r = await redisPipeline(env, [["SET", "oc:paste:burn:" + paste.id, "1", "NX", "EX", String(ttl)]]);
  if (!r) return "unavailable";
  return r[0] === "OK" ? "claimed" : "already";
}

/* ---------- KV helpers ---------- */

async function putPaste(env, paste) {
  const opts = paste.expiresAt ? { expiration: Math.ceil(paste.expiresAt / 1000) } : undefined;
  await env.PASTE_KV.put("paste:" + paste.id, JSON.stringify(paste), opts);
}

async function deletePaste(env, paste) {
  const ops = [env.PASTE_KV.delete("paste:" + paste.id)];
  if (paste.ownerSub) {
    const sh = await subHashOf(paste.ownerSub);
    ops.push(env.PASTE_KV.delete("u:" + sh + ":" + paste.id));
  }
  if (paste.visibility === "public") {
    ops.push(env.PASTE_KV.delete(publicIndexKey(paste.createdAt, paste.id)));
  }
  await Promise.all(ops);
}

async function loadPaste(env, id) {
  if (!validId(id)) return { code: "not_found" };
  const paste = await env.PASTE_KV.get("paste:" + id, "json");
  if (!paste) return { code: "not_found" };
  if (paste.expiresAt && paste.expiresAt <= Date.now()) {
    await deletePaste(env, paste);
    return { code: "expired" };
  }
  return { paste };
}

// Atomic fixed-window rate limit in Upstash Redis (INCR + EXPIRE NX).
async function bumpRateRedis(env, key, limit, ttlSec) {
  const r = await redisPipeline(env, [
    ["INCR", "oc:paste:" + key],
    ["EXPIRE", "oc:paste:" + key, String(ttlSec), "NX"],
  ]);
  if (!r) return null;
  const n = parseInt(r[0], 10);
  if (!Number.isFinite(n)) return null;
  return n <= limit;
}

async function bumpRate(env, key, limit, ttlSec) {
  const viaRedis = await bumpRateRedis(env, key, limit, ttlSec);
  if (viaRedis !== null) return viaRedis;
  // Upstash unavailable: fall back to the original KV counter.
  const raw = await env.PASTE_KV.get(key);
  const cur = parseInt(raw || "0", 10) || 0;
  if (cur >= limit) return false;
  await env.PASTE_KV.put(key, String(cur + 1), { expirationTtl: ttlSec });
  return true;
}

/* ---------- OpenCard One ---------- */

async function resolveOneUser(request) {
  const auth = request.headers.get("Authorization");
  if (!auth) return { provided: false, user: null };
  const m = /^Bearer\s+(.+)$/i.exec(auth.trim());
  if (!m) return { provided: true, user: null };
  try {
    const res = await fetch(ONE_ISSUER + "/oauth/userinfo", {
      headers: { Authorization: "Bearer " + m[1].trim(), Accept: "application/json" },
    });
    if (!res.ok) return { provided: true, user: null };
    const d = await res.json();
    if (!d || !d.sub) return { provided: true, user: null };
    return {
      provided: true,
      user: {
        sub: String(d.sub),
        email: String(d.email || ""),
        name: String(d.name || ""),
        picture: String(d.picture || ""),
      },
    };
  } catch (e) {
    return { provided: true, user: null };
  }
}

function isOwner(paste, user) {
  return !!(user && paste && paste.ownerSub && user.sub === paste.ownerSub);
}

/* ---------- API serializers ---------- */

function publicMeta(paste, owned) {
  return {
    id: paste.id,
    title: paste.title || "",
    lang: paste.lang || "text",
    visibility: paste.visibility,
    access: paste.access,
    burn: !!paste.burn,
    createdAt: paste.createdAt,
    expiresAt: paste.expiresAt || null,
    views: Number(paste.views) || 0,
    size: Number(paste.size) || 0,
    owned: !!owned,
  };
}

function indexMeta(paste, withPreview) {
  const m = {
    id: paste.id,
    title: paste.title || "",
    lang: paste.lang || "text",
    createdAt: paste.createdAt,
    expiresAt: paste.expiresAt || null,
    visibility: paste.visibility,
    access: paste.access,
    burn: !!paste.burn,
    size: Number(paste.size) || 0,
  };
  if (withPreview) m.preview = String(paste.content || "").slice(0, 200);
  return m;
}

/* ---------- handlers ---------- */

async function handleCreate(request, env) {
  const ipHash = (await sha256Hex("paste-ip:" + clientIp(request))).slice(0, 24);
  const hourBucket = Math.floor(Date.now() / 3600000);
  if (!(await bumpRate(env, "rl:c:" + ipHash + ":" + hourBucket, CREATE_LIMIT_PER_HOUR, 3900))) {
    return json({ ok: false, error: "rate_limited" }, 429);
  }

  const body = await readJson(request);
  let content = typeof body.content === "string" ? body.content.replace(/\r\n?/g, "\n") : "";
  if (!content.trim()) return json({ ok: false, error: "content_required" }, 400);
  const size = enc.encode(content).length;
  if (size > MAX_CONTENT_BYTES) return json({ ok: false, error: "content_too_large", max: MAX_CONTENT_BYTES }, 413);

  const title = String(body.title || "").trim().slice(0, MAX_TITLE_CHARS);
  const lang = LANGS.includes(body.lang) ? body.lang : "text";
  const expiry = Object.prototype.hasOwnProperty.call(EXPIRY_MS, body.expiry) ? body.expiry : "1d";
  const visibility = VISIBILITIES.includes(body.visibility) ? body.visibility : "unlisted";
  const accessIn = ACCESS_MODES.includes(body.access) ? body.access : "public";
  const password = typeof body.password === "string" ? body.password : "";
  const burn = body.burn === true;

  const auth = await resolveOneUser(request);
  if (auth.provided && !auth.user) return json({ ok: false, error: "invalid_token" }, 401);
  const user = auth.user;

  let access = accessIn;
  if (visibility === "private") {
    if (access === "owner") {
      if (!user) return json({ ok: false, error: auth.provided ? "invalid_token" : "login_required" }, 401);
    } else {
      access = "password";
    }
  } else if (access === "owner") {
    return json({ ok: false, error: "invalid_access" }, 400);
  } else if (access !== "password") {
    access = "public";
  }

  let pw = null;
  if (access === "password") {
    if (password.length < MIN_PASSWORD_CHARS) return json({ ok: false, error: "password_required" }, 400);
    if (password.length > MAX_PASSWORD_CHARS) return json({ ok: false, error: "password_too_long" }, 400);
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const hash = await pbkdf2(password, salt, PBKDF2_ITERATIONS);
    pw = { salt: bytesToB64(salt), hash: bytesToB64(hash), iter: PBKDF2_ITERATIONS };
  }

  let id = "";
  for (let i = 0; i < 6; i++) {
    const candidate = randomId();
    const exists = await env.PASTE_KV.get("paste:" + candidate);
    if (!exists) { id = candidate; break; }
  }
  if (!id) return json({ ok: false, error: "id_generation_failed" }, 500);

  const createdAt = Date.now();
  const expiresAt = EXPIRY_MS[expiry] ? createdAt + EXPIRY_MS[expiry] : null;
  const manageToken = randomToken(24);
  const manageHash = await sha256Hex(manageToken);

  const paste = {
    v: 1,
    id,
    title,
    lang,
    content,
    createdAt,
    expiresAt,
    visibility,
    access,
    burn,
    pw,
    ownerSub: user ? user.sub : null,
    ownerEmail: user ? user.email : null,
    ownerName: user ? user.name : null,
    manageHash,
    views: 0,
    size,
  };

  const opts = expiresAt ? { expiration: Math.ceil(expiresAt / 1000) } : undefined;
  await env.PASTE_KV.put("paste:" + id, JSON.stringify(paste), opts);

  const writes = [];
  if (user) {
    const sh = await subHashOf(user.sub);
    writes.push(env.PASTE_KV.put("u:" + sh + ":" + id, JSON.stringify(indexMeta(paste, false)), opts));
  }
  if (visibility === "public" && access === "public" && !burn) {
    writes.push(env.PASTE_KV.put(publicIndexKey(createdAt, id), JSON.stringify(indexMeta(paste, true)), opts));
  }
  if (writes.length) await Promise.all(writes);

  return json(
    {
      ok: true,
      id,
      url: SITE_URL + "/p/" + id,
      rawUrl: SITE_URL + "/raw/" + id,
      manageToken,
      expiresAt,
      visibility,
      access,
      burn,
      lang,
      title,
    },
    201
  );
}

async function serveContent(env, paste, owned) {
  const burned = !!paste.burn;
  const views = (Number(paste.views) || 0) + 1;
  if (burned) {
    // True single-view burn: only the viewer that wins the atomic Redis claim gets content.
    // A concurrent second reader whose KV copy has not caught up yet gets 410 instead.
    const claim = await claimBurnView(env, paste);
    if (claim === "already") return json({ ok: false, error: "already_burned" }, 410);
    await deletePaste(env, paste);
  } else {
    paste.views = views;
    await putPaste(env, paste);
  }
  return json({
    ok: true,
    locked: false,
    burned,
    owned: !!owned,
    meta: { ...publicMeta(paste, owned), views },
    content: paste.content,
  });
}

async function handleGetPaste(request, env, id) {
  const { paste, code } = await loadPaste(env, id);
  if (!paste) return json({ ok: false, error: code || "not_found" }, code === "expired" ? 410 : 404);

  const auth = await resolveOneUser(request);
  if (auth.provided && !auth.user) return json({ ok: false, error: "invalid_token" }, 401);
  const owned = isOwner(paste, auth.user);
  const meta = publicMeta(paste, owned);

  if (paste.access === "password" && !owned) {
    return json({ ok: true, locked: true, auth: "password", meta });
  }
  if (paste.access === "owner" && !owned) {
    return json({
      ok: true,
      locked: true,
      auth: "owner",
      meta,
      signedIn: !!auth.user,
      signedInEmail: auth.user ? auth.user.email || auth.user.name || "" : null,
    });
  }
  return serveContent(env, paste, owned);
}

async function handleUnlock(request, env, id) {
  const { paste, code } = await loadPaste(env, id);
  if (!paste) return json({ ok: false, error: code || "not_found" }, code === "expired" ? 410 : 404);
  if (paste.access !== "password") return json({ ok: false, error: "not_protected" }, 400);

  const ipHash = (await sha256Hex("paste-ip:" + clientIp(request))).slice(0, 24);
  const bucket = Math.floor(Date.now() / 60000);
  if (!(await bumpRate(env, "rl:u:" + paste.id + ":" + ipHash + ":" + bucket, UNLOCK_LIMIT_PER_MIN, 120))) {
    return json({ ok: false, error: "rate_limited" }, 429);
  }

  const body = await readJson(request);
  const password = typeof body.password === "string" ? body.password : "";
  if (!paste.pw || !paste.pw.salt || !paste.pw.hash) return json({ ok: false, error: "not_protected" }, 400);
  if (password.length > MAX_PASSWORD_CHARS) return json({ ok: false, error: "bad_password" }, 401);

  const got = bytesToB64(await pbkdf2(password, b64ToBytes(paste.pw.salt), Number(paste.pw.iter) || PBKDF2_ITERATIONS));
  if (!safeEqual(got, String(paste.pw.hash))) return json({ ok: false, error: "bad_password" }, 401);

  const auth = await resolveOneUser(request);
  return serveContent(env, paste, isOwner(paste, auth.user));
}

async function handleDelete(request, env, id) {
  const { paste, code } = await loadPaste(env, id);
  if (!paste) return json({ ok: false, error: code || "not_found" }, code === "expired" ? 410 : 404);

  let allowed = false;
  const auth = await resolveOneUser(request);
  if (isOwner(paste, auth.user)) allowed = true;
  const mt = request.headers.get("X-Manage-Token") || "";
  if (!allowed && mt && paste.manageHash && safeEqual(await sha256Hex(mt), paste.manageHash)) allowed = true;
  if (!allowed) {
    if (auth.provided && !auth.user) return json({ ok: false, error: "invalid_token" }, 401);
    return json({ ok: false, error: "forbidden" }, 403);
  }
  await deletePaste(env, paste);
  return json({ ok: true, deleted: paste.id });
}

async function handleMyPastes(request, env) {
  const auth = await resolveOneUser(request);
  if (!auth.user) {
    return json({ ok: false, error: auth.provided ? "invalid_token" : "login_required" }, 401);
  }
  const sh = await subHashOf(auth.user.sub);
  const listed = await env.PASTE_KV.list({ prefix: "u:" + sh + ":", limit: 1000 });
  const now = Date.now();
  const items = [];
  await Promise.all(
    listed.keys.slice(0, 200).map(async (k) => {
      const v = await env.PASTE_KV.get(k.name, "json");
      if (!v) return;
      if (v.expiresAt && v.expiresAt <= now) {
        await env.PASTE_KV.delete(k.name);
        return;
      }
      items.push(v);
    })
  );
  items.sort((a, b) => b.createdAt - a.createdAt);
  return json({ ok: true, user: { email: auth.user.email, name: auth.user.name }, items });
}

async function handlePublicPastes(env) {
  const listed = await env.PASTE_KV.list({ prefix: "pub:", limit: 1000 });
  const names = listed.keys.map((k) => k.name).sort().reverse().slice(0, 24);
  const now = Date.now();
  const items = [];
  await Promise.all(
    names.map(async (name) => {
      const v = await env.PASTE_KV.get(name, "json");
      if (!v) return;
      if (v.expiresAt && v.expiresAt <= now) return;
      if (v.burn || v.visibility !== "public" || v.access !== "public") return;
      items.push(v);
    })
  );
  items.sort((a, b) => b.createdAt - a.createdAt);
  return json({ ok: true, items });
}

function rawText(body, status) {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

async function handleRaw(request, env, id, url, method) {
  const { paste, code } = await loadPaste(env, id);
  if (!paste) return rawText(code === "expired" ? "410 Gone — this paste has expired." : "404 Not Found — paste not found.", code === "expired" ? 410 : 404);

  const auth = await resolveOneUser(request);
  const owned = isOwner(paste, auth.user);
  if (paste.access === "password" && !owned) return rawText("403 Forbidden — password protected paste. Open the paste page to unlock it.", 403);
  if (paste.access === "owner" && !owned) return rawText("403 Forbidden — author only paste. Sign in with the author's OpenCard One account.", 403);

  const content = paste.content;
  if (method !== "HEAD") {
    if (paste.burn) {
      const claim = await claimBurnView(env, paste);
      if (claim === "already") return rawText("410 Gone — this burn-after-reading paste has already been viewed.", 410);
      await deletePaste(env, paste);
    } else {
      paste.views = (Number(paste.views) || 0) + 1;
      await putPaste(env, paste);
    }
  }

  const download = url.searchParams.get("download") === "1" || url.searchParams.get("dl") === "1";
  const name = sanitizeFilename(paste);
  const headers = {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Content-Disposition": (download ? "attachment" : "inline") + '; filename="' + asciiFilename(name) + "\"; filename*=UTF-8''" + encodeURIComponent(name),
  };
  return new Response(method === "HEAD" ? null : content, { status: 200, headers });
}

/* ---------- static assets ---------- */

function serveAsset(key, extraHeaders = {}) {
  if (!ASSETS[key]) return null;
  const ext = (key.match(/\.[a-z0-9]+$/i) || [""])[0].toLowerCase();
  const type = ASSET_TYPES[ext] || "application/octet-stream";
  const isHtml = ext === ".html";
  const cache = isHtml || ext === ".txt" || ext === ".xml" ? "no-cache" : "public, max-age=300";
  return new Response(ASSETS[key], {
    status: 200,
    headers: {
      "Content-Type": type,
      "Cache-Control": cache,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Frame-Options": "DENY",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=(), clipboard-write=(self)",
      "Content-Security-Policy": PAGE_CSP,
      ...extraHeaders,
    },
  });
}

/* ---------- main fetch ---------- */

async function handleFetch(request, env) {
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  let path = url.pathname;
  if (path.length > 1 && path.endsWith("/")) path = path.replace(/\/+$/, "");

  if (path === "/api/health" && (method === "GET" || method === "HEAD")) {
    return json({ ok: true, service: "opencard-paste", time: new Date().toISOString() });
  }

  // ---- API ----
  if (path === "/api/pastes") {
    if (method === "POST") return handleCreate(request, env);
    return json({ ok: false, error: "method_not_allowed" }, 405, { Allow: "POST" });
  }

  let m = /^\/api\/pastes\/([^/]+)\/unlock$/.exec(path);
  if (m) {
    if (method === "POST") return handleUnlock(request, env, m[1]);
    return json({ ok: false, error: "method_not_allowed" }, 405, { Allow: "POST" });
  }

  m = /^\/api\/pastes\/([^/]+)$/.exec(path);
  if (m) {
    if (method === "GET" || method === "HEAD") return handleGetPaste(request, env, m[1]);
    if (method === "DELETE") return handleDelete(request, env, m[1]);
    return json({ ok: false, error: "method_not_allowed" }, 405, { Allow: "GET, DELETE" });
  }

  if (path === "/api/me/pastes" && (method === "GET" || method === "HEAD")) return handleMyPastes(request, env);
  if (path === "/api/public" && (method === "GET" || method === "HEAD")) return handlePublicPastes(env);

  if (path === "/api" || path.startsWith("/api/")) {
    return json({ ok: false, error: "not_found" }, 404);
  }

  // ---- Raw & download ----
  m = /^\/raw\/([^/]+)$/.exec(path);
  if (m) {
    if (method !== "GET" && method !== "HEAD") return rawText("405 Method Not Allowed", 405);
    return handleRaw(request, env, m[1], url, method);
  }
  m = /^\/download\/([^/]+)$/.exec(path);
  if (m) {
    if (method !== "GET" && method !== "HEAD") return rawText("405 Method Not Allowed", 405);
    const u = new URL(url.toString());
    u.searchParams.set("download", "1");
    return handleRaw(request, env, m[1], u, method);
  }

  // ---- Static & SPA routes ----
  if (method !== "GET" && method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  }

  if (path === "/") return serveAsset("/index.html") || new Response("Not Found", { status: 404 });
  if (path === "/terms") return serveAsset("/terms.html") || new Response("Not Found", { status: 404 });
  if (path === "/privacy") return serveAsset("/privacy.html") || new Response("Not Found", { status: 404 });
  if (path === "/explore" || path === "/mine" || path === "/oauth/callback" || path === "/oauth/callback.html") {
    return serveAsset("/index.html") || new Response("Not Found", { status: 404 });
  }
  if (/^\/p\/[A-Za-z0-9]{6,16}$/.test(path)) {
    return serveAsset("/index.html", { "X-Robots-Tag": "noindex, nofollow" }) || new Response("Not Found", { status: 404 });
  }
  if (path === "/robots.txt" || path === "/sitemap.xml" || path === "/favicon.svg" || path === "/styles.css" || path === "/app.js" || path === "/highlight.js" || path === "/legal.js" || path === "/maint.js" || path === "/404.html") {
    return serveAsset(path) || new Response("Not Found", { status: 404 });
  }

  const notFound = ASSETS["/404.html"];
  if (notFound) {
    return new Response(notFound, {
      status: 404,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Content-Security-Policy": PAGE_CSP,
      },
    });
  }
  return new Response("Not Found", { status: 404 });
}

export default {
  async fetch(request, env, ctx) {
    try {
      return await handleFetch(request, env);
    } catch (e) {
      return json({ ok: false, error: "internal_error" }, 500);
    }
  },
};
