/* Earnly — scène d'introduction des pages Banques et Utilisateurs (reprise de l'ancien site).
 * Utilisateurs : le point vert remplit le mois entre deux paies.
 * Banques : le point devient un module de plus dans l'application bancaire.
 * Puis le point vole jusqu'au titre et la page s'ouvre en cercle.
 * Jouée quand on arrive sur la page depuis un lien (ou à la première visite de la session).
 * Cliquer ou Échap pour passer. Désactivée si le système réduit les animations. */
(function () {
  'use strict';
  var d = document, root = d.documentElement, KEY = 'earnly.scene';
  var page = d.body.getAttribute('data-page');
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Mémoriser le clic vers Banques / Utilisateurs (sur toutes les pages) */
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    var m = a.getAttribute('href').match(/^(banques|utilisateurs)\.html(?:$|[?#])/);
    if (!m) return;
    var h = a.getAttribute('href');
    if (m[1] === page && h.indexOf('#') >= 0) return; /* ancre sur la même page */
    try { sessionStorage.setItem(KEY + '.go', m[1]); } catch (er) {}
  }, true);

  var V = page === 'utilisateurs' ? 's' : page === 'banques' ? 'b' : null;
  if (!V || RM || root.classList.contains('embed')) return;
  var go = null, seenFirst = false;
  try {
    go = sessionStorage.getItem(KEY + '.go'); sessionStorage.removeItem(KEY + '.go');
    seenFirst = !!sessionStorage.getItem(KEY + '.' + page); sessionStorage.setItem(KEY + '.' + page, '1');
  } catch (er) { return; }
  if (go !== page && seenFirst) return;
  if (location.hash) return; /* arrivée sur une section précise : pas d'intro */

  /* ---------- Réglages ---------- */
  var INK = '#f3f1ff', G = '#22c68a', MUT = '#a9b1cc', BOX = 'rgba(255,255,255,.12)', TRACK = 'rgba(255,255,255,.14)';
  var T1 = 1.85, FL = .6, IR = .8, T2 = T1 + FL, PI = Math.PI;
  var TX = { s: ['Votre salaire gagné', 'avant la paie.'], a: 'Dernière paie', b: 'Prochaine paie', n: ['Comptes', 'Cartes', 'Virements'], g: 'Salaire gagné' };
  var c = function (v, a, b) { a = a == null ? 0 : a; b = b == null ? 1 : b; return Math.min(b, Math.max(a, v)); };
  var L = function (a, b, u) { return a + (b - a) * u; };
  var eo = function (u) { return 1 - Math.pow(1 - c(u), 3); };
  var eio = function (u) { u = c(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
  /* ressort amorti : 0 → 1 avec dépassement */
  var sp = function (t, w, z) { w = w || 14; z = z || .55; if (t <= 0) return 0; var dd = w * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w * t) * (Math.cos(dd * t) + z * w / dd * Math.sin(dd * t)); };
  var F = function (n, w) { return (w || 700) + ' ' + n + 'px -apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Roboto,sans-serif'; };
  var x, D = 1, W = 0, H = 0, k = 1;
  var rr = function (X, Y, w, h, r) { x.beginPath(); r = Math.max(0, Math.min(r, w / 2, h / 2)); if (x.roundRect) x.roundRect(X, Y, w, h, r); else x.rect(X, Y, w, h); x.fill(); };
  var dot = function (X, Y, r) { x.fillStyle = G; x.shadowColor = 'rgba(34,198,138,.7)'; x.shadowBlur = 24; x.beginPath(); x.arc(X, Y, Math.max(r, 0), 0, PI * 2); x.fill(); x.shadowBlur = 0; };
  var grad = function (x0, y0, x1, y1) { var g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, '#22c68a'); g.addColorStop(.5, '#14b8a6'); g.addColorStop(1, '#7c3aed'); return g; };

  /* ---------- Scènes (centre = 0,0) : renvoient la position du point [x, y, r] ---------- */
  var SC = {
    s: function (t, a) {
      var w = 640, X = -w / 2, Y = 70, p = sp(t - .35, 9, .6), u = .4 * p, T = TX.s;
      x.font = F(100, 800);
      var fs = Math.min(84, 100 * 700 / Math.max.apply(null, T.map(function (z) { return x.measureText(z).width; })));
      x.textAlign = 'center'; x.fillStyle = INK;
      T.forEach(function (z, i) { var e = sp(t - .2 - i * .12, 13, .7); x.globalAlpha = a * c(e * 1.5); x.font = F(fs, 800); x.fillText(z, 0, -100 + i * fs * 1.12 + 26 * (1 - e)); });
      x.globalAlpha = a * eo((t - .1) / .3); x.fillStyle = TRACK; rr(X, Y - 9, w, 18, 9); x.fillStyle = grad(X, 0, X + w, 0); rr(X, Y - 9, Math.max(0, w * u), 18, 9);
      x.globalAlpha = a * eo((t - .5) / .3); x.fillStyle = MUT; x.font = F(28, 600); x.textAlign = 'left'; x.fillText(TX.a, X, Y + 62); x.textAlign = 'right'; x.fillText(TX.b, -X, Y + 62);
      x.globalAlpha = 1;
      return [X + w * u, Y, 26 * sp(t - .05, 16, .55)];
    },
    b: function (t, a) {
      var N = TX.n, s = 130, g = 26, X = function (i) { return -(4 * s + 3 * g) / 2 + i * (s + g); }, Y = -s / 2 - 10;
      x.textAlign = 'center';
      for (var i = 0; i < 4; i++) {
        var e = sp(t - .05 - i * .09, 13, .7); if (e <= 0) continue;
        x.globalAlpha = a * c(e * 1.5); var oy = 30 * (1 - e);
        if (i < 3) { x.fillStyle = BOX; rr(X(i), Y + oy, s, s, 30); x.fillStyle = MUT; x.font = F(24, 600); x.fillText(N[i], X(i) + s / 2, Y + s + 44 + oy); }
        else { x.setLineDash([10, 9]); x.lineWidth = 3; x.strokeStyle = 'rgba(196,181,253,.55)'; x.beginPath(); if (x.roundRect) x.roundRect(X(3), Y + oy, s, s, 30); else x.rect(X(3), Y + oy, s, s); x.stroke(); x.setLineDash([]); }
      }
      var cx = X(3) + s / 2, cy = Y + s / 2, d0 = sp(t - .5, 11, .5), g2 = sp(t - .95, 12, .6), z = L(52, s, g2);
      if (g2 > 0) { x.globalAlpha = a * c(g2 * 3); x.fillStyle = grad(cx - z / 2, cy - z / 2, cx + z / 2, cy + z / 2); rr(cx - z / 2, cy - z / 2, z, z, 30); }
      x.globalAlpha = a * eo((t - 1.1) / .25); x.fillStyle = INK; x.font = F(24, 700); x.fillText(TX.g, cx, Y + s + 44); x.globalAlpha = 1;
      return [cx, L(-250, cy, d0), 24 * sp(t - .05, 16, .55)];
    }
  };

  /* ---------- Lecture ---------- */
  var h1 = d.querySelector('.hero h1'); if (!h1) return;
  root.classList.add('scene-on');
  var ov = root.style.overflow, el = d.createElement('div'), cv = d.createElement('canvas'), sk = d.createElement('button');
  el.className = 'scene'; el.setAttribute('aria-hidden', 'true');
  sk.type = 'button'; sk.className = 'scene-skip'; sk.textContent = 'Passer';
  el.appendChild(cv); el.appendChild(sk); d.body.appendChild(el); root.style.overflow = 'hidden';
  x = cv.getContext('2d');
  var tg = null, rv = 0, done = 0, ski = 0, raf, t0 = 0, cur = 0;
  var reveal = function () { if (rv) return; rv = 1; root.classList.remove('scene-on'); };
  var fit = function () { D = Math.min(window.devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = Math.round(W * D); cv.height = Math.round(H * D); k = Math.min(W / 760, H / 520, 1.35); };
  var target = function () {
    var r = h1.getBoundingClientRect(), lh = parseFloat(getComputedStyle(h1).lineHeight) || r.height / 2;
    return { x: r.left - 2, y: r.top + lh / 2 };
  };
  var bg = function () {
    var g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#160c3d'); g.addColorStop(.55, '#0d1730'); g.addColorStop(1, '#07302b');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    var r1 = x.createRadialGradient(W * .9, 0, 0, W * .9, 0, Math.max(W, H) * .7); r1.addColorStop(0, 'rgba(124,58,237,.5)'); r1.addColorStop(1, 'rgba(124,58,237,0)'); x.fillStyle = r1; x.fillRect(0, 0, W, H);
    var r2 = x.createRadialGradient(0, H, 0, 0, H, Math.max(W, H) * .6); r2.addColorStop(0, 'rgba(34,198,138,.35)'); r2.addColorStop(1, 'rgba(34,198,138,0)'); x.fillStyle = r2; x.fillRect(0, 0, W, H);
  };
  var seek = function (t) {
    cur = t; x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, W, H); x.globalAlpha = 1; bg();
    x.save(); x.translate(W / 2, H / 2); x.scale(k, k); var p = SC[V](Math.min(t, T1), Math.max(0, 1 - eio((t - T1) / .3))); x.restore(); x.globalAlpha = 1;
    var px = W / 2 + p[0] * k, py = H / 2 + p[1] * k, pr = p[2] * k;
    if (t < T1) { dot(px, py, pr); return; }
    tg = tg || target();
    var lx = tg.x, ly = tg.y, u = eio((t - T1) / FL), b = t > T2 ? Math.exp(-(t - T2) * 9) * Math.cos((t - T2) * 26) * .35 : 0;
    if (t >= T2) {
      reveal();
      var ir = eio((t - T2) / IR) * (Math.hypot(Math.max(lx, W - lx), Math.max(ly, H - ly)) + 40);
      x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(lx, ly, ir, 0, PI * 2); x.fill(); x.globalCompositeOperation = 'source-over';
      x.globalAlpha = 1 - c((t - T2) / .55); x.strokeStyle = G; x.lineWidth = 10; x.beginPath(); x.arc(lx, ly, ir, 0, PI * 2); x.stroke(); x.globalAlpha = 1;
    }
    dot(L(px, lx, u), L(py, ly, u) - Math.min(H * .22, 170) * Math.sin(PI * u), L(pr, 10, u) * (1 + b) * (t > T2 ? 1 - c((t - T2 - .1) / .2) : 1));
  };
  var fin = function () { if (done) return; done = 1; cancelAnimationFrame(raf); el.remove(); root.style.overflow = ov; removeEventListener('resize', onr); removeEventListener('keydown', onk); reveal(); };
  var skip = function () { if (done || ski) return; ski = 1; cancelAnimationFrame(raf); reveal(); el.style.transition = 'opacity .3s'; el.style.opacity = 0; setTimeout(fin, 320); };
  var onr = function () { tg = null; fit(); seek(cur); }, onk = function (e) { if (e.key === 'Escape') skip(); };
  el.addEventListener('click', skip); addEventListener('resize', onr); addEventListener('keydown', onk);
  setTimeout(function () { if (!done) fin(); }, 6000); /* filet de sécurité (onglet en arrière-plan) */
  var loop = function (n) { try { var t = (n - t0) / 1000; if (t >= T2 + IR + .05) return fin(); seek(t); raf = requestAnimationFrame(loop); } catch (e) { fin(); } };
  try { fit(); seek(0); } catch (e) { fin(); return; }
  raf = requestAnimationFrame(function (n) { t0 = n; loop(n); });
})();
