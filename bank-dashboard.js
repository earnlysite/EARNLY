/* Earnly — console bancaire de démonstration.
 * Source des données : EarnlyDemo (fictif). Calculs : Earnly (core.js).
 * Pour brancher une banque réelle, remplacer EarnlyDemo par un client d'API exposant les mêmes fonctions
 * (ops, aggregate, series) — voir README, section « À connecter ».
 */
(function () {
  'use strict';
  var E = window.Earnly, D = window.EarnlyDemo; if (!E || !D) return;
  var F = E.fmt, $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* ---------- État & préférences (navigateur uniquement) ---------- */
  var KEY = 'earnly.console.v2';
  var DEF = { feeMode: 'added', users: [
    { email: 'direction.produit@banque-demo.example', role: 'Administrateur', added: D.today - 140 },
    { email: 'controle.gestion@banque-demo.example', role: 'Analyste', added: D.today - 96 },
    { email: 'audit.interne@banque-demo.example', role: 'Lecture seule', added: D.today - 31 }
  ], audit: [] };
  var S;
  try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { S = null; }
  if (!S || !Array.isArray(S.users)) S = JSON.parse(JSON.stringify(DEF));
  if (S.feeMode !== 'added' && S.feeMode !== 'deducted') S.feeMode = 'added'; // valeur corrompue : retour à la référence
  if (!Array.isArray(S.audit)) S.audit = [];
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function log(msg) { S.audit.unshift({ t: Date.now(), m: msg }); S.audit = S.audit.slice(0, 30); save(); renderAudit(); }

  var st = { f: D.today - 29, t: D.today, tab: 'overview', adv: { q: '', s: '', min: '', max: '', sort: 'day', dir: -1, page: 1 }, rep: { f: 'all', page: 1 } };
  var PER = 15;

  /* ---------- Onglets & routage ---------- */
  var TABS = { overview: ['vue-generale', 'Vue générale', 'Activité de la période sélectionnée'], advances: ['avances', 'Avances', 'Historique et détail des avances distribuées'],
    repayments: ['remboursements', 'Remboursements', 'Suivi des montants récupérés et des opérations en attente'], finance: ['analyse', 'Analyse financière', 'Commissions générées et répartition des revenus'],
    profit: ['rentabilite', 'Rentabilité', 'Revenus, coût de financement et pertes de la période'], pilot: ['pilote', 'Pilote', 'Lecture d’un pilote fictif sur 12 semaines'],
    sim: ['simulation', 'Simulation', 'Hypothèses de financement et de risque de la banque'], api: ['api', 'API et intégration', 'Bac à sable de l’API et événements transmis à la banque'],
    settings: ['parametres', 'Paramètres', 'Conditions, simulation et gestion des accès'] };
  function show(tab, push) {
    if (!TABS[tab]) tab = 'overview'; st.tab = tab;
    document.querySelectorAll('[data-tab]').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-tab') === tab)); });
    document.querySelectorAll('.view').forEach(function (v) { v.classList.toggle('on', v.id === 'v-' + tab); });
    $('viewTitle').textContent = TABS[tab][1]; $('viewSub').textContent = TABS[tab][2];
    $('periodTools').style.display = /settings|pilot|sim|api/.test(tab) ? 'none' : '';
    if (push !== false) history.replaceState(null, '', '#' + TABS[tab][0]);
    document.title = TABS[tab][1] + ' · Console bancaire Earnly (démonstration)';
    render();
    if (help && help.classList.contains('open')) renderHelp();
  }
  document.querySelectorAll('[data-tab]').forEach(function (b) { b.addEventListener('click', function () { show(b.getAttribute('data-tab')); $('main').focus && window.scrollTo(0, 0); }); });
  document.querySelectorAll('[data-goto]').forEach(function (b) { b.addEventListener('click', function () { show(b.getAttribute('data-goto')); }); });
  document.querySelector('.side-nav').addEventListener('keydown', function (e) { // flèches dans la liste d'onglets
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    var bs = [].slice.call(document.querySelectorAll('[data-tab]')), i = bs.indexOf(document.activeElement); if (i < 0) return;
    e.preventDefault(); var n = bs[(i + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : bs.length - 1)) % bs.length]; n.focus(); show(n.getAttribute('data-tab'));
  });

  /* ---------- Période ---------- */
  var dFrom = $('dFrom'), dTo = $('dTo');
  dFrom.min = dTo.min = D.iso(D.first); dFrom.max = dTo.max = D.iso(D.today);
  document.querySelectorAll('[data-period]').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('[data-period]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      var p = b.getAttribute('data-period');
      $('dateRange').classList.toggle('show', p === 'custom');
      if (p === 'custom') { dFrom.value = D.iso(st.f); dTo.value = D.iso(st.t); dFrom.focus(); return; }
      st.t = D.today; st.f = D.today - (+p) + 1; st.adv.page = st.rep.page = 1; render();
    });
  });
  function onDates() {
    if (!dFrom.value || !dTo.value) return;
    var f = D.fromIso(dFrom.value), t = D.fromIso(dTo.value);
    if (f > t) { window.eaToast('La date de début doit précéder la date de fin.'); return; }
    st.f = Math.max(D.first, f); st.t = Math.min(D.today, t); st.adv.page = st.rep.page = 1; render();
  }
  dFrom.addEventListener('change', onDates); dTo.addEventListener('change', onDates);
  function periodLabel() { return 'Du ' + D.fdate(st.f) + ' au ' + D.fdate(st.t) + ' · ' + (st.t - st.f + 1) + ' jours'; }

  /* ---------- Composants ---------- */
  function delta(cur, prev) {
    if (!prev) return '<span class="muted">—</span>';
    var r = (cur - prev) / prev, s = (r >= 0 ? '+' : '') + F.pct(r, 1);
    return '<span class="delta ' + (r >= 0 ? 'up' : 'dn') + '">' + s + '</span>';
  }
  function kpi(k, v, sub, cls, def) {
    return '<div class="kpi' + (cls ? ' ' + cls : '') + '"><div class="k">' + k + (def ? ' <button type="button" class="info" title="' + esc(def) + '" aria-label="Définition : ' + esc(def) + '">i</button>' : '') + '</div><div class="v">' + v + '</div><div class="s">' + (sub || '') + '</div></div>';
  }
  function prevAgg() { var n = st.t - st.f + 1; return st.f - n >= D.first ? D.aggregate(st.f - n, st.f - 1) : null; }
  function vs(p) { return p ? ' vs période précédente' : ''; }

  /* ---------- Vue générale ---------- */
  function renderOverview() {
    var a = D.aggregate(st.f, st.t), p = prevAgg();
    $('ovKpis').innerHTML =
      kpi('Montants avancés', F.eur(a.advanced, 0), delta(a.advanced, p && p.advanced) + vs(p), '', 'Somme des montants des avances versées sur la période.') +
      kpi('Nombre d’avances', F.int(a.count), delta(a.count, p && p.count) + vs(p), '', 'Nombre d’avances validées et versées sur la période.') +
      kpi('Montants remboursés', F.eur(a.repaid, 0), F.int(a.repaidCount) + ' remboursements', '', 'Avances et frais récupérés sur la période, à la date de remboursement.') +
      kpi('En attente de remboursement', F.eur(a.outstanding, 0), F.int(a.outstandingCount) + ' avances avant échéance', '', 'Avances non encore arrivées à échéance à la date de fin (avance + frais).') +
      kpi('Revenus banque (4,5 %)', F.eur(a.feesBank, 0), delta(a.feesBank, p && p.feesBank) + vs(p), 'pu', 'Part banque des frais générés par les avances de la période.') +
      kpi('Revenus Earnly (1 %)', F.eur(a.feesEarnly, 0), 'Part technologique', '', 'Part Earnly des frais générés par les avances de la période.') +
      kpi('Clients actifs', F.int(a.activeClients), F.pct(a.activeClients / D.BANK_CLIENTS, 1) + ' des ' + F.int(D.BANK_CLIENTS) + ' clients', '', 'Clients distincts ayant obtenu au moins une avance sur la période, sur une base fictive de ' + F.int(D.BANK_CLIENTS) + ' clients.') +
      kpi('Montant moyen', F.eur(a.avg), 'Par avance', '', 'Volume avancé divisé par le nombre d’avances.');
    var s = D.series(st.f, st.t);
    $('ovChartSub').textContent = periodLabel() + ' · par ' + s.kind;
    $('ovChart').innerHTML = D.barSVG(s.labels, [{ v: s.advanced, c: '#7c3aed', n: 'Avancé' }, { v: s.repaid, c: '#22c68a', n: 'Remboursé' }], { label: 'Montants avancés et remboursés par ' + s.kind });
    var tot = a.outstanding + a.late + a.unpaid || 1;
    $('ovStatus').innerHTML = [['Avant échéance', a.outstanding, a.outstandingCount, '#1d4ed8'], ['En retard (≤ 30 j)', a.late, a.lateCount, '#f59e0b'], ['Impayées (> 30 j)', a.unpaid, a.unpaidCount, '#b42318']].map(function (r) {
      return '<div class="r"><div><span>' + r[0] + ' · ' + F.int(r[2]) + '</span><b>' + F.eur(r[1], 0) + '</b></div><div class="bar"><i style="width:' + (r[1] / tot * 100) + '%;background:' + r[3] + '"></i></div></div>';
    }).join('') + '<p class="xs muted">Montants à récupérer (avance + frais) au ' + D.fdate(st.t) + '.</p>';
    var rec = D.ops.filter(function (o) { return o.day >= st.f && o.day <= st.t; }).slice(-7).reverse();
    $('ovRecent').innerHTML = rec.length ? rec.map(function (o) { return '<tr class="click" data-op="' + o.id + '" tabindex="0"><td class="mono">' + o.id + '</td><td>' + D.fdate(o.day) + '</td><td class="mono">' + o.client + '</td><td class="r">' + F.eur(o.amount) + '</td><td class="r">' + F.eur(o.fee) + '</td><td>' + D.statusPill(o, st.t) + '</td></tr>'; }).join('') : '<tr><td colspan="6" class="empty">Aucune avance sur la période.</td></tr>';
    $('ovSplit').innerHTML = splitBlock(a);
  }
  function splitBlock(a) {
    var tot = a.fees || 1;
    return '<div class="small muted">Frais générés</div><div style="font-size:28px;font-weight:680;letter-spacing:-.02em;margin-top:4px" class="num">' + F.eur(a.fees) + '</div>' +
      '<div class="bar" style="height:12px;margin-top:14px" role="img" aria-label="Part banque ' + F.eur(a.feesBank) + ', part Earnly ' + F.eur(a.feesEarnly) + '"><i class="b-pu" style="width:' + (a.feesBank / tot * 100) + '%"></i><i class="b-ink" style="width:' + (a.feesEarnly / tot * 100) + '%"></i></div>' +
      '<div class="rows" style="margin-top:16px"><div><span>Part banque (4,5 % du montant avancé)</span><b style="color:var(--pu)">' + F.eur(a.feesBank) + '</b></div><div><span>Part Earnly (1 %)</span><b>' + F.eur(a.feesEarnly) + '</b></div><div><span>Volume avancé</span><b>' + F.eur(a.advanced) + '</b></div><div><span>Contrôle : frais / volume</span><b>' + (a.advanced ? F.pct(a.fees / a.advanced, 2) : '—') + '</b></div></div>';
  }

  /* ---------- Avances ---------- */
  var advS = $('advS');
  Object.keys(D.STATUS).forEach(function (k) { var o = document.createElement('option'); o.value = k; o.textContent = D.STATUS[k][0]; advS.appendChild(o); });
  function num(v) { var n = Number(String(v).replace(/\s/g, '').replace(',', '.')); return v === '' || !isFinite(n) ? null : n; }
  function advList() {
    var a = st.adv, q = a.q.trim().toUpperCase(), mn = num(a.min), mx = num(a.max);
    var L = D.ops.filter(function (o) {
      return o.day >= st.f && o.day <= st.t && (!q || o.id.indexOf(q) >= 0 || o.client.indexOf(q) >= 0) &&
        (!a.s || D.statusAt(o, st.t) === a.s) && (mn == null || o.amount >= mn) && (mx == null || o.amount <= mx);
    });
    L.sort(function (x, y) { var k = a.sort, r = k === 'id' ? (+x.id.slice(3) - +y.id.slice(3)) : (x[k] - y[k]) || (+x.id.slice(3) - +y.id.slice(3)); return r * a.dir; });
    return L;
  }
  function renderAdvances() {
    var L = advList(), a = st.adv, pages = Math.max(1, Math.ceil(L.length / PER));
    a.page = Math.min(a.page, pages);
    var sum = L.reduce(function (s, o) { s.a += o.amount * D.W; s.f += o.fee * D.W; s.b += o.feeBank * D.W; s.e += o.feeEarnly * D.W; return s; }, { a: 0, f: 0, b: 0, e: 0 }), NL = L.length * D.W;
    $('advKpis').innerHTML = kpi('Avances (filtre)', F.int(NL), periodLabel()) + kpi('Montant total', F.eur(sum.a, 0), 'Moyenne ' + F.eur(NL ? sum.a / NL : 0)) + kpi('Frais générés', F.eur(sum.f, 0), '5,5 % du montant') + kpi('dont part banque', F.eur(sum.b, 0), 'Part Earnly : ' + F.eur(sum.e, 0), 'pu');
    var rows = L.slice((a.page - 1) * PER, a.page * PER);
    $('advBody').innerHTML = rows.length ? rows.map(function (o) {
      return '<tr class="click" data-op="' + o.id + '" tabindex="0"><td class="mono">' + o.id + '</td><td>' + D.fdate(o.day) + '</td><td class="mono">' + o.client + '</td><td class="r"><b>' + F.eur(o.amount) + '</b></td><td class="r">' + F.eur(o.fee) + '</td><td class="r">' + F.eur(o.feeBank) + '</td><td class="r">' + F.eur(o.feeEarnly) + '</td><td>' + D.fdate(o.due) + '</td><td>' + D.statusPill(o, st.t) + '</td><td>' + recon(o) + '</td></tr>';
    }).join('') : '<tr><td colspan="10" class="empty">Aucune avance ne correspond à ces critères.</td></tr>';
    $('advInfo').textContent = L.length ? ((a.page - 1) * PER + 1) + '–' + Math.min(a.page * PER, L.length) + ' sur ' + F.int(L.length) : '0 résultat'; if (L.length) $('advInfo').textContent += ' · échantillon : 1 opération affichée pour %s'.replace('%s', D.W);
    $('advPage').textContent = 'Page ' + a.page + ' / ' + pages;
    $('advPrev').disabled = a.page <= 1; $('advNext').disabled = a.page >= pages;
    document.querySelectorAll('#advTable th').forEach(function (th) { var b = th.querySelector('button'); if (!b) return; th.setAttribute('aria-sort', b.getAttribute('data-sort') === a.sort ? (a.dir > 0 ? 'ascending' : 'descending') : 'none'); });
  }
  /* Rapprochement : remboursements reçus il y a moins de 3 jours = à rapprocher (action simulée, conservée pour la session) */
  var RECON = {};
  function recon(o) {
    if (o.repaidDay == null || o.repaidDay > st.t) return '<span class="muted">—</span>';
    if (RECON[o.id] || D.today - o.repaidDay > 3) return '<span class="pill gr">Rapproché</span>';
    return '<button type="button" class="btn btn-o btn-xs" data-recon="' + o.id + '">Rapprocher</button>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-recon]'); if (!b) return; e.stopPropagation();
    RECON[b.getAttribute('data-recon')] = 1; log('Rapprochement de ' + b.getAttribute('data-recon')); renderAdvances(); window.eaToast('Opération rapprochée (simulation, sans opération bancaire).');
  }, true);
  var deb;
  $('advQ').addEventListener('input', function (e) { clearTimeout(deb); deb = setTimeout(function () { st.adv.q = e.target.value; st.adv.page = 1; renderAdvances(); }, 150); });
  advS.addEventListener('change', function (e) { st.adv.s = e.target.value; st.adv.page = 1; renderAdvances(); });
  $('advMin').addEventListener('input', function (e) { st.adv.min = e.target.value; st.adv.page = 1; renderAdvances(); });
  $('advMax').addEventListener('input', function (e) { st.adv.max = e.target.value; st.adv.page = 1; renderAdvances(); });
  $('advReset').addEventListener('click', function () { st.adv = { q: '', s: '', min: '', max: '', sort: 'day', dir: -1, page: 1 }; $('advQ').value = $('advMin').value = $('advMax').value = ''; advS.value = ''; renderAdvances(); });
  $('advPrev').addEventListener('click', function () { st.adv.page--; renderAdvances(); });
  $('advNext').addEventListener('click', function () { st.adv.page++; renderAdvances(); });
  document.querySelectorAll('#advTable th button').forEach(function (b) {
    b.addEventListener('click', function () { var k = b.getAttribute('data-sort'); if (st.adv.sort === k) st.adv.dir *= -1; else { st.adv.sort = k; st.adv.dir = k === 'id' ? 1 : -1; } renderAdvances(); });
  });

  /* Export CSV (données fictives de la vue filtrée) */
  function csv(name, head, rows) {
    var q = function (v) { v = String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var body = '﻿' + [head].concat(rows).map(function (r) { return r.map(q).join(';'); }).join('\r\n');
    var url = URL.createObjectURL(new Blob([body], { type: 'text/csv;charset=utf-8' }));
    var a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  var dec = function (n) { return E.round2(n).toFixed(2).replace('.', ','); };
  $('advCsv').addEventListener('click', function () {
    var L = advList();
    if (!L.length) { window.eaToast('Aucune ligne à exporter.'); return; }
    csv('earnly-demo-avances-' + D.iso(st.f) + '_' + D.iso(st.t) + '.csv', ['DONNEES FICTIVES - Reference', 'Date', 'Client', 'Montant', 'Frais', 'Part banque', 'Part Earnly', 'A rembourser', 'Echeance', 'Statut'],
      L.map(function (o) { return [o.id, D.iso(o.day), o.client, dec(o.amount), dec(o.fee), dec(o.feeBank), dec(o.feeEarnly), dec(o.toRepay), D.iso(o.due), D.STATUS[D.statusAt(o, st.t)][0]]; }));
    log('Export CSV de ' + L.length + ' avances'); window.eaToast(L.length + ' lignes exportées (données fictives).');
  });

  /* ---------- Détail d'une avance ---------- */
  var drawer = $('drawer'), lastF;
  function openOp(id) {
    var o = D.ops.find(function (x) { return x.id === id; }); if (!o) return;
    var s = D.statusAt(o, D.today), q = E.quote({ salary: o.salary, days: o.days, amount: o.amount });
    $('dTitle').textContent = o.id;
    var tl = '<li class="done"><div><b>Demande validée par le client</b><small>' + D.fdate(o.day, true) + ' · ' + o.channel + '</small></div></li>' +
      '<li class="done"><div><b>Versement de ' + F.eur(o.amount) + ' par la banque</b><small>' + D.fdate(o.day, true) + '</small></div></li>' +
      '<li class="' + (o.repaidDay != null ? 'done' : s === 'pending' ? '' : 'warn') + '"><div><b>Échéance · date de paie</b><small>' + D.fdate(o.due, true) + ' · ' + F.eur(o.toRepay) + ' à prélever</small></div></li>' +
      (o.repaidDay != null ? '<li class="' + (o.repaidDay > o.due ? 'warn' : 'done') + '"><div><b>Remboursement reçu</b><small>' + D.fdate(o.repaidDay, true) + (o.repaidDay > o.due ? ' · ' + (o.repaidDay - o.due) + ' j de retard' : ' · à l’échéance') + '</small></div></li>'
        : s === 'pending' ? '<li><div><b>Remboursement à venir</b><small>Prélèvement à réception du salaire</small></div></li>'
        : '<li class="bad"><div><b>Remboursement non reçu</b><small>' + (D.today - o.due) + ' jours après l’échéance</small></div></li>');
    $('dBody').innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center">' + D.statusPill(o) + '<span class="xs muted mono">' + o.client + '</span></div>' +
      '<h3 class="h4" style="margin-top:24px">Calcul au moment de la demande</h3><div class="rows" style="margin-top:10px">' +
      '<div><span>Salaire mensuel de référence</span><b>' + F.eur(o.salary, 0) + '</b></div>' +
      '<div><span>Jours écoulés depuis la paie</span><b>' + o.days + ' / 30</b></div>' +
      '<div><span>Salaire acquis</span><b>' + F.eur(q.earned) + '</b></div>' +
      '<div><span>Plafond (40 %)</span><b>' + F.eur(q.ceiling) + '</b></div>' +
      '<div class="tot"><span>Montant avancé</span><b>' + F.eur(o.amount) + '</b></div>' +
      '<div class="sub-row"><span>Utilisation du plafond</span><b>' + F.pct(o.amount / q.ceiling, 0) + (o.amount <= q.ceiling ? ' · conforme' : ' · hors plafond') + '</b></div></div>' +
      '<h3 class="h4" style="margin-top:24px">Frais et répartition</h3><div class="rows" style="margin-top:10px">' +
      '<div><span>Frais de service (5,5 %)</span><b>' + F.eur(o.fee) + '</b></div>' +
      '<div class="sub-row"><span>Part banque (4,5 %)</span><b style="color:var(--pu)">' + F.eur(o.feeBank) + '</b></div>' +
      '<div class="sub-row"><span>Part Earnly (1 %)</span><b>' + F.eur(o.feeEarnly) + '</b></div>' +
      '<div class="tot"><span>Montant à rembourser</span><b>' + F.eur(o.toRepay) + '</b></div></div>' +
      '<h3 class="h4" style="margin-top:24px;margin-bottom:14px">Chronologie</h3><ul class="timeline">' + tl + '</ul>' +
      '<p class="xs muted" style="margin-top:8px">Opération fictive générée pour la démonstration.</p>';
    lastF = document.activeElement; drawer.classList.add('open'); drawer.setAttribute('aria-hidden', 'false');
    drawer.querySelector('.x').focus({ preventScroll: true });
  }
  function closeOp() { drawer.classList.remove('open'); drawer.setAttribute('aria-hidden', 'true'); if (lastF) lastF.focus({ preventScroll: true }); }
  drawer.addEventListener('click', function (e) { if (e.target.closest('[data-dclose]')) closeOp(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drawer.classList.contains('open')) closeOp(); });
  document.addEventListener('click', function (e) { var r = e.target.closest('tr[data-op]'); if (r) openOp(r.getAttribute('data-op')); });
  document.addEventListener('keydown', function (e) { var r = e.target.closest && e.target.closest('tr[data-op]'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openOp(r.getAttribute('data-op')); } });

  /* ---------- Remboursements ---------- */
  function repList() {
    var f = st.rep.f, t = st.t;
    return D.ops.filter(function (o) {
      if (o.day > t) return false;
      var s = D.statusAt(o, t);
      if (f === 'repaid') return o.repaidDay != null && o.repaidDay >= st.f && o.repaidDay <= t;
      if (f === 'pending') return s === 'pending';
      if (f === 'late') return s === 'late';
      if (f === 'unpaid') return s === 'unpaid';
      return (o.due >= st.f && o.due <= t) || s === 'pending' || s === 'late' || s === 'unpaid';
    }).sort(function (x, y) { return y.due - x.due || (+y.id.slice(3) - +x.id.slice(3)); });
  }
  function renderRepayments() {
    var a = D.aggregate(st.f, st.t);
    $('repKpis').innerHTML =
      kpi('Montants récupérés', F.eur(a.repaid, 0), F.int(a.repaidCount) + ' remboursements', '', 'Avances et frais remboursés sur la période.') +
      kpi('En attente', F.eur(a.outstanding, 0), F.int(a.outstandingCount) + ' avant échéance', '', 'Avances non encore arrivées à échéance (avance + frais).') +
      kpi('En retard', F.eur(a.late, 0), F.int(a.lateCount) + ' avances', '', 'Échéance dépassée depuis 30 jours au plus, remboursement non reçu.') +
      kpi('Impayés', F.eur(a.unpaid, 0), F.int(a.unpaidCount) + ' avances', '', 'Échéance dépassée depuis plus de 30 jours, remboursement non reçu.') +
      kpi('Remboursées à l’échéance', a.dueCount ? F.pct(a.repaidOnTime / a.dueCount, 1) : '—', F.int(a.dueCount) + ' échéances sur la période', '', 'Part des avances arrivées à échéance sur la période remboursées le jour même.');
    var s = D.series(st.f, st.t);
    $('repChart').innerHTML = D.barSVG(s.labels, [{ v: s.repaid, c: '#22c68a', n: 'Remboursé' }], { label: 'Montants remboursés par ' + s.kind });
    var up = {}; D.ops.forEach(function (o) { if (o.day <= st.t && o.due > st.t) { up[o.due] = up[o.due] || { n: 0, a: 0 }; up[o.due].n += D.W; up[o.due].a += o.toRepay * D.W; } });
    var keys = Object.keys(up).map(Number).sort(function (a, b) { return a - b; });
    $('repUpcoming').innerHTML = keys.length ? keys.map(function (k) { return '<tr><td>' + D.fdate(k, true) + '</td><td class="r">' + F.int(up[k].n) + '</td><td class="r"><b>' + F.eur(up[k].a) + '</b></td></tr>'; }).join('') : '<tr><td colspan="3" class="empty">Aucune échéance à venir.</td></tr>';
    var L = repList(), r = st.rep, pages = Math.max(1, Math.ceil(L.length / PER)); r.page = Math.min(r.page, pages);
    $('repBody').innerHTML = L.length ? L.slice((r.page - 1) * PER, r.page * PER).map(function (o) {
      var rep = o.repaidDay != null && o.repaidDay <= st.t;
      return '<tr class="click" data-op="' + o.id + '" tabindex="0"><td class="mono">' + o.id + '</td><td class="mono">' + o.client + '</td><td>' + D.fdate(o.due) + '</td><td class="r">' + F.eur(o.toRepay) + '</td><td>' + (rep ? D.fdate(o.repaidDay) : '—') + '</td><td class="r">' + (rep ? F.eur(o.toRepay) : F.eur(0)) + '</td><td>' + D.statusPill(o, st.t) + '</td></tr>';
    }).join('') : '<tr><td colspan="7" class="empty">Aucune opération pour ce filtre.</td></tr>';
    $('repInfo').textContent = L.length ? ((r.page - 1) * PER + 1) + '–' + Math.min(r.page * PER, L.length) + ' sur ' + F.int(L.length) : '0 résultat'; if (L.length) $('repInfo').textContent += ' · échantillon : 1 opération affichée pour %s'.replace('%s', D.W);
    $('repPage').textContent = 'Page ' + r.page + ' / ' + pages;
    $('repPrev').disabled = r.page <= 1; $('repNext').disabled = r.page >= pages;
  }
  document.querySelectorAll('[data-rf]').forEach(function (b) { b.addEventListener('click', function () { document.querySelectorAll('[data-rf]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); st.rep.f = b.getAttribute('data-rf'); st.rep.page = 1; renderRepayments(); }); });
  $('repPrev').addEventListener('click', function () { st.rep.page--; renderRepayments(); });
  $('repNext').addEventListener('click', function () { st.rep.page++; renderRepayments(); });

  /* ---------- Analyse financière ---------- */
  function renderFinance() {
    var a = D.aggregate(st.f, st.t), p = prevAgg(), s = D.series(st.f, st.t);
    $('finKpis').innerHTML =
      kpi('Frais générés', F.eur(a.fees, 0), delta(a.fees, p && p.fees) + vs(p), '', '5,5 % du montant des avances de la période.') +
      kpi('Revenus banque', F.eur(a.feesBank, 0), 'Encaissés : ' + F.eur(a.collectedBank, 0), 'pu', 'Part banque (4,5 %) des frais générés ; « encaissés » = perçus via les remboursements de la période.') +
      kpi('Revenus Earnly', F.eur(a.feesEarnly, 0), 'Encaissés : ' + F.eur(a.collectedEarnly, 0), '', 'Part Earnly (1 %) des frais générés.') +
      kpi('Volume avancé', F.eur(a.advanced, 0), F.int(a.count) + ' avances · moy. ' + F.eur(a.avg, 0));
    $('finChartSub').textContent = periodLabel() + ' · par ' + s.kind;
    $('finChart').innerHTML = D.barSVG(s.labels, [{ v: s.feesBank, c: '#7c3aed', n: 'Part banque' }, { v: s.feesEarnly, c: '#0f172a', n: 'Part Earnly' }], { stacked: true, label: 'Commissions par ' + s.kind });
    $('finSplit').innerHTML = splitBlock(a);
    var B = [[0, 50, '20 – 50 €'], [50, 100, '51 – 100 €'], [100, 200, '101 – 200 €'], [200, 300, '201 – 300 €'], [300, 1e9, 'Plus de 300 €']], cnt = B.map(function () { return 0; }), tot = 0;
    var cyc = [0, 0, 0, 0, 0, 0];
    D.ops.forEach(function (o) { if (o.day < st.f || o.day > st.t) return; tot += D.W; for (var i = 0; i < B.length; i++) if (o.amount > B[i][0] && o.amount <= B[i][1]) { cnt[i] += D.W; break; } cyc[Math.min(5, Math.floor((o.days - 1) / 5))] += D.W; });
    $('finDist').innerHTML = B.map(function (b, i) { return '<div class="r"><div><span>' + b[2] + '</span><b>' + F.int(cnt[i]) + ' · ' + F.pct(tot ? cnt[i] / tot : 0, 0) + '</b></div><div class="bar"><i class="b-pu" style="width:' + (tot ? cnt[i] / tot * 100 : 0) + '%"></i></div></div>'; }).join('');
    $('finCycle').innerHTML = D.barSVG(['J1–5', 'J6–10', 'J11–15', 'J16–20', 'J21–25', 'J26–30'], [{ v: cyc, c: '#22c68a', n: 'Avances' }], { label: 'Avances selon le jour du cycle', fmt: F.int, ticks: 6 });
    $('finTblSub').textContent = periodLabel() + ' · regroupement par ' + s.kind;
    var T = { c: 0, v: 0, b: 0, e: 0, r: 0 };
    $('finBody').innerHTML = s.labels.map(function (l, i) {
      var fees = s.feesBank[i] + s.feesEarnly[i]; T.c += s.count[i]; T.v += s.advanced[i]; T.b += s.feesBank[i]; T.e += s.feesEarnly[i]; T.r += s.repaid[i];
      return '<tr><td>' + l + '</td><td class="r">' + F.int(s.count[i]) + '</td><td class="r">' + F.eur(s.advanced[i]) + '</td><td class="r">' + F.eur(s.count[i] ? s.advanced[i] / s.count[i] : 0) + '</td><td class="r">' + F.eur(fees) + '</td><td class="r">' + F.eur(s.feesBank[i]) + '</td><td class="r">' + F.eur(s.feesEarnly[i]) + '</td><td class="r">' + F.eur(s.repaid[i]) + '</td></tr>';
    }).reverse().join('');
    $('finFoot').innerHTML = '<tr><td><b>Total</b></td><td class="r"><b>' + F.int(T.c) + '</b></td><td class="r"><b>' + F.eur(T.v) + '</b></td><td class="r"><b>' + F.eur(T.c ? T.v / T.c : 0) + '</b></td><td class="r"><b>' + F.eur(T.b + T.e) + '</b></td><td class="r"><b>' + F.eur(T.b) + '</b></td><td class="r"><b>' + F.eur(T.e) + '</b></td><td class="r"><b>' + F.eur(T.r) + '</b></td></tr>';
    $('finCsv').onclick = function () {
      csv('earnly-demo-volumes-' + D.iso(st.f) + '_' + D.iso(st.t) + '.csv', ['DONNEES FICTIVES - Periode', 'Avances', 'Volume', 'Frais', 'Part banque', 'Part Earnly', 'Rembourse'],
        s.labels.map(function (l, i) { return [l, s.count[i], dec(s.advanced[i]), dec(s.feesBank[i] + s.feesEarnly[i]), dec(s.feesBank[i]), dec(s.feesEarnly[i]), dec(s.repaid[i])]; }));
      log('Export CSV des volumes par période'); window.eaToast('Export réalisé (données fictives).');
    };
  }

  /* ---------- Paramètres ---------- */
  document.querySelectorAll('input[name=feeMode]').forEach(function (r) {
    r.checked = r.value === S.feeMode;
    r.addEventListener('change', function () { S.feeMode = r.value; save(); log('Modalité de perception des frais : ' + (r.value === 'added' ? 'ajoutés au remboursement' : 'retenus sur le versement')); renderSim(); window.eaToast('Modalité de simulation mise à jour.'); });
  });
  function renderSim() {
    var box = $('setSim'), v = function (n) { var x = num(box.querySelector('[name=' + n + ']').value); return x == null ? 0 : x; };
    var r = E.quote({ salary: v('salary'), days: v('days'), alreadyAdvanced: v('already'), amount: v('amount'), feeMode: S.feeMode });
    $('setSimOut').innerHTML = (r.errors.length ? '<div class="callout am" role="alert" style="margin-bottom:14px"><span>' + r.errors.map(function (e) { return esc(e.message); }).join(' ') + '</span></div>' : '') +
      '<div class="rows"><div><span>Salaire acquis</span><b>' + F.eur(r.earned) + '</b></div><div><span>Plafond (40 %)</span><b>' + F.eur(r.ceiling) + '</b></div><div><span>Disponible</span><b>' + F.eur(r.available) + '</b></div>' +
      '<div><span>Frais (5,5 %)</span><b>' + F.eur(r.fees.total) + '</b></div><div class="sub-row"><span>Part banque</span><b>' + F.eur(r.fees.bank) + '</b></div><div class="sub-row"><span>Part Earnly</span><b>' + F.eur(r.fees.earnly) + '</b></div>' +
      '<div class="tot hl"><span>Versé au client</span><b>' + F.eur(r.netReceived) + '</b></div><div class="tot"><span>Remboursé à la paie</span><b>' + F.eur(r.toRepay) + '</b></div></div>';
  }
  $('setSim').addEventListener('input', renderSim);

  function renderAccess() {
    $('accBody').innerHTML = S.users.map(function (u, i) {
      return '<tr><td>' + esc(u.email) + '</td><td><select class="in sel" style="height:34px;font-size:13px;width:auto" data-role="' + i + '" aria-label="Rôle de ' + esc(u.email) + '">' + ['Administrateur', 'Analyste', 'Lecture seule'].map(function (r) { return '<option' + (r === u.role ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select></td><td>' + D.fdate(u.added) + '</td><td class="r"><button class="btn btn-g btn-xs" type="button" data-del="' + i + '">Retirer</button></td></tr>';
    }).join('') || '<tr><td colspan="4" class="empty">Aucun utilisateur.</td></tr>';
  }
  $('accBody').addEventListener('change', function (e) {
    var i = e.target.getAttribute('data-role'); if (i == null) return;
    var admins = S.users.filter(function (u) { return u.role === 'Administrateur'; }).length;
    if (S.users[i].role === 'Administrateur' && admins === 1 && e.target.value !== 'Administrateur') { e.target.value = 'Administrateur'; window.eaToast('Au moins un administrateur est requis.'); return; }
    S.users[i].role = e.target.value; save(); log('Rôle de ' + S.users[i].email + ' : ' + e.target.value);
  });
  $('accBody').addEventListener('click', function (e) {
    var b = e.target.closest('[data-del]'); if (!b) return; var i = +b.getAttribute('data-del'), u = S.users[i];
    if (u.role === 'Administrateur' && S.users.filter(function (x) { return x.role === 'Administrateur'; }).length === 1) { window.eaToast('Impossible de retirer le dernier administrateur.'); return; }
    if (!confirm('Retirer l’accès de ' + u.email + ' ?')) return;
    S.users.splice(i, 1); save(); log('Accès retiré : ' + u.email); renderAccess();
  });
  $('accForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, em = f.email.value.trim().toLowerCase(), err = f.querySelector('.err');
    var msg = !em ? 'Indiquez une adresse e-mail.' : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em) ? 'Adresse e-mail invalide.' : S.users.some(function (u) { return u.email === em; }) ? 'Cet utilisateur a déjà un accès.' : '';
    err.textContent = msg; f.email.setAttribute('aria-invalid', msg ? 'true' : 'false'); if (msg) { f.email.focus(); return; }
    S.users.push({ email: em, role: f.role.value, added: D.today }); save(); log('Accès ajouté : ' + em + ' (' + f.role.value + ')'); f.reset(); renderAccess(); window.eaToast('Accès ajouté (démonstration, aucune invitation envoyée).');
  });
  function renderAudit() {
    var el = $('audit'); if (!el) return;
    el.innerHTML = S.audit.length ? S.audit.slice(0, 8).map(function (a) { return '<li class="done"><div>' + esc(a.m) + '<small>' + new Date(a.t).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) + '</small></div></li>'; }).join('') : '<li><div>Aucune action pour le moment.<small>Les modifications de paramètres et d’accès apparaîtront ici.</small></div></li>';
  }
  $('resetDemo').addEventListener('click', function () {
    if (!confirm('Réinitialiser les paramètres, les accès et le journal de la démonstration ?')) return;
    S = JSON.parse(JSON.stringify(DEF)); save();
    document.querySelectorAll('input[name=feeMode]').forEach(function (r) { r.checked = r.value === S.feeMode; });
    renderAccess(); renderAudit(); renderSim(); window.eaToast('Démonstration réinitialisée.');
  });


  /* ---------- Hypothèses de la banque (Simulation) ---------- */
  if (S.costRate == null) S.costRate = 3.5;   // coût de refinancement annuel, hypothèse modifiable
  if (S.lossRate == null) S.lossRate = 1;     // taux de perte de stress, hypothèse modifiable
  if (S.simV !== 2) { S.simV = 2; S.clients = D.BANK_CLIENTS; S.adopt = 12; S.freq = 8; S.avg = null; } // base de clients et hypothèses d'usage (fictives)
  [['costRate', 3.5, 0, 10], ['lossRate', 1, 0, 10], ['clients', D.BANK_CLIENTS, 100000, 10000000], ['adopt', 12, 1, 50], ['freq', 8, 1, 24]].forEach(function (k) { var v = +S[k[0]]; S[k[0]] = isFinite(v) && v >= k[2] && v <= k[3] ? v : k[1]; });
  function avgDays(f, t) { var n = 0, d = 0; D.ops.forEach(function (o) { if (o.day >= f && o.day <= t) { n++; d += o.due - o.day; } }); return n ? d / n : 15; }
  function observedLoss() { var a = 0, u = 0; D.ops.forEach(function (o) { if (o.due <= D.today - 31) { a += o.amount; if (o.status === 'unpaid') u += o.amount; } }); return a ? u / a : 0; }

  /* ---------- Rentabilité ---------- */
  function renderProfit() {
    var a = D.aggregate(st.f, st.t), dur = avgDays(st.f, st.t);
    var cost = E.round2(a.advanced * S.costRate / 100 * dur / 365);
    var loss = 0; D.ops.forEach(function (o) { if (o.day >= st.f && o.day <= st.t && D.statusAt(o, D.today) === 'unpaid') loss += o.amount * D.W; });
    loss = E.round2(loss);
    var net = E.round2(a.feesBank - cost - loss);
    $('pfKpis').innerHTML = kpi('Revenus banque (4,5 %)', F.eur(a.feesBank, 0), F.int(a.count) + ' avances', 'pu') + kpi('Coût de financement', (cost ? '−' : '') + F.eur(cost, 0), S.costRate.toLocaleString('fr-FR') + ' % / an · ' + Math.round(dur) + ' j en moyenne') + kpi('Pertes constatées', (loss ? '−' : '') + F.eur(loss, 0), 'Impayés de plus de 30 jours') + kpi('Résultat net banque', F.eur(net, 0), a.advanced ? F.pct(net / a.advanced, 2) + ' du volume' : '—');
    var rows = [['Volume avancé', 'Somme des avances émises', a.advanced, ''], ['Frais de service', 'Volume × 5,5 %', a.fees, ''], ['Part Earnly', 'Volume × 1 %', -a.feesEarnly, 'sub'], ['Revenus banque', 'Volume × 4,5 %', a.feesBank, 'tot'],
      ['Coût de financement', 'Volume × ' + S.costRate.toLocaleString('fr-FR') + ' % × ' + Math.round(dur) + ' j / 365', -cost, 'sub'], ['Pertes', 'Avances impayées au-delà de 30 jours', -loss, 'sub'], ['Résultat net banque', 'Revenus − financement − pertes', net, 'tot']];
    $('pfBody').innerHTML = rows.map(function (r) { return '<tr' + (r[3] === 'tot' ? ' style="background:var(--surface-2)"' : '') + '><td>' + (r[3] === 'tot' ? '<b>' + r[0] + '</b>' : r[0]) + '</td><td class="muted">' + r[1] + '</td><td class="r"><b' + (r[2] < 0 ? ' style="color:var(--red)"' : r[3] === 'tot' ? ' style="color:var(--p1)"' : '') + '>' + (r[2] < 0 ? '−' : '') + F.eur(Math.abs(r[2])) + '</b></td></tr>'; }).join('');
    var u = unit(S.costRate, E.round2(observedLoss() * 100), dur);
    $('pfUnit').innerHTML = unitBlock(u);
  }
  function unit(costRate, lossPct, dur) {
    var f = E.fees(100), c = E.round2(100 * costRate / 100 * dur / 365), l = E.round2(lossPct);
    return { fee: f.total, earnly: f.earnly, bank: f.bank, cost: c, loss: l, net: E.round2(f.bank - c - l), dur: dur };
  }
  function unitBlock(u) {
    var max = u.fee, seg = function (v, c) { return '<i style="width:' + Math.max(0, v / max * 100) + '%;background:' + c + '"></i>'; };
    return '<div class="bar" style="height:14px">' + seg(Math.max(0, u.net), '#7c3aed') + seg(u.cost, '#a78bfa') + seg(u.loss, '#f59e0b') + seg(u.earnly, '#0f172a') + '</div>' +
      '<div class="rows" style="margin-top:16px"><div><span>Frais payés par le client</span><b>' + F.eur(u.fee) + '</b></div><div class="sub-row"><span>Part Earnly</span><b>−' + F.eur(u.earnly) + '</b></div><div class="sub-row"><span>Coût de financement (' + Math.round(u.dur) + ' j)</span><b>−' + F.eur(u.cost) + '</b></div><div class="sub-row"><span>Pertes (taux ' + u.loss.toLocaleString('fr-FR',{maximumFractionDigits:2}) + ' %)</span><b>−' + F.eur(u.loss) + '</b></div><div class="tot"><span>Marge nette banque</span><b style="color:' + (u.net >= 0 ? 'var(--p1)' : 'var(--red)') + '">' + F.eur(u.net) + '</b></div></div>' +
      '<div class="legend"><span><i style="background:#7c3aed"></i>Marge</span><span><i style="background:#a78bfa"></i>Financement</span><span><i style="background:#f59e0b"></i>Pertes</span><span><i style="background:#0f172a"></i>Earnly</span></div>';
  }

  /* ---------- Pilote (12 semaines fictives) ---------- */
  function renderPilot() {
    var W = [], start = D.today - 83;
    for (var w = 0; w < 12; w++) { var f = start + w * 7, t = f + 6, a = D.aggregate(f, t); W.push({ f: f, t: t, a: a }); }
    var tot = D.aggregate(start, D.today);
    var first = W[0].a, last = W[11].a;
    $('plKpis').innerHTML = kpi('Clients actifs', F.int(tot.activeClients), 'Sur 12 semaines') + kpi('Avances', F.int(tot.count), 'Moyenne ' + F.eur(tot.avg, 0)) + kpi('Volume avancé', F.eur(tot.advanced, 0), delta(last.advanced, first.advanced) + ' semaine 12 vs 1') + kpi('Revenus banque', F.eur(tot.feesBank, 0), '4,5 % du volume', 'pu');
    $('plChart').innerHTML = D.barSVG(W.map(function (x, i) { return 'S' + (i + 1); }), [{ v: W.map(function (x) { return x.a.advanced; }), c: '#7c3aed', n: 'Volume' }], { label: 'Volume avancé par semaine', ticks: 12 });
    var ontime = tot.dueCount ? tot.repaidOnTime / tot.dueCount : 0, lossObs = observedLoss();
    var goals = [['Remboursé à l’échéance', ontime, 0.95, F.pct(ontime, 1), '≥ 95 %'], ['Taux de perte observé', 1 - lossObs * 10, 0.9, F.pct(lossObs, 2), '≤ 1 %'], ['Part du plafond utilisée en moyenne', avgUse(start), 1, '≈ ' + F.pct(avgUse(start), 0), 'suivi'], ['Avances par client actif', Math.min(1, tot.count / Math.max(1, tot.activeClients) / 4), 1, (tot.count / Math.max(1, tot.activeClients)).toLocaleString('fr-FR', { maximumFractionDigits: 1 }), 'suivi']];
    $('plGoals').innerHTML = goals.map(function (g) { return '<div class="r"><div><span>' + g[0] + ' <span class="muted xs">objectif ' + g[4] + '</span></span><b>' + g[3] + '</b></div><div class="bar"><i class="b-gr" style="width:' + Math.max(4, Math.min(100, g[1] / g[2] * 100)) + '%"></i></div></div>'; }).join('');
    $('plBody').innerHTML = W.map(function (x, i) { var a = x.a; return '<tr><td><b>S' + (i + 1) + '</b> <span class="muted xs">' + D.fdate(x.f).slice(0, 5) + ' – ' + D.fdate(x.t).slice(0, 5) + '</span></td><td class="r">' + F.int(a.activeClients) + '</td><td class="r">' + F.int(a.count) + '</td><td class="r">' + F.eur(a.advanced, 0) + '</td><td class="r">' + F.eur(a.avg) + '</td><td class="r">' + F.eur(a.feesBank) + '</td><td class="r">' + (a.dueCount ? F.pct(a.repaidOnTime / a.dueCount, 1) : '—') + '</td></tr>'; }).join('');
  }
  function avgUse(f) { var s = 0, n = 0; D.ops.forEach(function (o) { if (o.day >= f) { s += o.amount / o.ceiling; n++; } }); return n ? s / n : 0; }

  /* ---------- Simulation (base annuelle de clients) ---------- */
  var smCost = $('smCost'), smLoss = $('smLoss'), smClients = $('smClients'), smAdopt = $('smAdopt'), smFreq = $('smFreq'), smAvg = $('smAvg');
  var obsAvg = (function () { var a = D.aggregate(D.today - 364, D.today); return a.avg || 150; })();
  if (S.avg == null) S.avg = Math.max(50, Math.min(600, Math.round(obsAvg / 10) * 10));
  var SM = [smCost, smLoss, smClients, smAdopt, smFreq, smAvg];
  smCost.value = S.costRate; smLoss.value = S.lossRate; smClients.value = S.clients; smAdopt.value = S.adopt; smFreq.value = S.freq; smAvg.value = S.avg;
  function paintR(r) { r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100) + '%'); }
  function renderSimTab() {
    SM.forEach(paintR);
    var nf = function (v, d) { return (+v).toLocaleString('fr-FR', { maximumFractionDigits: d || 0 }); };
    $('smCostV').textContent = nf(S.costRate, 1) + ' %';
    $('smLossV').textContent = nf(S.lossRate, 1) + ' %';
    $('smClientsV').textContent = nf(S.clients) + ' clients';
    $('smAdoptV').textContent = nf(S.adopt) + ' %';
    $('smFreqV').textContent = nf(S.freq) + ' / an';
    $('smAvgV').textContent = F.eur(S.avg, 0);
    $('smObs').textContent = F.pct(observedLoss(), 2);
    $('smAvgObs').textContent = F.eur(obsAvg, 0);
    var dur = avgDays(D.today - 89, D.today), u = unit(S.costRate, S.lossRate, dur);
    var users = Math.round(S.clients * S.adopt / 100), nAdv = users * S.freq, vol = nAdv * S.avg, k = vol / 100;
    var fv = E.fees(vol), yr = function (lp) { return fv.bank - vol * S.costRate / 100 * dur / 365 - vol * lp / 100; };
    var Y = { fee: fv.total, earnly: fv.earnly, bank: fv.bank, cost: vol * S.costRate / 100 * dur / 365, loss: vol * S.lossRate / 100 }; Y.net = Y.bank - Y.cost - Y.loss;
    var row = function (l, v, st) { return '<div' + (st ? ' class="' + st + '"' : '') + '><span>' + l + '</span><b' + (st === 'tot' ? ' style="color:' + (v >= 0 ? 'var(--p1)' : 'var(--red)') + '"' : '') + '>' + (typeof v === 'string' ? v : (v < 0 ? '−' : '') + F.eur(Math.abs(v), 0)) + '</b></div>'; };
    $('smOut').innerHTML =
      '<div class="rows">' +
        row('Clients de la banque', nf(S.clients)) +
        row('Utilisateurs du service (' + nf(S.adopt) + ' %)', nf(users)) +
        row('Avances dans l’année', nf(nAdv)) +
        row('Volume avancé sur l’année', vol) +
      '</div>' +
      '<div class="rows" style="margin-top:14px">' +
        row('Frais payés par les utilisateurs (5,5 %)', Y.fee) +
        row('Part Earnly (1 %)', -Y.earnly, 'sub-row') +
        row('Revenus banque (4,5 %)', Y.bank) +
        row('Coût de financement (' + Math.round(dur) + ' j en moyenne)', -Y.cost, 'sub-row') +
        row('Pertes (' + nf(S.lossRate, 1) + ' %)', -Y.loss, 'sub-row') +
        row('Marge nette banque sur l’année', Y.net, 'tot') +
      '</div>' +
      '<div style="margin-top:16px">' + unitBlock(u) + '</div>' +
      '<p class="xs muted" style="margin-top:10px">Estimation à partir de vos hypothèses, ni prévision ni engagement. La base de ' + nf(D.BANK_CLIENTS) + ' clients est un point de départ fictif et modifiable.</p>';
    var L = [], V = [];
    for (var lp = 0; lp <= 6; lp++) { L.push(lp + ' %'); V.push(Math.max(0, yr(lp))); }
    $('smChart').innerHTML = D.barSVG(L, [{ v: V, c: '#7c3aed', n: 'Marge nette annuelle' }], { label: 'Marge nette annuelle selon le taux de perte', fmt: function (v) { return F.eur(v, 0); }, ticks: 7 }) + '<p class="xs muted" style="margin-top:6px">Pour ' + nf(S.clients) + ' clients. Au-delà de ' + (u.bank - u.cost).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' % de pertes, la marge devient nulle.</p>';
  }
  SM.forEach(function (r) { r.addEventListener('input', function () { S.costRate = +smCost.value; S.lossRate = +smLoss.value; S.clients = +smClients.value; S.adopt = +smAdopt.value; S.freq = +smFreq.value; S.avg = +smAvg.value; save(); renderSimTab(); }); });

  /* ---------- API : bac à sable partagé (api.js) + journal des webhooks ---------- */
  function renderApi() {
    var ev = []; D.ops.slice(-40).forEach(function (o) {
      ev.push({ t: o.day, h: 9 + (+o.id.slice(3) % 9), n: 'advance.created', o: o.id, a: o.amount });
      if (o.repaidDay != null) ev.push({ t: o.repaidDay, h: 7, n: 'advance.repaid', o: o.id, a: o.toRepay });
      else if (D.statusAt(o) === 'late') ev.push({ t: o.due + 1, h: 7, n: 'advance.late', o: o.id, a: o.toRepay });
    });
    ev.sort(function (x, y) { return y.t - x.t || y.h - x.h; });
    $('apiLog').innerHTML = ev.slice(0, 12).map(function (x) { return '<tr><td class="mono">' + D.iso(x.t) + ' ' + String(x.h).padStart(2, '0') + ':' + String((x.a * 7) % 60 | 0).padStart(2, '0') + '</td><td><code class="ev">' + x.n + '</code></td><td class="mono">' + x.o + '</td><td class="r">' + F.eur(x.a) + '</td><td><span class="pill gr">200 OK</span></td></tr>'; }).join('');
  }

  /* ---------- Guide intégré ---------- */
  var GUIDE = {
    overview: ['L’essentiel de l’activité sur la période choisie.', ['Les 8 cartes résument volumes, remboursements et revenus. Le pourcentage compare à la période précédente de même durée.', 'Le « i » de chaque carte donne la définition exacte du chiffre.', 'Le graphique montre l’évolution des montants avancés et remboursés.'], ['Changer la période (7 j, 30 j, 90 j, 12 mois ou dates).', 'Cliquer une avance récente pour voir son détail.']],
    advances: ['Toutes les avances versées, une par ligne.', ['Les cartes en haut totalisent les avances qui correspondent aux filtres.', 'Le statut indique où en est chaque avance : à rembourser, remboursée, en retard, impayée.', 'La colonne Rapprochement signale les remboursements à pointer en comptabilité.'], ['Rechercher un identifiant d’avance ou de client.', 'Filtrer par statut ou par montant, trier en cliquant un titre de colonne.', 'Cliquer une ligne pour le détail et l’historique.', 'Exporter la liste au format CSV.']],
    repayments: ['Ce qui a été récupéré, ce qui est attendu, ce qui pose problème.', ['« En attente » : avances dont la date de paie n’est pas encore arrivée.', '« En retard » : date de paie dépassée depuis 30 jours au plus.', '« Impayés » : plus de 30 jours après la date de paie.', 'Le tableau des échéances annonce les montants attendus aux prochaines paies.'], ['Filtrer par situation avec les boutons au-dessus du tableau.', 'Cliquer une ligne pour le détail de l’avance.']],
    finance: ['Les frais générés et leur répartition.', ['Frais de service = 5,5 % du montant avancé, payés par le client.', 'Répartition : 4,5 % pour la banque, 1 % pour Earnly.', '« Encaissés » : frais effectivement perçus grâce aux remboursements de la période.', 'La répartition par montant et par jour du cycle aide à comprendre les usages.'], ['Changer la période pour comparer les mois ou les semaines.']],
    profit: ['Ce que le service rapporte réellement à la banque.', ['Résultat net = revenus banque (4,5 %) − coût de financement − pertes.', 'Le coût de financement dépend du taux annuel et de la durée moyenne d’une avance (environ 2 semaines).', 'Le bloc « pour 100 € avancés » montre la marge unitaire.'], ['Modifier le coût de financement et le taux de perte dans l’onglet Simulation.']],
    pilot: ['La lecture d’un pilote de 12 semaines, semaine par semaine.', ['Chaque ligne donne les clients actifs, les avances, le volume et le taux de remboursement à l’échéance.', 'Les objectifs comparent les résultats aux seuils de réussite d’un pilote.'], ['Utiliser ce tableau comme modèle de suivi pour un vrai pilote.']],
    sim: ['Projeter une année selon vos propres hypothèses.', ['Base de clients × part d’utilisateurs × avances par an × montant moyen = volume annuel.', 'Les revenus, le coût de financement et les pertes en découlent ; le graphique montre la marge selon le taux de perte.'], ['Déplacer les curseurs : tout se recalcule immédiatement.', 'Vos réglages sont conservés dans ce navigateur.']],
    api: ['Tester l’intégration technique sans écrire de code.', ['Les 7 étapes suivent le parcours réel : authentification, profil de paie, disponible, devis, avance, versement, remboursement.', 'Chaque réponse est calculée par le moteur Earnly ; les webhooks émis s’affichent à droite.'], ['Cliquer « Jouer tout le parcours », puis modifier un montant pour provoquer une erreur.', 'Ouvrir la documentation complète pour les détails et les exemples de code.']],
    settings: ['Les règles du service et l’administration.', ['Les règles de calcul (40 %, 5,5 %, répartition 4,5 % / 1 %) sont fixes et appliquées partout.', 'La modalité de perception des frais se règle ici.', 'Le journal conserve les actions des administrateurs.'], ['Inviter un utilisateur et choisir son rôle (administrateur, analyste, lecture).']]
  };
  var GLOSS = [['Salaire acquis', 'Salaire mensuel × jours écoulés depuis la dernière paie ÷ 30.'], ['Plafond', '40 % du salaire acquis.'], ['Disponible', 'Plafond moins les avances en cours.'], ['Frais de service', '5,5 % du montant avancé, payés par le client : 4,5 % banque, 1 % Earnly.'], ['Échéance', 'Date de la paie suivante, où l’avance et les frais sont prélevés.'], ['Rapprochement', 'Pointage comptable d’un remboursement reçu avec l’avance correspondante.'], ['Webhook', 'Notification envoyée automatiquement au système de la banque à chaque changement d’état.']];
  var help = $('help');
  function renderHelp() {
    var g = GUIDE[st.tab] || GUIDE.overview, li = function (a) { return '<ul class="help-l">' + a.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>'; };
    $('hTitle').textContent = TABS[st.tab][1];
    $('hBody').innerHTML = '<p class="help-lead">' + g[0] + '</p><h3 class="help-h">Comment lire cet écran</h3>' + li(g[1]) + '<h3 class="help-h">Ce que vous pouvez faire</h3>' + li(g[2]) +
      '<h3 class="help-h">Lexique</h3><dl class="help-g">' + GLOSS.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + x[1] + '</dd>'; }).join('') + '</dl>' +
      '<p class="xs muted" style="margin-top:18px">Toutes les données de cette console sont fictives.</p>';
  }
  function openHelp() { renderHelp(); help.classList.add('open'); help.setAttribute('aria-hidden', 'false'); help.querySelector('.x').focus({ preventScroll: true }); }
  function closeHelp() { help.classList.remove('open'); help.setAttribute('aria-hidden', 'true'); }
  $('helpBtn').addEventListener('click', openHelp);
  help.addEventListener('click', function (e) { if (e.target.closest('[data-hclose]')) closeHelp(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && help.classList.contains('open')) closeHelp(); });
  try { if (!localStorage.getItem('earnly.console.welcome')) $('welcome').hidden = false; } catch (e) {}
  $('welcomeOk').addEventListener('click', function () { $('welcome').hidden = true; try { localStorage.setItem('earnly.console.welcome', '1'); } catch (e) {} });
  $('welcomeGuide').addEventListener('click', openHelp);

  /* ---------- Rendu ---------- */
  function render() {
    ({ overview: renderOverview, advances: renderAdvances, repayments: renderRepayments, finance: renderFinance, profit: renderProfit, pilot: renderPilot, sim: renderSimTab, api: renderApi, settings: function () { renderSim(); renderAccess(); renderAudit(); } })[st.tab]();
  }
  var fromHash = Object.keys(TABS).filter(function (k) { return '#' + TABS[k][0] === location.hash; })[0];
  window.addEventListener('hashchange', function () { var k = Object.keys(TABS).filter(function (k) { return '#' + TABS[k][0] === location.hash; })[0]; if (k && k !== st.tab) show(k, false); });
  show(fromHash || 'overview', !!fromHash);
})();
