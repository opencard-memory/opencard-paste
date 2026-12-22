/* OpenCard Paste — paste.opencard.uk front-end */
(function () {
  'use strict';

  var ISSUER = 'https://account.opencard.uk';
  var CLIENT_ID = 'opencard-paste';
  var SCOPE = 'openid email profile offline_access';
  var LANG_KEY = 'oc_paste_lang';
  var SESSION_KEY = 'oc_paste_one_v1';
  var LOCAL_KEY = 'oc_paste_local_v1';
  var PKCE_KEY = 'oc_paste_pkce_v1';

  var LANGS = [
    { id: 'text', ko: '일반 텍스트', en: 'Plain text' },
    { id: 'javascript', ko: 'JavaScript', en: 'JavaScript' },
    { id: 'typescript', ko: 'TypeScript', en: 'TypeScript' },
    { id: 'python', ko: 'Python', en: 'Python' },
    { id: 'json', ko: 'JSON', en: 'JSON' },
    { id: 'html', ko: 'HTML', en: 'HTML' },
    { id: 'css', ko: 'CSS', en: 'CSS' },
    { id: 'bash', ko: 'Bash / Shell', en: 'Bash / Shell' },
    { id: 'sql', ko: 'SQL', en: 'SQL' },
    { id: 'markdown', ko: 'Markdown', en: 'Markdown' },
    { id: 'yaml', ko: 'YAML', en: 'YAML' },
    { id: 'c', ko: 'C / C++', en: 'C / C++' },
    { id: 'java', ko: 'Java', en: 'Java' },
    { id: 'go', ko: 'Go', en: 'Go' },
    { id: 'rust', ko: 'Rust', en: 'Rust' },
    { id: 'diff', ko: 'Diff', en: 'Diff' }
  ];
  var LANG_BY_ID = {};
  LANGS.forEach(function (l) { LANG_BY_ID[l.id] = l; });

  var EXPIRIES = [
    { id: '10m', ko: '10분', en: '10 minutes' },
    { id: '1h', ko: '1시간', en: '1 hour' },
    { id: '1d', ko: '1일', en: '1 day' },
    { id: '7d', ko: '7일', en: '7 days' },
    { id: '30d', ko: '30일', en: '30 days' },
    { id: 'never', ko: '만료 없음', en: 'Never' }
  ];
  var VISIBILITIES = [
    { id: 'public', ko: '공개 (Public)', en: 'Public' },
    { id: 'unlisted', ko: '비공개 링크 (Unlisted)', en: 'Unlisted' },
    { id: 'private', ko: '비밀 (Private)', en: 'Private' }
  ];
  var ACCESS_LABELS = {
    public: { ko: '누구나 열람', en: 'Anyone with link' },
    password: { ko: '비밀번호 보호', en: 'Password protected' },
    owner: { ko: '작성자만 (One)', en: 'Author only' }
  };

  function detectLang() {
    try {
      var q = new URLSearchParams(location.search).get('lang');
      if (q === 'ko' || q === 'en') return q;
      var s = localStorage.getItem(LANG_KEY);
      if (s === 'ko' || s === 'en') return s;
    } catch (e) { /* ignore */ }
    var langs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'en'];
    return /^ko/i.test(langs[0] || '') ? 'ko' : 'en';
  }
  window.detectLang = detectLang;

  var I18N = {
    ko: {
      brandSub: '코드·텍스트 공유',
      navNew: '새 페이스트',
      navExplore: '공개 페이스트',
      navMine: '내 페이스트',
      oneLogin: 'OpenCard One 로그인',
      heroKicker: 'OpenCard Paste · paste.opencard.uk',
      heroTitle: '코드와 텍스트를 빠르게 공유하세요',
      heroSub: '로그인 없이 바로 만들고, 링크 하나로 공유하세요. 만료 시간·비밀번호·1회 열람까지 지원해요.',
      titleLabel: '제목 (선택)',
      titlePh: '제목 (선택)',
      langLabel: '언어',
      expiryLabel: '만료',
      visibilityLabel: '공개 범위',
      accessLabel: '접근 보호',
      passwordLabel: '비밀번호',
      passwordPh: '비밀번호 (4자 이상)',
      ownerLoginHint: '작성자만 열람하려면 OpenCard One으로 로그인해 주세요.',
      burnLabel: '1회 열람 후 삭제 (Burn after reading)',
      contentLabel: '내용',
      contentPh: '여기에 코드나 텍스트를 붙여넣으세요…',
      shortcutHint: 'Ctrl+Enter로 만들기',
      createBtn: '페이스트 만들기',
      creating: '만드는 중…',
      clearBtn: '비우기',
      loginNote: '로그인 없이도 바로 만들 수 있어요. OpenCard One으로 로그인하면 내 페이스트 목록·삭제 관리가 편해져요.',
      recentPublic: '최근 공개 페이스트',
      viewAll: '전체 보기',
      featuresTitle: '주요 기능',
      feat1: '16개 언어 구문 강조 + 줄 번호',
      feat2: '10분부터 만료 없음까지 만료 시간 선택',
      feat3: '공개 · 비공개 링크 · 비밀번호 · 작성자만',
      feat4: '1회 열람 후 삭제 (Burn after reading)',
      feat5: '원클릭 복사 · Raw · 다운로드',
      feat6: 'OpenCard One으로 어느 기기에서든 내 페이스트 관리',
      loading: '불러오는 중…',
      vis_public_hint: '공개 목록(Explore)에 표시돼요.',
      vis_unlisted_hint: '링크를 아는 사람만 열 수 있어요.',
      vis_private_hint: '비밀번호 또는 작성자만 열람할 수 있어요.',
      charCount: '{chars}자 · {bytes}',
      justNow: '방금 전',
      minutesAgo: '{n}분 전',
      hoursAgo: '{n}시간 전',
      daysAgo: '{n}일 전',
      expiredLabel: '만료됨',
      expiresIn: '{time} 후 만료',
      neverExpires: '만료 없음',
      metaCreated: '작성 {date}',
      metaViews: '조회 {n}회',
      metaLines: '{n}줄',
      untitled: '제목 없음',
      badgeBurn: '1회 열람',
      badgePw: '비밀번호 보호',
      badgeOwner: '작성자만',
      badgePublic: '공개',
      badgeUnlisted: '비공개 링크',
      badgePrivate: '비밀',
      copyLink: '링크 복사',
      copyContent: '내용 복사',
      rawBtn: 'Raw',
      downloadBtn: '다운로드',
      deleteBtn: '삭제',
      openBtn: '열기',
      newPaste: '새 페이스트',
      backHome: '홈으로',
      createdBanner: '페이스트가 만들어졌어요! 아래 링크를 복사해 공유하세요.',
      burnBanner: '1회 열람 페이스트예요. 이 내용은 새로고침하거나 페이지를 떠나면 다시 볼 수 없어요.',
      burnBannerDone: '1회 열람 완료 — 이 페이스트는 삭제되었어요. 아래 내용은 지금 화면에만 남아 있어요.',
      lockedPasswordTitle: '비밀번호로 보호된 페이스트예요',
      lockedPasswordSub: '비밀번호를 입력하면 내용을 볼 수 있어요.',
      unlockBtn: '열기',
      unlocking: '확인 중…',
      lockedOwnerTitle: '작성자만 볼 수 있는 페이스트예요',
      lockedOwnerSub: 'OpenCard One 계정으로 로그인하면 내용을 볼 수 있어요.',
      lockedOwnerWrong: '다른 계정({email})으로 로그인되어 있어요. 작성자 계정으로 로그인해 주세요.',
      signInAnother: '다른 계정으로 로그인',
      loginRequiredTitle: 'OpenCard One 로그인이 필요해요',
      loginRequiredSub: '작성자만 볼 수 있는 페이스트예요. 작성자 계정으로 로그인해 주세요.',
      notFoundTitle: '페이스트를 찾을 수 없어요',
      notFoundSub: '없는 주소이거나, 만료·삭제·1회 열람으로 사라진 페이스트예요.',
      notFoundPage: '페이지를 찾을 수 없습니다.',
      errorTitle: '페이스트를 불러오지 못했어요',
      errorSub: '잠시 후 다시 시도해 주세요.',
      copiedContent: '내용을 복사했어요!',
      copiedLink: '링크를 복사했어요!',
      copiedRaw: 'Raw 링크를 복사했어요!',
      downloadReady: '다운로드를 시작했어요.',
      copyFail: '복사하지 못했어요.',
      deleteConfirm: '이 페이스트를 삭제할까요? 되돌릴 수 없어요.',
      deleteDone: '페이스트를 삭제했어요.',
      deleteFailed: '삭제하지 못했어요.',
      exploreTitle: '공개 페이스트',
      exploreSub: '누구나 볼 수 있게 공개된 최신 페이스트예요.',
      exploreEmpty: '아직 공개된 페이스트가 없어요.',
      mineTitle: '내 페이스트',
      mineSub: '이 브라우저에서 만든 페이스트와 OpenCard One 계정으로 만든 페이스트를 관리할 수 있어요.',
      oneMineTitle: 'OpenCard One 내 페이스트',
      oneMineSubLoggedOut: 'OpenCard One으로 로그인하면 어느 기기에서든 내 페이스트를 보고 삭제할 수 있어요.',
      oneMineSubLoggedIn: '{who} 계정으로 로그인되어 있어요.',
      logoutBtn: '로그아웃',
      loggedOutToast: '로그아웃했어요.',
      oneMineEmpty: 'OpenCard One 계정으로 만든 페이스트가 없어요.',
      localMineTitle: '이 브라우저에서 만든 페이스트',
      localMineSub: '이 브라우저에 저장된 관리 토큰으로 삭제할 수 있어요. 다른 기기에서는 보이지 않아요.',
      localMineEmpty: '아직 이 브라우저에서 만든 페이스트가 없어요.',
      loginSuccess: 'OpenCard One로 로그인했어요.',
      loginFailed: 'OpenCard One 로그인에 실패했어요. 다시 시도해 주세요.',
      loginCancelled: '로그인이 취소되었어요.',
      loginStateBad: '로그인 상태가 올바르지 않아요. 다시 시도해 주세요.',
      error_content_required: '내용을 입력해 주세요.',
      error_content_too_large: '내용이 너무 커요. 최대 256 KB까지 가능해요.',
      error_password_required: '비밀번호를 4자 이상 입력해 주세요.',
      error_password_too_long: '비밀번호는 128자 이하로 입력해 주세요.',
      error_login_required: 'OpenCard One 로그인이 필요해요.',
      error_invalid_token: '로그인이 만료됐어요. 다시 로그인해 주세요.',
      error_rate_limited: '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.',
      error_invalid_access: '올바르지 않은 접근 설정이에요.',
      error_bad_password: '비밀번호가 올바르지 않아요.',
      error_not_found: '없는 페이스트예요.',
      error_expired: '만료된 페이스트예요.',
      error_forbidden: '권한이 없어요.',
      error_generic: '문제가 생겼어요. 잠시 후 다시 시도해 주세요.',
      footerTerms: '이용약관',
      footerPrivacy: '개인정보처리방침'
    },
    en: {
      brandSub: 'Code & text sharing',
      navNew: 'New paste',
      navExplore: 'Explore',
      navMine: 'My pastes',
      oneLogin: 'Sign in with OpenCard One',
      heroKicker: 'OpenCard Paste · paste.opencard.uk',
      heroTitle: 'Share code and text in seconds',
      heroSub: 'Create instantly without signing in and share with a single link — with expiry, password protection and burn after reading.',
      titleLabel: 'Title (optional)',
      titlePh: 'Title (optional)',
      langLabel: 'Language',
      expiryLabel: 'Expires',
      visibilityLabel: 'Visibility',
      accessLabel: 'Access',
      passwordLabel: 'Password',
      passwordPh: 'Password (4+ characters)',
      ownerLoginHint: 'Sign in with OpenCard One to allow only the author to read this paste.',
      burnLabel: 'Burn after reading (delete after first view)',
      contentLabel: 'Content',
      contentPh: 'Paste your code or text here…',
      shortcutHint: 'Ctrl+Enter to create',
      createBtn: 'Create paste',
      creating: 'Creating…',
      clearBtn: 'Clear',
      loginNote: 'Create instantly without signing in. Sign in with OpenCard One to manage and delete your pastes on any device.',
      recentPublic: 'Recent public pastes',
      viewAll: 'View all',
      featuresTitle: 'Features',
      feat1: 'Syntax highlighting for 16 languages + line numbers',
      feat2: 'Expiry from 10 minutes to never',
      feat3: 'Public · Unlisted · Password · Author only',
      feat4: 'Burn after reading (delete on first view)',
      feat5: 'One-click copy · Raw · Download',
      feat6: 'Manage your pastes anywhere with OpenCard One',
      loading: 'Loading…',
      vis_public_hint: 'Shown in the public Explore list.',
      vis_unlisted_hint: 'Only people with the link can open it.',
      vis_private_hint: 'Only a password holder or the author can open it.',
      charCount: '{chars} chars · {bytes}',
      justNow: 'just now',
      minutesAgo: '{n} min ago',
      hoursAgo: '{n} h ago',
      daysAgo: '{n} d ago',
      expiredLabel: 'Expired',
      expiresIn: 'Expires in {time}',
      neverExpires: 'Never expires',
      metaCreated: 'Created {date}',
      metaViews: '{n} views',
      metaLines: '{n} lines',
      untitled: 'Untitled',
      badgeBurn: 'Burn after reading',
      badgePw: 'Password',
      badgeOwner: 'Author only',
      badgePublic: 'Public',
      badgeUnlisted: 'Unlisted',
      badgePrivate: 'Private',
      copyLink: 'Copy link',
      copyContent: 'Copy content',
      rawBtn: 'Raw',
      downloadBtn: 'Download',
      deleteBtn: 'Delete',
      openBtn: 'Open',
      newPaste: 'New paste',
      backHome: 'Home',
      createdBanner: 'Paste created! Copy the link below to share it.',
      burnBanner: 'This is a burn-after-reading paste. The content cannot be viewed again after you reload or leave.',
      burnBannerDone: 'Viewed once — this paste has been deleted. The content below only exists on this screen.',
      lockedPasswordTitle: 'This paste is password protected',
      lockedPasswordSub: 'Enter the password to view the content.',
      unlockBtn: 'Unlock',
      unlocking: 'Checking…',
      lockedOwnerTitle: 'Only the author can view this paste',
      lockedOwnerSub: 'Sign in with your OpenCard One account to view it.',
      lockedOwnerWrong: 'Signed in as {email}. Please sign in with the author account.',
      signInAnother: 'Sign in with another account',
      loginRequiredTitle: 'OpenCard One sign-in required',
      loginRequiredSub: 'This paste is visible only to its author. Sign in with the author account.',
      notFoundTitle: 'Paste not found',
      notFoundSub: 'The address is wrong, or the paste expired, was deleted, or was consumed by burn after reading.',
      notFoundPage: 'Page not found.',
      errorTitle: 'Could not load the paste',
      errorSub: 'Please try again in a moment.',
      copiedContent: 'Content copied!',
      copiedLink: 'Link copied!',
      copiedRaw: 'Raw link copied!',
      downloadReady: 'Download started.',
      copyFail: 'Copy failed.',
      deleteConfirm: 'Delete this paste? This cannot be undone.',
      deleteDone: 'Paste deleted.',
      deleteFailed: 'Could not delete the paste.',
      exploreTitle: 'Public pastes',
      exploreSub: 'The latest pastes shared publicly for anyone to read.',
      exploreEmpty: 'No public pastes yet.',
      mineTitle: 'My pastes',
      mineSub: 'Manage pastes created on this browser and pastes created with your OpenCard One account.',
      oneMineTitle: 'OpenCard One pastes',
      oneMineSubLoggedOut: 'Sign in with OpenCard One to view and delete your pastes on any device.',
      oneMineSubLoggedIn: 'Signed in as {who}.',
      logoutBtn: 'Sign out',
      loggedOutToast: 'Signed out.',
      oneMineEmpty: 'No pastes created with your OpenCard One account.',
      localMineTitle: 'Pastes created on this browser',
      localMineSub: 'You can delete these with the management token saved in this browser. They are not shown on other devices.',
      localMineEmpty: 'No pastes created on this browser yet.',
      loginSuccess: 'Signed in with OpenCard One.',
      loginFailed: 'OpenCard One sign-in failed. Please try again.',
      loginCancelled: 'Sign-in was cancelled.',
      loginStateBad: 'Invalid sign-in state. Please try again.',
      error_content_required: 'Please enter some content.',
      error_content_too_large: 'Content is too large. The limit is 256 KB.',
      error_password_required: 'Please enter a password of at least 4 characters.',
      error_password_too_long: 'Password must be 128 characters or fewer.',
      error_login_required: 'OpenCard One sign-in is required.',
      error_invalid_token: 'Your session expired. Please sign in again.',
      error_rate_limited: 'Too many requests. Please try again later.',
      error_invalid_access: 'Invalid access option.',
      error_bad_password: 'Incorrect password.',
      error_not_found: 'Paste not found.',
      error_expired: 'This paste has expired.',
      error_forbidden: 'You do not have permission.',
      error_generic: 'Something went wrong. Please try again.',
      footerTerms: 'Terms of Service',
      footerPrivacy: 'Privacy Policy'
    }
  };

  var lang = detectLang();

  function t(key, vars) {
    var v = (I18N[lang] && I18N[lang][key]);
    if (v == null) v = (I18N.ko[key] != null ? I18N.ko[key] : key);
    if (vars) {
      v = v.replace(/\{(\w+)\}/g, function (_, k) { return vars[k] != null ? String(vars[k]) : ''; });
    }
    return v;
  }

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function clampVal(v, arr, fallback) {
    return arr.some(function (x) { return x.id === v; }) ? v : fallback;
  }

  function formatBytes(n) {
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function fmtDateTime(ms) {
    try {
      return new Intl.DateTimeFormat(lang === 'ko' ? 'ko-KR' : 'en-US', {
        year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Seoul'
      }).format(new Date(ms));
    } catch (e) {
      return new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
    }
  }

  function fmtRemaining(ms) {
    if (ms <= 0) return t('expiredLabel');
    var m = Math.ceil(ms / 60000);
    if (m < 60) return lang === 'ko' ? m + '분' : m + ' min';
    if (m < 1440) { var h = Math.round(m / 60); return lang === 'ko' ? h + '시간' : h + ' h'; }
    var d = Math.round(m / 1440);
    return lang === 'ko' ? d + '일' : d + ' d';
  }

  function fmtAgo(ms) {
    var s = Math.floor((Date.now() - ms) / 1000);
    if (s < 60) return t('justNow');
    var m = Math.floor(s / 60);
    if (m < 60) return t('minutesAgo', { n: m });
    var h = Math.floor(m / 60);
    if (h < 24) return t('hoursAgo', { n: h });
    var d = Math.floor(h / 24);
    if (d < 30) return t('daysAgo', { n: d });
    return fmtDateTime(ms);
  }

  function langName(id) {
    var l = LANG_BY_ID[id];
    return l ? l[lang] : id;
  }

  function badgeVisibility(v) {
    return v === 'public' ? t('badgePublic') : v === 'private' ? t('badgePrivate') : t('badgeUnlisted');
  }

  function badgeAccess(a) {
    return a === 'password' ? t('badgePw') : a === 'owner' ? t('badgeOwner') : '';
  }

  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  function copyText(text, okMsg) {
    function done() { toast(okMsg || t('copiedContent')); }
    function fail() { toast(t('copyFail')); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done, fail); });
    } else fallbackCopy(text, done, fail);
  }

  function fallbackCopy(text, done, fail) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) done(); else fail();
    } catch (e) { fail(); }
  }

  function randomB64url(n) {
    var b = new Uint8Array(n);
    crypto.getRandomValues(b);
    var s = '';
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function b64urlBuf(buf) {
    var b = new Uint8Array(buf);
    var s = '';
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  /* ---------- OpenCard One session ---------- */

  function getOneSession() {
    try {
      var s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      return s && s.access_token ? s : null;
    } catch (e) { return null; }
  }

  function setOneSession(s) {
    try {
      if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) { /* ignore */ }
  }

  async function refreshOneSession() {
    var s = getOneSession();
    if (!s || !s.refresh_token) return null;
    try {
      var res = await fetch(ISSUER + '/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
        body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: s.refresh_token, client_id: CLIENT_ID }).toString()
      });
      if (!res.ok) return null;
      var d = await res.json();
      if (!d || !d.access_token) return null;
      var ns = Object.assign({}, s, {
        access_token: d.access_token,
        refresh_token: d.refresh_token || s.refresh_token,
        id_token: d.id_token || s.id_token || null,
        expires_at: Date.now() + (Number(d.expires_in) || 3600) * 1000
      });
      setOneSession(ns);
      return ns;
    } catch (e) { return null; }
  }

  async function ensureOneSession() {
    var s = getOneSession();
    if (!s) return null;
    if (s.expires_at && s.expires_at > Date.now() + 30000) return s;
    var r = await refreshOneSession();
    if (r) return r;
    if (s.expires_at && s.expires_at > Date.now()) return s;
    return null;
  }

  async function apiFetch(path, opts) {
    opts = opts || {};
    var headers = Object.assign({}, opts.headers || {});
    var s = await ensureOneSession();
    if (s) headers['Authorization'] = 'Bearer ' + s.access_token;
    var res = await fetch(path, Object.assign({}, opts, { headers: headers }));
    if (res.status === 401 && s) {
      var r = await refreshOneSession();
      if (r) {
        headers['Authorization'] = 'Bearer ' + r.access_token;
        res = await fetch(path, Object.assign({}, opts, { headers: headers }));
      } else {
        setOneSession(null);
        updateOneChip();
      }
    }
    return res;
  }

  async function fetchUserInfo(accessToken) {
    try {
      var res = await fetch(ISSUER + '/oauth/userinfo', { headers: { Authorization: 'Bearer ' + accessToken, Accept: 'application/json' } });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) { return null; }
  }

  async function startOneLogin(returnTo) {
    var verifier = randomB64url(48);
    var digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    var challenge = b64urlBuf(digest);
    var st = randomB64url(18);
    try {
      sessionStorage.setItem(PKCE_KEY, JSON.stringify({ verifier: verifier, state: st, returnTo: returnTo || '/', ts: Date.now() }));
    } catch (e) { /* ignore */ }
    var params = new URLSearchParams({
      response_type: 'code',
      client_id: CLIENT_ID,
      redirect_uri: location.origin + '/oauth/callback',
      scope: SCOPE,
      state: st,
      code_challenge: challenge,
      code_challenge_method: 'S256'
    });
    location.href = ISSUER + '/oauth/authorize?' + params.toString();
  }

  function logoutOne() {
    setOneSession(null);
    updateOneChip();
    toast(t('loggedOutToast'));
  }

  async function handleOAuthCallback() {
    var q = new URLSearchParams(location.search);
    var error = q.get('error');
    var code = q.get('code');
    var st = q.get('state');
    var pkce = null;
    try { pkce = JSON.parse(sessionStorage.getItem(PKCE_KEY) || 'null'); } catch (e) { pkce = null; }
    if (error || !code || !pkce || pkce.state !== st) {
      try { sessionStorage.removeItem(PKCE_KEY); } catch (e) { /* ignore */ }
      history.replaceState({}, '', '/');
      toast(error === 'access_denied' ? t('loginCancelled') : t('loginStateBad'));
      route();
      return;
    }
    try {
      var res = await fetch(ISSUER + '/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code: code,
          redirect_uri: location.origin + '/oauth/callback',
          client_id: CLIENT_ID,
          code_verifier: pkce.verifier
        }).toString()
      });
      var d = await res.json();
      if (!res.ok || !d.access_token) throw new Error((d && (d.error_description || d.error)) || ('HTTP ' + res.status));
      var session = {
        access_token: d.access_token,
        refresh_token: d.refresh_token || null,
        id_token: d.id_token || null,
        scope: d.scope || SCOPE,
        expires_at: Date.now() + (Number(d.expires_in) || 3600) * 1000,
        profile: null
      };
      var info = await fetchUserInfo(d.access_token);
      if (info) session.profile = { sub: info.sub, email: info.email || '', name: info.name || '' };
      setOneSession(session);
      try { sessionStorage.removeItem(PKCE_KEY); } catch (e) { /* ignore */ }
      var target = pkce.returnTo || '/mine';
      if (typeof target !== 'string' || target.charAt(0) !== '/' || target.charAt(1) === '/') target = '/mine';
      history.replaceState({}, '', target);
      toast(t('loginSuccess'));
      updateOneChip();
      route();
    } catch (e) {
      history.replaceState({}, '', '/');
      toast(t('loginFailed'));
      route();
    }
  }

  function updateOneChip() {
    var chip = $('oneChip');
    if (!chip) return;
    var s = getOneSession();
    if (s) {
      var who = (s.profile && (s.profile.name || s.profile.email)) || 'OpenCard One';
      chip.textContent = '● ' + who;
      chip.classList.add('logged-in');
      chip.setAttribute('aria-label', 'OpenCard One: ' + who);
    } else {
      chip.textContent = t('oneLogin');
      chip.classList.remove('logged-in');
      chip.removeAttribute('aria-label');
    }
  }

  /* ---------- local management tokens ---------- */

  function getLocalMap() {
    try {
      var m = JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}');
      return m && typeof m === 'object' ? m : {};
    } catch (e) { return {}; }
  }

  function saveLocalMap(m) {
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(m)); } catch (e) { /* ignore */ }
  }

  function rememberLocalPaste(info) {
    var m = getLocalMap();
    m[info.id] = Object.assign({ savedAt: Date.now() }, info);
    saveLocalMap(m);
  }

  function localPublicItems() {
    var map = getLocalMap();
    var now = Date.now();
    var out = [];
    Object.keys(map).forEach(function (id) {
      var it = map[id];
      if (it.visibility !== 'public' || it.access !== 'public' || it.burn) return;
      if (it.expiresAt && it.expiresAt <= now) return;
      out.push({ id: id, title: it.title || '', lang: it.lang || 'text', createdAt: it.createdAt || it.savedAt || now, expiresAt: it.expiresAt || null, visibility: 'public', access: 'public', burn: false, size: it.size || 0, preview: it.preview || '', views: 0 });
    });
    return out;
  }

  // KV list is eventually consistent (a few seconds). Merge this browser's own newly created
  // public pastes so the creator sees them in Explore / recent public immediately.
  function mergeLocalPublic(items) {
    var list = (items || []).slice();
    var seen = {};
    list.forEach(function (x) { seen[x.id] = true; });
    localPublicItems().forEach(function (x) { if (!seen[x.id]) list.push(x); });
    list.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    return list;
  }

  function forgetLocalPaste(id) {
    var m = getLocalMap();
    delete m[id];
    saveLocalMap(m);
  }

  /* ---------- i18n apply ---------- */

  function applyI18n() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(function (el) {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph')));
    });
    document.querySelectorAll('.lang-switch button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-lang') === lang ? 'true' : 'false');
    });
    updateOneChip();
    updateCharCount();
    setDocTitle();
  }

  function setDocTitle() {
    var r = state.route;
    if (r && r.name === 'paste' && state.paste && state.paste.data && state.paste.data.meta) {
      var title = state.paste.data.meta.title || t('untitled');
      document.title = title + ' · OpenCard Paste';
    } else if (r && r.name === 'explore') {
      document.title = t('exploreTitle') + ' · OpenCard Paste';
    } else if (r && r.name === 'mine') {
      document.title = t('mineTitle') + ' · OpenCard Paste';
    } else if (r && r.name === 'notfound') {
      document.title = '404 · OpenCard Paste';
    } else {
      document.title = lang === 'ko' ? 'OpenCard Paste — 코드·텍스트 공유' : 'OpenCard Paste — Share code & text';
    }
  }

  /* ---------- state ---------- */

  var state = {
    route: null,
    homePublic: null,
    explore: null,
    mine: null,
    paste: null,
    busy: false
  };

  /* ---------- select builders ---------- */

  function fillSelect(sel, items) {
    if (!sel) return;
    var cur = sel.value;
    sel.innerHTML = items.map(function (it) {
      return '<option value="' + esc(it.id) + '">' + esc(it.label) + '</option>';
    }).join('');
    if (cur && items.some(function (it) { return it.id === cur; })) sel.value = cur;
  }

  function buildSelects() {
    var langSel = $('pasteLang');
    if (langSel) fillSelect(langSel, LANGS.map(function (l) { return { id: l.id, label: l[lang] }; }));
    var expSel = $('pasteExpiry');
    if (expSel) fillSelect(expSel, EXPIRIES.map(function (e) { return { id: e.id, label: e[lang] }; }));
    var visSel = $('pasteVisibility');
    if (visSel) fillSelect(visSel, VISIBILITIES.map(function (v) { return { id: v.id, label: v[lang] }; }));
    syncFormState(true);
  }

  function buildAccessSelect(vis, prefer) {
    var sel = $('pasteAccess');
    if (!sel) return;
    var allowed = vis === 'private' ? ['password', 'owner'] : ['public', 'password'];
    var cur = prefer || sel.value;
    if (allowed.indexOf(cur) < 0) cur = allowed[0];
    sel.innerHTML = allowed.map(function (a) {
      return '<option value="' + a + '">' + esc(ACCESS_LABELS[a][lang]) + '</option>';
    }).join('');
    sel.value = cur;
  }

  function syncFormState(initial) {
    var visSel = $('pasteVisibility');
    if (!visSel || !visSel.value) return;
    var vis = visSel.value;
    buildAccessSelect(vis, null);
    var acc = $('pasteAccess') ? $('pasteAccess').value : 'public';
    var pwField = $('pwField');
    var ownerHint = $('ownerHint');
    if (pwField) pwField.classList.toggle('hidden', acc !== 'password');
    if (ownerHint) ownerHint.classList.toggle('hidden', !(acc === 'owner' && !getOneSession()));
    var vh = $('visHint');
    if (vh) vh.textContent = t('vis_' + vis + '_hint');
  }

  function updateCharCount() {
    var ta = $('pasteContent');
    var cc = $('charCount');
    if (!ta || !cc) return;
    var chars = ta.value.length;
    var bytes = new TextEncoder().encode(ta.value).length;
    cc.textContent = t('charCount', { chars: chars, bytes: formatBytes(bytes) });
  }

  /* ---------- badges / meta HTML ---------- */

  function badgesHtml(m) {
    var out = '<span class="badge lang">' + esc(langName(m.lang || 'text')) + '</span>';
    out += '<span class="badge vis-' + esc(m.visibility || 'unlisted') + '">' + esc(badgeVisibility(m.visibility)) + '</span>';
    var acc = badgeAccess(m.access);
    if (acc) out += '<span class="badge acc-' + esc(m.access) + '">' + esc(acc) + '</span>';
    if (m.burn) out += '<span class="badge burn">' + esc(t('badgeBurn')) + '</span>';
    if (m.expiresAt && m.expiresAt <= Date.now()) out += '<span class="badge expired">' + esc(t('expiredLabel')) + '</span>';
    return out;
  }

  function expiryText(m) {
    if (!m.expiresAt) return t('neverExpires');
    var left = m.expiresAt - Date.now();
    if (left <= 0) return t('expiredLabel');
    return t('expiresIn', { time: fmtRemaining(left) });
  }

  /* ---------- HOME ---------- */

  async function loadHomePublic() {
    var listEl = $('homePublicList');
    try {
      var res = await fetch('/api/public');
      var d = await res.json();
      state.homePublic = mergeLocalPublic((d && d.items) || []);
    } catch (e) { state.homePublic = mergeLocalPublic([]); }
    renderHomePublic();
  }

  function renderHomePublic() {
    var listEl = $('homePublicList');
    if (!listEl) return;
    var items = state.homePublic || [];
    if (!items.length) {
      listEl.innerHTML = '<p class="muted small">' + esc(t('exploreEmpty')) + '</p>';
      return;
    }
    listEl.innerHTML = items.slice(0, 5).map(function (it) {
      return '<a class="mini-item" href="/p/' + esc(it.id) + '">' +
        '<span class="mini-title">' + esc(it.title || t('untitled')) + '</span>' +
        '<span class="mini-meta"><span class="badge lang">' + esc(langName(it.lang)) + '</span>' + esc(fmtAgo(it.createdAt)) + '</span>' +
        '</a>';
    }).join('');
  }

  function showFormMsg(code) {
    var el = $('formMsg');
    if (!el) return;
    if (!code) { el.textContent = ''; el.className = 'form-msg'; return; }
    el.textContent = t('error_' + code) || t('error_generic');
    el.className = 'form-msg err';
  }

  async function submitPaste(ev) {
    if (ev) ev.preventDefault();
    if (state.busy) return;
    var title = ($('pasteTitle').value || '').trim();
    var content = $('pasteContent').value || '';
    var langId = clampVal($('pasteLang').value, LANGS, 'text');
    var expiry = clampVal($('pasteExpiry').value, EXPIRIES, '1d');
    var visibility = clampVal($('pasteVisibility').value, VISIBILITIES, 'unlisted');
    var access = $('pasteAccess') ? $('pasteAccess').value : (visibility === 'private' ? 'password' : 'public');
    var password = $('pastePassword') ? $('pastePassword').value : '';
    var burn = !!($('pasteBurn') && $('pasteBurn').checked);

    showFormMsg('');
    if (!content.trim()) { showFormMsg('content_required'); $('pasteContent').focus(); return; }
    var bytes = new TextEncoder().encode(content).length;
    if (bytes > 256 * 1024) { showFormMsg('content_too_large'); return; }
    if (access === 'password' && password.length < 4) { showFormMsg('password_required'); $('pastePassword').focus(); return; }
    if (access === 'owner' && !getOneSession()) { showFormMsg('login_required'); return; }

    var payload = {
      title: title, content: content, lang: langId, expiry: expiry,
      visibility: visibility, access: access, burn: burn
    };
    if (access === 'password') payload.password = password;

    var btn = $('createBtn');
    var label = btn ? btn.querySelector('span') : null;
    state.busy = true;
    if (btn) btn.disabled = true;
    if (label) label.textContent = t('creating');

    try {
      var res = await apiFetch('/api/pastes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      var d = null;
      try { d = await res.json(); } catch (e) { d = null; }
      if (!res.ok || !d || !d.ok) {
        showFormMsg((d && d.error) || 'generic');
        return;
      }
      rememberLocalPaste({
        id: d.id, token: d.manageToken, title: d.title, lang: d.lang, createdAt: Date.now(),
        expiresAt: d.expiresAt, visibility: d.visibility, access: d.access, burn: d.burn,
        size: bytes, preview: content.slice(0, 200)
      });
      location.href = '/p/' + d.id + '?new=1';
    } catch (e) {
      showFormMsg('generic');
    } finally {
      state.busy = false;
      if (btn) btn.disabled = false;
      if (label) label.textContent = t('createBtn');
    }
  }

  /* ---------- VIEW PASTE ---------- */

  function showView(name) {
    ['home', 'paste', 'explore', 'mine', 'notfound'].forEach(function (v) {
      var el = $('view-' + v);
      if (el) el.classList.toggle('hidden', v !== name);
    });
  }

  async function loadPaste(id) {
    var justCreated = new URLSearchParams(location.search).get('new') === '1';
    state.paste = { id: id, status: 'loading', data: null, justCreated: justCreated, unlockError: '', unlocking: false, deleted: false };
    renderPaste();
    try {
      var res = await apiFetch('/api/pastes/' + encodeURIComponent(id));
      var d = null;
      try { d = await res.json(); } catch (e) { d = null; }
      if (state.paste.id !== id) return;
      if (res.ok && d && d.ok) {
        state.paste.status = 'ready';
        state.paste.data = d;
      } else if (res.status === 410 || (d && d.error === 'expired')) {
        state.paste.status = 'expired';
      } else if (res.status === 404 || (d && d.error === 'not_found')) {
        state.paste.status = 'not_found';
      } else {
        state.paste.status = 'error';
      }
    } catch (e) {
      state.paste.status = 'error';
    }
    renderPaste();
  }

  function downloadFilename(meta) {
    var ext = (window.OC_HL && OC_HL.ext && OC_HL.ext[meta.lang]) || 'txt';
    var base = String(meta.title || '').trim().replace(/[\\/:*?"<>|\x00-\x1f\r\n]+/g, '_').slice(0, 80).trim();
    if (!base) base = 'paste-' + meta.id;
    else if (!/\.[A-Za-z0-9]{1,8}$/.test(base)) base = base + '.' + ext;
    return base;
  }

  function downloadContent(meta, content) {
    try {
      var blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = downloadFilename(meta);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      toast(t('downloadReady'));
    } catch (e) { toast(t('error_generic')); }
  }

  async function unlockPaste(id, password) {
    state.paste.unlocking = true;
    state.paste.unlockError = '';
    renderPaste();
    try {
      var res = await apiFetch('/api/pastes/' + encodeURIComponent(id) + '/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: password })
      });
      var d = null;
      try { d = await res.json(); } catch (e) { d = null; }
      if (res.ok && d && d.ok) {
        state.paste.unlocking = false;
        state.paste.data = d;
        state.paste.unlockError = '';
        renderPaste();
      } else {
        state.paste.unlocking = false;
        state.paste.unlockError = (d && d.error) || 'bad_password';
        renderPaste();
      }
    } catch (e) {
      state.paste.unlocking = false;
      state.paste.unlockError = 'generic';
      renderPaste();
    }
  }

  async function deletePasteById(id, localToken) {
    if (!confirm(t('deleteConfirm'))) return false;
    try {
      var headers = {};
      if (localToken) headers['X-Manage-Token'] = localToken;
      var res = await apiFetch('/api/pastes/' + encodeURIComponent(id), { method: 'DELETE', headers: headers });
      var d = null;
      try { d = await res.json(); } catch (e) { d = null; }
      if (res.ok && d && d.ok) {
        forgetLocalPaste(id);
        toast(t('deleteDone'));
        return true;
      }
      toast(t('deleteFailed'));
      return false;
    } catch (e) {
      toast(t('deleteFailed'));
      return false;
    }
  }

  function renderPaste() {
    var root = $('pasteViewRoot');
    var p = state.paste;
    if (!root || !p) return;
    setDocTitleFromState();

    if (p.status === 'loading') {
      root.innerHTML = '<section class="card state-card"><div class="spinner-lg" aria-hidden="true"></div><p class="muted">' + esc(t('loading')) + '</p></section>';
      return;
    }
    if (p.status === 'not_found' || p.status === 'expired') {
      root.innerHTML = '<section class="card state-card">' +
        '<div class="state-icon" aria-hidden="true">🔍</div>' +
        '<h1>' + esc(t('notFoundTitle')) + '</h1>' +
        '<p class="muted">' + esc(t('notFoundSub')) + '</p>' +
        '<div class="state-actions"><a class="btn primary" href="/">' + esc(t('newPaste')) + '</a>' +
        '<a class="btn ghost" href="/explore">' + esc(t('exploreTitle')) + '</a></div>' +
        '</section>';
      return;
    }
    if (p.status === 'error' || !p.data) {
      root.innerHTML = '<section class="card state-card">' +
        '<div class="state-icon" aria-hidden="true">⚠️</div>' +
        '<h1>' + esc(t('errorTitle')) + '</h1>' +
        '<p class="muted">' + esc(t('errorSub')) + '</p>' +
        '<div class="state-actions"><button type="button" class="btn primary" id="retryBtn">' + esc(t('loading').replace('…', '')) + '</button>' +
        '<a class="btn ghost" href="/">' + esc(t('backHome')) + '</a></div>' +
        '</section>';
      var rb = $('retryBtn');
      if (rb) rb.addEventListener('click', function () { loadPaste(p.id); });
      return;
    }

    var d = p.data;
    var meta = d.meta || { id: p.id };

    if (d.locked) {
      var lockedHtml = '<section class="card lock-card">' +
        '<div class="state-icon" aria-hidden="true">' + (d.auth === 'password' ? '🔒' : '👤') + '</div>' +
        '<div class="lock-badges">' + badgesHtml(meta) + '</div>' +
        '<h1>' + esc(d.auth === 'password' ? t('lockedPasswordTitle') : t('lockedOwnerTitle')) + '</h1>' +
        (meta.title ? '<p class="lock-title">' + esc(meta.title) + '</p>' : '');
      if (d.auth === 'password') {
        lockedHtml += '<p class="muted">' + esc(t('lockedPasswordSub')) + '</p>' +
          '<form id="unlockForm" class="unlock-form" novalidate>' +
          '<input type="password" id="unlockPassword" maxlength="128" autocomplete="current-password" placeholder="' + esc(t('passwordPh')) + '" aria-label="' + esc(t('passwordLabel')) + '">' +
          '<button type="submit" class="btn primary"' + (p.unlocking ? ' disabled' : '') + '>' + esc(p.unlocking ? t('unlocking') : t('unlockBtn')) + '</button>' +
          '</form>' +
          (p.unlockError ? '<p class="form-msg err" role="alert">' + esc(t('error_' + p.unlockError) || t('error_bad_password')) + '</p>' : '');
      } else {
        var s = getOneSession();
        if (d.signedIn && d.signedInEmail && s) {
          lockedHtml += '<p class="form-msg err">' + esc(t('lockedOwnerWrong', { email: d.signedInEmail })) + '</p>' +
            '<div class="state-actions"><button type="button" class="btn primary" id="switchOneBtn">' + esc(t('signInAnother')) + '</button></div>';
        } else {
          lockedHtml += '<p class="muted">' + esc(t('lockedOwnerSub')) + '</p>' +
            '<div class="state-actions"><button type="button" class="btn primary" id="ownerLoginBtn">' + esc(t('oneLogin')) + '</button></div>';
        }
      }
      lockedHtml += '</section>';
      root.innerHTML = lockedHtml;

      var uf = $('unlockForm');
      if (uf) {
        uf.addEventListener('submit', function (ev) {
          ev.preventDefault();
          if (p.unlocking) return;
          var pw = ($('unlockPassword') && $('unlockPassword').value) || '';
          if (!pw) { p.unlockError = 'bad_password'; renderPaste(); return; }
          unlockPaste(p.id, pw);
        });
      }
      var olb = $('ownerLoginBtn');
      if (olb) olb.addEventListener('click', function () { startOneLogin('/p/' + p.id); });
      var swb = $('switchOneBtn');
      if (swb) swb.addEventListener('click', function () { setOneSession(null); updateOneChip(); startOneLogin('/p/' + p.id); });
      return;
    }

    // unlocked content
    var content = typeof d.content === 'string' ? d.content : '';
    var hl = window.OC_HL ? OC_HL.highlight(content, meta.lang || 'text') : { html: esc(content), lineCount: content.split('\n').length };
    var lineCount = Math.max(1, hl.lineCount || content.split('\n').length);
    var gutter = '';
    for (var i = 1; i <= lineCount; i++) gutter += (i > 1 ? '\n' : '') + i;
    var localMap = getLocalMap();
    var hasLocal = !!localMap[p.id];
    var canDelete = hasLocal || d.owned || !!getOneSession();
    var pageUrl = location.origin + '/p/' + p.id;

    var html = '';
    if (p.justCreated) {
      html += '<div class="banner ok" role="status"><span>' + esc(t('createdBanner')) + '</span>' +
        '<button type="button" class="btn sm" id="bannerCopyLink">' + esc(t('copyLink')) + '</button></div>';
    }
    if (meta.burn) {
      html += '<div class="banner warn">' + esc(d.burned ? t('burnBannerDone') : t('burnBanner')) + '</div>';
    }

    html += '<article class="card paste-card">' +
      '<div class="paste-badges">' + badgesHtml(meta) + '</div>' +
      '<h1 class="paste-title">' + esc(meta.title || t('untitled')) + '</h1>' +
      '<div class="paste-meta">' +
      '<span>' + esc(t('metaCreated', { date: fmtDateTime(meta.createdAt) })) + '</span>' +
      '<span>' + esc(t('metaViews', { n: meta.views || 0 })) + '</span>' +
      '<span>' + esc(expiryText(meta)) + '</span>' +
      '<span>' + esc(formatBytes(meta.size || 0)) + '</span>' +
      '</div>' +
      '<div class="action-row">' +
      '<button type="button" class="btn primary" id="copyLinkBtn">' + esc(t('copyLink')) + '</button>' +
      '<button type="button" class="btn" id="copyContentBtn">' + esc(t('copyContent')) + '</button>' +
      '<button type="button" class="btn" id="downloadBtn">' + esc(t('downloadBtn')) + '</button>' +
      (meta.access === 'public' ? '<a class="btn" href="/raw/' + esc(p.id) + '" target="_blank" rel="noopener">' + esc(t('rawBtn')) + '</a>' : '') +
      (canDelete ? '<button type="button" class="btn danger" id="deletePasteBtn">' + esc(t('deleteBtn')) + '</button>' : '') +
      '<a class="btn ghost" href="/">' + esc(t('newPaste')) + '</a>' +
      '</div>' +
      '<div class="code-shell">' +
      '<div class="code-top"><span class="code-lang">' + esc(langName(meta.lang || 'text')) + '</span><span class="code-lines">' + esc(t('metaLines', { n: lineCount })) + '</span></div>' +
      '<div class="code-scroll" tabindex="0">' +
      '<pre class="code-gutter" aria-hidden="true">' + gutter + '</pre>' +
      '<pre class="code-pre"><code>' + hl.html + '</code></pre>' +
      '</div></div>' +
      '</article>';

    root.innerHTML = html;

    var bl = $('bannerCopyLink');
    if (bl) bl.addEventListener('click', function () { copyText(pageUrl, t('copiedLink')); });
    var cl = $('copyLinkBtn');
    if (cl) cl.addEventListener('click', function () { copyText(pageUrl, t('copiedLink')); });
    var cc = $('copyContentBtn');
    if (cc) cc.addEventListener('click', function () { copyText(content, t('copiedContent')); });
    var dl = $('downloadBtn');
    if (dl) dl.addEventListener('click', function () { downloadContent(meta, content); });
    var db = $('deletePasteBtn');
    if (db) {
      db.addEventListener('click', async function () {
        var token = hasLocal ? localMap[p.id].token : '';
        var ok = await deletePasteById(p.id, token);
        if (ok) { history.replaceState({}, '', '/'); state.route = { name: 'home' }; route(); }
      });
    }
  }

  function setDocTitleFromState() {
    var r = state.route;
    if (r && r.name === 'paste' && state.paste && state.paste.data && state.paste.data.meta) {
      var title = state.paste.data.meta.title || t('untitled');
      document.title = title + ' · OpenCard Paste';
    } else if (r && r.name === 'paste') {
      document.title = 'OpenCard Paste';
    }
  }

  /* ---------- EXPLORE ---------- */

  function renderExplore() {
    var el = $('exploreList');
    if (!el) return;
    if (state.explore === null) {
      el.innerHTML = '<div class="card empty-card">' + esc(t('loading')) + '</div>';
      return;
    }
    var items = state.explore || [];
    if (!items.length) {
      el.innerHTML = '<div class="card empty-card">' + esc(t('exploreEmpty')) + '</div>';
      return;
    }
    el.innerHTML = items.map(function (it) {
      return '<a class="card paste-item" href="/p/' + esc(it.id) + '">' +
        '<div class="paste-item-head"><span class="paste-item-title">' + esc(it.title || t('untitled')) + '</span>' + badgesHtml(it) + '</div>' +
        (it.preview ? '<pre class="paste-item-preview">' + esc(it.preview) + '</pre>' : '') +
        '<div class="paste-item-meta"><span>' + esc(fmtAgo(it.createdAt)) + '</span><span>' + esc(t('metaViews', { n: it.views || 0 })) + '</span><span>' + esc(expiryText(it)) + '</span></div>' +
        '</a>';
    }).join('');
  }

  async function loadExplore() {
    state.explore = null;
    renderExplore();
    try {
      var res = await fetch('/api/public');
      var d = await res.json();
      state.explore = mergeLocalPublic((d && d.items) || []);
    } catch (e) { state.explore = mergeLocalPublic([]); }
    renderExplore();
  }

  /* ---------- MINE ---------- */

  async function loadMine() {
    state.mine = { oneItems: null, oneError: '', loadingOne: true };
    renderMine();
    if (!getOneSession()) {
      state.mine.loadingOne = false;
      renderMine();
      return;
    }
    try {
      var res = await apiFetch('/api/me/pastes');
      var d = null;
      try { d = await res.json(); } catch (e) { d = null; }
      if (res.ok && d && d.ok) {
        state.mine.oneItems = d.items || [];
      } else {
        state.mine.oneItems = [];
        state.mine.oneError = (d && d.error) || 'error';
        if (res.status === 401) { setOneSession(null); updateOneChip(); }
      }
    } catch (e) {
      state.mine.oneItems = [];
      state.mine.oneError = 'error';
    }
    state.mine.loadingOne = false;
    renderMine();
  }

  function mineDeleteButtons(id, kind) {
    return '<button type="button" class="btn sm danger" data-del-kind="' + kind + '" data-del-id="' + esc(id) + '">' + esc(t('deleteBtn')) + '</button>';
  }

  function renderMine() {
    var s = getOneSession();
    var sub = $('mineOneSub');
    var loginBtn = $('mineOneLoginBtn');
    var logoutBtn = $('mineOneLogoutBtn');
    var oneList = $('mineOneList');
    var localList = $('mineLocalList');

    if (sub) {
      if (s) {
        var who = (s.profile && (s.profile.email || s.profile.name)) || 'OpenCard One';
        if (s.profile && s.profile.name && s.profile.email) who = s.profile.email + ' (' + s.profile.name + ')';
        sub.textContent = t('oneMineSubLoggedIn', { who: who });
      } else {
        sub.textContent = t('oneMineSubLoggedOut');
      }
    }
    if (loginBtn) loginBtn.classList.toggle('hidden', !!s);
    if (logoutBtn) logoutBtn.classList.toggle('hidden', !s);

    if (oneList) {
      if (!s) {
        oneList.innerHTML = '';
      } else if (!state.mine || state.mine.loadingOne) {
        oneList.innerHTML = '<p class="muted small">' + esc(t('loading')) + '</p>';
      } else if (state.mine.oneError) {
        oneList.innerHTML = '<p class="form-msg err">' + esc(t('error_' + state.mine.oneError) || t('error_generic')) + '</p>';
      } else if (!state.mine.oneItems || !state.mine.oneItems.length) {
        oneList.innerHTML = '<div class="empty-card">' + esc(t('oneMineEmpty')) + '</div>';
      } else {
        oneList.innerHTML = state.mine.oneItems.map(function (it) {
          return '<div class="paste-item mine-item">' +
            '<div class="paste-item-main">' +
            '<div class="paste-item-head"><a class="paste-item-title" href="/p/' + esc(it.id) + '">' + esc(it.title || t('untitled')) + '</a>' + badgesHtml(it) + '</div>' +
            '<div class="paste-item-meta"><span>' + esc(fmtAgo(it.createdAt)) + '</span><span>' + esc(expiryText(it)) + '</span><span>' + esc(formatBytes(it.size || 0)) + '</span></div>' +
            '</div>' +
            '<div class="paste-item-actions"><a class="btn sm" href="/p/' + esc(it.id) + '">' + esc(t('openBtn')) + '</a>' + mineDeleteButtons(it.id, 'one') + '</div>' +
            '</div>';
        }).join('');
      }
    }

    if (localList) {
      var map = getLocalMap();
      var ids = Object.keys(map).sort(function (a, b) {
        return (map[b].createdAt || map[b].savedAt || 0) - (map[a].createdAt || map[a].savedAt || 0);
      });
      if (!ids.length) {
        localList.innerHTML = '<div class="empty-card">' + esc(t('localMineEmpty')) + '</div>';
      } else {
        localList.innerHTML = ids.map(function (id) {
          var it = map[id];
          var m = { id: id, title: it.title || '', lang: it.lang || 'text', visibility: it.visibility || 'unlisted', access: it.access || 'public', burn: !!it.burn, expiresAt: it.expiresAt || null, createdAt: it.createdAt || it.savedAt || Date.now(), size: it.size || 0 };
          return '<div class="paste-item mine-item">' +
            '<div class="paste-item-main">' +
            '<div class="paste-item-head"><a class="paste-item-title" href="/p/' + esc(id) + '">' + esc(m.title || t('untitled')) + '</a>' + badgesHtml(m) + '</div>' +
            '<div class="paste-item-meta"><span>' + esc(fmtAgo(m.createdAt)) + '</span><span>' + esc(expiryText(m)) + '</span></div>' +
            '</div>' +
            '<div class="paste-item-actions"><a class="btn sm" href="/p/' + esc(id) + '">' + esc(t('openBtn')) + '</a>' + mineDeleteButtons(id, 'local') + '</div>' +
            '</div>';
        }).join('');
      }
    }
  }

  async function handleMineListClick(ev) {
    var btn = ev.target.closest ? ev.target.closest('[data-del-kind]') : null;
    if (!btn) return;
    var kind = btn.getAttribute('data-del-kind');
    var id = btn.getAttribute('data-del-id');
    if (kind === 'local') {
      var map = getLocalMap();
      var token = map[id] ? map[id].token : '';
      var ok = await deletePasteById(id, token);
      if (ok) {
        if (state.mine && state.mine.oneItems) state.mine.oneItems = state.mine.oneItems.filter(function (x) { return x.id !== id; });
        renderMine();
      }
    } else {
      if (!confirm(t('deleteConfirm'))) return;
      try {
        var res = await apiFetch('/api/pastes/' + encodeURIComponent(id), { method: 'DELETE' });
        var d = null;
        try { d = await res.json(); } catch (e) { d = null; }
        if (res.ok && d && d.ok) {
          toast(t('deleteDone'));
          forgetLocalPaste(id);
          if (state.mine && state.mine.oneItems) state.mine.oneItems = state.mine.oneItems.filter(function (x) { return x.id !== id; });
          renderMine();
        } else {
          toast(t('deleteFailed'));
          if (res.status === 401) { updateOneChip(); renderMine(); }
        }
      } catch (e) { toast(t('deleteFailed')); }
    }
  }

  /* ---------- router ---------- */

  function currentRoute() {
    var p = location.pathname.replace(/\/+$/, '') || '/';
    if (p === '/') return { name: 'home' };
    if (p === '/explore') return { name: 'explore' };
    if (p === '/mine') return { name: 'mine' };
    if (p === '/oauth/callback' || p === '/oauth/callback.html') return { name: 'callback' };
    var m = /^\/p\/([A-Za-z0-9]{6,16})$/.exec(p);
    if (m) return { name: 'paste', id: m[1] };
    return { name: 'notfound' };
  }

  function highlightNav(name) {
    document.querySelectorAll('.topnav-link').forEach(function (a) {
      var nav = a.getAttribute('data-nav');
      var active = (name === 'home' && nav === 'home') || (name === 'explore' && nav === 'explore') || (name === 'mine' && nav === 'mine') || (name === 'paste' && nav === 'home');
      a.classList.toggle('active', active);
    });
  }

  function applyStaticI18n() {
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(function (el) {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph')));
    });
  }

  function route() {
    var r = currentRoute();
    if (r.name === 'callback') {
      state.route = { name: 'home' };
      handleOAuthCallback();
      return;
    }
    state.route = r;
    showView(r.name);
    highlightNav(r.name);
    applyStaticI18n();
    updateOneChip();
    highlightNav(r.name);
    setDocTitle();

    if (r.name === 'home') state.route = r;
    if (r.name === 'home') {
      buildSelects();
      updateCharCount();
      loadHomePublic();
    } else if (r.name === 'explore') {
      loadExplore();
    } else if (r.name === 'mine') {
      loadMine();
    } else if (r.name === 'paste') {
      loadPaste(r.id);
    }
    window.scrollTo(0, 0);
  }

  /* ---------- init ---------- */

  function init() {
    lang = detectLang();
    applyI18n();

    // language switch
    document.querySelectorAll('.lang-switch button').forEach(function (b) {
      b.addEventListener('click', function () {
        var nl = b.getAttribute('data-lang');
        if (nl === lang) return;
        lang = nl;
        try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* ignore */ }
        applyI18n();
        if (state.route && state.route.name === 'home') {
          buildSelects();
          updateCharCount();
          renderHomePublic();
        } else if (state.route && state.route.name === 'paste') {
          renderPaste();
        } else if (state.route && state.route.name === 'explore') {
          renderExplore();
        } else if (state.route && state.route.name === 'mine') {
          renderMine();
        }
        setDocTitle();
      });
    });

    // topbar One chip
    var chip = $('oneChip');
    if (chip) {
      chip.addEventListener('click', function () {
        if (getOneSession()) {
          history.pushState({}, '', '/mine');
          route();
        } else {
          startOneLogin(location.pathname === '/' ? '/mine' : (location.pathname + location.search));
        }
      });
    }

    // home form
    var form = $('pasteForm');
    if (form) form.addEventListener('submit', submitPaste);
    var clearBtn = $('clearBtn');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        if ($('pasteTitle')) $('pasteTitle').value = '';
        if ($('pasteContent')) { $('pasteContent').value = ''; $('pasteContent').focus(); }
        if ($('pastePassword')) $('pastePassword').value = '';
        if ($('pasteBurn')) $('pasteBurn').checked = false;
        showFormMsg('');
        updateCharCount();
      });
    }
    var ta = $('pasteContent');
    if (ta) {
      ta.addEventListener('input', updateCharCount);
      ta.addEventListener('keydown', function (ev) {
        if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') {
          ev.preventDefault();
          submitPaste();
        } else if (ev.key === 'Tab' && !ev.shiftKey) {
          ev.preventDefault();
          var start = ta.selectionStart, end = ta.selectionEnd;
          ta.value = ta.value.slice(0, start) + '  ' + ta.value.slice(end);
          ta.selectionStart = ta.selectionEnd = start + 2;
          updateCharCount();
        }
      });
    }
    var visSel = $('pasteVisibility');
    if (visSel) visSel.addEventListener('change', function () { syncFormState(false); });
    var accSel = $('pasteAccess');
    if (accSel) accSel.addEventListener('change', function () { syncFormState(false); });

    // mine actions
    var mineOneLoginBtn = $('mineOneLoginBtn');
    if (mineOneLoginBtn) mineOneLoginBtn.addEventListener('click', function () { startOneLogin('/mine'); });
    var mineOneLogoutBtn = $('mineOneLogoutBtn');
    if (mineOneLogoutBtn) {
      mineOneLogoutBtn.addEventListener('click', function () {
        logoutOne();
        if (state.route && state.route.name === 'mine') loadMine();
      });
    }
    var oneList = $('mineOneList');
    if (oneList) oneList.addEventListener('click', handleMineListClick);
    var localList = $('mineLocalList');
    if (localList) localList.addEventListener('click', handleMineListClick);

    window.addEventListener('popstate', function () { route(); });

    route();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
