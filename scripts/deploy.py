#!/usr/bin/env python3
"""Deploy OpenCard Paste Worker to Cloudflare (Workers + KV + route + DNS).

Required environment variables (kept in the vault, never in the repo):
  CLOUDFLARE_STATUS_TOKEN   Cloudflare API token (Workers Scripts/KV Edit + opencard.uk DNS/Workers Routes Edit)
  UPSTASH_REDIS_REST_URL    Upstash Redis REST URL (opencard-edge, vault)
  UPSTASH_REDIS_REST_TOKEN  Upstash Redis REST token (opencard-edge, vault)

Usage:
  CLOUDFLARE_STATUS_TOKEN="$CLOUDFLARE_STATUS_TOKEN" UPSTASH_REDIS_REST_URL="$UPSTASH_REDIS_REST_URL" \
  UPSTASH_REDIS_REST_TOKEN="$UPSTASH_REDIS_REST_TOKEN" python3 scripts/deploy.py
"""
import json
import os
import sys
import urllib.error
import urllib.request
import uuid
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import build  # noqa: E402

API = "https://api.cloudflare.com/client/v4"
ACCOUNT = os.environ.get("CF_ACCOUNT_ID", "c8d5330266914c4549b5ae3da3c9ecc0")
ZONE = os.environ.get("CF_ZONE_ID", "b58b38737d539b37cc30974e150d837d")
WORKER = "opencard-paste"
KV_TITLE = "opencard-paste"
HOSTNAME = "paste.opencard.uk"
SUBDOMAIN = "paste"
TOKEN = os.environ.get("CLOUDFLARE_STATUS_TOKEN", "")
UPSTASH_URL = os.environ.get("UPSTASH_REDIS_REST_URL", "")
UPSTASH_TOKEN = os.environ.get("UPSTASH_REDIS_REST_TOKEN", "")


def multipart(fields):
    boundary = "----ocpaste" + uuid.uuid4().hex
    out = []
    for name, value, filename, ctype in fields:
        out.append(f"--{boundary}\r\n".encode())
        if filename is not None:
            out.append(f'Content-Disposition: form-data; name="{name}"; filename="{filename}"\r\n'.encode())
            out.append(f"Content-Type: {ctype or 'application/octet-stream'}\r\n\r\n".encode())
            out.append(value if isinstance(value, bytes) else value.encode())
            out.append(b"\r\n")
        else:
            out.append(f'Content-Disposition: form-data; name="{name}"\r\n\r\n'.encode())
            out.append(value if isinstance(value, bytes) else str(value).encode())
            out.append(b"\r\n")
    out.append(f"--{boundary}--\r\n".encode())
    return b"".join(out), f"multipart/form-data; boundary={boundary}"


def api(method, path, data=None, body=None, content_type=None):
    url = API + path
    headers = {"Authorization": f"Bearer {TOKEN}"}
    if content_type:
        headers["Content-Type"] = content_type
    if data is not None:
        body = json.dumps(data).encode()
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            raw = r.read()
            return r.status, (json.loads(raw) if raw else {})
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, {"raw": raw.decode(errors="replace")}


def ensure_kv():
    st, r = api("GET", f"/accounts/{ACCOUNT}/storage/kv/namespaces?per_page=100")
    if st != 200:
        raise SystemExit(f"KV list failed: {st} {r}")
    for ns in r.get("result", []):
        if ns.get("title") == KV_TITLE:
            return ns["id"]
    st, r = api("POST", f"/accounts/{ACCOUNT}/storage/kv/namespaces", {"title": KV_TITLE})
    if st != 200 or not r.get("success"):
        raise SystemExit(f"KV create failed: {st} {r}")
    return r["result"]["id"]


def upload_worker(kv_id):
    dist = build.build()
    script = dist.read_bytes()
    metadata = {
        "main_module": "worker.js",
        "compatibility_date": "2026-12-01",
        "bindings": [
            {"type": "kv_namespace", "name": "PASTE_KV", "namespace_id": kv_id},
            {"type": "plain_text", "name": "SITE_URL", "text": "https://paste.opencard.uk"},
            {"type": "secret_text", "name": "UPSTASH_REDIS_REST_URL", "text": UPSTASH_URL},
            {"type": "secret_text", "name": "UPSTASH_REDIS_REST_TOKEN", "text": UPSTASH_TOKEN},
        ],
    }
    body, ctype = multipart([
        ("metadata", json.dumps(metadata), None, "application/json"),
        ("worker.js", script, "worker.js", "application/javascript+module"),
    ])
    st, r = api("PUT", f"/accounts/{ACCOUNT}/workers/scripts/{WORKER}", body=body, content_type=ctype)
    if st != 200 or not r.get("success"):
        raise SystemExit(f"Worker upload failed: {st} {json.dumps(r)[:800]}")
    print("worker uploaded:", r.get("result", {}).get("modified_on") or "ok")


def ensure_dns():
    st, r = api("GET", f"/zones/{ZONE}/dns_records?name={HOSTNAME}")
    if st != 200:
        raise SystemExit(f"DNS list failed: {st} {r}")
    recs = r.get("result", [])
    if recs:
        print("dns record already exists:", recs[0].get("type"), recs[0].get("name"))
        return True
    # placeholder origin behind Cloudflare proxy; the Worker route answers all requests
    st, r = api("POST", f"/zones/{ZONE}/dns_records", {
        "type": "AAAA", "name": SUBDOMAIN, "content": "100::", "proxied": True, "ttl": 1,
        "comment": "OpenCard Paste Worker route origin (proxied placeholder)",
    })
    if st != 200 or not r.get("success"):
        print("dns create failed:", st, json.dumps(r)[:400])
        return False
    print("dns created:", HOSTNAME, "-> 100:: (proxied)")
    return True


def ensure_route():
    pattern = f"{HOSTNAME}/*"
    st, r = api("GET", f"/zones/{ZONE}/workers/routes")
    if st == 200 and r.get("success"):
        for x in r.get("result", []):
            if x.get("pattern") == pattern:
                if x.get("script") == WORKER:
                    print("worker route already set:", pattern, "->", WORKER)
                    return True
                st2, r2 = api("PUT", f"/zones/{ZONE}/workers/routes/{x['id']}", {"pattern": pattern, "script": WORKER})
                print("worker route updated:", st2, r2.get("success"))
                return st2 == 200 and bool(r2.get("success"))
    st, r = api("POST", f"/zones/{ZONE}/workers/routes", {"pattern": pattern, "script": WORKER})
    if st != 200 or not r.get("success"):
        print("worker route failed:", st, json.dumps(r)[:400])
        return False
    print("worker route set:", pattern, "->", WORKER)
    return True


def main():
    if not TOKEN or not UPSTASH_URL or not UPSTASH_TOKEN:
        raise SystemExit("missing env: CLOUDFLARE_STATUS_TOKEN / UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN")
    kv_id = ensure_kv()
    print("kv namespace:", kv_id)
    upload_worker(kv_id)
    ensure_dns()
    ensure_route()
    print("done.")


if __name__ == "__main__":
    main()
