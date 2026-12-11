/* Earnly — comportements communs : navigation, apparitions, modales, notifications, formulaires. */
(function () {
  'use strict';
  var d = document;
  d.documentElement.classList.remove('no-js');

  /* ---------- Navigation ---------- */
  var nav = d.querySelector('.nav');
  var burger = d.querySelector('.burger');
  var mnav = d.getElementById('mnav');
  function onScroll() { if (nav) nav.classList.toggle('scrolled', window.scrollY > 4); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  function setMenu(open) {
    if (!burger || !mnav) return;
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
    if (open && nav) mnav.style.top = Math.max(0, nav.getBoundingClientRect().bottom) + 'px';
    mnav.classList.toggle('open', open);
    mnav.toggleAttribute('inert', !open);
    d.body.classList.toggle('nav-open', open);
  }
  if (burger && mnav) {
    mnav.setAttribute('inert', '');
    burger.addEventListener('click', function () { setMenu(burger.getAttribute('aria-expanded') !== 'true'); });
    mnav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && mnav.classList.contains('open')) { setMenu(false); burger.focus(); } });
    window.addEventListener('resize', function () { if (window.innerWidth > 1060) setMenu(false); });
  }

  /* ---------- Apparition discrète au défilement ---------- */
  var rv = d.querySelectorAll('.rv');
  if ('IntersectionObserver' in window && rv.length) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('vis'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    rv.forEach(function (el) { io.observe(el); });
  } else rv.forEach(function (el) { el.classList.add('vis'); });

  /* ---------- Notifications ---------- */
  var toastEl, toastT;
  window.eaToast = function (msg) {
    if (!toastEl) { toastEl = d.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); d.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('show'); }, 3200);
  };

  /* ---------- Modales accessibles ---------- */
  var lastFocus = null;
  window.eaModal = {
    open: function (id) {
      var m = d.getElementById(id); if (!m) return;
      lastFocus = d.activeElement; m.classList.add('open'); m.setAttribute('aria-hidden', 'false');
      var f = m.querySelector('[autofocus],button,input,select,textarea,a[href]'); if (f) f.focus();
    },
    close: function (id) {
      var m = id ? d.getElementById(id) : d.querySelector('.modal.open'); if (!m) return;
      m.classList.remove('open'); m.setAttribute('aria-hidden', 'true');
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
  };
  d.addEventListener('click', function (e) {
    var o = e.target.closest('[data-open]'); if (o) { e.preventDefault(); window.eaModal.open(o.getAttribute('data-open')); return; }
    var c = e.target.closest('[data-close]'); if (c) { e.preventDefault(); window.eaModal.close(); return; }
    if (e.target.classList && e.target.classList.contains('modal')) window.eaModal.close();
  });
  d.addEventListener('keydown', function (e) {
    var m = d.querySelector('.modal.open'); if (!m) return;
    if (e.key === 'Escape') { window.eaModal.close(); return; }
    if (e.key === 'Tab') { // piège de focus
      var f = [].slice.call(m.querySelectorAll('button,input,select,textarea,a[href],[tabindex]:not([tabindex="-1"])')).filter(function (x) { return !x.disabled && x.offsetParent !== null; });
      if (!f.length) return; var a = f[0], z = f[f.length - 1];
      if (e.shiftKey && d.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && d.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });

  /* ---------- Formulaires de contact ----------
     Transmission réelle via le relais FormSubmit (adresse du porteur de projet, non affichée).
     Aucun succès n'est affiché si le relais ne confirme pas la réception. */
  var RELAY = 'https://formsubmit.co/ajax/';
  var TO = atob('VHl0aWFkLmxlZmVidnJlQGdtYWlsLmNvbQ==');
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function setErr(field, msg) {
    var wrap = field.closest('.field') || field.closest('.check') || field.parentNode;
    var e = wrap && wrap.querySelector('.err');
    field.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (e) e.textContent = msg || '';
  }
  function validate(form) {
    var ok = true, first = null;
    form.querySelectorAll('[required]').forEach(function (f) {
      var v = f.type === 'checkbox' ? f.checked : String(f.value || '').trim();
      var msg = '';
      if (!v) msg = f.type === 'checkbox' ? 'Votre accord est nécessaire pour traiter la demande.' : 'Ce champ est obligatoire.';
      else if (f.type === 'email' && !EMAIL_RE.test(f.value.trim())) msg = 'Adresse e-mail invalide.';
      setErr(f, msg); if (msg) { ok = false; first = first || f; }
    });
    if (first) first.focus();
    return ok;
  }
  d.querySelectorAll('form[data-contact]').forEach(function (form) {
    var msg = form.querySelector('.form-msg');
    var btn = form.querySelector('button[type=submit]');
    form.addEventListener('input', function (e) { if (e.target.getAttribute('aria-invalid') === 'true') setErr(e.target, ''); });
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      msg.className = 'form-msg'; msg.innerHTML = '';
      if (!validate(form)) return;
      if (form.querySelector('.hp input') && form.querySelector('.hp input').value) return; // robot
      var data = { _subject: '[Earnly · ' + (form.getAttribute('data-contact') || 'Contact') + '] ', _captcha: 'false', _template: 'table' };
      var lines = [];
      form.querySelectorAll('input,select,textarea').forEach(function (f) {
        if (!f.name || f.name.charAt(0) === '_' || f.closest('.hp')) return;
        var v = f.type === 'checkbox' ? (f.checked ? 'oui' : 'non') : String(f.value).trim();
        data[f.name] = v; lines.push(f.name + ' : ' + v);
      });
      data._subject += (data['Sujet'] || data['Établissement'] || 'Nouveau message');
      if (data['E-mail']) data._replyto = data['E-mail'];
      btn.disabled = true; var label = btn.textContent; btn.textContent = 'Envoi en cours…';
      var sent = false, reason = '';
      try {
        var ac = new AbortController(); var t = setTimeout(function () { ac.abort(); }, 10000);
        var r = await fetch(RELAY + TO, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data), signal: ac.signal });
        clearTimeout(t);
        var j = await r.json().catch(function () { return {}; });
        sent = r.ok && (j.success === true || j.success === 'true');
        if (!sent) reason = j.message || '';
      } catch (err) { reason = 'network'; }
      btn.disabled = false; btn.textContent = label;
      if (sent) {
        msg.className = 'form-msg ok show';
        msg.textContent = 'Votre message a bien été transmis. Une réponse vous sera adressée à l’adresse indiquée.';
        form.reset();
      } else {
        var href = 'mailto:' + TO + '?subject=' + encodeURIComponent(data._subject) + '&body=' + encodeURIComponent(lines.join('\n'));
        msg.className = 'form-msg ko show';
        msg.innerHTML = 'Le message n’a pas pu être transmis automatiquement' + (reason === 'network' ? ' (connexion indisponible)' : '') + '. Aucune donnée n’a été enregistrée. <a href="' + href + '">Ouvrir votre messagerie avec le message pré-rempli</a> pour l’envoyer vous-même.';
      }
      msg.focus && msg.setAttribute('tabindex', '-1'); msg.focus && msg.focus();
    });
  });

  /* ---------- Année du pied de page ---------- */
  d.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* ---------- Service worker (hors fichier local) ---------- */
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    var base = (d.querySelector('meta[name="ea-base"]') || {}).content || './';
    navigator.serviceWorker.register(base + 'sw.js').catch(function () {});
  }
})();
