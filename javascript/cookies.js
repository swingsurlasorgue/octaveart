/*
 * Octave Art – bannière de consentement et chargement conditionnel de Google Analytics.
 *
 * Utilisation : ajouter dans chaque page, avant </body> :
 *   <script src="/cookies.js" defer></script>
 * et, dans le pied de page, un lien :
 *   <a href="#" id="manage-cookies">Gérer mes cookies</a>
 *
 * Google Analytics n'est chargé qu'après un clic sur « Accepter ».
 */
(function () {
  'use strict';

  // À REMPLACER par votre identifiant de mesure GA4 (Admin > Flux de données).
  var GA_ID = 'G-3DFLK9EW30';

  var KEY = 'oa_cookie_consent';
  var MAX_AGE_MS = 1000 * 60 * 60 * 24 * 180; // le choix est redemandé après 6 mois
  var COOKIE_LIFETIME_S = 33696000;            // cookies GA : 390 jours (< 13 mois)

  /* ---------- Mémorisation du choix ---------- */
  function readChoice() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (raw && (raw.v === 'granted' || raw.v === 'denied') && Date.now() - raw.t < MAX_AGE_MS) {
        return raw.v;
      }
    } catch (e) { /* stockage indisponible : on redemandera */ }
    return null;
  }

  function saveChoice(value) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ v: value, t: Date.now() }));
    } catch (e) { /* ignoré */ }
  }

  /* ---------- Google Analytics ---------- */
  var gaLoaded = false;

  function loadGA() {
    window['ga-disable-' + GA_ID] = false;
    if (gaLoaded || GA_ID.indexOf('XXXX') !== -1) return;
    gaLoaded = true;

    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID);
    document.head.appendChild(s);

    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    window.gtag = gtag;
    gtag('js', new Date());
    gtag('config', GA_ID, {
      cookie_expires: COOKIE_LIFETIME_S,
      cookie_flags: 'SameSite=Lax;Secure'
    });
  }

  function purgeGA() {
    // Coupe toute mesure en cours et supprime les cookies déjà déposés.
    window['ga-disable-' + GA_ID] = true;
    var hosts = [location.hostname, '.' + location.hostname, '.swingsurlasorgue.fr'];
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim();
      if (name === '_gid' || name === '_gat' || name.indexOf('_ga') === 0) {
        var base = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
        document.cookie = base;
        hosts.forEach(function (h) { document.cookie = base + '; domain=' + h; });
      }
    });
  }

  /* ---------- Bannière ---------- */
  var banner = null;

  function injectStyles() {
    var css =
      '#oa-cookie{--oa-bg:#ffffff;--oa-ink:#1a1415;--oa-mute:#5d5254;--oa-line:#ddd3d4;' +
      '--oa-acc:#832223;--oa-on:#ffffff;--oa-link:#832223}' +
      '@media (prefers-color-scheme: dark){#oa-cookie{--oa-bg:#1c1819;--oa-ink:#f1eaea;' +
      '--oa-mute:#b7aaab;--oa-line:rgba(255,255,255,.4);--oa-link:#f0a9aa}}' +
      '#oa-cookie{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;' +
      'padding:.75rem;padding-bottom:calc(.75rem + env(safe-area-inset-bottom,0px));' +
      'font:1rem/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}' +
      '#oa-cookie[hidden]{display:none}' +
      '#oa-cookie .oa-box{max-width:42rem;margin:0 auto;background:var(--oa-bg);color:var(--oa-ink);' +
      'border:1px solid var(--oa-line);border-top:4px solid var(--oa-acc);padding:1rem 1.15rem;' +
      'box-shadow:0 2px 14px rgba(0,0,0,.18)}' +
      '#oa-cookie h2{font-size:1.05rem;line-height:1.35;margin:0 0 .4rem}' +
      '#oa-cookie p{margin:0 0 .9rem;color:var(--oa-ink)}' +
      '#oa-cookie a{color:var(--oa-link);text-underline-offset:.15em}' +
      '#oa-cookie .oa-actions{display:flex;flex-wrap:wrap;gap:.6rem}' +
      '#oa-cookie button{flex:1 1 9rem;min-height:2.75rem;padding:.55rem 1rem;cursor:pointer;' +
      'font:600 1rem/1.2 inherit;background:var(--oa-acc);color:var(--oa-on);' +
      'border:2px solid var(--oa-acc);border-radius:4px}' +
      '@media (prefers-color-scheme: dark){#oa-cookie button{border-color:#ffffff}}' +
      '#oa-cookie button:hover{filter:brightness(1.12)}' +
      '#oa-cookie a:focus-visible,#oa-cookie button:focus-visible{outline:3px solid var(--oa-link);' +
      'outline-offset:3px}';
    var st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);
  }

  function buildBanner() {
    injectStyles();
    banner = document.createElement('section');
    banner.id = 'oa-cookie';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-labelledby', 'oa-cookie-title');
    banner.hidden = true;
    banner.innerHTML =
      '<div class="oa-box">' +
        '<h2 id="oa-cookie-title">Cookies et mesure d’audience</h2>' +
        '<p>Octave Art utilise Google Analytics pour mesurer la fréquentation du site. ' +
        'Ces cookies ne sont déposés que si vous les acceptez. Votre choix est modifiable à tout ' +
        'moment avec le lien « Gérer mes cookies » en bas de page. ' +
        '<a href="/politique-de-confidentialite.html#cookies">En savoir plus</a>.</p>' +
        '<div class="oa-actions">' +
          '<button type="button" data-oa="denied">Refuser</button>' +
          '<button type="button" data-oa="granted">Accepter</button>' +
        '</div>' +
      '</div>';
    banner.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-oa]') : null;
      if (!b) return;
      var value = b.getAttribute('data-oa');
      saveChoice(value);
      if (value === 'granted') { loadGA(); } else { purgeGA(); }
      banner.hidden = true;
    });
    document.body.appendChild(banner);
  }

  function showBanner(moveFocus) {
    if (!banner) buildBanner();
    banner.hidden = false;
    if (moveFocus) {
      var first = banner.querySelector('button');
      if (first) first.focus();
    }
  }

  /* ---------- Initialisation ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('#manage-cookies, [data-manage-cookies]') : null;
    if (a) {
      e.preventDefault();
      showBanner(true);
    }
  });

  function init() {
    var choice = readChoice();
    if (choice === 'granted') {
      loadGA();
    } else if (choice === 'denied') {
      purgeGA();
    } else {
      showBanner(false);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
