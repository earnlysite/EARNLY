/* Earnly — application client de démonstration (5 écrans).
 * Calculs : Earnly.quote() (core.js). Stockage : navigateur uniquement, données fictives.
 * Paramètres d'URL : ?embed=1 (affichage seul, pour intégration dans une page) · &tab=calendar|request|history|settings
 */
(function () {
  'use strict';
  var E = window.Earnly; if (!E) return;
  var F = E.fmt, $ = function (id) { return document.getElementById(id); };
  var $$ = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var KEY = 'earnly.client.v3', DAYMS = 864e5, BASE_BALANCE = 1250;
  var params = new URLSearchParams(location.search);

  function seed() {
    var now = Date.now(), day = new Date().getDate();
    var mk = function (amt, back) { var f = E.fees(amt); return { id: 'AV-' + (9000 + Math.floor(Math.random() * 999)), created: now - back * DAYMS, amount: amt, fee: f.total, feeBank: f.bank, feeEarnly: f.earnly, net: amt, repay: E.round2(amt + f.total), status: 'repaid', repaidAt: now - (back - 14) * DAYMS }; };
    return { name: 'Camille', salary: 2400, days: Math.min(30, Math.max(6, (day + 3) % 30 || 30)), cycle: 0, notif: false, history: [mk(150, 64), mk(80, 33)] };
  }
  var S;
  try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { S = null; }
  if (!S || !Array.isArray(S.history)) S = seed();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  var amount = 100, screen = 'home', hf = 'all', peek = null, fresh = null, drawn = false;
  function pending() { return S.history.filter(function (h) { return h.status === 'pending'; }); }
  function already() { return E.round2(pending().reduce(function (s, h) { return s + h.amount; }, 0)); }
  function q(a, days) { return E.quote({ salary: S.salary, days: days == null ? S.days : days, alreadyAdvanced: already(), amount: a == null ? amount : a }); }
  function payDate() { return new Date(Date.now() + (30 - S.days) * DAYMS); }
  function fdate(t, long) { return new Date(t).toLocaleDateString('fr-FR', long ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short', year: 'numeric' }); }
  function balance() { return E.round2(BASE_BALANCE + pending().reduce(function (s, h) { return s + h.net; }, 0)); }

  /* Compteur animé pour les grands montants */
  var animIds = {};
  function tween(el, to, fmt) {
    if (!el) return;
    var from = +el.getAttribute('data-v') || 0; el.setAttribute('data-v', to);
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches || from === to) { el.textContent = fmt(to); return; }
    var t0 = null, id = el.id; cancelAnimationFrame(animIds[id]);
    (function step(t) { if (!t0) t0 = t; var p = Math.min(1, (t - t0) / 600), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(from + (to - from) * e); if (p < 1) animIds[id] = requestAnimationFrame(step); })(performance.now());
  }

  /* ---------- Navigation ---------- */
  function go(s) {
    if (!$('scr-' + s)) s = 'home';
    if (s === 'calendar' && screen !== 'calendar') drawn = false;
    screen = s;
    $$('.scr').forEach(function (x) { x.classList.toggle('on', x.id === 'scr-' + s); });
    $$('.ea-tabs [data-go]').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-go') === s)); });
    $$('.ea-legend [data-go]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-go') === s); });
    document.querySelector('.app-body').scrollTop = 0;
    render();
  }
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-go]'); if (b && !b.disabled) go(b.getAttribute('data-go')); });

  /* ---------- Accueil ---------- */
  function renderHome() {
    var r = q(0);
    $('hHello').textContent = 'Bonjour ' + (S.name || '');
    $('hAv').textContent = (S.name || 'C').charAt(0).toUpperCase();
    tween($('hBal'), balance(), function (v) { return F.eur(v); });
    tween($('hEarned'), r.earned, function (v) { return F.eur(v, 0); });
    $('hSalary').textContent = F.eur(r.salary, 0);
    $('hProg').style.width = (r.days / 30 * 100) + '%';
    $('hCap').style.width = (r.days / 30 * 40) + '%';
    $('hDays').textContent = r.days;
    tween($('hAvail'), r.available, function (v) { return F.eur(v, 0); });
    $('hAlready').textContent = F.eur(r.alreadyAdvanced, 0) + ' déjà avancés ce cycle';
    var cta = $('hCta'); cta.disabled = r.available < 1;
    cta.innerHTML = r.available < 1 ? (r.days === 0 ? 'Aucun salaire acquis pour le moment' : 'Plafond atteint pour ce cycle') : 'Demander un versement <span aria-hidden="true">→</span>';
    var P = pending(), tot = P.reduce(function (s, h) { return s + h.repay; }, 0);
    $('hNext').innerHTML = '<span class="ea-k">Prochain prélèvement</span>' + (P.length
      ? '<div class="arow"><span>' + P.length + ' avance' + (P.length > 1 ? 's' : '') + ' en cours</span><b>' + F.eur(tot) + '</b></div><div class="arow"><span>Date prévue</span><b>' + fdate(payDate(), true) + '</b></div><div class="arow"><span>Salaire restant après prélèvement</span><b>' + F.eur(S.salary - tot) + '</b></div>'
      : '<p class="ea-sub" style="margin-top:6px">Aucune avance en cours : votre salaire vous sera versé en totalité.</p>');
  }

  /* ---------- Calendrier ---------- */
  function renderCalendar() {
    var r = q(0), daily = S.salary / 30;
    var pd = peek || r.days, pq = q(0, pd), isToday = pd === r.days;
    $('cPct').textContent = Math.round(pd / 30 * 100) + ' %';
    tween($('cEarned'), pq.earned, function (v) { return F.eur(v, 0); });
    $('cOf').innerHTML = 'acquis sur ' + F.eur(S.salary, 0) + ' · <b style="color:#6ee7b7">' + F.eur(pq.available, 0) + ' accessibles</b>';
    $('cProg').style.width = (pd / 30 * 100) + '%';
    $('cDay').textContent = 'Jour ' + pd;
    $('cHint').innerHTML = isToday ? 'touchez un jour' : '<button type="button" id="cToday" style="all:unset;cursor:pointer;color:#0f9d6a;font-weight:700">← aujourd’hui</button>';
    $('cRate').textContent = '+' + F.eur(daily) + ' / jour';
    // courbe cumulée + plafond
    var W = 300, H = 130, px = function (d) { return 8 + d / 30 * (W - 16); }, py = function (v) { return H - 14 - v / S.salary * (H - 28); };
    var line = '', cap = '';
    for (var d = 0; d <= 30; d++) { line += (d ? 'L' : 'M') + px(d).toFixed(1) + ' ' + py(daily * d).toFixed(1); cap += (d ? 'L' : 'M') + px(d).toFixed(1) + ' ' + py(daily * d * 0.4).toFixed(1); }
    var done = 'M' + px(0) + ' ' + py(0); for (d = 1; d <= pd; d++) done += 'L' + px(d).toFixed(1) + ' ' + py(daily * d).toFixed(1);
    var area = done + 'L' + px(pd).toFixed(1) + ' ' + py(0) + 'Z';
    $('cChart').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" aria-hidden="true"><defs><linearGradient id="eaA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22c68a" stop-opacity=".35"/><stop offset="1" stop-color="#22c68a" stop-opacity="0"/></linearGradient></defs>' +
      '<line x1="8" x2="' + (W - 8) + '" y1="' + (H - 14) + '" y2="' + (H - 14) + '" stroke="#e6e9ef"/>' +
      '<path d="' + line + '" fill="none" stroke="#cbd5e1" stroke-dasharray="3 4"/>' +
      '<path d="' + area + '" fill="url(#eaA)"/><path class="' + (drawn ? '' : 'ea-draw') + '" d="' + done + '" fill="none" stroke="#22c68a" stroke-width="2.5" stroke-linecap="round"/>' +
      '<path d="' + cap + '" fill="none" stroke="#7c3aed" stroke-width="1.5" stroke-dasharray="5 4"/>' +
      '<circle cx="' + px(pd) + '" cy="' + py(pq.earned) + '" r="5" fill="#0f172a" stroke="#22c68a" stroke-width="2.5"/>' +
      '<text x="' + Math.min(W - 96, px(pd) + 8) + '" y="' + (py(pq.earned) - 8) + '" font-size="10" fill="#0f172a" font-weight="600">Jour ' + pd + ' · ' + F.eur(pq.earned, 0) + '</text></svg>';
    drawn = true;
    $('cChart').setAttribute('aria-label', 'Salaire acquis : ' + F.eur(pq.earned) + ' au jour ' + pd);
    var g = '';
    for (d = 1; d <= 30; d++) g += '<button type="button" role="gridcell" class="' + (d < pd ? 'past' : d === pd ? 'pick' : '') + (d === r.days ? ' today' : '') + '" data-day="' + d + '" aria-pressed="' + (d === pd) + '" aria-label="Jour ' + d + (d === r.days ? ' (aujourd’hui)' : '') + '">' + d + '</button>';
    $('cGrid').innerHTML = g;
    $('cPeek').innerHTML = '<div class="arow"><span>Au jour ' + pd + (pd === r.days ? ' (aujourd’hui)' : '') + '</span><b>' + F.eur(pq.earned) + ' acquis</b></div><div class="arow"><span>Accessible ce jour-là</span><b class="gr">' + F.eur(pq.available) + '</b></div>';
  }
  $('cGrid').addEventListener('click', function (e) { var b = e.target.closest('[data-day]'); if (!b) return; var n = +b.getAttribute('data-day'); peek = n === q(0).days ? null : n; renderCalendar(); });
  $('cHint').addEventListener('click', function (e) { if (e.target.id === 'cToday') { peek = null; renderCalendar(); } });

  /* ---------- Versement ---------- */
  var rAmt = $('rAmt'), rOk = $('rOk'), rGo = $('rGo');
  function parseAmt(v) { var n = Number(String(v).replace(/\s| /g, '').replace(',', '.')); return isFinite(n) ? n : NaN; }
  function renderRequest(src) {
    var r = q();
    $('rAvail').textContent = F.eur(r.available, 0);
    $('rAvailSub').textContent = 'Salaire acquis ' + F.eur(r.earned, 0) + ' · plafond 40 %' + (r.alreadyAdvanced ? ' · ' + F.eur(r.alreadyAdvanced, 0) + ' déjà avancés' : '');
    if (src !== rAmt) rAmt.value = String(amount).replace('.', ',');
    $('rReq').textContent = F.eur(r.requested); $('rFee').textContent = F.eur(r.fees.total); $('rSplit').textContent = F.eur(r.fees.bank) + ' · ' + F.eur(r.fees.earnly);
    $('rNet').textContent = F.eur(r.netReceived); $('rRepay').textContent = F.eur(r.toRepay); $('rLeft').textContent = F.eur(r.remainingAfter);
    var err = $('rErr'); var errs = r.errors.filter(function (e) { return e.code !== 'amount' || amount !== 0; });
    err.style.display = errs.length ? 'flex' : 'none'; err.querySelector('span').textContent = errs.map(function (e) { return e.message; }).join(' ');
    rAmt.setAttribute('aria-invalid', String(!r.valid));
    rGo.disabled = !(r.valid && rOk.checked);
    $('stp2').classList.toggle('on', r.valid); $('stp3').classList.toggle('on', r.valid && rOk.checked);
    $$('[data-pct]').forEach(function (b) { b.setAttribute('aria-pressed', String(Math.floor(r.available * +b.getAttribute('data-pct') / 100) === amount && amount > 0)); b.disabled = r.available < 1; });
    renderAside(r);
  }
  rAmt.addEventListener('input', function () { var n = parseAmt(rAmt.value); amount = isNaN(n) ? 0 : Math.max(0, E.round2(n)); renderRequest(rAmt); });
  rAmt.addEventListener('blur', function () { rAmt.value = String(amount).replace('.', ','); });
  rOk.addEventListener('change', function () { renderRequest(); });
  $$('[data-pct]').forEach(function (b) { b.addEventListener('click', function () { amount = Math.floor(q(0).available * +b.getAttribute('data-pct') / 100); renderRequest(); }); });

  var sheet = $('sheet'), sheetC = $('sheetC'), lastF;
  function openSheet(html) { sheetC.innerHTML = html; lastF = document.activeElement; sheet.classList.add('open'); var f = sheetC.querySelector('button'); if (f) f.focus({ preventScroll: true }); }
  function closeSheet() { sheet.classList.remove('open'); if (lastF && lastF.focus) lastF.focus({ preventScroll: true }); }
  sheet.addEventListener('click', function (e) { if (e.target === sheet || e.target.closest('[data-sclose]')) closeSheet(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sheet.classList.contains('open')) closeSheet(); });
  rGo.addEventListener('click', function () {
    var r = q(); if (!r.valid || !rOk.checked) return;
    openSheet('<div class="sheet-grip"></div><h2 id="shT" style="font-size:19px">Confirmer le versement</h2><p class="small muted" style="margin-top:4px">Vérifiez le récapitulatif avant de valider.</p>' +
      '<div style="margin-top:14px"><div class="arow"><span>Vous recevez aujourd’hui</span><b>' + F.eur(r.netReceived) + '</b></div><div class="arow"><span>Frais de service (5,5 %)</span><b>' + F.eur(r.fees.total) + '</b></div><div class="arow"><span>Prélevé le ' + fdate(payDate(), true) + '</span><b>' + F.eur(r.toRepay) + '</b></div><div class="arow"><span>Salaire restant après prélèvement</span><b>' + F.eur(r.salaryAfterRepayment) + '</b></div></div>' +
      '<p class="xs muted" style="margin-top:12px">Démonstration : aucune somme ne sera versée.</p>' +
      '<button class="ea-btn gr" type="button" id="shOk">Valider ' + F.eur(r.requested) + '</button><button class="ea-btn ghost" type="button" data-sclose>Annuler</button>');
    $('shOk').addEventListener('click', function () {
      var r2 = q(); if (!r2.valid) { closeSheet(); renderRequest(); return; }
      var op = { id: 'AV-' + (10000 + Math.floor(Math.random() * 89999)), created: Date.now(), amount: r2.requested, fee: r2.fees.total, feeBank: r2.fees.bank, feeEarnly: r2.fees.earnly, net: r2.netReceived, repay: r2.toRepay, status: 'pending', repaidAt: null };
      S.history.unshift(op); fresh = op.id; save(); rOk.checked = false; amount = Math.min(100, Math.floor(q(0).available));
      sheetC.innerHTML = '<div class="ea-success"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" fill="none" stroke="#22c68a" stroke-width="3"/><path d="m15 27 7 7 15-16" fill="none" stroke="#22c68a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg></div><h2 id="shT" style="font-size:19px;text-align:center;margin-top:12px">Versement enregistré</h2><p class="small muted" style="text-align:center;margin-top:6px">' + F.eur(op.net) + ' seraient crédités sur votre compte (démonstration). Référence ' + op.id + '.</p><button class="ea-btn" type="button" id="shDone">Voir l’historique</button>';
      $('shDone').focus({ preventScroll: true });
      $('shDone').addEventListener('click', function () { closeSheet(); hf = 'all'; go('history'); });
    });
  });

  /* ---------- Historique ---------- */
  $$('[data-hf]').forEach(function (b) { b.addEventListener('click', function () { hf = b.getAttribute('data-hf'); renderHistory(); }); });
  var IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>';
  var IC2 = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
  function renderHistory() {
    $$('[data-hf]').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-hf') === hf)); });
    var H = S.history.slice().sort(function (a, b) { return b.created - a.created; }).filter(function (h) { return hf === 'all' || h.status === hf; });
    $('hList').innerHTML = '<span class="ea-k">Versements</span>' + (H.length ? H.map(function (h) {
      return '<div class="hist-item' + (h.id === fresh ? ' nw' : '') + '"><span class="hist-ic">' + IC + '</span><div><b>Versement ' + esc(h.id) + '</b><small>' + fdate(h.created) + ' · frais ' + F.eur(h.fee) + '</small></div><div style="text-align:right"><b class="num">+' + F.eur(h.net) + '</b><small>' + (h.status === 'pending' ? '<span class="pill bl" style="height:20px">À rembourser</span>' : '<span class="pill gr" style="height:20px">Remboursé</span>') + '</small></div></div>';
    }).join('') : '<p class="ea-sub" style="margin-top:8px">Aucune opération.</p>');
    if (fresh && screen === 'history') setTimeout(function () { fresh = null; }, 1600);
    var R = S.history.filter(function (h) { return h.status === 'repaid'; });
    $('hRepay').innerHTML = '<span class="ea-k">Prélèvements effectués</span>' + (R.length ? R.map(function (h) { return '<div class="hist-item"><span class="hist-ic out">' + IC2 + '</span><div><b>Remboursement ' + esc(h.id) + '</b><small>' + fdate(h.repaidAt) + ' · sur le salaire</small></div><b class="num">−' + F.eur(h.repay) + '</b></div>'; }).join('') : '<p class="ea-sub" style="margin-top:8px">Aucun prélèvement pour le moment.</p>');
  }

  /* ---------- Réglages ---------- */
  var pForm = $('pForm');
  function fillProfile() { pForm.name.value = S.name || ''; pForm.salary.value = S.salary; pForm.days.value = S.days; $('pNotif').checked = !!S.notif; }
  pForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var sal = parseAmt(pForm.salary.value), dy = parseAmt(pForm.days.value), ok = true;
    var set = function (f, m) { f.setAttribute('aria-invalid', m ? 'true' : 'false'); f.closest('.field').querySelector('.err').textContent = m; if (m) ok = false; };
    set(pForm.salary, isNaN(sal) || sal < 100 || sal > 50000 ? 'Indiquez un salaire entre 100 € et 50 000 €.' : '');
    set(pForm.days, isNaN(dy) || dy < 0 || dy > 30 || Math.floor(dy) !== dy ? 'Nombre entier de jours entre 0 et 30.' : '');
    if (!ok) return;
    S.name = pForm.name.value.trim().slice(0, 40); S.salary = E.round2(sal); S.days = dy; save();
    var r = q(0); if (amount > r.available) amount = Math.floor(r.available);
    toast('Profil enregistré dans ce navigateur.'); render();
  });
  $('pNotif').addEventListener('change', function (e) { S.notif = e.target.checked; save(); toast(S.notif ? 'Rappel activé (démonstration).' : 'Rappel désactivé.'); });
  $('pPay').addEventListener('click', function () {
    var P = pending(); P.forEach(function (h) { h.status = 'repaid'; h.repaidAt = Date.now(); });
    S.cycle++; S.days = 0; save(); peek = null;
    toast(P.length ? P.length + ' avance(s) remboursée(s) sur le salaire. Nouveau cycle : jour 0.' : 'Salaire reçu. Nouveau cycle : jour 0.');
    go('home');
  });
  $('pReset').addEventListener('click', function () { if (!confirm('Réinitialiser la démonstration ?')) return; S = seed(); save(); amount = 100; peek = null; fillProfile(); go('home'); toast('Démonstration réinitialisée.'); });
  function toast(m) { if (window.eaToast) window.eaToast(m); }

  /* ---------- Panneau explicatif ---------- */
  var aside = $('asideCalc');
  function renderAside(r) {
    if (!aside) return; r = r || q();
    aside.innerHTML = F.eur(r.salary, 0) + ' × ' + r.days + ' / 30 = <b>' + F.eur(r.earned) + '</b><br>× 40 % = <b>' + F.eur(r.ceiling) + '</b> − ' + F.eur(r.alreadyAdvanced) + ' = <b>' + F.eur(r.available) + '</b> accessibles' +
      (r.requested ? '<br>' + F.eur(r.requested) + ' × 5,5 % = <b>' + F.eur(r.fees.total) + '</b> (' + F.eur(r.fees.bank) + ' banque + ' + F.eur(r.fees.earnly) + ' Earnly)' : '');
  }
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-dd]'); if (!b) return; S.days = Math.min(30, S.days + +b.getAttribute('data-dd')); save(); fillProfile(); render(); });

  function render() {
    ({ home: renderHome, calendar: renderCalendar, request: renderRequest, history: renderHistory, settings: fillProfile })[screen]();
    renderAside();
  }
  var r0 = q(0); if (amount > r0.available) amount = Math.floor(r0.available);
  fillProfile();
  go(params.get('tab') || 'home');
  /* ---------- Présentation (premier lancement) ---------- */
  var onb = $('onb'), oi = 0, OS = onb.querySelectorAll('.onb-s'), OD = onb.querySelectorAll('#onbD i');
  function onbGo(i) { oi = i; OS.forEach(function (x, k) { x.classList.toggle('on', k === i); }); OD.forEach(function (x, k) { x.classList.toggle('on', k === i); }); $('onbNext').textContent = i === OS.length - 1 ? 'Commencer' : 'Suivant'; }
  function onbOpen() { onbGo(0); onb.hidden = false; $('onbNext').focus({ preventScroll: true }); }
  function onbClose() { onb.hidden = true; try { localStorage.setItem('earnly.client.onb', '1'); } catch (e) {} }
  $('onbNext').addEventListener('click', function () { if (oi < OS.length - 1) onbGo(oi + 1); else onbClose(); });
  $('onbSkip').addEventListener('click', onbClose);
  document.addEventListener('click', function (e) { if (e.target.closest('[data-onb]')) onbOpen(); });
  try { if (!localStorage.getItem('earnly.client.onb') && !/[?&]tab=/.test(location.search)) onbOpen(); } catch (e) {}

  window.addEventListener('storage', function (e) { if (e.key === KEY) { try { S = JSON.parse(e.newValue); render(); } catch (x) {} } });
})();
