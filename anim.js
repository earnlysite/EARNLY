/* Earnly — animations complémentaires (s'ajoute à fx.js).
 * Intro logo, titres de section mot à mot, histoire épinglée, navigation qui rétrécit,
 * pastille de profil qui glisse, parallaxe de l'aurore, inclinaison 3D, barres, carrousel mobile.
 * Tout est désactivé si le système demande de réduire les animations. */
(function () {
  'use strict';
  var d = document, html = d.documentElement;
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EMBED = html.classList.contains('embed');
  var $$ = function (s, r) { return [].slice.call((r || d).querySelectorAll(s)); };
  var raf = function (f) { var t = false; return function () { if (!t) { t = true; requestAnimationFrame(function () { t = false; f(); }); } }; };
  var io = function (els, cb, opt) {
    if (!('IntersectionObserver' in window)) { els.forEach(cb); return; }
    var o = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting || e.boundingClientRect.bottom < 0) { cb(e.target); o.unobserve(e.target); } }); }, opt || { threshold: .25, rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (el) { o.observe(el); });
  };
  if (EMBED) return;

  /* ---------- Intro logo (accueil, une fois par session) ---------- */
  (function intro() {
    if (RM || d.body.getAttribute('data-page') !== 'accueil' || !d.body.animate) return;
    try { if (sessionStorage.getItem('earnly.intro')) return; sessionStorage.setItem('earnly.intro', '1'); } catch (e) { return; }
    var navLogo = d.querySelector('.nav .brand img'); if (!navLogo) return;
    var ov = d.createElement('div'); ov.className = 'an-intro'; ov.setAttribute('aria-hidden', 'true');
    ov.innerHTML = '<div class="lg"><img src="' + navLogo.getAttribute('src') + '" alt=""><span class="tag">Le salaire déjà gagné, accessible</span></div><button class="skip-i" type="button">Passer</button>';
    d.body.appendChild(ov); html.style.overflow = 'hidden';
    var img = ov.querySelector('img'), tag = ov.querySelector('.tag'), done = false;
    var end = function () {
      if (done) return; done = true; html.style.overflow = '';
      ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, fill: 'forwards' }).onfinish = function () { ov.remove(); };
    };
    ov.querySelector('.skip-i').addEventListener('click', end);
    setTimeout(function () { if (ov.isConnected) { done = true; html.style.overflow = ''; ov.remove(); } }, 3400); /* filet de sécurité (onglet en arrière-plan) */
    img.animate([{ transform: 'rotateY(-80deg) scale(.6)', opacity: 0, filter: 'blur(8px)' }, { transform: 'rotateY(12deg) scale(1.04)', opacity: 1, filter: 'blur(0)', offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 900, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' });
    tag.animate([{ opacity: 0, filter: 'blur(6px)', transform: 'translateY(8px)' }, { opacity: 1, filter: 'blur(0)', transform: 'none' }], { duration: 600, delay: 550, easing: 'ease-out', fill: 'both' });
    var mark = d.createElement('i'); mark.style.cssText = 'position:absolute;inset:0;z-index:-1;border-radius:4px;background:linear-gradient(120deg,#22c68a,#7c3aed);opacity:.25;transform-origin:0 50%'; tag.appendChild(mark);
    mark.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 650, delay: 800, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'both' });
    setTimeout(function () {
      if (done) return;
      var a = img.getBoundingClientRect(), b = navLogo.getBoundingClientRect();
      var sx = b.width / a.width, dx = (b.left + b.width / 2) - (a.left + a.width / 2), dy = (b.top + b.height / 2) - (a.top + a.height / 2);
      tag.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' });
      ov.querySelector('.skip-i').style.display = 'none';
      ov.animate([{ clipPath: 'circle(150% at 50% 50%)' }, { clipPath: 'circle(0% at ' + (b.left + b.width / 2) + 'px ' + (b.top + b.height / 2) + 'px)' }], { duration: 750, delay: 120, easing: 'cubic-bezier(.7,0,.3,1)', fill: 'forwards' });
      img.animate([{ transform: 'none' }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ')' }], { duration: 700, easing: 'cubic-bezier(.7,0,.3,1)', fill: 'forwards' }).onfinish = function () {
        done = true; html.style.overflow = ''; ov.remove();
        navLogo.animate([{ transform: 'scale(1.15)' }, { transform: 'none' }], { duration: 400, easing: 'ease-out' });
      };
    }, 1700);
  })();

  /* ---------- Navigation qui rétrécit au défilement ---------- */
  var nav = d.querySelector('.nav');
  if (nav) { var ns = raf(function () { nav.classList.toggle('an-sm', scrollY > 60); }); addEventListener('scroll', ns, { passive: true }); ns(); }

  /* ---------- Pastille Banques / Utilisateurs qui glisse ---------- */
  var aud = d.querySelector('.nav-aud');
  if (aud) {
    var links = $$('a', aud), ind = d.createElement('span'), cur = aud.querySelector('[aria-current=page]');
    ind.className = 'an-ind'; ind.setAttribute('aria-hidden', 'true'); aud.insertBefore(ind, aud.firstChild); aud.classList.add('has-ind');
    var place = function (a) {
      links.forEach(function (l) { l.classList.toggle('on', l === a); });
      if (!a) { ind.style.opacity = '0'; return; }
      ind.className = 'an-ind ' + (a.classList.contains('pu') ? 'pu' : 'gr');
      ind.style.width = a.offsetWidth + 'px'; ind.style.transform = 'translateX(' + a.offsetLeft + 'px)'; ind.style.opacity = '1';
    };
    links.forEach(function (a) { a.addEventListener('mouseenter', function () { place(a); }); a.addEventListener('focus', function () { place(a); }); });
    aud.addEventListener('mouseleave', function () { place(cur); });
    requestAnimationFrame(function () { place(cur); });
    addEventListener('resize', function () { place(cur); });
  }

  /* ---------- Titres de section mot par mot ---------- */
  function split(el) {
    var i = 0;
    (function walk(n) {
      [].slice.call(n.childNodes).forEach(function (c) {
        if (c.nodeType === 3) {
          var f = d.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach(function (t) {
            if (!t) return;
            if (/^\s+$/.test(t)) { f.appendChild(d.createTextNode(t)); return; }
            var s = d.createElement('span'); s.className = 'fxw'; s.style.setProperty('--i', i++); s.textContent = t; f.appendChild(s);
          });
          n.replaceChild(f, c);
        } else if (c.nodeType === 1 && c.classList.contains('gt')) { c.classList.add('fxw'); c.style.setProperty('--i', i++); }
        else if (c.nodeType === 1) walk(c);
      });
    })(el);
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    el.classList.add('an-words');
  }
  if (!RM) {
    var heads = $$('main .d2').filter(function (h) { return !h.closest('.hero, .page-hd, .fx-words'); });
    heads.forEach(split);
    io(heads, function (h) { h.classList.add('go'); }, { threshold: .3 });
  }

  /* ---------- Histoire épinglée : les étapes s'empilent au défilement ---------- */
  $$('[data-story]').forEach(function (sec) {
    var ol = sec.querySelector('.steps'); if (!ol) return;
    sec.classList.add('story');
    var cards = $$(':scope > li', ol);
    cards.forEach(function (c, i) { c.style.setProperty('--i', i); });
    var bar = d.createElement('div'); bar.className = 'an-bar'; bar.setAttribute('aria-hidden', 'true'); bar.innerHTML = '<i></i>'; ol.parentNode.insertBefore(bar, ol);
    var upd = raf(function () {
      if (innerWidth <= 900) { cards.forEach(function (c) { c.classList.add('on'); c.style.removeProperty('--cover'); }); return; }
      var r = ol.getBoundingClientRect(), vh = innerHeight;
      var p = Math.min(1, Math.max(0, (vh * .55 - r.top) / Math.max(1, r.height - vh * .35)));
      bar.style.setProperty('--p', p.toFixed(3));
      var active = 0;
      cards.forEach(function (c, i) {
        var cr = c.getBoundingClientRect();
        if (cr.top < vh * .6) active = i;
        var nx = cards[i + 1];
        var cover = 0;
        if (nx) { var nr = nx.getBoundingClientRect(); cover = Math.min(1, Math.max(0, (cr.bottom - nr.top) / cr.height)); }
        c.style.setProperty('--cover', RM ? 0 : cover.toFixed(3));
      });
      cards.forEach(function (c, i) { c.classList.toggle('on', i <= active); });
    });
    addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd();
  });

  if (RM) return;

  /* ---------- Parallaxe de l'aurore + inclinaison 3D du téléphone ---------- */
  $$('.hero').forEach(function (h) {
    var tilt = h.querySelector('.app-embed .app-frame');
    h.addEventListener('pointermove', function (e) {
      var r = h.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      h.style.setProperty('--px', x.toFixed(3)); h.style.setProperty('--py', y.toFixed(3));
      if (tilt) tilt.style.transform = 'perspective(1200px) scale(var(--s,1)) rotateY(' + (x * 8).toFixed(2) + 'deg) rotateX(' + (-y * 6).toFixed(2) + 'deg)';
    });
    h.addEventListener('pointerleave', function () {
      h.style.setProperty('--px', 0); h.style.setProperty('--py', 0);
      if (tilt) tilt.style.transform = '';
    });
  });

  /* ---------- Barres qui se remplissent à l'apparition ---------- */
  var bars = $$('.bar').map(function (b) { return b.parentNode; }).filter(function (p, i, a) { return a.indexOf(p) === i && !p.closest('.app, .app-embed'); });
  bars.forEach(function (b) { b.classList.add('an-bars'); });
  io(bars, function (b) { b.classList.add('vis'); });

  /* ---------- Courbes des graphiques qui se tracent ---------- */
  $$('main svg path[stroke]:not([fill]), main svg polyline').forEach(function (p) {
    if (p.closest('.fx-ribbons, .flow-link, .btn, .app-embed, .icon, .ic')) return;
    var svg = p.ownerSVGElement; if (!svg || svg.getBoundingClientRect().width < 120) return;
    p.setAttribute('pathLength', '1'); p.classList.add('an-line');
    io([svg], function (s) { s.classList.add('an-draw'); });
  });

  /* ---------- Carrousel mobile pour les grilles de cartes ---------- */
  $$('main .grid.g3, main .grid.g4').forEach(function (g) {
    if (g.children.length < 3 || g.closest('.foot, form')) return;
    g.classList.add('an-car');
    var cb = d.createElement('div'); cb.className = 'an-cbar'; cb.setAttribute('aria-hidden', 'true'); cb.innerHTML = '<i></i>';
    g.parentNode.insertBefore(cb, g.nextSibling);
    var u = raf(function () { var m = g.scrollWidth - g.clientWidth; cb.style.setProperty('--p', m > 0 ? (.2 + .8 * g.scrollLeft / m).toFixed(3) : 1); });
    g.addEventListener('scroll', u, { passive: true }); u();
  });
})();
