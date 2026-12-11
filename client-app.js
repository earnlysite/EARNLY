/* Earnly — espace client de démonstration. Calculs : Earnly.quote() (core.js). Stockage : navigateur uniquement. */
(function () {
  'use strict';
  var E = window.Earnly; if (!E) return;
  var F = E.fmt, $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var KEY = 'earnly.client.v2', DAYMS = 864e5;

  function seed() {
    var now = Date.now(), d = new Date(), day = d.getDate();
    var days = Math.min(30, Math.max(1, day >= 28 ? day - 27 : day + 3)); // paie fictive le 28 du mois
    var mk = function (amt, back, cyc) { var f = E.fees(amt); return { id: 'AV-' + (9000 + Math.floor(Math.random() * 999)), created: now - back * DAYMS, cycle: cyc, amount: amt, fee: f.total, feeBank: f.bank, feeEarnly: f.earnly, net: amt, repay: E.round2(amt + f.total), status: 'repaid', repaidAt: now - (back - 12) * DAYMS }; };
    return { name: 'Camille', salary: 2200, days: days, cycle: 0, notif: false, history: [mk(150, 64, -2), mk(80, 36, -1)] };
  }
  var S;
  try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { S = null; }
  if (!S || !Array.isArray(S.history)) S = seed();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  var amount = 100, screen = 'home', act = 'hist';
  function already() { return E.round2(S.history.filter(function (h) { return h.cycle === S.cycle && h.status === 'pending'; }).reduce(function (s, h) { return s + h.amount; }, 0)); }
  function q(a) { return E.quote({ salary: S.salary, days: S.days, alreadyAdvanced: already(), amount: a == null ? amount : a }); }
  function payDate() { return new Date(Date.now() + (30 - S.days) * DAYMS); }
  function fdate(t, long) { return new Date(t).toLocaleDateString('fr-FR', long ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short', year: 'numeric' }); }

  /* ---------- Navigation ---------- */
  function go(s) {
    screen = s;
    document.querySelectorAll('.scr').forEach(function (x) { x.classList.toggle('on', x.id === 'scr-' + s); });
    document.querySelectorAll('.app-tabs [data-go]').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-go') === s)); });
    document.querySelector('.app-body').scrollTop = 0;
    render();
  }
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-go]'); if (b && !b.disabled) go(b.getAttribute('data-go')); });

  /* ---------- Accueil ---------- */
  function renderHome() {
    var r = q(0);
    $('hName').textContent = 'Bonjour ' + (S.name || '');
    $('hDays').textContent = r.days; $('hEarned').textContent = F.eur(r.earned);
    $('hProg').style.width = (r.days / 30 * 100) + '%';
    $('hSalary').textContent = F.eur(r.salary, 0); $('hPay').textContent = fdate(payDate(), true);
    $('hAvail').textContent = F.eur(r.available); $('hCeil').textContent = F.eur(r.ceiling); $('hAlready').textContent = F.eur(r.alreadyAdvanced);
    var c = r.ceiling || 1;
    $('hBarA').style.width = (r.alreadyAdvanced / c * 100) + '%'; $('hBarR').style.width = (r.available / c * 100) + '%';
    $('hBar').setAttribute('aria-label', F.eur(r.alreadyAdvanced) + ' déjà avancés sur un plafond de ' + F.eur(r.ceiling));
    var cta = $('hCta'); cta.disabled = r.available < 1;
    cta.textContent = r.available < 1 ? (r.days === 0 ? 'Aucun salaire acquis pour le moment' : 'Plafond atteint pour ce cycle') : 'Demander une avance';
    var pend = S.history.filter(function (h) { return h.status === 'pending'; });
    var tot = pend.reduce(function (s, h) { return s + h.repay; }, 0);
    $('hNextBody').innerHTML = pend.length
      ? '<div class="arow"><span>' + pend.length + ' avance' + (pend.length > 1 ? 's' : '') + ' en cours</span><b>' + F.eur(tot) + '</b></div><div class="arow"><span>Prélèvement prévu</span><b>' + fdate(payDate(), true) + '</b></div><div class="arow"><span>Salaire restant après remboursement</span><b>' + F.eur(S.salary - tot) + '</b></div>'
      : '<p class="small muted">Aucune avance en cours. Votre salaire vous sera versé en totalité.</p>';
  }

  /* ---------- Demande ---------- */
  var rAmt = $('rAmt'), rRange = $('rRange'), rOk = $('rOk'), rGo = $('rGo');
  function parseAmt(v) { var n = Number(String(v).replace(/\s| /g, '').replace(',', '.')); return isFinite(n) ? n : NaN; }
  function renderRequest(src) {
    var r = q();
    rRange.max = Math.max(0, Math.floor(r.available)); rRange.disabled = r.available < 1;
    rRange.value = Math.min(amount, +rRange.max); rRange.style.setProperty('--p', (+rRange.max ? rRange.value / rRange.max * 100 : 0) + '%');
    if (src !== rAmt) rAmt.value = String(amount).replace('.', ',');
    $('rMax').textContent = 'Disponible : ' + F.eur(r.available) + ' sur un plafond de ' + F.eur(r.ceiling);
    $('rReq').textContent = F.eur(r.requested); $('rFee').textContent = F.eur(r.fees.total); $('rSplit').textContent = F.eur(r.fees.bank) + ' · ' + F.eur(r.fees.earnly);
    $('rNet').textContent = F.eur(r.netReceived); $('rRepay').textContent = F.eur(r.toRepay); $('rPay').textContent = fdate(payDate(), true); $('rLeft').textContent = F.eur(r.remainingAfter);
    var err = $('rErr'); err.style.display = r.valid ? 'none' : 'flex'; err.querySelector('span').textContent = r.errors.map(function (e) { return e.message; }).join(' ');
    rAmt.setAttribute('aria-invalid', String(!r.valid));
    rGo.disabled = !(r.valid && rOk.checked);
    document.querySelectorAll('[data-amt]').forEach(function (b) { var v = b.getAttribute('data-amt'); b.setAttribute('aria-pressed', String(v === 'max' ? amount === Math.floor(r.available) : +v === amount)); b.disabled = v !== 'max' && +v > r.available; });
    renderAside(r);
  }
  rAmt.addEventListener('input', function () { var n = parseAmt(rAmt.value); amount = isNaN(n) ? 0 : Math.max(0, E.round2(n)); renderRequest(rAmt); });
  rAmt.addEventListener('blur', function () { rAmt.value = String(amount).replace('.', ','); });
  rRange.addEventListener('input', function () { amount = +rRange.value; renderRequest(); });
  rOk.addEventListener('change', function () { renderRequest(); });
  document.querySelectorAll('[data-amt]').forEach(function (b) { b.addEventListener('click', function () { var v = b.getAttribute('data-amt'); amount = v === 'max' ? Math.floor(q(0).available) : +v; renderRequest(); }); });

  /* Confirmation en deux temps */
  var sheet = $('sheet'), sheetC = $('sheetC'), lastF;
  function openSheet(html) { sheetC.innerHTML = html; lastF = document.activeElement; sheet.classList.add('open'); var f = sheetC.querySelector('button'); if (f) f.focus(); }
  function closeSheet() { sheet.classList.remove('open'); if (lastF && lastF.focus) lastF.focus(); }
  sheet.addEventListener('click', function (e) { if (e.target === sheet || e.target.closest('[data-sclose]')) closeSheet(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sheet.classList.contains('open')) closeSheet(); });
  rGo.addEventListener('click', function () {
    var r = q(); if (!r.valid || !rOk.checked) return;
    openSheet('<h2 id="shT" style="font-size:19px">Confirmer l’avance</h2><p class="small muted" style="margin-top:4px">Vérifiez le récapitulatif avant de valider.</p>' +
      '<div style="margin-top:14px"><div class="arow"><span>Vous recevez aujourd’hui</span><b>' + F.eur(r.netReceived) + '</b></div><div class="arow"><span>Frais de service (5,5 %)</span><b>' + F.eur(r.fees.total) + '</b></div><div class="arow"><span>Prélevé le ' + fdate(payDate(), true) + '</span><b>' + F.eur(r.toRepay) + '</b></div><div class="arow"><span>Salaire restant après remboursement</span><b>' + F.eur(r.salaryAfterRepayment) + '</b></div></div>' +
      '<p class="xs muted" style="margin-top:12px">Démonstration : aucune somme ne sera versée.</p>' +
      '<button class="btn btn-gr" type="button" id="shOk" style="width:100%;margin-top:14px;border-radius:12px">Valider l’avance de ' + F.eur(r.requested) + '</button><button class="btn btn-g" type="button" data-sclose style="width:100%;margin-top:6px">Annuler</button>');
    $('shOk').addEventListener('click', function () {
      var r2 = q(); if (!r2.valid) { closeSheet(); renderRequest(); return; }
      var op = { id: 'AV-' + (10000 + Math.floor(Math.random() * 89999)), created: Date.now(), cycle: S.cycle, amount: r2.requested, fee: r2.fees.total, feeBank: r2.fees.bank, feeEarnly: r2.fees.earnly, net: r2.netReceived, repay: r2.toRepay, status: 'pending', repaidAt: null };
      S.history.unshift(op); save(); rOk.checked = false; amount = Math.min(100, Math.floor(q(0).available));
      sheetC.innerHTML = '<div class="success-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg></div><h2 id="shT" style="font-size:19px;text-align:center;margin-top:14px">Avance enregistrée (démonstration)</h2><p class="small muted" style="text-align:center;margin-top:6px">' + F.eur(op.net) + ' seraient crédités sur votre compte. Référence ' + op.id + '.</p><button class="btn btn-p" type="button" id="shDone" style="width:100%;margin-top:18px;border-radius:12px">Voir mon activité</button>';
      $('shDone').focus();
      $('shDone').addEventListener('click', function () { closeSheet(); act = 'hist'; go('activity'); });
    });
  });

  /* ---------- Activité ---------- */
  document.querySelectorAll('[data-act]').forEach(function (b) { b.addEventListener('click', function () { act = b.getAttribute('data-act'); renderActivity(); }); });
  var IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var IC2 = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
  function renderActivity() {
    document.querySelectorAll('[data-act]').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-act') === act)); });
    $('actHist').hidden = act !== 'hist'; $('actRep').hidden = act !== 'rep';
    var H = S.history.slice().sort(function (a, b) { return b.created - a.created; });
    $('actHist').innerHTML = '<div class="acard">' + (H.length ? H.map(function (h) {
      return '<div class="hist-item"><span class="hist-ic">' + IC + '</span><div><b>Avance ' + esc(h.id) + '</b><small>' + fdate(h.created) + ' · frais ' + F.eur(h.fee) + '</small></div><div style="text-align:right"><b class="num">+' + F.eur(h.net) + '</b><small>' + (h.status === 'pending' ? '<span class="pill bl" style="height:20px">À rembourser</span>' : '<span class="pill gr" style="height:20px">Remboursée</span>') + '</small></div></div>';
    }).join('') : '<p class="small muted">Aucune opération.</p>') + '</div><p class="xs muted" style="margin-top:10px;padding:0 4px">Historique fictif de démonstration.</p>';
    var P = H.filter(function (h) { return h.status === 'pending'; }), R = H.filter(function (h) { return h.status === 'repaid'; });
    var tot = P.reduce(function (s, h) { return s + h.repay; }, 0);
    $('actRep').innerHTML =
      '<div class="acard"><h3>À venir</h3>' + (P.length ? '<div class="arow" style="margin-top:6px"><span>Prélèvement le ' + fdate(payDate(), true) + '</span><b>' + F.eur(tot) + '</b></div>' + P.map(function (h) { return '<div class="arow"><span class="small">' + esc(h.id) + ' · ' + F.eur(h.amount) + ' + ' + F.eur(h.fee) + ' de frais</span><b class="small">' + F.eur(h.repay) + '</b></div>'; }).join('') : '<p class="small muted" style="margin-top:6px">Aucun remboursement prévu.</p>') + '</div>' +
      '<div class="acard"><h3>Effectués</h3>' + (R.length ? R.map(function (h) { return '<div class="hist-item"><span class="hist-ic" style="background:var(--bg);color:var(--ink-3)">' + IC2 + '</span><div><b>Remboursement ' + esc(h.id) + '</b><small>' + fdate(h.repaidAt) + ' · prélevé sur le salaire</small></div><b class="num">−' + F.eur(h.repay) + '</b></div>'; }).join('') : '<p class="small muted" style="margin-top:6px">Aucun remboursement effectué.</p>') + '</div>';
  }

  /* ---------- Profil ---------- */
  var pForm = $('pForm');
  function fillProfile() { pForm.name.value = S.name || ''; pForm.salary.value = S.salary; pForm.days.value = S.days; $('pNotif').checked = !!S.notif; }
  pForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var sal = parseAmt(pForm.salary.value), dy = parseAmt(pForm.days.value), ok = true;
    var set = function (f, m) { f.setAttribute('aria-invalid', m ? 'true' : 'false'); f.closest('.field').querySelector('.err').textContent = m; if (m) ok = false; };
    set(pForm.salary, isNaN(sal) || sal < 100 || sal > 50000 ? 'Indiquez un salaire entre 100 € et 50 000 €.' : '');
    set(pForm.days, isNaN(dy) || dy < 0 || dy > 30 || Math.floor(dy) !== dy ? 'Indiquez un nombre entier de jours entre 0 et 30.' : '');
    if (!ok) return;
    S.name = pForm.name.value.trim().slice(0, 40); S.salary = E.round2(sal); S.days = dy; save();
    var r = q(0); if (amount > r.available) amount = Math.floor(r.available);
    window.eaToast('Profil enregistré dans ce navigateur.'); render();
  });
  $('pNotif').addEventListener('change', function (e) { S.notif = e.target.checked; save(); window.eaToast(S.notif ? 'Rappel activé (démonstration).' : 'Rappel désactivé.'); });
  $('pPay').addEventListener('click', function () {
    var P = S.history.filter(function (h) { return h.status === 'pending'; });
    P.forEach(function (h) { h.status = 'repaid'; h.repaidAt = Date.now(); });
    S.cycle++; S.days = 0; save();
    window.eaToast(P.length ? P.length + ' avance(s) remboursée(s) sur le salaire. Nouveau cycle : jour 0.' : 'Salaire reçu. Nouveau cycle : jour 0.');
    render();
  });
  $('pReset').addEventListener('click', function () { if (!confirm('Réinitialiser la démonstration ? L’historique fictif sera recréé.')) return; S = seed(); save(); amount = 100; fillProfile(); go('home'); window.eaToast('Démonstration réinitialisée.'); });

  /* ---------- Panneau explicatif (bureau) ---------- */
  var aside = $('asideCalc');
  var adv = document.createElement('div'); adv.className = 'actions'; adv.style.marginTop = '14px';
  adv.innerHTML = '<span class="small muted">Avancer dans le mois :</span><button class="btn btn-o btn-xs" type="button" data-dd="1">+1 jour</button><button class="btn btn-o btn-xs" type="button" data-dd="5">+5 jours</button>';
  aside.parentNode.insertBefore(adv, aside.nextSibling);
  adv.addEventListener('click', function (e) { var b = e.target.closest('[data-dd]'); if (!b) return; S.days = Math.min(30, S.days + +b.getAttribute('data-dd')); save(); fillProfile(); render(); });
  function renderAside(r) {
    r = r || q();
    aside.innerHTML = F.eur(r.salary, 0) + ' × ' + r.days + ' / 30 = <b>' + F.eur(r.earned) + '</b><br>× 40 % = <b>' + F.eur(r.ceiling) + '</b> − ' + F.eur(r.alreadyAdvanced) + ' déjà avancés = <b>' + F.eur(r.available) + '</b> disponibles<br>' +
      (r.requested ? F.eur(r.requested) + ' × 5,5 % = <b>' + F.eur(r.fees.total) + '</b> de frais (' + F.eur(r.fees.bank) + ' banque + ' + F.eur(r.fees.earnly) + ' Earnly)' : '');
  }

  function render() {
    if (screen === 'home') renderHome();
    if (screen === 'request') renderRequest();
    if (screen === 'activity') renderActivity();
    if (screen === 'profile') fillProfile();
    renderAside();
  }
  var r0 = q(0); if (amount > r0.available) amount = Math.floor(r0.available);
  fillProfile(); render();
})();
