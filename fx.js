/* Earnly — animations et décors (sans bibliothèque externe).
 * Fonds « aurore » aux couleurs du logo, rubans de marque, titres révélés mot à mot,
 * apparitions échelonnées, compteurs, halo qui suit la souris, flux animés, bandeau défilant.
 * Respecte « réduire les animations » du système. */
(function () {
  'use strict';
  var d = document, RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $$ = function (s, r) { return [].slice.call((r || d).querySelectorAll(s)); };

  /* Dégradé partagé pour les flux SVG */
  var defs = d.createElementNS('http://www.w3.org/2000/svg', 'svg');
  defs.setAttribute('width', '0'); defs.setAttribute('height', '0'); defs.setAttribute('aria-hidden', 'true'); defs.style.position = 'absolute';
  defs.innerHTML = '<defs><linearGradient id="fxFlow" x1="0" x2="1"><stop offset="0" stop-color="#22c68a"/><stop offset="1" stop-color="#a78bfa"/></linearGradient>' +
    '<linearGradient id="fxRbG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22c68a"/><stop offset=".55" stop-color="#14b8a6"/><stop offset="1" stop-color="#6ee7b7" stop-opacity=".6"/></linearGradient>' +
    '<linearGradient id="fxRbP" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c3aed"/><stop offset=".6" stop-color="#a855f7"/><stop offset="1" stop-color="#e879f9" stop-opacity=".55"/></linearGradient></defs>';
  d.body.appendChild(defs);

  /* Barre de progression de lecture */
  if (!d.body.classList.contains('app')) {
    var pg = d.createElement('div'); pg.className = 'fx-progress'; pg.setAttribute('aria-hidden', 'true'); d.body.appendChild(pg);
    var tick = false;
    var upd = function () { var h = d.documentElement.scrollHeight - innerHeight; pg.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, scrollY / h) : 0) + ')'; tick = false; };
    addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true }); upd();
  }

  /* Aurore + grain dans les héros, en-têtes de page et sections sombres */
  $$('.hero, .page-hd, section.bg-night:not(.hero)').forEach(function (s) {
    var a = d.createElement('div'); a.className = 'fx-aurora'; a.setAttribute('aria-hidden', 'true'); a.innerHTML = '<i></i><i></i><i></i>';
    var n = d.createElement('div'); n.className = 'fx-noise'; n.setAttribute('aria-hidden', 'true');
    s.insertBefore(n, s.firstChild); s.insertBefore(a, s.firstChild);
  });

  /* Rubans inspirés du logo, derrière le visuel du héros */
  $$('.hero').forEach(function (h) {
    var r = d.createElement('div'); r.className = 'fx-ribbons'; r.setAttribute('aria-hidden', 'true');
    r.innerHTML = '<svg viewBox="0 0 520 520"><g opacity=".22"><path class="rb" fill="url(#fxRbG)" d="M150 120c-30 18-40 60-20 88l20 28 270-150c30-17 36-56 14-82-18-22-50-28-75-13Z"/>' +
      '<path class="rb rb2" fill="url(#fxRbP)" d="M150 300c-30 18-40 60-20 88l20 28 270-150c30-17 36-56 14-82-18-22-50-28-75-13Z"/></g></svg>';
    h.insertBefore(r, h.querySelector('.w'));
  });

  /* Halo de marque derrière les maquettes */
  $$('.hero-grid > .rv:last-child, .sim').forEach(function (el) { (el.classList.contains('sim') ? el.parentNode : el).classList.add('fx-glow'); });

  /* Titres révélés mot à mot */
  function splitWords(el) {
    var i = 0;
    (function walk(node) {
      [].slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType === 3) {
          var frag = d.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach(function (t) {
            if (!t) return;
            if (/^\s+$/.test(t)) { frag.appendChild(d.createTextNode(t)); return; }
            var s = d.createElement('span'); s.className = 'fxw'; s.style.setProperty('--i', i++); s.textContent = t; frag.appendChild(s);
          });
          node.replaceChild(frag, c);
        } else if (c.nodeType === 1 && c.classList.contains('gt')) { c.classList.add('fxw'); c.style.setProperty('--i', i++); }
        else if (c.nodeType === 1) walk(c);
      });
    })(el);
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    el.classList.add('fx-words');
  }
  if (!RM) {
    $$('.hero h1, .page-hd h1').forEach(splitWords);
    $$('.hero .lead, .hero .actions, .hero .hero-note, .page-hd .lead, .page-hd .sub').forEach(function (e) { e.classList.add('fx-fade'); });
    requestAnimationFrame(function () { requestAnimationFrame(function () { $$('.fx-words, .fx-fade').forEach(function (e) { e.classList.add('go'); }); }); });
  }

  /* Apparitions échelonnées des grilles */
  $$('.rv.grid, .rv.steps, .rv.fee-split, .rv.stat-def, .rv .grid.g3, .rv .grid.g4').forEach(function (g) {
    var host = g.classList.contains('rv') ? g : g.closest('.rv');
    if (!host || host.classList.contains('rv-kids')) return;
    if (host !== g) { g.classList.add('rv-kids'); new IntersectionObserver(function (es, o) { if (es[0].isIntersecting) { g.classList.add('vis'); o.disconnect(); } }).observe(g); }
    else host.classList.add('rv-kids');
    [].slice.call(g.children).forEach(function (c, i) { c.style.setProperty('--i', i); });
  });

  /* Compteurs animés */
  function countUp(el) {
    var txt = el.textContent, m = txt.match(/[\d\s  ]*\d(?:,\d+)?/); if (!m) return;
    var raw = m[0], val = parseFloat(raw.replace(/[\s  ]/g, '').replace(',', '.')), dec = (raw.split(',')[1] || '').length;
    var pre = txt.slice(0, m.index), post = txt.slice(m.index + raw.length), t0 = null, dur = 1200;
    var nf = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    function step(t) { if (!t0) t0 = t; var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = pre + nf.format(val * e) + post; if (p < 1) requestAnimationFrame(step); else el.textContent = txt; }
    requestAnimationFrame(step);
  }
  if (!RM && 'IntersectionObserver' in window) {
    var co = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { countUp(e.target); co.unobserve(e.target); } }); }, { threshold: .6 });
    $$('.fee-split .v, .stat-def .v, .band [data-count]').forEach(function (el) { co.observe(el); });
  }

  /* Halo qui suit la souris */
  $$('.aud a, a.panel, .sim, .panel.panel-p, .flow-node').forEach(function (el) {
    el.classList.add('fx-spot'); if (el.classList.contains('gr')) el.classList.add('gr');
    el.addEventListener('pointermove', function (e) { var r = el.getBoundingClientRect(); el.style.setProperty('--mx', (e.clientX - r.left) + 'px'); el.style.setProperty('--my', (e.clientY - r.top) + 'px'); });
  });

  /* Démonstration vivante dans le téléphone de l'accueil : le salaire s'accumule jour après jour */
  var E = window.Earnly, ex = d.querySelector('.hero [data-example]');
  if (E && ex && !RM) {
    var p = ex.getAttribute('data-example').split(',').map(Number), target = p[1], F = E.fmt, day = 0;
    var set = function (k, v) { $$('[data-x="' + k + '"]', ex).forEach(function (n) { n.textContent = v; }); };
    var setW = function (k, v) { $$('[data-w="' + k + '"]', ex).forEach(function (n) { n.style.width = v; }); };
    var run = function () {
      day = 1;
      var iv = setInterval(function () {
        var q = E.quote({ salary: p[0], days: day, amount: Math.min(p[3], 0) });
        set('days', day); set('earned', F.eur(q.earned)); set('available', F.eur(q.available)); setW('progress', (day / 30 * 100) + '%');
        if (day >= target) { clearInterval(iv); setTimeout(run, 6000); }
        day++;
      }, 90);
    };
    setTimeout(run, 900);
  }

  /* Bandeau défilant de principes (pages d'accueil des audiences) */
  var page = d.body.getAttribute('data-page');
  if (['accueil', 'banques', 'utilisateurs'].indexOf(page) >= 0) {
    var items = ['Frais affichés avant toute validation', 'Plafond de 40 % du salaire acquis', 'Avances financées par la banque partenaire', '5 % pour la banque · 0,5 % pour Earnly', 'Aucun abonnement ni licence pour la banque', 'Remboursement automatique à la paie', 'Aucune revente de données', 'Intégré à l’application de la banque'];
    var mq = d.createElement('div'); mq.className = 'fx-marquee'; mq.setAttribute('role', 'list'); mq.setAttribute('aria-label', 'Principes du service');
    var row = items.map(function (t) { return '<span role="listitem">' + t + '</span>'; }).join('');
    mq.innerHTML = '<div class="tr">' + row + '<div aria-hidden="true" style="display:contents">' + items.map(function (t) { return '<span>' + t + '</span>'; }).join('') + '</div></div>';
    var hero = d.querySelector('main .hero'); if (hero) hero.parentNode.insertBefore(mq, hero.nextSibling);
  }
})();

/* Mise à l'échelle des applications intégrées */
(function () {
  var els = [].slice.call(document.querySelectorAll('.app-embed'));
  if (!els.length) return;
  function fit() {
    els.forEach(function (el) {
      var w = el.clientWidth || el.parentNode.clientWidth, maxH = Math.max(560, Math.min(innerHeight - 140, 760));
      var s = Math.min(1, w / 414, maxH / 824);
      el.querySelector('.app-frame').style.setProperty('--s', s.toFixed(3));
    });
  }
  /* sur mobile, la barre d'adresse change la hauteur en défilant : on ne recalcule que si la largeur change */
  var lw = innerWidth; addEventListener('resize', function () { if (innerWidth !== lw) { lw = innerWidth; fit(); } }); fit();
})();


/* Réseau de points animé (fonds des sections sombres et des héros) */
(function () {
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (innerWidth < 760) return; /* mobile : on épargne la mémoire et la batterie */
  var hosts = [].slice.call(document.querySelectorAll('.hero, section.bg-night, .page-hd, .band'));
  hosts.forEach(function (h) {
    var c = document.createElement('canvas'); c.className = 'fx-net'; c.setAttribute('aria-hidden', 'true');
    h.insertBefore(c, h.firstChild);
    var ctx = c.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1), W = 0, H = 0, P = [], run = false, raf;
    var dark = h.classList.contains('bg-night') || h.classList.contains('band');
    var cols = h.classList.contains('band') ? ['255,255,255'] : ['34,198,138', '124,58,237', '20,184,166'];
    function size() {
      W = h.clientWidth; H = h.clientHeight; c.width = W * dpr; c.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(70, W * H / 16000)); P = [];
      for (var i = 0; i < n; i++) P.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35, r: 1 + Math.random() * 1.8, c: cols[i % cols.length] });
    }
    function frame() {
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < P.length; i++) {
        var p = P[i]; p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > W) p.vx *= -1; if (p.y < 0 || p.y > H) p.vy *= -1;
        for (var j = i + 1; j < P.length; j++) {
          var q = P[j], dx = p.x - q.x, dy = p.y - q.y, d = dx * dx + dy * dy;
          if (d < 14000) { ctx.strokeStyle = 'rgba(' + p.c + ',' + ((1 - d / 14000) * (dark ? .35 : .22)) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
        }
        ctx.fillStyle = 'rgba(' + p.c + ',' + (dark ? .8 : .55) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
      }
      if (run) raf = requestAnimationFrame(frame);
    }
    size(); var lw = innerWidth; addEventListener('resize', function () { if (innerWidth !== lw) { lw = innerWidth; size(); } });
    new IntersectionObserver(function (es) { var v = es[0].isIntersecting; if (v && !run) { run = true; frame(); } else if (!v) { run = false; cancelAnimationFrame(raf); } }).observe(h);
  });
})();

/* Transitions entre pages : animation native si disponible, sinon voile de marque */
(function () {
  var d = document, RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (d.documentElement.classList.contains('embed') || RM) return;
  d.body.classList.add('fx-enter');
  var native = 'onpagereveal' in window || (CSS && CSS.supports && CSS.supports('view-transition-name: none') && 'onpageswap' in window);
  if (native) return;
  var wipe = d.createElement('div'); wipe.className = 'fx-wipe'; wipe.setAttribute('aria-hidden', 'true'); d.body.appendChild(wipe);
  d.addEventListener('click', function (e) {
    var a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target && a.target !== '_self' || a.hasAttribute('download')) return;
    var u = new URL(a.href, location.href);
    if (u.origin !== location.origin || !/\.html$|\/$/.test(u.pathname) || (u.pathname === location.pathname && u.hash)) return;
    e.preventDefault(); wipe.classList.add('on'); setTimeout(function () { location.href = a.href; }, 320);
  });
  addEventListener('pageshow', function (e) { if (e.persisted) wipe.classList.remove('on'); });
})();
