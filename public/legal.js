/* OpenCard Paste legal pages — language detection + KO/EN toggle */
(function () {
  'use strict';
  var LANG_KEY = 'oc_paste_lang';
  var LABELS = {
    ko: { brandSub: '코드·텍스트 공유', navNew: '새 페이스트', navExplore: '공개 페이스트', navMine: '내 페이스트', navTerms: '이용약관', navPrivacy: '개인정보처리방침', back: '← OpenCard Paste로 돌아가기' },
    en: { brandSub: 'Code & text sharing', navNew: 'New paste', navExplore: 'Explore', navMine: 'My pastes', navTerms: 'Terms of Service', navPrivacy: 'Privacy Policy', back: '← Back to OpenCard Paste' }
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

  var lang = detectLang();
  window.detectLang = detectLang;

  function apply() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-lang-block]').forEach(function (el) {
      el.classList.toggle('hidden', el.getAttribute('data-lang-block') !== lang);
    });
    document.querySelectorAll('.lang-switch button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-lang') === lang ? 'true' : 'false');
    });
    var body = document.body;
    var title = body.getAttribute('data-title-' + lang);
    if (title) document.title = title;
    document.querySelectorAll('[data-lang-label]').forEach(function (el) {
      var key = el.getAttribute('data-lang-label');
      if (LABELS[lang] && LABELS[lang][key]) el.textContent = LABELS[lang][key];
    });
  }

  document.querySelectorAll('.lang-switch button').forEach(function (b) {
    b.addEventListener('click', function () {
      var nl = b.getAttribute('data-lang');
      if (nl === lang) return;
      lang = nl;
      try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* ignore */ }
      apply();
    });
  });

  apply();
})();
