/* Earnly — console bancaire de démonstration (affichage et interactions).
 * Données : EarnlyDemo (fictives). Règles : Earnly (core.js). Calculs bancaires : EarnlyBank (console-engine.js).
 * Pour brancher une banque réelle, remplacer EarnlyDemo par un client d'API exposant les mêmes opérations — voir README.
 */
(function () {
  'use strict';
  var E = window.Earnly, D = window.EarnlyDemo, B = window.EarnlyBank; if (!E || !D || !B) return;
  var F = E.fmt, T = D.today, W = D.W, $ = function (id) { return document.getElementById(id); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var on = function (id, ev, fn) { $(id).addEventListener(ev, fn); };
  var EMBED = document.documentElement.classList.contains('embed');
  var PU = '#7c3aed', PU2 = '#a78bfa', GR = '#0f9d6a', INK = '#0f172a', AM = '#d97706', RD = '#b42318';
  var toast = function (m) { window.eaToast(m); };
  var nf = function (v, d) { return (+v).toLocaleString('fr-FR', { maximumFractionDigits: d || 0 }); };
  var M = function (v) { return (v < 0 ? '−' : '') + F.eurShort(Math.abs(v)); };                 // montant court
  var S0 = function (v) { return (v < -0.5 ? '−' : '') + F.eur(Math.abs(v), 0); };                // montant signé, sans centimes

  var J = function (n) { return n + (n > 1 ? ' jours' : ' jour'); };

  /* ---------- État (navigateur uniquement) ---------- */
  var KEY = 'earnly.console.v3';
  var DEF = { role: 'all', feeMode: 'added', costRate: 3.5, line: 60, prov: [0.6, 55, 90], rcn: {}, rec: {}, susp: {}, dil: {}, sim: null, audit: [], users: [
    { email: 'direction.produit@banque-demo.example', role: 'Administrateur', added: T - 140 },
    { email: 'controle.gestion@banque-demo.example', role: 'Analyste', added: T - 96 },
    { email: 'audit.interne@banque-demo.example', role: 'Lecture seule', added: T - 31 }] };
  var S, clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { S = null; }
  S = Object.assign(clone(DEF), S && typeof S === 'object' ? S : {});
  if (!Array.isArray(S.users) || !S.users.length) S.users = clone(DEF.users);
  if (!Array.isArray(S.audit)) S.audit = [];
  if (!Array.isArray(S.prov) || S.prov.length !== 3 || S.prov.some(function (x) { return !(x >= 0 && x <= 100); })) S.prov = DEF.prov.slice();
  if (!(S.costRate >= 0 && S.costRate <= 20)) S.costRate = DEF.costRate;
  if (!(S.line > 0 && S.line <= 10000)) S.line = DEF.line;
  if (S.feeMode !== 'deducted') S.feeMode = 'added';
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function log(m) { S.audit.unshift({ t: Date.now(), m: m }); S.audit = S.audit.slice(0, 50); save(); renderAudit(); }
  var hyp = function () { return { costRate: S.costRate, prov: S.prov }; };

  var PER = 15, st = { f: T - 29, t: T, tab: null, adv: { q: '', s: '', min: '', max: '', sort: 'day', dir: -1, page: 1 }, rep: { f: 'all', page: 1 }, col: { f: 'all', page: 1, sel: {} }, cli: { f: 'all', q: '', page: 1 }, lg: T };

  /* ---------- Écrans, groupes et métiers ---------- */
  var I = { grid: '<rect x="3" y="3" width="6" height="6" rx="1.2"/><rect x="11" y="3" width="6" height="6" rx="1.2"/><rect x="3" y="11" width="6" height="6" rx="1.2"/><rect x="11" y="11" width="6" height="6" rx="1.2"/>', doc: '<path d="M5 2.5h7l3.5 3.5v11.500H5zM8 10h5M8 13.500h5"/>', out: '<path d="M4 10h12M11 5l5 5-5 5"/>', inn: '<path d="M16 10H4M9 5l-5 5 5 5"/>', bell: '<path d="M10 3 2 17h16L10 3ZM10 8v4M10 14.500v.1"/>', user: '<circle cx="10" cy="7" r="3.300"/><path d="M3.500 17c.7-3.300 3.200-5 6.500-5s5.800 1.700 6.500 5"/>', risk: '<path d="M10 2.500 4 5v5c0 3.800 2.500 6.300 6 7.500 3.500-1.200 6-3.700 6-7.500V5z"/>', check: '<rect x="3" y="3" width="14" height="14" rx="2"/><path d="m6.500 10 2.500 2.500 4.500-5"/>', wave: '<path d="M2.500 13c2.500 0 2.500-6 5-6s2.500 6 5 6 2.500-6 5-6"/>', book: '<path d="M4 3.500h12v13H4zM10 3.500v13M6 7h2M12 7h2M12 10h2"/>', coin: '<circle cx="10" cy="10" r="7"/><path d="M12.800 7.500A3.700 3.700 0 1 0 12.800 12.500M6 9h5M6 11h5"/>', bars: '<path d="M4 17V9M8.500 17V4M13 17v-6M18 17H2"/>', slide: '<path d="M4 5h12M4 10h12M4 15h12"/><circle cx="8" cy="5" r="1.600" fill="currentColor"/><circle cx="13" cy="10" r="1.600" fill="currentColor"/><circle cx="6" cy="15" r="1.600" fill="currentColor"/>', flag: '<path d="M4 17V3l11 4-11 4"/>', code: '<path d="m7 6-4 4 4 4M13 6l4 4-4 4"/>', gear: '<circle cx="10" cy="10" r="2.500"/><path d="M10 2.500v2M10 15.500v2M17.500 10h-2M4.500 10h-2M15.300 4.700l-1.400 1.400M6.100 13.900l-1.400 1.400M15.300 15.300l-1.400-1.400M6.100 6.100 4.700 4.700"/>', phone: '<rect x="6" y="2.500" width="8" height="15" rx="2"/><path d="M9 15h2"/>' };
  var svg = function (k) { return '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' + I[k] + '</svg>'; };
  // clé : [adresse, titre, sous-titre, icône, choix de période, mots de recherche]
  var TABS = {
    overview: ['vue-generale', 'Vue générale', 'Activité, résultat, qualité de l’encours et actions du jour.', 'grid', 1, 'accueil synthese tableau de bord direction'],
    reports: ['rapports', 'Rapports et exports', 'Rapport de comité prêt à imprimer et fichiers pour vos outils.', 'doc', 1, 'pdf csv comite imprimer reporting'],
    advances: ['avances', 'Avances', 'Registre de toutes les avances versées sur la période.', 'out', 1, 'portefeuille registre operations'],
    repayments: ['remboursements', 'Remboursements', 'Montants reçus, échéances à venir et rapprochement.', 'inn', 1, 'echeances prelevement rapprochement'],
    collect: ['recouvrement', 'Recouvrement', 'Dossiers en retard et prochaine action à mener.', 'bell', 0, 'impayes retard relance contentieux'],
    clients: ['clients', 'Clients', 'Situation de chaque client : droits, usage et incidents.', 'user', 0, 'fiche client salaire eligibilite fragile'],
    risk: ['risque', 'Risque de crédit', 'Retards, dépréciations et impayés par génération.', 'risk', 0, 'ifrs 9 provisions phase defaut stage'],
    controls: ['controles', 'Contrôles et conformité', 'Règles recalculées sur toutes les opérations, et points à valider.', 'check', 0, 'conformite audit rgpd dora controle interne'],
    profit: ['rentabilite', 'Rentabilité', 'Du produit net bancaire au résultat du service.', 'coin', 1, 'pnb resultat cout du risque marge'],
    treasury: ['tresorerie', 'Trésorerie', 'Capital à financer aujourd’hui et dans les 30 prochains jours.', 'wave', 0, 'liquidite financement prevision ligne'],
    ledger: ['comptabilite', 'Comptabilité', 'Écritures du jour, balance et relevé Earnly.', 'book', 0, 'ecritures journal balance debit credit facture'],
    finance: ['analyse', 'Commissions et volumes', 'Commissions facturées, répartition et usages.', 'bars', 1, 'analyse financiere revenus'],
    sim: ['simulation', 'Étude de rentabilité', 'Projetez le service sur votre propre base de clients.', 'slide', 0, 'business case simulation scenario hypotheses point mort'],
    pilot: ['pilote', 'Pilote', 'Suivi type d’un pilote de 12 semaines.', 'flag', 0, 'poc test'],
    api: ['api', 'API et intégration', 'Bac à sable et notifications transmises à la banque.', 'code', 0, 'technique webhook si developpeur'],
    settings: ['parametres', 'Paramètres', 'Conditions du service, hypothèses de la banque et accès.', 'gear', 0, 'acces roles utilisateurs taux']
  };
  var GROUPS = [['Pilotage', ['overview', 'reports']], ['Opérations', ['advances', 'repayments', 'collect', 'clients']], ['Risques et conformité', ['risk', 'controls']], ['Finance', ['profit', 'treasury', 'ledger', 'finance']], ['Projet', ['sim', 'pilot', 'api']], ['Administration', ['settings']]];
  var ROLES = {
    all: ['Tous les écrans', '', null],
    dir: ['Direction', 'Résultat, qualité de l’encours, étude de rentabilité', ['overview', 'profit', 'risk', 'sim', 'pilot', 'reports']],
    risk: ['Risques et recouvrement', 'Retards, dépréciations, dossiers à traiter', ['risk', 'collect', 'clients', 'controls', 'overview', 'settings', 'reports']],
    fin: ['Finance et trésorerie', 'Compte de résultat, financement, écritures', ['profit', 'treasury', 'ledger', 'finance', 'repayments', 'overview', 'settings', 'reports']],
    ops: ['Opérations et service client', 'Avances, remboursements, fiches client', ['advances', 'repayments', 'clients', 'collect', 'overview']],
    conf: ['Conformité et audit', 'Contrôles permanents, points à valider, journal', ['controls', 'clients', 'advances', 'ledger', 'settings', 'reports']],
    it: ['Projet et informatique', 'API, pilote, paramétrage', ['api', 'pilot', 'sim', 'settings', 'overview']]
  };
  if (!ROLES[S.role] || EMBED) S.role = 'all';
  $('nav').innerHTML = GROUPS.map(function (g) {
    return '<span class="k" data-g>' + g[0] + '</span>' + g[1].map(function (k) { return '<button role="tab" type="button" id="t-' + k + '" aria-controls="v-' + k + '" aria-selected="false" data-tab="' + k + '">' + svg(TABS[k][3]) + '<span>' + TABS[k][1] + '</span></button>'; }).join('');
  }).join('') + '<a class="site-link" href="espace-client.html" target="_top">' + svg('phone') + 'Voir l’application client</a>';
  $('role').innerHTML = Object.keys(ROLES).map(function (k) { return '<option value="' + k + '">' + ROLES[k][0] + '</option>'; }).join('');
  $('roleCards').innerHTML = Object.keys(ROLES).filter(function (k) { return k !== 'all'; }).map(function (k) { return '<button type="button" data-role-pick="' + k + '"><b>' + ROLES[k][0] + '</b><span>' + ROLES[k][1] + '</span></button>'; }).join('') + '';
  function applyRole() {
    var L = ROLES[S.role][2]; $('role').value = S.role;
    $$('#nav [data-tab]').forEach(function (b) { b.hidden = !!L && L.indexOf(b.getAttribute('data-tab')) < 0; });
    $$('#nav [data-g]').forEach(function (g) { var n = g.nextElementSibling, any = false; while (n && n.hasAttribute('data-tab')) { if (!n.hidden) any = true; n = n.nextElementSibling; } g.hidden = !any; });
  }
  function setRole(k, go) { S.role = k; save(); applyRole(); $('welcome').hidden = true; try { localStorage.setItem('earnly.console.welcome3', '1'); } catch (e) {} var L = ROLES[k][2]; if (go && L) show(L[0]); }
  on('role', 'change', function (e) { setRole(e.target.value, true); });
  on('roleCards', 'click', function (e) { var b = e.target.closest('[data-role-pick]'); if (b) setRole(b.getAttribute('data-role-pick'), true); });
  try { if (!EMBED && !localStorage.getItem('earnly.console.welcome3')) $('welcome').hidden = false; } catch (e) {}

  function show(tab, push) {
    if (!TABS[tab]) tab = 'overview'; st.tab = tab; hidePop();
    var b = $('t-' + tab); if (b.hidden) { S.role = 'all'; save(); applyRole(); } // écran ouvert par un lien : on réaffiche tout le menu
    $$('[data-tab]').forEach(function (x) { var y = x === b; x.setAttribute('aria-selected', String(y)); x.tabIndex = y ? 0 : -1; });
    $$('.view').forEach(function (v) { v.classList.toggle('on', v.id === 'v-' + tab); });
    $('viewTitle').textContent = TABS[tab][1]; $('viewSub').textContent = TABS[tab][2];
    $('periodTools').hidden = !TABS[tab][4];
    if (push !== false) history.replaceState(null, '', '#' + TABS[tab][0]);
    document.title = TABS[tab][1] + ' · Console bancaire Earnly (démonstration)';
    if (window.innerWidth <= 960 && b.parentNode.scrollTo) b.parentNode.scrollTo({ left: b.offsetLeft - 16 });
    render(); if (help.classList.contains('open')) renderHelp();
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tab],[data-goto]'); if (!b) return;
    var f = b.getAttribute('data-f'), t = b.getAttribute('data-tab') || b.getAttribute('data-goto');
    if (f) { if (t === 'collect') setSeg('data-cf', f), st.col.f = f, st.col.page = 1; if (t === 'repayments') setSeg('data-rf', f), st.rep.f = f, st.rep.page = 1; if (t === 'clients') setSeg('data-kf', f), st.cli.f = f, st.cli.page = 1; }
    show(t); window.scrollTo(0, 0);
  });
  on('nav', 'keydown', function (e) {
    var k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!k) return;
    var bs = $$('#nav [data-tab]').filter(function (b) { return !b.hidden; }), i = bs.indexOf(document.activeElement); if (i < 0) return;
    e.preventDefault(); var n = bs[(i + k + bs.length) % bs.length]; show(n.getAttribute('data-tab')); n.focus();
  });
  function setSeg(attr, v) { $$('[' + attr + ']').forEach(function (x) { x.setAttribute('aria-pressed', String(x.getAttribute(attr) === v)); }); }
  function seg(attr, fn) { $$('[' + attr + ']').forEach(function (b) { b.addEventListener('click', function () { setSeg(attr, b.getAttribute(attr)); fn(b.getAttribute(attr)); }); }); }

  /* ---------- Période ---------- */
  var dF = $('dFrom'), dT = $('dTo');
  dF.min = dT.min = D.iso(D.first); dF.max = dT.max = D.iso(T); $('asof').textContent = D.fdate(T);
  function resetPages() { st.adv.page = st.rep.page = 1; }
  seg('data-period', function (p) {
    $('dateRange').classList.toggle('show', p === 'custom');
    if (p === 'custom') { dF.value = D.iso(st.f); dT.value = D.iso(st.t); dF.focus(); return; }
    st.t = T; st.f = T - (+p) + 1; resetPages(); render();
  });
  function onDates() {
    if (!dF.value || !dT.value) return; var f = D.fromIso(dF.value), t = D.fromIso(dT.value);
    if (f > t) { toast('La date de début doit précéder la date de fin.'); return; }
    st.f = Math.max(D.first, Math.min(T, f)); st.t = Math.max(st.f, Math.min(T, t)); resetPages(); render();
  }
  dF.addEventListener('change', onDates); dT.addEventListener('change', onDates);
  function periodLabel() { return 'Du ' + D.fdate(st.f) + ' au ' + D.fdate(st.t); }
  function prevP(fn) { var n = st.t - st.f + 1; return st.f - n >= D.first ? fn(st.f - n, st.f - 1) : null; }

  /* ---------- Info-bulles ---------- */
  var pop = document.createElement('div'); pop.className = 'pop'; pop.hidden = true; document.body.appendChild(pop);
  function hidePop() { pop.hidden = true; }
  function showPop(html, x, y) { pop.innerHTML = html; pop.hidden = false; var r = pop.getBoundingClientRect(); pop.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x + 12)) + 'px'; pop.style.top = (y + r.height + 20 > innerHeight ? y - r.height - 10 : y + 14) + 'px'; }
  ['mouseover', 'focusin'].forEach(function (ev) { document.addEventListener(ev, function (e) { var t = e.target.closest && e.target.closest('[data-tip]'); if (t) { var r = t.getBoundingClientRect(); showPop(esc(t.getAttribute('data-tip')), r.left, r.bottom - 8); } }); });
  ['mouseout', 'focusout'].forEach(function (ev) { document.addEventListener(ev, function (e) { if (e.target.closest && e.target.closest('[data-tip]')) hidePop(); }); });
  addEventListener('scroll', hidePop, { passive: true });
  var tip = function (t) { return t ? '<span class="tip" tabindex="0" role="note" aria-label="' + esc(t) + '" data-tip="' + esc(t) + '">i</span>' : ''; };

  /* ---------- Composants ---------- */
  // cellule : {k, v, s, tip, go, f, main}
  function strip(id, L) {
    $(id).innerHTML = L.map(function (c) {
      var tg = c.go ? 'button' : 'div';
      return '<' + tg + (c.go ? ' type="button" data-goto="' + c.go + '"' + (c.f ? ' data-f="' + c.f + '"' : '') : '') + ' class="' + (c.main ? 'main-v' : '') + '"><span class="k">' + c.k + (c.go ? '' : tip(c.tip)) + '</span><span class="v"' + (c.go && c.tip ? ' data-tip="' + esc(c.tip) + '"' : '') + '>' + c.v + '</span><span class="s">' + (c.s || '&nbsp;') + '</span></' + tg + '>';
    }).join('');
    $(id).style.setProperty('--n', L.length); $(id).setAttribute('data-n', L.length);
  }
  function delta(c, p, inv) { if (!p) return ''; var r = (c - p) / Math.abs(p); return '<span class="delta ' + ((r >= 0) !== !!inv ? 'up' : 'dn') + '">' + (r >= 0 ? '+' : '−') + F.pct(Math.abs(r), 1) + '</span> sur période préc.'; }
  function empty(n, t) { return '<tr><td colspan="' + n + '" class="empty">' + t + '</td></tr>'; }
  function paginate(p, L, s) {
    var pages = Math.max(1, Math.ceil(L.length / PER)); s.page = Math.max(1, Math.min(s.page, pages));
    $(p + 'Info').textContent = L.length ? ((s.page - 1) * PER + 1) + ' à ' + Math.min(s.page * PER, L.length) + ' sur ' + F.int(L.length) + ' lignes · une ligne représente ' + W + ' cas de la banque fictive' : 'Aucun résultat';
    $(p + 'Page').textContent = 'Page ' + s.page + ' / ' + pages; $(p + 'Prev').disabled = s.page <= 1; $(p + 'Next').disabled = s.page >= pages;
    return L.slice((s.page - 1) * PER, s.page * PER);
  }
  function pagerOn(p, s, fn) { on(p + 'Prev', 'click', function () { st[s].page--; fn(); }); on(p + 'Next', 'click', function () { st[s].page++; fn(); }); }
  var op = function (id) { return '<button type="button" class="lnk mono" data-op="' + id + '">' + id + '</button>'; };
  var cl = function (id) { return '<button type="button" class="lnk mono" data-cl="' + id + '">' + id + '</button>'; };
  var pill = function (c, t) { return '<span class="pill ' + c + '">' + t + '</span>'; };
  var gauge = function (r, txt) { return '<span class="gauge"><u><i style="width:' + Math.min(100, r * 100).toFixed(1) + '%' + (r > 0.9 ? ';background:' + AM : '') + '"></i></u>' + (txt || F.pct(r, 0)) + '</span>'; };
  function csv(name, head, rows) {
    var q = function (v) { v = String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var h = head.slice(); h[0] = 'DONNEES FICTIVES - ' + h[0];
    var url = URL.createObjectURL(new Blob(['\ufeff' + [h].concat(rows).map(function (r) { return r.map(q).join(';'); }).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    var a = document.createElement('a'); a.href = url; a.download = 'earnly-demo-' + name + '.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    log('Export : ' + name + ' (' + rows.length + ' lignes)'); toast(F.int(rows.length) + ' lignes exportées (données fictives).');
  }
  var dec = function (n) { return E.round2(n).toFixed(2).replace('.', ','); };
  var pc = function (n, d) { return (n * 100).toFixed(d == null ? 2 : d).replace('.', ','); };
  var range = function () { return D.iso(st.f) + '_' + D.iso(st.t); };

  /* ---------- Graphiques : barres et courbes, avec lecture au survol ---------- */
  function nice(x) { if (x <= 0) return 1; var p = Math.pow(10, Math.floor(Math.log10(x))), m = x / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; }
  function chart(id, o) {
    var el = $(id), w = Math.max(260, el.clientWidth), h = o.h || 236, n = o.labels.length, fm = o.fmt || M, s = o.series, i, j;
    if (!n) { el.innerHTML = '<p class="muted small">Aucune donnée sur la période.</p>'; return; }
    var hi = 0, lo = 0;
    for (i = 0; i < n; i++) { var a = 0; s.forEach(function (x) { var v = x.v[i]; if (v == null) return; if (o.stacked) a += v; else { hi = Math.max(hi, v); lo = Math.min(lo, v); } }); if (o.stacked) hi = Math.max(hi, a); }
    if (o.ref) hi = Math.max(hi, o.ref.v);
    var stp = nice((hi - lo) / 4 || 1), y1 = Math.ceil(hi / stp - 1e-9) * stp || stp, y0 = Math.floor(lo / stp + 1e-9) * stp;
    var ticks = []; for (var v = y0; v <= y1 + stp / 2; v += stp) ticks.push(Math.abs(v) < stp / 1e6 ? 0 : v);
    var pl = 10 + Math.max.apply(0, ticks.map(function (t) { return fm(t).length; })) * 6.4, pt = o.ref ? 20 : 10, pb = 24, gw = (w - pl) / n, H = h - pt - pb;
    var Y = function (v) { return pt + H - (v - y0) / (y1 - y0) * H; }, X = function (i) { return pl + (i + 0.5) * gw; };
    var g = '<svg viewBox="0 0 ' + w + ' ' + h + '" height="' + h + '" role="img" aria-label="' + esc(o.label) + '">';
    ticks.forEach(function (t) { g += '<line x1="' + pl + '" x2="' + w + '" y1="' + Y(t) + '" y2="' + Y(t) + '" stroke="' + (t === 0 ? '#c3cad5' : '#e9ecf1') + '"/><text x="' + (pl - 8) + '" y="' + (Y(t) + 4) + '" text-anchor="end">' + fm(t) + '</text>'; });
    var k = Math.ceil(n / Math.max(2, Math.floor((w - pl) / (o.lw || 58))));
    for (i = 0; i < n; i += k) g += '<text x="' + X(i) + '" y="' + (h - 5) + '" text-anchor="middle">' + o.labels[i] + '</text>';
    var bars = s.filter(function (x) { return !x.line; }), lines = s.filter(function (x) { return x.line; });
    var bw = Math.min(24, o.stacked ? gw * 0.66 : gw * 0.74 / Math.max(1, bars.length) - 1);
    var rect = function (x, ya, yb, c, cap) { var t = Math.min(ya, yb), hh = Math.abs(yb - ya), r = cap ? Math.min(3, bw / 2, hh) : 0; if (hh < 0.4) return ''; return '<path d="M' + x + ' ' + (t + hh) + 'V' + (t + r) + 'q0 ' + -r + ' ' + r + ' ' + -r + 'h' + (bw - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + r + 'V' + (t + hh) + 'z" fill="' + c + '"/>'; };
    for (i = 0; i < n; i++) { var acc = 0; bars.forEach(function (b, j) { var v = b.v[i]; if (!v) return; if (o.stacked) { g += rect(X(i) - bw / 2, Y(acc) - (acc ? 2 : 0), Y(acc + v), b.c, j === bars.length - 1); acc += v; } else g += rect(X(i) - (bars.length * (bw + 1.5) - 1.5) / 2 + j * (bw + 1.5), Y(0), Y(v), b.c, true); }); }
    if (o.ref) g += '<line x1="' + pl + '" x2="' + w + '" y1="' + Y(o.ref.v) + '" y2="' + Y(o.ref.v) + '" stroke="#5b6b80" stroke-width="1.5" stroke-dasharray="6 4"/><text x="' + w + '" y="' + (Y(o.ref.v) - 6) + '" text-anchor="end" style="font-weight:600">' + o.ref.n + ' ' + fm(o.ref.v) + '</text>';
    lines.forEach(function (l) {
      var p = '', f = -1, z = -1; for (j = 0; j < n; j++) if (l.v[j] != null) { p += (f < 0 ? 'M' : 'L') + X(j).toFixed(1) + ' ' + Y(l.v[j]).toFixed(1); if (f < 0) f = j; z = j; } if (f < 0) return;
      if (l.area) g += '<path d="' + p + 'L' + X(z) + ' ' + Y(0) + 'L' + X(f) + ' ' + Y(0) + 'Z" fill="' + l.c + '" opacity=".1"/>';
      g += '<path d="' + p + '" fill="none" stroke="' + l.c + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"' + (l.dash ? ' stroke-dasharray="5 5"' : '') + '/>';
    });
    (o.marks || []).forEach(function (m) { g += '<circle cx="' + X(m.i) + '" cy="' + Y(m.v) + '" r="4.500" fill="' + m.c + '" stroke="#fff" stroke-width="2"/><text x="' + Math.min(X(m.i), w - m.t.length * 3.3) + '" y="' + (Y(m.v) - 11) + '" text-anchor="middle" style="font-weight:600;fill:#0f172a">' + m.t + '</text>'; });
    el.innerHTML = g + '<line data-x y1="' + pt + '" y2="' + (pt + H) + '" stroke="#94a3b8" visibility="hidden"/></svg>';
    var cx = el.querySelector('[data-x]');
    el.onpointermove = function (e) {
      var r = el.getBoundingClientRect(), i = Math.floor(((e.clientX - r.left) * w / r.width - pl) / gw); if (i < 0 || i >= n) { el.onpointerleave(); return; }
      cx.setAttribute('x1', X(i)); cx.setAttribute('x2', X(i)); cx.setAttribute('visibility', 'visible');
      showPop('<b>' + (o.long ? o.long[i] : o.labels[i]) + '</b>' + s.filter(function (x) { return x.v[i] != null; }).map(function (x) { return '<div><span><i style="background:' + (x.c === INK ? '#94a3b8' : x.c) + '"></i>' + x.n + '</span><b>' + (o.tfmt || S0)(x.v[i]) + '</b></div>'; }).join(''), e.clientX, e.clientY);
    };
    el.onpointerleave = function () { cx.setAttribute('visibility', 'hidden'); hidePop(); };
  }
  function cascade(rows) { // [libellé, valeur, 'total'|'']
    var mx = Math.max.apply(0, rows.map(function (r) { return Math.abs(r[1]); })) || 1, run = 0;
    return '<div class="casc">' + rows.map(function (r) {
      var tot = r[2] === 'total', a = tot ? Math.min(0, r[1]) : Math.min(run, run + r[1]), b = tot ? Math.max(0, r[1]) : Math.max(run, run + r[1]); run = tot ? r[1] : run + r[1];
      return '<div class="' + (tot ? 't' : '') + '"><span>' + r[0] + '</span><u><i style="left:' + Math.max(0, a / mx * 100) + '%;width:' + (b - a) / mx * 100 + '%;background:' + (tot ? PU : r[1] < 0 ? '#94a3b8' : PU2) + '"></i></u><b>' + M(r[1]) + '</b></div>';
    }).join('') + '</div>';
  }

  /* ---------- Vue générale ---------- */
  var RECON = function (o) { return !S.rcn[o.id] && T - o.repaidDay <= 3; }; // reçu depuis 3 jours au plus, pas encore pointé
  function toRecon() { return D.ops.filter(function (o) { return o.repaidDay != null && o.repaidDay <= T && RECON(o); }); }
  function lateOps() { return D.ops.filter(function (o) { return B.open(o, T) && o.due < T; }); }
  var BC = ['#0f9d6a', '#fbbf24', '#f59e0b', '#d97706', '#c2410c', '#991b1b'];
  function renderOverview() {
    var h = hyp(), p = B.pnl(st.f, st.t, h), q = prevP(function (a, b) { return B.pnl(a, b, h); }) || {}, enc = B.cap(st.t);
    strip('ovStrip', [
      { k: 'Capital à financer', v: M(enc), s: 'au ' + D.fdate(st.t), go: 'treasury', tip: 'Avances versées et pas encore remboursées, hors frais.' },
      { k: 'Avances versées', v: M(p.vol), s: delta(p.vol, q.vol), go: 'advances', tip: F.int(p.n) + ' avances sur la période.' },
      { k: 'Produit net bancaire', v: M(p.nbi), s: delta(p.nbi, q.nbi), go: 'profit', tip: 'Commissions de la banque (5 %) moins le coût de refinancement.' },
      { k: 'Coût du risque', v: M(p.risk), s: F.pct(p.vol ? p.risk / p.vol : 0, 2) + ' du volume', go: 'risk', tip: 'Pertes de la période et variation des dépréciations.' },
      { k: 'Résultat du service', v: M(p.net), s: delta(p.net, q.net), go: 'profit', main: 1, tip: 'Produit net bancaire moins coût du risque, avant frais généraux et impôt.' },
      { k: 'Remboursé à l’échéance', v: F.pct(p.onTime, 1), s: F.int(p.dueN) + ' échéances', go: 'repayments', tip: 'Part des avances remboursées le jour prévu.' }]);
    /* File de travail : toujours à la date du jour */
    var L = lateOps(), sumT = function (l) { return l.reduce(function (s, o) { return s + o.toRepay * W; }, 0); };
    var fresh = L.filter(function (o) { return T - o.due <= 5 && !S.rec[o.id]; }), near = L.filter(function (o) { var x = T - o.due; return x >= 24 && x <= 30; }), rc = toRecon();
    var fc = B.forecast(7), inn = fc.reduce(function (s, x) { return s + x.in; }, 0), pk = fc.reduce(function (a, b) { return b.in > a.in ? b : a; }), ct = getControls(), ko = ct.filter(function (c) { return c.ko.length; }).length, wat = B.clients.filter(function (c) { return B.client(c).state === 'watch'; });
    var it = [];
    if (near.length) it.push(['hi', 'Éviter le passage en phase 2', 'Dossiers qui atteindront 31 jours de retard d’ici une semaine', near.length * W, M(sumT(near)), 'collect', '3']);
    if (fresh.length) it.push(['hi', 'Représenter les nouveaux prélèvements rejetés', 'Retards de 1 à 5 jours, sans action enregistrée', fresh.length * W, M(sumT(fresh)), 'collect', '1']);
    if (rc.length) it.push(['md', 'Rapprocher les remboursements reçus', 'Reçus depuis 3 jours au plus, à pointer en comptabilité', rc.length * W, M(sumT(rc)), 'repayments', 'recon']);
    if (wat.length) it.push(['md', 'Examiner les usages répétés', 'Clients avec une avance chaque mois depuis 6 mois', wat.length * W, 'clients', 'clients', 'watch']);
    it.push(['', 'Préparer les prélèvements des 7 prochains jours', 'Plus forte échéance le ' + D.fdate(pk.d) + ' : ' + M(pk.in), M(inn), 'à recevoir', 'treasury']);
    it.push([ko ? 'hi' : 'ok', ko ? 'Traiter les anomalies de contrôle' : 'Contrôles permanents conformes', ct.length + ' contrôles sur toutes les opérations', (ct.length - ko) + ' / ' + ct.length, 'conformes', 'controls']);
    $('ovQueue').innerHTML = it.map(function (x) { return '<button type="button" class="' + x[0] + '" data-goto="' + x[5] + '"' + (x[6] ? ' data-f="' + x[6] + '"' : '') + '><em></em><span><b>' + x[1] + '</b><small>' + x[2] + '</small></span><span class="n"><b>' + (typeof x[3] === 'number' ? F.int(x[3]) : x[3]) + '</b><small>' + x[4] + '</small></span><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg></button>'; }).join('');
    var ps = B.position(st.t); $('ovQSub').textContent = 'Capital restant dû au ' + D.fdate(st.t);
    $('ovQual').innerHTML = '<div class="stack" role="img" aria-label="Répartition de l’encours par retard">' + ps.b.map(function (b, i) { return b.cap ? '<i style="flex:' + b.cap + ' 0 0;background:' + BC[i] + '" data-tip="' + b.label + ' : ' + F.eur(b.cap, 0) + '"></i>' : ''; }).join('') + '</div><div class="lg">' + ps.b.map(function (b, i) { return '<div><i style="background:' + BC[i] + '"></i><span>' + (i ? 'Retard de ' + b.label : b.label) + '</span><b>' + M(b.cap) + '</b><span>' + F.pct(ps.cap ? b.cap / ps.cap : 0, 1) + '</span></div>'; }).join('') + '</div><div class="fac" style="grid-template-columns:1fr 1fr"><div><span>Dépréciations constituées</span><b>' + M(B.provision(st.t, S.prov)) + '</b></div><div><span>Capital jamais récupéré</span><b>' + F.pct(B.finalLoss(), 2) + '</b></div></div>';
    var s = D.series(st.f, st.t); $('ovChartSub').textContent = periodLabel() + ', par ' + s.kind;
    chart('ovChart', { labels: s.labels, series: [{ n: 'Versé', v: s.advanced, c: PU }, { n: 'Remboursé', v: s.repaid, c: GR }], label: 'Avances versées et remboursements reçus par ' + s.kind });
    $('ovResSub').textContent = periodLabel();
    $('ovCasc').innerHTML = cascade([['Frais des clients', p.fees], ['Part Earnly', -p.earnly], ['Refinancement', -p.fund], ['Frais annulés', -p.ext], ['Coût du risque', -p.risk], ['Résultat', p.net, 'total']]) + '<p class="note">Avant frais généraux, coût du projet et impôt.</p>';
  }

  /* ---------- Avances ---------- */
  var advS = $('advS'); Object.keys(D.STATUS).forEach(function (k) { var o = document.createElement('option'); o.value = k; o.textContent = D.STATUS[k][0]; advS.appendChild(o); });
  function num(v) { var n = Number(String(v).replace(/\s/g, '').replace(',', '.')); return String(v).trim() === '' || !isFinite(n) ? null : n; }
  var seq = function (o) { return +o.id.slice(3); };
  function advList() {
    var a = st.adv, q = a.q.trim().toUpperCase(), mn = num(a.min), mx = num(a.max);
    return D.ops.filter(function (o) { return o.day >= st.f && o.day <= st.t && (!q || o.id.indexOf(q) >= 0 || o.client.indexOf(q) >= 0) && (!a.s || D.statusAt(o, st.t) === a.s) && (mn == null || o.amount >= mn) && (mx == null || o.amount <= mx); })
      .sort(function (x, y) { return ((a.sort === 'id' ? 0 : x[a.sort] - y[a.sort]) || seq(x) - seq(y)) * a.dir; });
  }
  function renderAdvances() {
    var L = advList(), a = st.adv, s = { a: 0, f: 0, b: 0, e: 0, u: 0 }; L.forEach(function (o) { s.a += o.amount * W; s.f += o.fee * W; s.b += o.feeBank * W; s.e += o.feeEarnly * W; s.u += (o.already + o.amount) / o.ceiling; });
    strip('advKpis', [{ k: 'Avances', v: F.int(L.length * W), s: periodLabel() }, { k: 'Montant versé', v: M(s.a), s: 'Moyenne ' + F.eur(L.length ? s.a / L.length / W : 0) }, { k: 'Plafond utilisé en moyenne', v: L.length ? F.pct(s.u / L.length, 0) : '—', s: 'Limite : 40 % du salaire acquis' }, { k: 'Commissions de la banque', v: M(s.b), s: 'Part Earnly : ' + M(s.e), main: 1 }]);
    $('advBody').innerHTML = paginate('adv', L, a).map(function (o) { return '<tr class="click" data-op="' + o.id + '"><td>' + op(o.id) + '</td><td>' + D.fdate(o.day) + '</td><td>' + cl(o.client) + '</td><td class="r"><b>' + F.eur(o.amount) + '</b></td><td>' + gauge((o.already + o.amount) / o.ceiling) + '</td><td class="r">' + F.eur(o.fee) + '</td><td class="r">' + F.eur(o.feeBank) + '</td><td class="r">' + F.eur(o.feeEarnly) + '</td><td>' + D.fdate(o.due) + '</td><td>' + D.statusPill(o, st.t) + '</td></tr>'; }).join('') || empty(10, 'Aucune avance ne correspond à ces critères.');
    $$('#advTable th').forEach(function (th) { var b = th.querySelector('button'); if (b) th.setAttribute('aria-sort', b.getAttribute('data-sort') === a.sort ? (a.dir > 0 ? 'ascending' : 'descending') : 'none'); });
  }
  var deb; function live(id, s, k, fn) { on(id, 'input', function (e) { clearTimeout(deb); deb = setTimeout(function () { st[s][k] = e.target.value; st[s].page = 1; fn(); }, 140); }); }
  live('advQ', 'adv', 'q', renderAdvances); live('advMin', 'adv', 'min', renderAdvances); live('advMax', 'adv', 'max', renderAdvances);
  advS.addEventListener('change', function () { st.adv.s = advS.value; st.adv.page = 1; renderAdvances(); });
  on('advReset', 'click', function () { st.adv = { q: '', s: '', min: '', max: '', sort: 'day', dir: -1, page: 1 }; $('advQ').value = $('advMin').value = $('advMax').value = ''; advS.value = ''; renderAdvances(); });
  pagerOn('adv', 'adv', renderAdvances);
  $$('#advTable th button').forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-sort'); if (st.adv.sort === k) st.adv.dir *= -1; else { st.adv.sort = k; st.adv.dir = -1; } renderAdvances(); }); });
  var X = {}; // exports, partagés avec l'écran Rapports
  X.adv = function () { csv('avances-' + range(), ['Reference', 'Date', 'Client', 'Montant', 'Deja avance', 'Plafond', 'Frais', 'Part banque', 'Part Earnly', 'A rembourser', 'Echeance', 'Statut'], (st.tab === 'advances' ? advList() : D.ops.filter(function (o) { return o.day >= st.f && o.day <= st.t; })).map(function (o) { return [o.id, D.iso(o.day), o.client, dec(o.amount), dec(o.already), dec(o.ceiling), dec(o.fee), dec(o.feeBank), dec(o.feeEarnly), dec(o.toRepay), D.iso(o.due), D.STATUS[D.statusAt(o, st.t)][0]]; })); };
  on('advCsv', 'click', X.adv);

  /* ---------- Remboursements ---------- */
  function repList() {
    var f = st.rep.f, t = st.t;
    if (f === 'recon') return toRecon();
    return D.ops.filter(function (o) {
      if (o.day > t) return false; var rp = o.repaidDay != null && o.repaidDay <= t, late = B.open(o, t) && o.due < t, pend = !rp && o.due >= t;
      return f === 'repaid' ? rp && o.repaidDay >= st.f : f === 'pending' ? pend : f === 'late' ? late : (o.due >= st.f && o.due <= t) || pend || late;
    }).sort(function (x, y) { return y.due - x.due || seq(y) - seq(x); });
  }
  function renderRepayments() {
    var a = D.aggregate(st.f, st.t), p = B.position(st.t), rc = toRecon();
    strip('repKpis', [{ k: 'Montant reçu', v: M(a.repaid), s: F.int(a.repaidCount) + ' remboursements' }, { k: 'À l’échéance', v: a.dueCount ? F.pct(a.repaidOnTime / a.dueCount, 1) : '—', s: F.int(a.dueCount) + ' échéances' }, { k: 'À venir', v: M(p.b[0].tot), s: F.int(p.b[0].n) + ' avances', tip: 'Avances pas encore échues, frais compris.' }, { k: 'En retard', v: M(p.tot - p.b[0].tot), s: F.int(p.lateN) + ' avances', go: 'collect', f: 'all' }, { k: 'À rapprocher', v: F.int(rc.length * W), s: rc.length ? 'Reçus depuis 3 jours au plus' : 'Tout est pointé' }]);
    var s = D.series(st.f, st.t); chart('repChart', { labels: s.labels, series: [{ n: 'Remboursé', v: s.repaid, c: GR }], label: 'Remboursements reçus par ' + s.kind });
    var up = {}; D.ops.forEach(function (o) { if (B.open(o, T) && o.due > T) { var u = up[o.due] = up[o.due] || { n: 0, a: 0 }; u.n += W; u.a += o.toRepay * W; } });
    $('repUpcoming').innerHTML = Object.keys(up).map(Number).sort(function (x, y) { return x - y; }).slice(0, 7).map(function (k) { return '<tr><td>' + D.fdate(k) + '</td><td class="r">' + F.int(up[k].n) + '</td><td class="r"><b>' + F.eur(up[k].a, 0) + '</b></td></tr>'; }).join('') || empty(3, 'Aucune échéance à venir.');
    $('rcBulk').hidden = !(st.rep.f === 'recon' && rc.length); $('rcTxt').textContent = F.int(rc.length * W) + ' remboursements concordent avec le registre, au centime.';
    $('repBody').innerHTML = paginate('rep', repList(), st.rep).map(function (o) {
      var r = o.repaidDay != null && o.repaidDay <= T;
      return '<tr class="click" data-op="' + o.id + '"><td>' + op(o.id) + '</td><td>' + cl(o.client) + '</td><td>' + D.fdate(o.due) + '</td><td class="r">' + F.eur(o.toRepay) + '</td><td>' + (r ? D.fdate(o.repaidDay) : '—') + '</td><td class="r">' + (r ? F.eur(o.toRepay) : '—') + '</td><td>' + D.statusPill(o, T) + '</td><td>' + (!r ? '<span class="muted">—</span>' : RECON(o) ? '<button type="button" class="btn btn-o btn-xs" data-recon="' + o.id + '">Rapprocher</button>' : pill('gr', 'Rapproché')) + '</td></tr>';
    }).join('') || empty(8, 'Aucune opération pour ce filtre.');
  }
  seg('data-rf', function (v) { st.rep.f = v; st.rep.page = 1; renderRepayments(); }); pagerOn('rep', 'rep', renderRepayments);
  on('rcAll', 'click', function () { var L = toRecon(); L.forEach(function (o) { S.rcn[o.id] = 1; }); log('Rapprochement groupé de ' + F.int(L.length * W) + ' remboursements'); renderRepayments(); badges(); toast('Remboursements rapprochés (simulation).'); });

  /* ---------- Recouvrement ---------- */
  var PROC = [['1 à 5 jours', 'Nouvelle présentation du prélèvement', 'Traitement automatique', 'Notification, nouvelles avances suspendues', 'Phase 1'], ['6 à 15 jours', 'Relance dans l’application et par courriel', 'Service client', 'Rappel de la somme due, sans pénalité', 'Phase 1'], ['16 à 30 jours', 'Appel et proposition d’échelonnement', 'Conseiller', 'Rendez-vous, analyse de la situation', 'Phase 1, à surveiller'], ['31 à 90 jours', 'Recouvrement amiable', 'Équipe recouvrement', 'Plan d’apurement', 'Phase 2'], ['91 à 180 jours', 'Mise en demeure, puis contentieux', 'Contentieux', 'Accès au service fermé', 'Phase 3'], ['Plus de 180 jours', 'Passage en perte', 'Comptabilité', 'Créance conservée, accès fermé', 'Perte']];
  $('colProc').innerHTML = PROC.map(function (r) { return '<tr><td><b>' + r[0] + '</b></td><td class="wrap">' + r[1] + '</td><td>' + r[2] + '</td><td class="wrap">' + r[3] + '</td><td>' + r[4] + '</td></tr>'; }).join('');
  var bk = function (x) { return x <= 5 ? 1 : x <= 15 ? 2 : x <= 30 ? 3 : x <= 90 ? 4 : 5; };
  var ACT = { debit: ['Représenter', 'Prélèvement représenté'], msg: ['Relancer', 'Relance envoyée'], advisor: ['Confier', 'Confié au conseiller'], plan: ['Proposer un plan', 'Plan d’apurement proposé'], legal: ['Mettre en demeure', 'Mise en demeure préparée'] }, NEXT = [null, 'debit', 'msg', 'advisor', 'plan', 'legal'];
  function colList() { return lateOps().filter(function (o) { return st.col.f === 'all' || bk(T - o.due) === +st.col.f; }).sort(function (x, y) { return y.due - x.due || y.toRepay - x.toRepay; }); }
  var stp = function (x) { return pill(x > 90 ? 'rd' : x > 30 ? 'am' : '', 'Phase ' + (x > 90 ? 3 : x > 30 ? 2 : 1)); };
  function renderCollect() {
    var L = lateOps(), p = B.position(T), done = L.filter(function (o) { return S.rec[o.id]; }).length, s90 = 0; D.ops.forEach(function (o) { if (o.repaidDay != null && o.repaidDay > o.due && o.repaidDay > T - 30 && o.repaidDay <= T) s90 += o.toRepay * W; });
    strip('colKpis', [{ k: 'Dossiers ouverts', v: F.int(p.lateN), s: F.pct(p.n ? p.lateN / p.n : 0, 1) + ' des avances en cours' }, { k: 'Reste dû', v: M(p.tot - p.b[0].tot), s: 'Capital et frais' }, { k: 'Récupéré en 30 jours', v: M(s90), s: 'Après l’échéance', main: 1 }, { k: 'En phase 3', v: M(p.b[5].cap), s: F.int(p.b[5].n) + ' dossiers de plus de 90 j' }, { k: 'Dossiers traités', v: L.length ? F.pct(done / L.length, 0) : '—', s: 'Avec une action enregistrée' }]);
    var rows = paginate('col', colList(), st.col); st.col.rows = rows;
    $('colBody').innerHTML = rows.map(function (o) {
      var x = T - o.due, r = S.rec[o.id], nx = NEXT[bk(x)];
      return '<tr><td><input type="checkbox" data-sel="' + o.id + '"' + (st.col.sel[o.id] ? ' checked' : '') + ' aria-label="Sélectionner ' + o.id + '"></td><td>' + op(o.id) + '</td><td>' + cl(o.client) + '</td><td>' + D.fdate(o.due) + '</td><td><b>' + x + ' j</b></td><td class="r">' + F.eur(o.toRepay) + '</td><td>' + stp(x) + '</td><td>' + (r ? pill('bl', ACT[r.a][1]) : '<span class="muted">' + PROC[bk(x) - 1][2] + '</span>') + '</td><td><button type="button" class="btn btn-o btn-xs" data-act="' + nx + '" data-id="' + o.id + '"' + (r && r.a === nx ? ' disabled' : '') + '>' + ACT[nx][0] + '</button></td></tr>';
    }).join('') || empty(9, 'Aucun dossier dans cette tranche.');
    var n = Object.keys(st.col.sel).length; $('colBulk').hidden = !n; $('colSel').textContent = n + (n > 1 ? ' dossiers sélectionnés' : ' dossier sélectionné'); $('colAll').checked = rows.length > 0 && rows.every(function (o) { return st.col.sel[o.id]; });
  }
  function act(ids, a) { ids.forEach(function (id) { S.rec[id] = { a: a, t: Date.now() }; }); log(ACT[a][1] + ' : ' + (ids.length > 1 ? ids.length + ' dossiers' : ids[0])); renderCollect(); badges(); toast(ACT[a][1] + ' (simulation, aucun envoi réel).'); }
  seg('data-cf', function (v) { st.col.f = v; st.col.page = 1; st.col.sel = {}; renderCollect(); }); pagerOn('col', 'col', renderCollect);
  on('colBody', 'change', function (e) { var id = e.target.getAttribute('data-sel'); if (!id) return; if (e.target.checked) st.col.sel[id] = 1; else delete st.col.sel[id]; renderCollect(); });
  on('colAll', 'change', function (e) { st.col.rows.forEach(function (o) { if (e.target.checked) st.col.sel[o.id] = 1; else delete st.col.sel[o.id]; }); renderCollect(); });
  $$('[data-bulk]').forEach(function (b) { b.addEventListener('click', function () { var ids = Object.keys(st.col.sel); st.col.sel = {}; act(ids, b.getAttribute('data-bulk')); }); });
  X.col = function () { csv('recouvrement-' + D.iso(T), ['Reference', 'Client', 'Echeance', 'Jours de retard', 'Capital', 'Frais', 'Reste du', 'Phase', 'Action'], (st.tab === 'collect' ? colList() : lateOps()).map(function (o) { return [o.id, o.client, D.iso(o.due), T - o.due, dec(o.amount), dec(o.fee), dec(o.toRepay), B.stage(o, T), S.rec[o.id] ? ACT[S.rec[o.id].a][1] : '']; })); };
  on('colCsv', 'click', X.col);

  /* ---------- Clients ---------- */
  var CS = { ok: ['Éligible', 'gr'], open: ['Avance en cours', 'bl'], watch: ['Usage répété', 'am'], late: ['En retard', 'rd'], off: ['Accès fermé', 'rd'] };
  var csp = function (v) { return S.susp[v.id] ? pill('rd', 'Suspendu') : pill(CS[v.state][1], CS[v.state][0]); };
  function cliList() { var q = st.cli.q.trim().toUpperCase(), f = st.cli.f; return B.clients.map(B.client).filter(function (v) { return (!q || v.id.indexOf(q) >= 0) && (f === 'all' || v.state === f || (f === 'open' && v.enc > 0 && !v.dpd)); }).sort(function (a, b) { return (f === 'all' ? 0 : b.dpd - a.dpd || b.enc - a.enc) || b.vol12 - a.vol12; }); }
  function renderClients() {
    var A = B.clients.map(B.client), c = function (f) { return A.filter(f).length * W; }, y = A.filter(function (v) { return v.n12; });
    strip('cliKpis', [{ k: 'Utilisateurs sur 12 mois', v: F.int(y.length * W), s: F.pct(y.length * W / D.BANK_CLIENTS, 1) + ' de la clientèle' }, { k: 'Avance en cours', v: F.int(c(function (v) { return v.enc > 0 && !v.dpd; })), s: 'Clients avant échéance' }, { k: 'Usage répété', v: F.int(c(function (v) { return v.state === 'watch'; })), s: '6 mois de suite ou plus' }, { k: 'Avances par client', v: nf(y.reduce(function (s, v) { return s + v.n12; }, 0) / Math.max(1, y.length), 1), s: 'En moyenne sur 12 mois' }]);
    $('cliBody').innerHTML = paginate('cli', cliList(), st.cli).map(function (v) { return '<tr class="click" data-cl="' + v.id + '"><td>' + cl(v.id) + '</td><td class="r">' + F.eur(v.salary, 0) + '</td><td>le ' + v.payday + '</td><td class="r">' + v.n12 + '</td><td class="r">' + F.eur(v.vol12, 0) + '</td><td>' + (v.due ? F.pct(v.ok / v.due, 0) : '—') + '</td><td class="r">' + (v.enc ? F.eur(v.enc) : '—') + '</td><td class="r">' + F.eur(S.susp[v.id] ? 0 : v.avail) + '</td><td>' + csp(v) + '</td></tr>'; }).join('') || empty(9, 'Aucun client trouvé.');
  }
  live('cliQ', 'cli', 'q', renderClients); seg('data-kf', function (v) { st.cli.f = v; st.cli.page = 1; renderClients(); }); pagerOn('cli', 'cli', renderClients);

  /* ---------- Panneau de détail : avance et client ---------- */
  var drawer = $('drawer'), help = $('help'), lastF;
  var row = function (a, b, c) { return '<div' + (c ? ' class="' + c + '"' : '') + '><span>' + a + '</span><b>' + b + '</b></div>'; };
  function openDrawer(kind, title, html) { if (!drawer.classList.contains('open')) lastF = document.activeElement; hidePop(); $('dKind').textContent = kind + ' · données fictives'; $('dTitle').textContent = title; $('dBody').innerHTML = html; $('dBody').scrollTop = 0; drawer.classList.add('open'); drawer.setAttribute('aria-hidden', 'false'); drawer.querySelector('.x').focus({ preventScroll: true }); }
  function openOp(id) {
    var o = D.ops.find(function (x) { return x.id === id; }); if (!o) return;
    var q = E.quote({ salary: o.salary, days: o.days, alreadyAdvanced: o.already, amount: o.amount }), x = T - o.due, rp = o.repaidDay != null, r = S.rec[o.id];
    var li = function (c, a, b) { return '<li class="' + c + '"><div><b>' + a + '</b><small>' + b + '</small></div></li>'; };
    openDrawer('Avance', o.id, '<div style="display:flex;justify-content:space-between;align-items:center">' + D.statusPill(o) + '<span>Client ' + cl(o.client) + '</span></div>' +
      '<h3>Droits au moment de la demande</h3><div class="rows">' + row('Salaire mensuel de référence', F.eur(o.salary, 0)) + row('Jours écoulés depuis la paie', o.days + ' / 30') + row('Salaire acquis', F.eur(q.earned)) + row('Plafond (40 %)', F.eur(q.ceiling)) + row('Déjà avancé sur ce cycle', F.eur(o.already)) + row('Montant avancé', F.eur(o.amount), 'tot') + row('Plafond utilisé après cette avance', F.pct((o.already + o.amount) / q.ceiling, 0), 'sub-row') + '</div>' +
      '<h3>Frais et répartition</h3><div class="rows">' + row('Frais de service (5,5 %)', F.eur(o.fee)) + row('Part banque (5 %)', F.eur(o.feeBank), 'sub-row') + row('Part Earnly (0,5 %)', F.eur(o.feeEarnly), 'sub-row') + row('Montant à rembourser', F.eur(o.toRepay), 'tot') + '</div>' +
      '<h3 style="margin-bottom:14px">Suivi</h3><ul class="timeline">' + li('done', 'Demande confirmée par le client', D.fdate(o.day, true) + ' · ' + o.channel) + li('done', 'Versement de ' + F.eur(o.amount) + ' par la banque', D.fdate(o.day, true)) + li(o.due <= T ? (rp && !(o.repaidDay > o.due) ? 'done' : 'warn') : '', 'Échéance à la date de paie', D.fdate(o.due, true) + ' · ' + F.eur(o.toRepay)) +
      (r ? li('done', ACT[r.a][1], new Date(r.t).toLocaleDateString('fr-FR') + ' · action simulée') : '') + (rp ? li(o.repaidDay > o.due ? 'warn' : 'done', 'Remboursement reçu', D.fdate(o.repaidDay, true) + (o.repaidDay > o.due ? ' · ' + J(o.repaidDay - o.due) + ' de retard' : ' · à l’échéance')) : x > B.OFF ? li('bad', 'Créance passée en perte', J(x) + ' après l’échéance') : x > 0 ? li('bad', 'Remboursement non reçu', J(x) + ' après l’échéance') : li('', 'Remboursement à venir', 'Prélèvement à la réception du salaire')) + '</ul>');
  }
  function openClient(id) {
    var c = B.byId[id]; if (!c) return; var v = B.client(c), k1 = B.mkey(T), mv = [], ml = [];
    for (var k = k1 - 11; k <= k1; k++) { ml.push(new Date(B.mstart(k) * 864e5).toLocaleDateString('fr-FR', { month: 'short', timeZone: 'UTC' })); mv.push(c.ops.reduce(function (s, o) { return s + (B.mkey(o.day) === k ? o.amount : 0); }, 0)); }
    var why = S.susp[id] ? 'Accès suspendu depuis la console.' : v.state === 'off' ? 'Une créance est passée en perte : l’accès reste fermé.' : v.dpd ? 'Une échéance est dépassée de ' + J(v.dpd) + ' : pas de nouvelle avance avant régularisation.' : v.state === 'watch' ? 'Éligible. Une avance chaque mois depuis ' + v.streak + ' mois : un point budgétaire peut être proposé.' : 'Éligible à une nouvelle avance.';
    openDrawer('Fiche client', id, '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px">' + csp(v) + '<button type="button" class="btn btn-o btn-xs" data-susp="' + id + '">' + (S.susp[id] ? 'Rétablir l’accès' : 'Suspendre l’accès') + '</button></div><p class="small" style="margin-top:12px">' + why + '</p>' +
      '<div class="fac"><div><span>Salaire domicilié</span><b>' + F.eur(v.salary, 0) + '</b></div><div><span>Prochaine paie</span><b>' + D.fdate(v.next) + '</b></div><div><span>Reste dû</span><b>' + F.eur(v.enc) + '</b></div><div><span>Salaire acquis</span><b>' + F.eur(v.earned) + '</b></div><div><span>Plafond (40 %)</span><b>' + F.eur(v.ceiling) + '</b></div><div><span>Disponible</span><b>' + F.eur(S.susp[id] ? 0 : v.avail) + '</b></div><div><span>Avances sur 12 mois</span><b>' + v.n12 + '</b></div><div><span>Volume sur 12 mois</span><b>' + F.eur(v.vol12, 0) + '</b></div><div><span>Payé à l’échéance</span><b>' + (v.due ? F.pct(v.ok / v.due, 0) : '—') + '</b></div></div>' +
      '<h3>Montants avancés par mois</h3><div class="cv" id="dChart"></div><h3>Dernières avances</h3><div class="tbl-wrap"><table class="tbl" style="min-width:0"><thead><tr><th>Référence</th><th>Date</th><th class="r">Montant</th><th>Statut</th></tr></thead><tbody>' + c.ops.slice(-8).reverse().map(function (o) { return '<tr class="click" data-op="' + o.id + '"><td>' + op(o.id) + '</td><td>' + D.fdate(o.day) + '</td><td class="r">' + F.eur(o.amount) + '</td><td>' + D.statusPill(o) + '</td></tr>'; }).join('') + '</tbody></table></div>');
    chart('dChart', { labels: ml, series: [{ n: 'Avancé', v: mv, c: PU }], h: 150, lw: 36, label: 'Montants avancés par mois', fmt: function (v) { return F.eur(v, 0); } });
  }
  function closeOp() { drawer.classList.remove('open'); drawer.setAttribute('aria-hidden', 'true'); if (lastF && lastF.focus) lastF.focus({ preventScroll: true }); }
  document.addEventListener('click', function (e) {
    var t = e.target, b;
    if ((b = t.closest('[data-recon]'))) { S.rcn[b.getAttribute('data-recon')] = 1; log('Rapprochement de ' + b.getAttribute('data-recon')); renderRepayments(); badges(); toast('Opération rapprochée (simulation).'); return; }
    if ((b = t.closest('[data-act]'))) { act([b.getAttribute('data-id')], b.getAttribute('data-act')); return; }
    if ((b = t.closest('[data-susp]'))) { var id = b.getAttribute('data-susp'), was = S.susp[id]; if (was) delete S.susp[id]; else S.susp[id] = 1; log((was ? 'Accès rétabli : ' : 'Accès suspendu : ') + id); openClient(id); if (st.tab === 'clients') renderClients(); return; }
    if (t.closest('[data-dclose]')) { closeOp(); return; }
    if (t.closest('input,select')) return;
    if ((b = t.closest('[data-cl],[data-op]'))) { if (b.hasAttribute('data-cl')) openClient(b.getAttribute('data-cl')); else openOp(b.getAttribute('data-op')); }
  });

  /* ---------- Risque de crédit ---------- */
  function renderRisk() {
    var p = B.position(T), pr = B.provision(T, S.prov), sg = B.segments(), h = hyp(), y = B.pnl(T - 364, T, h), c3 = B.cap(T, 3), c2 = B.cap(T, 2);
    strip('rkKpis', [{ k: 'Capital restant dû', v: M(p.cap), s: F.int(p.n) + ' avances' }, { k: 'Phase 2', v: F.pct(c2 / p.cap, 1), s: M(c2) + ', 31 à 90 j' }, { k: 'Phase 3', v: F.pct(c3 / p.cap, 1), s: M(c3) + ', plus de 90 j' }, { k: 'Dépréciations', v: M(pr), s: F.pct(pr / p.cap, 1) + ' de l’encours', tip: 'Montant mis de côté pour couvrir les pertes attendues.' }, { k: 'Coût du risque, 12 mois', v: F.pct(y.risk / y.vol, 2), s: 'du volume avancé, soit ' + M(y.risk), main: 1 }]);
    $('rkSub').textContent = 'Situation au ' + D.fdate(T);
    var tn = 0; $('rkBody').innerHTML = p.b.map(function (b) { var v = b.cap * S.prov[b.stage - 1] / 100; tn += v; return '<tr><td>' + (b.min ? 'Retard de ' + b.label : b.label) + '</td><td>' + pill(b.stage === 3 ? 'rd' : b.stage === 2 ? 'am' : 'gr', 'Phase ' + b.stage) + '</td><td class="r">' + F.int(b.n) + '</td><td class="r">' + F.eur(b.cap, 0) + '</td><td class="r">' + F.pct(p.cap ? b.cap / p.cap : 0, 1) + '</td><td class="r">' + nf(S.prov[b.stage - 1], 1) + ' %</td><td class="r">' + F.eur(v, 0) + '</td></tr>'; }).join('');
    $('rkFoot').innerHTML = '<tr><td>Total</td><td></td><td class="r">' + F.int(p.n) + '</td><td class="r">' + F.eur(p.cap, 0) + '</td><td class="r">100 %</td><td></td><td class="r">' + F.eur(tn, 0) + '</td></tr>';
    var mx = Math.max.apply(0, sg.groups.reduce(function (a, g) { return a.concat(g.rows.map(function (r) { return r.rate; })); }, [0.001]));
    $('rkSeg').innerHTML = '<div class="seg3">' + sg.groups.map(function (g) { return '<div class="slist"><p class="xs muted" style="font-weight:600">' + g.title + '</p>' + g.rows.map(function (r) { return '<div class="r" data-tip="' + F.int(r.n) + ' avances échues"><div><span>' + r.label + '</span><b>' + F.pct(r.rate, 2) + '</b></div><div class="bar"><i class="b-pu" style="width:' + r.rate / mx * 100 + '%"></i></div></div>'; }).join('') + '</div>'; }).join('') + '</div><p class="note">Ensemble : ' + F.pct(sg.total.rate, 2) + '.</p>';
    var V = B.vintages(12), m = [0, 0, 0, 0, 0, 0]; V.forEach(function (v) { v.rate.forEach(function (r) { if (r > m[0]) m[0] = r; }); });
    $('rkVint').innerHTML = V.map(function (v) { return '<tr><td>' + moy(v.k) + (v.closed ? '' : ' <span class="muted">en cours</span>') + '</td><td class="r">' + F.eur(v.cap, 0) + '</td>' + v.rate.map(function (r) { return r == null ? '<td class="h muted">·</td>' : '<td class="h" style="background:rgba(124,58,237,' + (0.04 + 0.42 * r / (m[0] || 1)).toFixed(3) + ')">' + F.pct(r, 2) + '</td>'; }).join('') + '</tr>'; }).reverse().join('');
    $('rkNote').textContent = 'Un point signale un recul insuffisant. L’encours tourne environ ' + nf(y.vol / y.avgCap) + ' fois par an : la part des créances en retard dans l’encours paraît donc élevée, alors que ' + F.pct(B.finalLoss(), 2) + ' seulement du capital échu n’est jamais récupéré. Phases : retard de plus de 30 jours, puis de plus de 90 jours.';
  }
  function moy(k, short) { var s = new Date(B.mstart(k) * 864e5).toLocaleDateString('fr-FR', { month: short ? 'short' : 'long', year: short ? '2-digit' : 'numeric', timeZone: 'UTC' }); return s.charAt(0).toUpperCase() + s.slice(1); }
  X.vint = function () { csv('generations-' + D.iso(T), ['Mois d echeance', 'Capital echu'].concat(B.AGE.map(function (a) { return 'Impaye J+' + a + ' (%)'; })), B.vintages(12).map(function (v) { return [moy(v.k), dec(v.cap)].concat(v.rate.map(function (r) { return r == null ? '' : pc(r); })); })); };
  on('rkCsv', 'click', X.vint);

  /* ---------- Contrôles ---------- */
  var ctl, ctlAt = new Date(); function getControls() { return ctl || (ctl = B.controls(S.prov)); }
  var DIL = [['Qualification juridique', 'Dire si l’avance relève du crédit à la consommation. Si oui : TAEG, respect du taux de l’usure, information avant contrat et étude de solvabilité.', 'Code de la consommation ; directive (UE) 2023/2225, applicable depuis le 20/11/2026', 'Juridique'], ['Externalisation', 'Classer la prestation (essentielle ou non), prévoir droit d’audit, réversibilité et plan de sortie.', 'Arrêté du 3 novembre 2014 sur le contrôle interne', 'Conformité'], ['Résilience informatique', 'Inscrire Earnly au registre des prestataires et intégrer les clauses requises.', 'Règlement (UE) 2022/2554, DORA', 'Sécurité'], ['Données personnelles', 'Contrat de sous-traitance, analyse d’impact, durées de conservation.', 'RGPD, articles 28 et 35', 'DPO'], ['Protection des clients', 'Fixer le suivi des usages répétés et l’orientation des clients fragiles.', 'Dispositif clientèle fragile de la banque', 'Distribution'], ['Lutte contre le blanchiment', 'Vérifier que les avances entrent dans la surveillance existante des comptes.', 'Code monétaire et financier', 'Sécurité financière'], ['Comptabilité et dépréciations', 'Valider le schéma d’écritures, les seuils de phase et les taux.', 'Référentiel comptable de la banque, IFRS 9', 'Finance et risques'], ['Contrat Earnly', 'Niveaux de service, délai de règlement, sort de la part Earnly en cas d’impayé.', 'Accord de partenariat', 'Achats']];
  var DS = ['À instruire', 'En cours', 'Validé'];
  function renderControls() {
    var C = getControls(), ko = C.reduce(function (s, c) { return s + c.ko.length; }, 0), ok = C.filter(function (c) { return !c.ko.length; }).length;
    strip('ctKpis', [{ k: 'Contrôles conformes', v: ok + ' / ' + C.length, s: 'Recalcul complet', main: 1 }, { k: 'Avances vérifiées', v: F.int(D.ops.length * W), s: 'Depuis le ' + D.fdate(D.first) }, { k: 'Anomalies', v: F.int(ko), s: ko ? 'À traiter' : 'Aucune à traiter' }, { k: 'Écart comptabilité / gestion', v: F.eur(C[6].gap), s: 'Sur l’encours total' }]);
    $('ctSub').textContent = 'Chaque règle est recalculée sur 100 % de la population. Dernier passage : ' + ctlAt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    $('ctBody').innerHTML = C.map(function (c) { return '<tr><td class="mono">' + c.id + '</td><td><b>' + c.name + '</b></td><td class="wrap">' + c.rule + '</td><td>' + c.freq + '</td><td class="r">' + F.int(c.pop) + (c.unit ? ' ' + c.unit : '') + '</td><td class="r">' + F.int(c.ko.length) + '</td><td>' + (c.ko.length ? pill('rd', 'Anomalie') : pill('gr', 'Conforme')) + '</td></tr>'; }).join('');
    $('dilBody').innerHTML = DIL.map(function (d, i) { return '<tr><td><b>' + d[0] + '</b></td><td class="wrap">' + d[1] + '</td><td class="wrap" style="min-width:190px">' + d[2] + '</td><td>' + d[3] + '</td><td><select class="in sel" style="height:32px;font-size:13px;width:auto" data-dil="' + i + '" aria-label="Avancement : ' + d[0] + '">' + DS.map(function (s, j) { return '<option value="' + j + '"' + ((S.dil[i] || 0) === j ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></td></tr>'; }).join('');
    dilCount();
  }
  function dilCount() { $('dilCount').textContent = DIL.filter(function (d, i) { return S.dil[i] === 2; }).length + ' / ' + DIL.length + ' validés'; }
  on('dilBody', 'change', function (e) { var i = e.target.getAttribute('data-dil'); if (i == null) return; S.dil[i] = +e.target.value; log(DIL[i][0] + ' : ' + DS[S.dil[i]].toLowerCase()); dilCount(); });
  on('ctRun', 'click', function () { ctl = null; ctlAt = new Date(); renderControls(); badges(); log('Contrôles permanents relancés'); toast('Contrôles recalculés sur ' + F.int(D.ops.length * W) + ' avances.'); });
  X.ct = function () { csv('controles-' + D.iso(T), ['Numero', 'Controle', 'Regle', 'Frequence', 'Population', 'Anomalies'], getControls().map(function (c) { return [c.id, c.name, c.rule, c.freq, c.pop, c.ko.length]; })); };
  on('ctCsv', 'click', X.ct);

  /* ---------- Trésorerie ---------- */
  function dlab(d) { return D.fdate(d).slice(0, 5); }
  function renderTreasury() {
    var fc = B.forecast(30), lim = S.line * 1e6, pk = fc.reduce(function (a, b) { return b.enc > a.enc ? b : a; }), s7 = function (k) { return fc.slice(0, 7).reduce(function (s, x) { return s + x[k]; }, 0); }, now = B.cap(T);
    var doubt = B.cap(T, 2) + B.cap(T, 3); fc.forEach(function (x) { x.tot = x.enc + doubt; });
    strip('trKpis', [{ k: 'Capital à financer', v: M(now), s: 'au ' + D.fdate(T), main: 1 }, { k: 'Pic sur 30 jours', v: M(pk.tot), s: 'attendu le ' + D.fdate(pk.d) }, { k: 'Ligne utilisée au pic', v: F.pct(pk.tot / lim, 0), s: 'Ligne de ' + M(lim), tip: 'La ligne allouée se règle dans Paramètres.' }, { k: 'À verser sous 7 jours', v: M(s7('out')), s: 'Nouvelles avances projetées' }, { k: 'À recevoir sous 7 jours', v: M(s7('in')), s: 'dont ' + M(s7('inK')) + ' déjà connus' }]);
    var P = 60, lab = [], lg = [], a = [], b = []; for (var i = P - 1; i >= 0; i--) { lab.push(dlab(T - i)); lg.push(D.fdate(T - i)); a.push(B.cap(T - i)); b.push(i ? null : now); } fc.forEach(function (x) { lab.push(dlab(x.d)); lg.push(D.fdate(x.d)); a.push(null); b.push(x.tot); });
    chart('trChart', { labels: lab, long: lg, series: [{ n: 'Constaté', v: a, c: PU, line: 1, area: 1 }, { n: 'Projeté', v: b, c: PU2, line: 1, dash: 1 }], ref: { v: lim, n: 'Ligne allouée' }, marks: [{ i: P + fc.indexOf(pk), v: pk.tot, c: PU2, t: 'Pic ' + M(pk.tot) }], h: 260, label: 'Capital à financer, constaté puis projeté' });
    chart('trFlow', { labels: fc.map(function (x) { return dlab(x.d); }), series: [{ n: 'Avances à verser', v: fc.map(function (x) { return x.out; }), c: PU }, { n: 'Remboursements', v: fc.map(function (x) { return x.in; }), c: GR }], label: 'Entrées et sorties prévues par jour' });
    $('trPeaks').innerHTML = fc.slice().sort(function (x, y) { return y.in - x.in; }).slice(0, 6).sort(function (x, y) { return x.d - y.d; }).map(function (x) { return '<tr><td>' + D.fdate(x.d) + '</td><td class="r"><b>' + F.eur(x.in, 0) + '</b></td><td class="r">' + F.pct(x.in ? x.inK / x.in : 0, 0) + '</td></tr>'; }).join('');
    $('trBody').innerHTML = fc.slice(0, 14).map(function (x) { return '<tr><td>' + new Date(x.d * 864e5).toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' }) + '</td><td class="r">' + F.eur(x.out, 0) + '</td><td class="r">' + (x.in ? F.eur(x.in, 0) : '—') + '</td><td class="r"><b' + (x.net < 0 ? ' class="neg"' : '') + '>' + S0(x.net) + '</b></td><td class="r">' + F.eur(x.tot, 0) + '</td><td>' + gauge(x.tot / lim) + '</td></tr>'; }).join('');
  }
  X.tr = function () { var dt = B.cap(T, 2) + B.cap(T, 3); csv('tresorerie-' + D.iso(T), ['Date', 'Avances a verser', 'Remboursements attendus', 'dont connus', 'Solde', 'Capital a financer'], B.forecast(30).map(function (x) { return [D.iso(x.d), dec(x.out), dec(x.in), dec(x.inK), dec(x.net), dec(x.enc + dt)]; })); };
  on('trCsv', 'click', X.tr);

  /* ---------- Comptabilité ---------- */
  var lg = $('lgDate'); lg.min = D.iso(D.first); lg.max = D.iso(T);
  function renderLedger() {
    var d = st.lg, L = B.journal(d, S.prov), td = 0, tc = 0; lg.value = D.iso(d); $('lgPrev').disabled = d <= D.first; $('lgNext').disabled = d >= T;
    $('lgBody').innerHTML = L.map(function (e) { return '<tr class="sum"><td class="mono">' + e.code + '</td><td colspan="3">' + e.lib + '</td></tr>' + e.lines.map(function (l) { td += l[1]; tc += l[2]; return '<tr><td></td><td class="ind"' + (l[2] ? ' style="padding-left:56px"' : '') + '>' + B.ACC[l[0]][0] + '</td><td class="r">' + (l[1] ? F.eur(l[1]) : '') + '</td><td class="r">' + (l[2] ? F.eur(l[2]) : '') + '</td></tr>'; }).join(''); }).join('') || empty(4, 'Aucune écriture ce jour.');
    $('lgFoot').innerHTML = '<tr><td></td><td>Total de la journée</td><td class="r">' + F.eur(td) + '</td><td class="r">' + F.eur(tc) + '</td></tr>';
    $('lgOk').innerHTML = Math.abs(td - tc) < 0.02 ? pill('gr', 'Écritures équilibrées') : pill('rd', 'Écart de ' + F.eur(td - tc));
    $('lgBalSub').textContent = 'Cumul depuis le ' + D.fdate(D.first) + ', arrêté au ' + D.fdate(d);
    $('lgBal').innerHTML = B.balance(d, S.prov).map(function (b) { return '<tr><td>' + b.name + '</td><td class="r">' + F.eur(b.d, 0) + '</td><td class="r">' + F.eur(b.c, 0) + '</td><td class="r"><b>' + F.eur(Math.abs(b.s), 0) + '</b> ' + (Math.abs(b.s) < 0.5 ? '&nbsp;&nbsp;' : b.s > 0 ? 'D' : 'C') + '</td></tr>'; }).join('');
    var R = []; for (var k = B.mkey(T); R.length < 8 && B.mstart(k) > D.first; k--) R.push(B.earnlyBill(k));
    $('lgInv').innerHTML = R.map(function (r) { return '<tr' + (r.ext ? ' data-tip="' + F.eur(r.gross) + ' de part Earnly, moins ' + F.eur(r.ext) + ' annulés sur des pertes"' : '') + '><td>' + moy(r.k) + '</td><td class="r">' + M(r.vol) + '</td><td class="r"><b>' + F.eur(r.net) + '</b></td><td>' + (r.closed ? pill('gr', 'Réglé') : pill('', 'En cours')) + '</td></tr>'; }).join('');
  }
  lg.addEventListener('change', function () { if (!lg.value) return; st.lg = Math.max(D.first, Math.min(T, D.fromIso(lg.value))); renderLedger(); });
  on('lgPrev', 'click', function () { st.lg = Math.max(D.first, st.lg - 1); renderLedger(); }); on('lgNext', 'click', function () { st.lg = Math.min(T, st.lg + 1); renderLedger(); });
  X.jr = function () { var R = []; B.journal(st.lg, S.prov).forEach(function (e) { e.lines.forEach(function (l) { R.push([D.iso(st.lg), e.code, e.lib, B.ACC[l[0]][0], dec(l[1]), dec(l[2])]); }); }); csv('ecritures-' + D.iso(st.lg), ['Date', 'Journal', 'Libelle', 'Compte', 'Debit', 'Credit'], R); };
  X.bal = function () { csv('balance-' + D.iso(st.lg), ['Compte', 'Nature', 'Debits', 'Credits', 'Solde'], B.balance(st.lg, S.prov).map(function (b) { return [b.name, b.type, dec(b.d), dec(b.c), dec(b.s)]; })); };
  on('lgCsv', 'click', X.jr); on('lgBalCsv', 'click', X.bal);

  /* ---------- Rentabilité ---------- */
  function plRows(p) { return [['Frais payés par les clients', '5,5 % des avances', p.fees, ''], ['Part Earnly', '0,5 % des avances', -p.earnly, 'ind'], ['Commissions de la banque', '5 % des avances', p.bank, 'sum'], ['Commissions annulées', 'Sur créances passées en perte', -p.ext, 'ind'], ['Coût de refinancement', nf(S.costRate, 2) + ' % par an sur ' + M(p.avgCap) + ' de capital moyen', -p.fund, 'ind'], ['Produit net bancaire', '', p.nbi, 'sum'], ['Pertes définitives', 'Retard de plus de 180 jours', -p.off, 'ind'], ['Variation des dépréciations', 'Entre début et fin de période', -p.dProv, 'ind'], ['Résultat du service', 'Avant frais généraux et impôt', p.net, 'res']]; }
  function renderProfit() {
    var h = hyp(), p = B.pnl(st.f, st.t, h), q = prevP(function (a, b) { return B.pnl(a, b, h); }) || {}, vol = p.vol || 1;
    strip('pfKpis', [{ k: 'Commissions de la banque', v: M(p.bank), s: delta(p.bank, q.bank) }, { k: 'Produit net bancaire', v: M(p.nbi), s: delta(p.nbi, q.nbi) }, { k: 'Coût du risque', v: M(p.risk), s: delta(p.risk, q.risk, true) }, { k: 'Résultat du service', v: M(p.net), s: F.pct(p.net / vol, 2) + ' du volume', main: 1 }, { k: 'Rotation du capital', v: nf(p.vol / p.avgCap * 365 / p.days) + ' × par an', s: 'Capital moyen ' + M(p.avgCap), tip: 'Nombre de fois où un même euro est prêté puis remboursé dans l’année.' }]);
    $('pfSub').textContent = periodLabel();
    $('pfBody').innerHTML = plRows(p).map(function (r) { return '<tr class="' + (r[3] === 'ind' ? '' : r[3]) + '"><td class="' + (r[3] === 'ind' ? 'ind' : '') + '">' + r[0] + '</td><td class="muted">' + r[1] + '</td><td class="r">' + S0(r[2]) + '</td><td class="r">' + (r[2] < 0 ? '−' : '') + F.pct(Math.abs(r[2]) / vol, 2) + '</td></tr>'; }).join('');
    var k = 100 / vol; $('pfUnit').innerHTML = unitBlock({ fee: p.fees * k, earnly: p.earnly * k, cost: p.fund * k, loss: (p.risk + p.ext) * k, net: p.net * k });
    var L = [], N = []; for (var m = B.mkey(T) - 11; m <= B.mkey(T); m++) { var a = B.mstart(m), b = B.mstart(m + 1) - 1; if (a <= D.first || b > T) continue; L.push(moy(m, true)); N.push(B.pnl(a, b, h).net); }
    chart('pfChart', { labels: L, series: [{ n: 'Résultat', v: N, c: PU }], label: 'Résultat du service par mois', h: 210 });
  }
  X.pl = function () { var p = B.pnl(st.f, st.t, hyp()); csv('resultat-' + range(), ['Poste', 'Calcul', 'Montant', 'Pourcentage du volume'], plRows(p).map(function (r) { return [r[0], r[1], dec(r[2]), pc(p.vol ? r[2] / p.vol : 0)]; })); };
  on('pfCsv', 'click', X.pl);
  function unitBlock(u) {
    var seg = [['Résultat de la banque', u.net, PU], ['Refinancement', u.cost, PU2], ['Risque', u.loss, AM], ['Part Earnly', u.earnly, INK]];
    return '<div class="stack">' + seg.map(function (s) { return s[1] > 0 ? '<i style="flex:' + s[1] + ' 0 0;background:' + s[2] + '"></i>' : ''; }).join('') + '</div><div class="lg">' + seg.map(function (s) { return '<div><i style="background:' + s[2] + '"></i><span>' + s[0] + '</span><b' + (s[1] < 0 ? ' class="neg"' : '') + '>' + (s[1] < 0 ? '−' : '') + F.eur(Math.abs(s[1])) + '</b><span>' + F.pct(u.fee ? s[1] / u.fee : 0, 0) + '</span></div>'; }).join('') + '<div><i></i><b style="text-align:left">Frais payés par le client</b><b>' + F.eur(u.fee) + '</b><span></span></div></div>';
  }

  /* ---------- Commissions et volumes ---------- */
  function renderFinance() {
    var a = D.aggregate(st.f, st.t), p = prevP(D.aggregate) || {}, s = D.series(st.f, st.t);
    strip('finKpis', [{ k: 'Frais facturés', v: M(a.fees), s: delta(a.fees, p.fees), tip: '5,5 % du montant des avances de la période.' }, { k: 'Part banque (5 %)', v: M(a.feesBank), s: 'Encaissé : ' + M(a.collectedBank), main: 1, tip: 'Encaissé : perçu grâce aux remboursements de la période.' }, { k: 'Part Earnly (0,5 %)', v: M(a.feesEarnly), s: 'Encaissé : ' + M(a.collectedEarnly) }, { k: 'Volume avancé', v: M(a.advanced), s: F.int(a.count) + ' avances, ' + F.eur(a.avg, 0) + ' en moyenne' }]);
    $('finChartSub').textContent = $('finTblSub').textContent = periodLabel() + ', par ' + s.kind;
    chart('finChart', { labels: s.labels, stacked: 1, series: [{ n: 'Part banque', v: s.feesBank, c: PU }, { n: 'Part Earnly', v: s.feesEarnly, c: INK }], label: 'Commissions par ' + s.kind });
    var R = [[0, 50, 'Jusqu’à 50 €'], [50, 100, '60 à 100 €'], [100, 200, '110 à 200 €'], [200, 300, '210 à 300 €'], [300, 1e9, 'Plus de 300 €']], n = [0, 0, 0, 0, 0], cy = [0, 0, 0, 0, 0, 0], t = 0;
    D.ops.forEach(function (o) { if (o.day < st.f || o.day > st.t) return; t += W; for (var i = 0; i < 5; i++) if (o.amount > R[i][0] && o.amount <= R[i][1]) n[i] += W; cy[Math.min(5, Math.floor((o.days - 1) / 5))] += W; });
    $('finDist').innerHTML = R.map(function (b, i) { return '<div class="r"><div><span>' + b[2] + '</span><b>' + F.pct(t ? n[i] / t : 0, 0) + '</b></div><div class="bar" data-tip="' + F.int(n[i]) + ' avances"><i class="b-pu" style="width:' + (t ? n[i] / t * 100 : 0) + '%"></i></div></div>'; }).join('');
    chart('finCycle', { labels: ['1 à 5', '6 à 10', '11 à 15', '16 à 20', '21 à 25', '26 à 30'], lw: 44, series: [{ n: 'Avances', v: cy, c: GR }], label: 'Avances selon les jours écoulés depuis la paie', fmt: function (v) { return v >= 1e4 ? nf(v / 1e3) + ' k' : nf(v); }, tfmt: F.int });
    $('finBody').innerHTML = s.labels.map(function (l, i) { return '<tr><td>' + l + '</td><td class="r">' + F.int(s.count[i]) + '</td><td class="r">' + F.eur(s.advanced[i], 0) + '</td><td class="r">' + (s.count[i] ? F.eur(s.advanced[i] / s.count[i]) : '—') + '</td><td class="r">' + F.eur(s.feesBank[i], 0) + '</td><td class="r">' + F.eur(s.feesEarnly[i], 0) + '</td><td class="r">' + F.eur(s.repaid[i], 0) + '</td></tr>'; }).reverse().join('');
    $('finFoot').innerHTML = '<tr><td>Total</td><td class="r">' + F.int(a.count) + '</td><td class="r">' + F.eur(a.advanced, 0) + '</td><td class="r">' + F.eur(a.avg) + '</td><td class="r">' + F.eur(a.feesBank, 0) + '</td><td class="r">' + F.eur(a.feesEarnly, 0) + '</td><td class="r">' + F.eur(a.repaid, 0) + '</td></tr>';
  }
  X.fin = function () { var s = D.series(st.f, st.t); csv('volumes-' + range(), ['Periode', 'Avances', 'Volume', 'Frais', 'Part banque', 'Part Earnly', 'Rembourse'], s.labels.map(function (l, i) { return [l, s.count[i], dec(s.advanced[i]), dec(s.feesBank[i] + s.feesEarnly[i]), dec(s.feesBank[i]), dec(s.feesEarnly[i]), dec(s.repaid[i])]; })); };
  on('finCsv', 'click', X.fin);

  /* ---------- Étude de rentabilité ---------- */
  var obs = D.aggregate(T - 364, T).avg || 170, avg0 = Math.round(obs / 10) * 10;
  var SC = { c: { adopt: 12, freq: 8, avg: avg0, loss: 1, cost: 3.5, ramp: 18, capex: 2.5, opex: 2 }, p: { adopt: 5, freq: 5, avg: avg0 - 30, loss: 2, cost: 4, ramp: 30, capex: 3.5, opex: 2.5 }, a: { adopt: 18, freq: 10, avg: avg0 + 20, loss: 0.7, cost: 3, ramp: 12, capex: 3, opex: 3 } };
  var FLD = [['clients', 'Clients de la banque', 0.1, 10, 0.1, function (v) { return nf(v, 1) + ' M'; }, 'Base fictive de départ : 4 millions'], ['adopt', 'Clients qui utilisent le service', 1, 40, 1, function (v) { return nf(v) + ' %'; }], ['freq', 'Avances par utilisateur et par an', 1, 24, 1, function (v) { return nf(v); }], ['avg', 'Montant moyen d’une avance', 50, 600, 10, function (v) { return nf(v) + ' €'; }, 'Observé dans la démonstration : ' + F.eur(obs, 0)], ['loss', 'Pertes finales', 0, 6, 0.1, function (v) { return nf(v, 1) + ' % du volume'; }, 'Observé dans la démonstration : ' + F.pct(B.finalLoss(), 2)], ['cost', 'Coût de refinancement annuel', 0, 10, 0.1, function (v) { return nf(v, 1) + ' %'; }], ['ramp', 'Montée en charge', 3, 36, 1, function (v) { return nf(v) + ' mois'; }], ['capex', 'Coût du projet côté banque', 0, 10, 0.1, function (v) { return nf(v, 1) + ' M€'; }, 'Intégration informatique, juridique, formation : hypothèse à remplacer'], ['opex', 'Coûts de fonctionnement par an', 0, 10, 0.1, function (v) { return nf(v, 1) + ' M€'; }, 'Équipes, support, contrôle : hypothèse à remplacer']];
  var valid = S.sim && FLD.every(function (f) { return S.sim[f[0]] >= f[2] && S.sim[f[0]] <= f[3]; }); if (!valid) S.sim = Object.assign({ clients: D.BANK_CLIENTS / 1e6 }, SC.c);
  $('smIn').innerHTML = FLD.map(function (f) { return '<div class="ctl"><div class="ctl-h"><label for="sm-' + f[0] + '">' + f[1] + '</label><span class="ctl-v"><b id="smv-' + f[0] + '"></b></span></div><input id="sm-' + f[0] + '" class="range pu" type="range" min="' + f[2] + '" max="' + f[3] + '" step="' + f[4] + '">' + (f[6] ? '<span class="xs muted">' + f[6] + '</span>' : '') + '</div>'; }).join('');
  var dur = (function () { var n = 0, d = 0; D.ops.forEach(function (o) { n += o.amount; d += o.amount * (o.due - o.day); }); return d / n; })();
  function study(s) {
    var u = Math.round(s.clients * 1e6 * s.adopt / 100), n = u * s.freq, vol = n * s.avg, f = E.fees(vol), r = { users: u, n: n, vol: vol, fee: f.total, earnly: f.earnly, bank: f.bank, cap: vol * dur / 365, fund: vol * s.cost / 100 * dur / 365, loss: vol * s.loss / 100 * (1 + E.RULES.FEE_BANK), opex: s.opex * 1e6, capex: s.capex * 1e6 };
    r.net = r.bank - r.fund - r.loss - r.opex; r.cum = []; r.be = null; var c = -r.capex;
    for (var m = 1; m <= 36; m++) { c += (r.bank - r.fund - r.loss) / 12 * Math.min(1, m / s.ramp) - r.opex / 12; r.cum.push(c); if (r.be == null && c >= 0) r.be = m; else if (c < 0) r.be = null; }
    return r;
  }
  function renderSimTab() {
    var s = S.sim, r = study(s);
    FLD.forEach(function (f) { var i = $('sm-' + f[0]); i.value = s[f[0]]; i.style.setProperty('--p', (s[f[0]] - f[2]) / (f[3] - f[2]) * 100 + '%'); i.setAttribute('aria-valuetext', f[5](s[f[0]])); $('smv-' + f[0]).textContent = f[5](s[f[0]]); });
    var m = Object.keys(SC).filter(function (k) { return Object.keys(SC[k]).every(function (x) { return SC[k][x] === s[x]; }); })[0]; setSeg('data-sc', m || '-');
    $('smOut').innerHTML = '<div class="verdict"><div><span>Résultat annuel</span><b>' + M(r.net) + '</b></div><div><span>Projet remboursé</span><b>' + (r.be == null ? 'Au-delà de 3 ans' : r.be === 1 ? 'Dès le 1er mois' : 'En ' + r.be + ' mois') + '</b></div><div><span>Capital moyen à financer</span><b>' + M(r.cap) + '</b></div></div><div class="rows">' +
      row('Utilisateurs', F.int(r.users)) + row('Avances par an', F.int(r.n)) + row('Volume avancé', S0(r.vol)) + row('Frais payés par les clients (5,5 %)', S0(r.fee)) + row('Part Earnly (0,5 %)', S0(-r.earnly), 'sub-row') + row('Commissions de la banque (5 %)', S0(r.bank)) + row('Refinancement, ' + nf(dur) + ' jours en moyenne', S0(-r.fund), 'sub-row') + row('Pertes et commissions annulées', S0(-r.loss), 'sub-row') + row('Coûts de fonctionnement', S0(-r.opex), 'sub-row') + row('Résultat annuel avant impôt', S0(r.net), 'tot') + '</div><p class="note">Aucun abonnement ni licence à payer à Earnly. Estimation issue de vos hypothèses, sans engagement.</p>';
    $('smCumSub').textContent = 'Après le coût du projet, avec une montée en charge sur ' + nf(s.ramp) + ' mois';
    chart('smCum', { labels: r.cum.map(function (x, i) { return 'M' + (i + 1); }), long: r.cum.map(function (x, i) { return 'Mois ' + (i + 1); }), lw: 42, series: [{ n: 'Résultat cumulé', v: r.cum, c: PU, line: 1, area: 1 }], marks: r.be ? [{ i: r.be - 1, v: r.cum[r.be - 1], c: GR, t: 'Projet remboursé' }] : [], label: 'Résultat cumulé sur 36 mois' });
    var ad = [0.25, 0.5, 0.75, 1, 1.25].map(function (k) { return Math.max(0.5, Math.round(s.adopt * k * 2) / 2); }), lo = [0, 1, 2, 3, 4, 5], G = lo.map(function (l) { return ad.map(function (a) { return study(Object.assign({}, s, { loss: l, adopt: a })).net; }); }), mx = Math.max.apply(0, G.map(function (g) { return Math.max.apply(0, g.map(Math.abs)); })) || 1;
    $('smHeat').innerHTML = '<thead><tr><th>Pertes</th>' + ad.map(function (a, i) { return '<th class="h">' + nf(a, 1) + ' %' + (i === 3 ? '<br>retenu' : '<br>&nbsp;') + '</th>'; }).join('') + '</tr></thead><tbody>' + G.map(function (g, i) { return '<tr><td>' + lo[i] + ' %</td>' + g.map(function (v) { return '<td class="h" style="padding:9px 6px;background:' + (v >= 0 ? 'rgba(15,157,106,' : 'rgba(180,35,24,') + (0.06 + 0.32 * Math.abs(v) / mx).toFixed(3) + ')" data-tip="' + S0(v) + ' par an">' + (v < 0 ? '−' : '') + nf(Math.abs(v) / 1e6, 1) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody><tfoot><tr><td colspan="6" style="font-weight:400;color:var(--mut)">En millions d’euros, selon la part de clients utilisateurs</td></tr></tfoot>';
  }
  on('smIn', 'input', function (e) { var k = e.target.id.slice(3); if (!(k in S.sim)) return; S.sim[k] = +e.target.value; save(); renderSimTab(); });
  seg('data-sc', function (k) { Object.assign(S.sim, SC[k]); save(); renderSimTab(); });
  X.sim = function () { var r = study(S.sim); csv('etude-rentabilite', ['Poste', 'Valeur'], FLD.map(function (f) { return ['Hypothese - ' + f[1], f[5](S.sim[f[0]])]; }).concat([['Utilisateurs', r.users], ['Avances par an', r.n], ['Volume', dec(r.vol)], ['Commissions banque', dec(r.bank)], ['Part Earnly', dec(r.earnly)], ['Refinancement', dec(-r.fund)], ['Pertes', dec(-r.loss)], ['Fonctionnement', dec(-r.opex)], ['Resultat annuel', dec(r.net)], ['Mois de remboursement du projet', r.be || 'plus de 36']])); };
  on('smCsv', 'click', X.sim);

  /* ---------- Pilote ---------- */
  function renderPilot() {
    var s0 = T - 83, Wk = [], i; for (i = 0; i < 12; i++) Wk.push({ f: s0 + i * 7, a: D.aggregate(s0 + i * 7, s0 + i * 7 + 6) });
    var t = D.aggregate(s0, T), onT = t.dueCount ? t.repaidOnTime / t.dueCount : 0, fl = B.finalLoss(), p = B.pnl(s0, T, hyp()), g90 = B.segments().total.rate;
    strip('plKpis', [{ k: 'Clients actifs', v: F.int(t.activeClients), s: 'Sur 12 semaines' }, { k: 'Avances', v: F.int(t.count), s: 'Moyenne ' + F.eur(t.avg, 0) }, { k: 'Volume avancé', v: M(t.advanced), s: 'Capital moyen ' + M(p.avgCap) }, { k: 'Résultat du service', v: M(p.net), s: 'Avant frais généraux', main: 1 }]);
    chart('plChart', { labels: Wk.map(function (x, i) { return 'S' + (i + 1); }), lw: 36, series: [{ n: 'Volume', v: Wk.map(function (x) { return x.a.advanced; }), c: PU }], label: 'Volume avancé par semaine' });
    var gl = [['Remboursé à l’échéance', F.pct(onT, 1), '≥ 95 %', onT >= 0.95], ['Impayés de plus de 30 jours', F.pct(g90, 2), '≤ 1,5 %', g90 <= 0.015], ['Pertes finales', F.pct(fl, 2), '≤ 1 %', fl <= 0.01], ['Contrôles conformes', getControls().filter(function (c) { return !c.ko.length; }).length + ' / 8', '8 / 8', getControls().every(function (c) { return !c.ko.length; })], ['Résultat du service', M(p.net), '> 0', p.net > 0]];
    $('plGoals').innerHTML = gl.map(function (g) { return '<tr><td>' + g[0] + '</td><td class="r"><b>' + g[1] + '</b></td><td class="r">' + g[2] + '</td><td>' + (g[3] ? pill('gr', 'Atteint') : pill('am', 'À suivre')) + '</td></tr>'; }).join('');
    $('plBody').innerHTML = Wk.map(function (x, i) { var a = x.a; return '<tr><td><b>S' + (i + 1) + '</b> <span class="muted">' + dlab(x.f) + ' au ' + dlab(x.f + 6) + '</span></td><td class="r">' + F.int(a.activeClients) + '</td><td class="r">' + F.int(a.count) + '</td><td class="r">' + F.eur(a.advanced, 0) + '</td><td class="r">' + F.eur(a.avg) + '</td><td class="r">' + F.eur(a.feesBank, 0) + '</td><td class="r">' + (a.dueCount ? F.pct(a.repaidOnTime / a.dueCount, 1) : '—') + '</td></tr>'; }).join('');
  }

  /* ---------- API ---------- */
  function renderApi() {
    var ev = []; D.ops.filter(function (o) { return o.day >= T - 2 || (o.repaidDay != null && o.repaidDay >= T - 2) || o.due === T - 1; }).forEach(function (o) {
      if (o.day >= T - 2) ev.push({ t: o.day, h: 9 + seq(o) % 9, n: 'advance.created', o: o.id, a: o.amount });
      if (o.repaidDay != null && o.repaidDay >= T - 2) ev.push({ t: o.repaidDay, h: 7, n: 'advance.repaid', o: o.id, a: o.toRepay }); else if (o.repaidDay == null && o.due === T - 1) ev.push({ t: T, h: 7, n: 'advance.late', o: o.id, a: o.toRepay });
    });
    ev.sort(function (x, y) { return y.t - x.t || y.h - x.h; });
    $('apiLog').innerHTML = ev.slice(0, 12).map(function (x) { return '<tr><td class="mono">' + D.iso(x.t) + ' ' + String(x.h).padStart(2, '0') + ':' + String(seq({ id: x.o }) * 7 % 60).padStart(2, '0') + '</td><td><code class="ev">' + x.n + '</code></td><td>' + op(x.o) + '</td><td class="r">' + F.eur(x.a) + '</td><td>' + pill('gr', '200 OK') + '</td></tr>'; }).join('') || empty(5, 'Aucun événement récent.');
  }

  /* ---------- Rapports ---------- */
  var REP = [['adv', 'Registre des avances', 'Période choisie', 1], ['fin', 'Volumes et commissions', 'Période choisie', 1], ['pl', 'Compte de résultat du service', 'Période choisie', 1], ['col', 'Dossiers en recouvrement', 'Situation du jour'], ['vint', 'Impayés par génération', '12 derniers mois'], ['tr', 'Prévision de trésorerie', '30 prochains jours'], ['jr', 'Écritures comptables', 'Journée ouverte dans Comptabilité'], ['bal', 'Balance des comptes', 'Même journée'], ['ct', 'Résultats des contrôles', 'Dernier passage']];
  $('repList').innerHTML = REP.map(function (r) { return '<div><div><b>' + r[1] + '</b><span>' + r[2] + '</span></div><button class="btn btn-o btn-xs" type="button" data-x="' + r[0] + '" aria-label="Exporter : ' + r[1] + '">CSV</button></div>'; }).join('');
  on('repList', 'click', function (e) { var b = e.target.closest('[data-x]'); if (b) X[b.getAttribute('data-x')](); });
  on('repPrint', 'click', function () { log('Rapport de comité imprimé'); window.print(); });
  function renderReports() {
    var h = hyp(), p = B.pnl(st.f, st.t, h), q = prevP(function (a, b) { return B.pnl(a, b, h); }), ps = B.position(st.t), C = getControls(), ko = C.filter(function (c) { return c.ko.length; }).length;
    var tr = function (a, b, c, x) { return '<tr><td>' + (x ? '<b>' + a + '</b>' : a) + '</td><td class="r">' + (x ? '<b>' + b + '</b>' : b) + '</td>' + (c != null ? '<td class="r">' + c + '</td>' : '') + '</tr>'; }, qq = function (k) { return q ? S0(q[k]) : '—'; };
    var trend = q && q.net ? (p.net >= q.net ? 'en hausse de ' : 'en baisse de ') + F.pct(Math.abs(p.net / q.net - 1), 1) + ' par rapport à la période précédente' : 'sans période précédente à comparer';
    $('paper').innerHTML = '<div class="paper-h"><div><h2>Service d’avance sur salaire</h2><span class="small muted">Rapport de comité · ' + periodLabel() + '</span></div><img src="logo.png" alt="Earnly"></div>' +
      '<p>La banque a versé <b>' + M(p.vol) + '</b> d’avances (' + F.int(p.n) + ' opérations). Le résultat du service atteint <b>' + M(p.net) + '</b>, ' + trend + '. <b>' + F.pct(p.onTime, 1) + '</b> des avances échues ont été remboursées le jour prévu.</p>' +
      '<h3>Résultat</h3><table><thead><tr><th></th><th class="r">Période</th><th class="r">Période précédente</th></tr></thead><tbody>' + tr('Avances versées', S0(p.vol), qq('vol')) + tr('Commissions de la banque (5 %)', S0(p.bank), qq('bank')) + tr('Produit net bancaire', S0(p.nbi), qq('nbi')) + tr('Coût du risque', S0(-p.risk), q ? S0(-q.risk) : '—') + tr('Résultat du service', S0(p.net), qq('net'), 1) + '</tbody></table>' +
      '<div class="g2p"><div><h3>Encours au ' + D.fdate(st.t) + '</h3><table><tbody>' + ps.b.map(function (b) { return tr(b.min ? 'Retard de ' + b.label : b.label, F.eur(b.cap, 0)); }).join('') + tr('Total', F.eur(ps.cap, 0), null, 1) + '</tbody></table></div><div><h3>Risque et contrôles</h3><table><tbody>' + tr('Coût du risque / volume', F.pct(p.vol ? p.risk / p.vol : 0, 2)) + tr('Dépréciations', F.eur(B.provision(st.t, S.prov), 0)) + tr('Pertes définitives de la période', F.eur(p.off, 0)) + tr('Perte finale observée', F.pct(B.finalLoss(), 2)) + tr('Contrôles conformes', (C.length - ko) + ' / ' + C.length) + tr('Part Earnly de la période', F.eur(p.earnly, 0)) + '</tbody></table></div></div>' +
      '<p class="xs muted" style="margin-top:18px">Données fictives, générées pour la démonstration. Résultat avant frais généraux, coût du projet et impôt. Hypothèses : refinancement à ' + nf(S.costRate, 2) + ' % ; dépréciations de ' + S.prov.map(function (x) { return nf(x, 1); }).join(' / ') + ' % par phase.</p>';
  }

  /* ---------- Paramètres ---------- */
  var HG = { costRate: [function () { return S.costRate; }, function (v) { S.costRate = v; }, 20, 'Coût de refinancement'], line: [function () { return S.line; }, function (v) { S.line = v; }, 10000, 'Ligne de financement'], p1: [function () { return S.prov[0]; }, function (v) { S.prov[0] = v; }, 100, 'Dépréciation phase 1'], p2: [function () { return S.prov[1]; }, function (v) { S.prov[1] = v; }, 100, 'Dépréciation phase 2'], p3: [function () { return S.prov[2]; }, function (v) { S.prov[2] = v; }, 100, 'Dépréciation phase 3'] };
  function fillHyp() { $$('[data-h]').forEach(function (i) { i.value = String(HG[i.getAttribute('data-h')][0]()).replace('.', ','); i.setAttribute('aria-invalid', 'false'); }); }
  on('hyp', 'change', function (e) { var k = e.target.getAttribute('data-h'); if (!k) return; var v = num(e.target.value), g = HG[k], bad = v == null || v < 0 || v > g[2] || (k === 'line' && v <= 0); e.target.setAttribute('aria-invalid', String(bad)); if (bad) { $('hypMsg').textContent = g[3] + ' : indiquez une valeur entre ' + (k === 'line' ? 1 : 0) + ' et ' + nf(g[2]) + '.'; return; } g[1](v); ctl = null; $('hypMsg').textContent = 'Enregistré. Tous les écrans utilisent cette valeur.'; log(g[3] + ' : ' + nf(v, 2) + (k === 'line' ? ' M€' : ' %')); });
  $$('input[name=feeMode]').forEach(function (r) { r.checked = r.value === S.feeMode; r.addEventListener('change', function () { S.feeMode = r.value; save(); log('Modalité de perception des frais : ' + (r.value === 'added' ? 'ajoutés au remboursement' : 'retenus sur le versement')); renderSetSim(); toast('Modalité de simulation mise à jour.'); }); });
  function renderSetSim() {
    var box = $('setSim'), v = function (n) { var x = num(box.querySelector('[name=' + n + ']').value); return x == null ? 0 : x; }, r = E.quote({ salary: v('salary'), days: v('days'), alreadyAdvanced: v('already'), amount: v('amount'), feeMode: S.feeMode });
    $('setSimOut').innerHTML = (r.errors.length ? '<div class="callout am" role="alert" style="margin-bottom:14px"><span>' + r.errors.map(function (e) { return esc(e.message); }).join(' ') + '</span></div>' : '') + '<div class="rows">' + row('Salaire acquis', F.eur(r.earned)) + row('Plafond (40 %)', F.eur(r.ceiling)) + row('Disponible', F.eur(r.available)) + row('Frais (5,5 %)', F.eur(r.fees.total)) + row('Part banque', F.eur(r.fees.bank), 'sub-row') + row('Part Earnly', F.eur(r.fees.earnly), 'sub-row') + row('Versé au client', F.eur(r.netReceived), 'tot hl') + row('Remboursé à la paie', F.eur(r.toRepay), 'tot') + '</div>';
  }
  on('setSim', 'input', renderSetSim);
  var RL = ['Administrateur', 'Analyste', 'Lecture seule'], admins = function () { return S.users.filter(function (u) { return u.role === RL[0]; }).length; };
  function renderAccess() { $('accBody').innerHTML = S.users.map(function (u, i) { return '<tr><td>' + esc(u.email) + '</td><td><select class="in sel" style="height:34px;font-size:13px;width:auto" data-role="' + i + '" aria-label="Rôle de ' + esc(u.email) + '">' + RL.map(function (r) { return '<option' + (r === u.role ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select></td><td>' + D.fdate(u.added) + '</td><td class="r"><button class="btn btn-g btn-xs" type="button" data-del="' + i + '">Retirer</button></td></tr>'; }).join(''); }
  on('accBody', 'change', function (e) { var i = e.target.getAttribute('data-role'); if (i == null) return; if (S.users[i].role === RL[0] && admins() === 1 && e.target.value !== RL[0]) { e.target.value = RL[0]; toast('Au moins un administrateur est requis.'); return; } S.users[i].role = e.target.value; log('Rôle de ' + S.users[i].email + ' : ' + e.target.value); });
  on('accBody', 'click', function (e) { var b = e.target.closest('[data-del]'); if (!b) return; var i = +b.getAttribute('data-del'), u = S.users[i]; if (u.role === RL[0] && admins() === 1) { toast('Impossible de retirer le dernier administrateur.'); return; } if (!confirm('Retirer l’accès de ' + u.email + ' ?')) return; S.users.splice(i, 1); log('Accès retiré : ' + u.email); renderAccess(); });
  on('accForm', 'submit', function (e) {
    e.preventDefault(); var f = e.target, em = f.email.value.trim().toLowerCase(), msg = !em ? 'Indiquez une adresse e-mail.' : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em) ? 'Adresse e-mail invalide.' : S.users.some(function (u) { return u.email === em; }) ? 'Cet utilisateur a déjà un accès.' : '';
    f.querySelector('.err').textContent = msg; f.email.setAttribute('aria-invalid', String(!!msg)); if (msg) { f.email.focus(); return; }
    S.users.push({ email: em, role: f.role.value, added: T }); log('Accès ajouté : ' + em + ' (' + f.role.value + ')'); f.reset(); renderAccess(); toast('Accès ajouté (démonstration, aucune invitation envoyée).');
  });
  function renderAudit() { $('audit').innerHTML = S.audit.slice(0, 10).map(function (a) { return '<li class="done"><div>' + esc(a.m) + '<small>' + new Date(a.t).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) + '</small></div></li>'; }).join('') || '<li><div>Aucune action pour le moment.<small>Relances, rapprochements, exports et changements de paramètres apparaîtront ici.</small></div></li>'; }
  on('resetDemo', 'click', function () { if (!confirm('Réinitialiser les paramètres, les accès, les actions et le journal ?')) return; S = clone(DEF); S.sim = Object.assign({ clients: D.BANK_CLIENTS / 1e6 }, SC.c); save(); ctl = null; $$('input[name=feeMode]').forEach(function (r) { r.checked = r.value === S.feeMode; }); applyRole(); badges(); render(); toast('Démonstration réinitialisée.'); });

  /* ---------- Compteurs du menu ---------- */
  function badges() {
    var v = { collect: lateOps().filter(function (o) { return !S.rec[o.id]; }).length * W, repayments: toRecon().length * W, controls: getControls().filter(function (c) { return c.ko.length; }).length };
    Object.keys(v).forEach(function (k) { var b = $('t-' + k), x = b.querySelector('.bdg'); if (!x) { x = document.createElement('span'); x.className = 'bdg'; b.appendChild(x); } x.hidden = !v[k]; x.textContent = v[k] >= 1000 ? nf(v[k] / 1000, v[k] < 1e4 ? 1 : 0) + ' k' : v[k]; });
  }

  /* ---------- Recherche rapide ---------- */
  var pal = $('pal'), pq = $('palQ'), pl = $('palL'), hits = [], cur = 0, palF, plain = function (s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
  if (/Mac|iPhone|iPad/.test(navigator.platform || '')) $('findKey').textContent = '⌘ K';
  function search() {
    var q = plain(pq.value.trim()), u = q.toUpperCase(); hits = [];
    Object.keys(TABS).forEach(function (k) { var t = TABS[k]; if (!q || plain(t[1] + ' ' + t[2] + ' ' + t[5]).indexOf(q) >= 0) hits.push([t[1], 'Écran', function () { show(k); }]); });
    if (/\d/.test(q)) {
      B.clients.filter(function (c) { return c.id.indexOf(u) >= 0; }).slice(0, 5).forEach(function (c) { var v = B.client(c); hits.push([c.id, 'Client · ' + CS[v.state][0].toLowerCase(), function () { openClient(c.id); }]); });
      for (var i = D.ops.length - 1, n = 0; i >= 0 && n < 5; i--) if (D.ops[i].id.indexOf(u) >= 0) (function (o) { n++; hits.push([o.id, 'Avance · ' + F.eur(o.amount, 0) + ' · ' + D.STATUS[o.status][0].toLowerCase(), function () { openOp(o.id); }]); })(D.ops[i]);
    }
    hits = hits.slice(0, 16); cur = 0; paint();
  }
  function paint() { pl.innerHTML = hits.map(function (h, i) { return '<li role="option" id="ph' + i + '" data-i="' + i + '" aria-selected="' + (i === cur) + '"><b>' + h[0] + '</b><span>' + h[1] + '</span></li>'; }).join('') || '<li><span>Aucun résultat. Essayez « impayés », « PNB » ou un identifiant.</span></li>'; pq.setAttribute('aria-activedescendant', hits.length ? 'ph' + cur : ''); var x = $('ph' + cur); if (x) x.scrollIntoView({ block: 'nearest' }); }
  function openPal() { palF = document.activeElement; pal.classList.add('open'); pq.value = ''; search(); pq.focus(); }
  function closePal(back) { pal.classList.remove('open'); if (back && palF) palF.focus({ preventScroll: true }); }
  function pick(i) { var h = hits[i]; if (!h) return; closePal(true); h[2](); }
  on('findBtn', 'click', openPal); pq.addEventListener('input', search);
  pq.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (hits.length) { cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length; paint(); } } else if (e.key === 'Enter') { e.preventDefault(); pick(cur); } else if (e.key === 'Tab') e.preventDefault(); });
  pl.addEventListener('click', function (e) { var l = e.target.closest('[data-i]'); if (l) pick(+l.getAttribute('data-i')); });
  pal.addEventListener('mousedown', function (e) { if (e.target === pal) closePal(true); });

  /* ---------- Guide ---------- */
  var GUIDE = {
    overview: ['L’état du service en un écran.', ['Le bandeau donne les six chiffres d’un comité. Un clic ouvre l’écran détaillé.', '« À traiter » liste les actions par urgence, à la date du jour.', 'La cascade montre comment on passe des frais au résultat.'], ['Changer la période en haut à droite.']],
    reports: ['De quoi préparer un comité.', ['Le rapport se met à jour avec la période choisie.'], ['Imprimer ou enregistrer en PDF.', 'Exporter chaque registre au format CSV.']],
    advances: ['Une ligne par avance versée.', ['« Plafond utilisé » compte les avances déjà prises sur le même cycle.'], ['Rechercher, filtrer, trier.', 'Cliquer une ligne pour voir le calcul des droits.']],
    repayments: ['Ce qui est rentré et ce qui va rentrer.', ['Un remboursement est rapproché quand le montant reçu correspond au registre.'], ['Pointer les remboursements un par un ou d’un coup, avec le filtre « À rapprocher ».']],
    collect: ['La liste de travail de l’équipe recouvrement.', ['Chaque tranche de retard a son action et son responsable.', 'Le client en retard ne peut plus demander d’avance.'], ['Lancer l’action proposée, ou traiter plusieurs dossiers à la fois.']],
    clients: ['La situation de chaque utilisateur.', ['Le disponible est calculé en temps réel.', 'L’usage répété signale une avance chaque mois depuis 6 mois.'], ['Ouvrir une fiche, suspendre ou rétablir un accès.']],
    risk: ['La qualité du portefeuille.', ['Les phases suivent la logique d’IFRS 9 : 30, puis 90 jours de retard.', 'Les générations montrent la part du capital encore due après l’échéance.'], ['Modifier les taux de dépréciation dans Paramètres.']],
    controls: ['La preuve que les règles sont respectées.', ['Les huit contrôles recalculent toutes les opérations.', 'La seconde liste réunit ce que la banque doit trancher avant un lancement.'], ['Relancer les contrôles, exporter le résultat, suivre l’avancement.']],
    profit: ['Ce que le service rapporte à la banque.', ['Produit net bancaire = commissions − frais annulés − refinancement.', 'Résultat = produit net bancaire − coût du risque.'], ['Ajuster le coût de refinancement dans Paramètres.']],
    treasury: ['L’argent à mobiliser.', ['Le capital monte au fil du mois et redescend aux dates de paie.', 'Le trait plein est constaté, les pointillés sont projetés.'], ['Fixer la ligne allouée dans Paramètres.']],
    ledger: ['Les écritures que le service produit.', ['Chaque journée est équilibrée au centime.', 'Le relevé Earnly est la seule somme due à Earnly.'], ['Naviguer jour par jour, exporter les écritures et la balance.']],
    finance: ['Les commissions et les usages.', ['5 % pour la banque, 0,5 % pour Earnly.', '« Encaissé » : perçu grâce aux remboursements.'], ['Comparer les périodes.']],
    sim: ['Le service appliqué à votre banque.', ['Le résultat est donné en année pleine.', 'Le tableau de droite montre ce qui se passe si l’usage est plus faible ou les pertes plus fortes.'], ['Choisir un scénario, puis déplacer les curseurs.', 'Exporter l’étude.']],
    pilot: ['Un modèle de suivi de pilote.', ['Cinq critères aident à décider de la suite.'], ['Reprendre ces seuils dans votre propre pilote.']],
    api: ['L’intégration, sans écrire de code.', ['Les réponses sont calculées par le moteur Earnly.'], ['Jouer le parcours complet, puis changer un montant pour provoquer une erreur.']],
    settings: ['Les règles et les accès.', ['Les taux du service sont fixés par contrat.', 'Les hypothèses de la banque alimentent tous les écrans.'], ['Remplacer les hypothèses par les vôtres.', 'Gérer les accès et consulter le journal.']]
  };
  var GLOSS = [['Salaire acquis', 'Salaire mensuel × jours écoulés depuis la paie ÷ 30.'], ['Plafond', '40 % du salaire acquis, avances du cycle comprises.'], ['Capital à financer', 'Avances versées et pas encore remboursées, hors frais.'], ['Produit net bancaire (PNB)', 'Commissions de la banque moins le coût de refinancement.'], ['Coût du risque', 'Pertes définitives et variation des dépréciations.'], ['Phases 1, 2, 3', 'Jusqu’à 30 jours de retard, de 31 à 90, au-delà de 90.'], ['Génération', 'Toutes les avances dont l’échéance tombe le même mois.'], ['Rapprochement', 'Pointage d’un remboursement reçu avec l’avance concernée.']];
  function renderHelp() { var g = GUIDE[st.tab], li = function (a) { return '<ul class="help-l">' + a.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>'; }; $('hTitle').textContent = TABS[st.tab][1]; $('hBody').innerHTML = '<p class="help-lead">' + g[0] + '</p><h3>Comment lire cet écran</h3>' + li(g[1]) + '<h3>Ce que vous pouvez faire</h3>' + li(g[2]) + '<h3>Lexique</h3><dl class="help-g">' + GLOSS.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + x[1] + '</dd>'; }).join('') + '</dl><p class="xs muted" style="margin-top:18px">Toutes les données de cette console sont fictives.</p>'; }
  function closeHelp() { help.classList.remove('open'); help.setAttribute('aria-hidden', 'true'); $('helpBtn').focus({ preventScroll: true }); }
  on('helpBtn', 'click', function () { renderHelp(); help.classList.add('open'); help.setAttribute('aria-hidden', 'false'); help.querySelector('.x').focus({ preventScroll: true }); });
  help.addEventListener('click', function (e) { if (e.target.closest('[data-hclose]')) closeHelp(); });
  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (pal.classList.contains('open')) closePal(true); else openPal(); return; }
    var dl = drawer.classList.contains('open') ? drawer : help.classList.contains('open') ? help : null;
    if (e.key === 'Escape') { if (pal.classList.contains('open')) closePal(true); else if (dl === drawer) closeOp(); else if (dl) closeHelp(); return; }
    if (e.key === 'Tab' && dl) { var f = $$('button,select,input,a[href]', dl).filter(function (x) { return !x.disabled && x.offsetParent; }), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });

  /* ---------- Démarrage ---------- */
  var R = { overview: renderOverview, reports: renderReports, advances: renderAdvances, repayments: renderRepayments, collect: renderCollect, clients: renderClients, risk: renderRisk, controls: renderControls, profit: renderProfit, treasury: renderTreasury, ledger: renderLedger, finance: renderFinance, sim: renderSimTab, pilot: renderPilot, api: renderApi, settings: function () { fillHyp(); renderSetSim(); renderAccess(); renderAudit(); } };
  function render() { R[st.tab](); }
  var byHash = function () { return Object.keys(TABS).filter(function (k) { return '#' + TABS[k][0] === location.hash; })[0]; };
  addEventListener('hashchange', function () { var k = byHash(); if (k && k !== st.tab) show(k, false); });
  var rz, lastW = innerWidth; addEventListener('resize', function () { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rz); rz = setTimeout(render, 150); });
  applyRole(); badges(); show(byHash() || 'overview', false);
})();
