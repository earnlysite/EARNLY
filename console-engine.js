/* Earnly — calculs bancaires de la console (sans affichage).
 * Encours, retards, provisions, coût du risque, trésorerie, écritures et contrôles sont recalculés
 * opération par opération à partir de EarnlyDemo (données FICTIVES) et des règles de core.js.
 * Sorties en euros, à l'échelle de la banque fictive (échantillon × D.W).
 */
(function (root) {
  'use strict';
  var E = root.Earnly, D = root.EarnlyDemo; if (!E || !D) return;
  var W = D.W, F0 = D.first, T = D.today, N = T - F0 + 1;
  var S2 = 30, S3 = 90, OFF = 180; // jours de retard : passage en phase 2, en phase 3, en perte
  var r2 = E.round2;

  /* ---------- Situation d'une avance à une date ---------- */
  function open(o, t) { return o.day <= t && !(o.repaidDay != null && o.repaidDay <= t) && t - o.due <= OFF; }
  function dpd(o, t) { return Math.max(0, t - o.due); }
  function stage(o, t) { var x = dpd(o, t); return x > S3 ? 3 : x > S2 ? 2 : 1; }

  /* ---------- Flux et stocks par jour ---------- */
  var KEYS = ['n', 'adv', 'fee', 'feeB', 'feeE', 'repCap', 'repFee', 'recCap', 'recFee', 'to3Cap', 'to3Fee', 'offCap', 'offB', 'offE', 'offN', 'dueN', 'dueCap', 'onTime'];
  var J = {}; KEYS.forEach(function (k) { J[k] = new Float64Array(N); });
  var stk = [null, new Float64Array(N + 1), new Float64Array(N + 1), new Float64Array(N + 1)]; // capital par phase
  function add(a, d, v) { var i = d - F0; if (i >= 0 && i < N) a[i] += v; }
  D.ops.forEach(function (o) {
    add(J.n, o.day, 1); add(J.adv, o.day, o.amount); add(J.fee, o.day, o.fee); add(J.feeB, o.day, o.feeBank); add(J.feeE, o.day, o.feeEarnly);
    add(J.dueN, o.due, 1); add(J.dueCap, o.due, o.toRepay); if (o.repaidDay === o.due) add(J.onTime, o.due, 1);
    var off = o.due + OFF + 1, end = o.repaidDay != null && o.repaidDay < off ? o.repaidDay : off, a2 = o.due + S2 + 1, a3 = o.due + S3 + 1;
    add(stk[1], o.day, o.amount); add(stk[1], Math.min(end, a2), -o.amount);
    if (end > a2) { add(stk[2], a2, o.amount); add(stk[2], Math.min(end, a3), -o.amount); }
    if (end > a3) { add(stk[3], a3, o.amount); add(stk[3], end, -o.amount); add(J.to3Cap, a3, o.amount); add(J.to3Fee, a3, o.fee); }
    if (end === off) { add(J.offCap, off, o.amount); add(J.offB, off, o.feeBank); add(J.offE, off, o.feeEarnly); add(J.offN, off, 1); }
    else if (o.repaidDay > o.due + S3) { add(J.recCap, end, o.amount); add(J.recFee, end, o.fee); }
    else { add(J.repCap, end, o.amount); add(J.repFee, end, o.fee); }
  });
  [1, 2, 3].forEach(function (s) { for (var i = 1; i < N; i++) stk[s][i] += stk[s][i - 1]; });
  function sum(k, f, t) { var s = 0; for (var i = Math.max(0, f - F0); i <= Math.min(N - 1, t - F0); i++) s += J[k][i]; return s * W; }
  function cap(t, s) { var i = t - F0; if (i < 0 || i >= N) return 0; return (s ? stk[s][i] : stk[1][i] + stk[2][i] + stk[3][i]) * W; }

  /* ---------- Portefeuille à une date, par ancienneté de retard ---------- */
  var BK = [['Non échu', 0, 0, 1], ['1 à 5 jours', 1, 5, 1], ['6 à 15 jours', 6, 15, 1], ['16 à 30 jours', 16, 30, 1], ['31 à 90 jours', 31, 90, 2], ['91 à 180 jours', 91, 180, 3]];
  function position(t) {
    var b = BK.map(function (x) { return { label: x[0], min: x[1], max: x[2], stage: x[3], n: 0, cap: 0, tot: 0 }; });
    D.ops.forEach(function (o) {
      if (!open(o, t)) return; var x = dpd(o, t);
      for (var i = 0; i < b.length; i++) if (x >= b[i].min && x <= b[i].max) { b[i].n += W; b[i].cap += o.amount * W; b[i].tot += o.toRepay * W; break; }
    });
    var p = { b: b, n: 0, cap: 0, tot: 0, late: 0, lateN: 0 };
    b.forEach(function (x, i) { x.tot = r2(x.tot); p.n += x.n; p.cap += x.cap; p.tot += x.tot; if (i) { p.late += x.cap; p.lateN += x.n; } });
    p.tot = r2(p.tot); return p;
  }
  function provision(t, pr) { return cap(t, 1) * pr[0] / 100 + cap(t, 2) * pr[1] / 100 + cap(t, 3) * pr[2] / 100; }

  /* ---------- Compte de résultat du service ---------- */
  function pnl(f, t, h) {
    var r = { n: sum('n', f, t), vol: sum('adv', f, t), fees: sum('fee', f, t), bank: sum('feeB', f, t), earnly: sum('feeE', f, t), ext: sum('offB', f, t), off: sum('offCap', f, t) };
    var s = 0; for (var d = f; d <= t; d++) s += cap(d);
    r.days = t - f + 1; r.avgCap = s / r.days; r.fund = s * h.costRate / 100 / 365;
    r.nbi = r.bank - r.ext - r.fund;
    r.dProv = provision(t, h.prov) - (f > F0 ? provision(f - 1, h.prov) : 0); r.risk = r.off + r.dProv;
    r.net = r.nbi - r.risk;
    var dn = sum('dueN', f, t); r.dueN = dn; r.onTime = dn ? sum('onTime', f, t) / dn : 0;
    return r;
  }

  /* ---------- Générations : part du capital encore due x jours après l'échéance ---------- */
  var AGE = [0, 5, 15, 30, 60, 90];
  function mkey(n) { var x = new Date(n * 864e5); return x.getUTCFullYear() * 12 + x.getUTCMonth(); }
  function mstart(k) { return Date.UTC(Math.floor(k / 12), k % 12, 1) / 864e5; }
  function vintages(count) {
    var k1 = mkey(T), out = [];
    for (var k = k1 - count + 1; k <= k1; k++) { if (mstart(k) < F0 + 20) continue; out.push({ k: k, start: mstart(k), end: Math.min(T, mstart(k + 1) - 1), closed: mstart(k + 1) - 1 <= T, cap: 0, n: 0, un: AGE.map(function () { return 0; }) }); }
    D.ops.forEach(function (o) {
      if (o.due > T) return; var v = out[mkey(o.due) - (out[0] ? out[0].k : 0)]; if (!v) return;
      v.cap += o.amount * W; v.n += W;
      AGE.forEach(function (x, i) { if (o.repaidDay == null || o.repaidDay > o.due + x) v.un[i] += o.amount * W; });
    });
    out.forEach(function (v) { v.rate = v.un.map(function (u, i) { return v.closed && v.end + AGE[i] <= T && v.cap ? u / v.cap : null; }); });
    return out;
  }
  /* Taux d'impayé à plus de 30 jours, par segment */
  function segments() {
    var defs = { salary: ['Salaire mensuel', [['Moins de 1 900 €', function (o) { return o.salary < 1900; }], ['1 900 à 2 800 €', function (o) { return o.salary >= 1900 && o.salary <= 2800; }], ['Plus de 2 800 €', function (o) { return o.salary > 2800; }]]],
      use: ['Part du plafond utilisée', [['Moins de 50 %', function (o) { return (o.already + o.amount) / o.ceiling < 0.5; }], ['50 à 80 %', function (o) { var u = (o.already + o.amount) / o.ceiling; return u >= 0.5 && u < 0.8; }], ['80 % et plus', function (o) { return (o.already + o.amount) / o.ceiling >= 0.8; }]]],
      amount: ['Montant de l’avance', [['Jusqu’à 100 €', function (o) { return o.amount <= 100; }], ['110 à 250 €', function (o) { return o.amount > 100 && o.amount <= 250; }], ['Plus de 250 €', function (o) { return o.amount > 250; }]]] };
    var pop = D.ops.filter(function (o) { return o.due + S2 + 1 <= T; });
    var bad = function (o) { return o.repaidDay == null || o.repaidDay > o.due + S2; };
    var rate = function (L) { var c = 0, b = 0; L.forEach(function (o) { c += o.amount; if (bad(o)) b += o.amount; }); return { n: L.length * W, cap: c * W, rate: c ? b / c : 0 }; };
    return { total: rate(pop), groups: Object.keys(defs).map(function (k) { return { title: defs[k][0], rows: defs[k][1].map(function (d) { var x = rate(pop.filter(d[1])); x.label = d[0]; return x; }) }; }) };
  }
  /* Perte finale observée : capital jamais recouvré 180 jours après l'échéance */
  function finalLoss() { var c = 0, l = 0; D.ops.forEach(function (o) { if (o.due + OFF + 1 > T) return; c += o.amount; if (o.repaidDay == null || o.repaidDay > o.due + OFF) l += o.amount; }); return c ? l / c : 0; }

  /* ---------- Trésorerie : 30 jours à venir ----------
     Entrées : échéances déjà connues + échéances des avances projetées. Sorties : activité rejouée des 28 derniers jours. */
  function forecast(H) {
    var out = [], i; for (i = 1; i <= H; i++) out.push({ d: T + i, out: 0, inK: 0, inP: 0 });
    var put = function (d, k, v) { var j = d - T - 1; if (j >= 0 && j < H) out[j][k] += v * W; };
    var on = 1 - finalLoss();
    D.ops.forEach(function (o) {
      if (open(o, T) && o.due > T) put(o.due, 'inK', o.toRepay * on);
      for (var s = 28; s <= 56; s += 28) if (o.day + s > T && o.day > T - 28 && o.day + s <= T + H) { put(o.day + s, 'out', o.amount); put(D.nextPay(o.day + s, o.payday), 'inP', o.toRepay * on); }
    });
    var e = cap(T, 1); out.forEach(function (x) { x.in = x.inK + x.inP; x.net = x.in - x.out; e += x.out - x.in / 1.055; x.enc = Math.max(0, e); });
    return out;
  }

  /* ---------- Comptabilité ---------- */
  var ACC = { cre: ['Créances sur la clientèle · avances', 'Bilan'], com: ['Commissions à recevoir', 'Bilan'], dou: ['Créances douteuses (phase 3)', 'Bilan'], dep: ['Dépréciations sur créances', 'Bilan'], cli: ['Comptes de dépôt de la clientèle', 'Bilan'], ear: ['Dette fournisseur · Earnly', 'Bilan'], reg: ['Compte de règlement', 'Bilan'], pro: ['Commissions acquises · banque', 'Résultat'], dot: ['Dotations et reprises de dépréciation', 'Résultat'], per: ['Pertes sur créances irrécouvrables', 'Résultat'] };
  function earnlyBill(k) { var a = mstart(k), b = mstart(k + 1) - 1; return { k: k, vol: sum('adv', a, b), gross: sum('feeE', a, b), ext: sum('offE', a, b), net: r2(sum('feeE', a, b) - sum('offE', a, b)), closed: b < T }; }
  function journal(d, pr) {
    var g = function (k) { return r2(sum(k, d, d)); }, L = [];
    var push = function (code, lib, lines) { lines = lines.filter(function (x) { return Math.abs(x[1]) + Math.abs(x[2]) > 0.004; }); if (lines.length) L.push({ code: code, lib: lib, lines: lines }); };
    push('VER', 'Versement des avances', [['cre', g('adv'), 0], ['cli', 0, g('adv')]]);
    push('COM', 'Constatation des frais de service (5,5 %)', [['com', g('fee'), 0], ['pro', 0, g('feeB')], ['ear', 0, r2(g('fee') - g('feeB'))]]);
    push('REM', 'Remboursements prélevés à la paie', [['cli', r2(g('repCap') + g('repFee')), 0], ['cre', 0, g('repCap')], ['com', 0, g('repFee')]]);
    push('REC', 'Récupérations sur créances douteuses', [['cli', r2(g('recCap') + g('recFee')), 0], ['dou', 0, r2(g('recCap') + g('recFee'))]]);
    push('DOU', 'Passage en créances douteuses (retard de 91 jours)', [['dou', r2(g('to3Cap') + g('to3Fee')), 0], ['cre', 0, g('to3Cap')], ['com', 0, g('to3Fee')]]);
    push('PER', 'Passage en perte (retard de 181 jours)', [['per', g('offCap'), 0], ['pro', g('offB'), 0], ['ear', g('offE'), 0], ['dou', 0, r2(g('offCap') + g('offB') + g('offE'))]]);
    var dp = r2(provision(d, pr) - (d > F0 ? provision(d - 1, pr) : 0));
    push('DEP', dp >= 0 ? 'Dotation aux dépréciations' : 'Reprise de dépréciations', dp >= 0 ? [['dot', dp, 0], ['dep', 0, dp]] : [['dep', -dp, 0], ['dot', 0, -dp]]);
    var k = mkey(d); if (d === mstart(k) && d > F0) { var b = earnlyBill(k - 1).net; if (b > 0) push('FAC', 'Règlement mensuel de la part Earnly', [['ear', b, 0], ['reg', 0, b]]); }
    return L;
  }
  function balance(t, pr) {
    var B = {}; Object.keys(ACC).forEach(function (k) { B[k] = { d: 0, c: 0 }; });
    for (var d = F0; d <= t; d++) journal(d, pr).forEach(function (e) { e.lines.forEach(function (l) { B[l[0]].d += l[1]; B[l[0]].c += l[2]; }); });
    return Object.keys(ACC).map(function (k) { return { k: k, name: ACC[k][0], type: ACC[k][1], d: r2(B[k].d), c: r2(B[k].c), s: r2(B[k].d - B[k].c) }; });
  }

  /* ---------- Clients ---------- */
  var CL = D.clients.filter(function (c) { return c.ops.length; }), byId = {}; CL.forEach(function (c) { byId[c.id] = c; });
  function client(c) {
    if (c.v) return c.v;
    var v = c.v = { id: c.id, salary: c.salary, payday: c.payday, n12: 0, vol12: 0, due: 0, ok: 0, enc: 0, dpd: 0, last: c.ops[c.ops.length - 1].day, streak: 0, W: W };
    var nx = D.nextPay(T, c.payday), cyc = {};
    v.next = nx; v.days = Math.min(30, T - D.prevPay(T, c.payday)); v.used = 0;
    c.ops.forEach(function (o) {
      if (o.day > T - 365) { v.n12++; v.vol12 += o.amount; }
      if (o.due <= T) { v.due++; if (o.repaidDay === o.due) v.ok++; }
      if (open(o, T)) { v.enc += o.toRepay; v.dpd = Math.max(v.dpd, dpd(o, T)); }
      if (o.repaidDay == null && T - o.due > OFF) v.off = true;
      if (o.due === nx) v.used += o.amount; cyc[mkey(o.day)] = 1;
    });
    for (var k = mkey(T); cyc[k] || k === mkey(T); k--) if (cyc[k]) v.streak++;
    var q = E.quote({ salary: c.salary, days: v.days, alreadyAdvanced: v.used, amount: 0 });
    v.earned = q.earned; v.ceiling = q.ceiling; v.avail = v.dpd > 0 || v.off ? 0 : q.available; v.enc = r2(v.enc);
    v.state = v.off ? 'off' : v.dpd > 0 ? 'late' : v.streak >= 6 ? 'watch' : v.enc > 0 ? 'open' : 'ok';
    return v;
  }

  /* ---------- Contrôles permanents : recalcul sur toute la population ---------- */
  function controls(pr) {
    var ops = D.ops, tot = ops.length, C = [], eq = function (a, b) { return Math.abs(a - b) < 0.006; };
    var run = function (id, name, rule, freq, fn) { C.push({ id: id, name: name, rule: rule, freq: freq, pop: tot * W, ko: ops.filter(function (o) { return !fn(o); }) }); };
    run('C-01', 'Plafond d’avance', 'Cumul du cycle (avances déjà prises + montant) ≤ 40 % du salaire acquis', 'À chaque demande', function (o) { return o.already + o.amount <= E.advanceCeiling(E.earnedSalary(o.salary, o.days)) + 0.005; });
    run('C-02', 'Salaire acquis', 'Salaire mensuel × jours écoulés / 30, recalculé par le moteur', 'À chaque demande', function (o) { return eq(o.earned, E.earnedSalary(o.salary, o.days)); });
    run('C-03', 'Frais de service', 'Frais facturés = 5,5 % du montant avancé, au centime', 'À chaque demande', function (o) { return eq(o.fee, E.fees(o.amount).total); });
    run('C-04', 'Répartition des frais', 'Part banque + part Earnly = frais facturés, sans écart d’arrondi', 'À chaque demande', function (o) { return eq(o.feeBank + o.feeEarnly, o.fee); });
    run('C-05', 'Date d’échéance', 'Échéance = prochaine date de paie du client, un jour ouvré bancaire', 'À chaque demande', function (o) { return o.due === D.nextPay(o.day, o.payday) && !D.closed(o.due); });
    var blk = {}; CL.forEach(function (c) { c.ops.forEach(function (o, i) { for (var h = Math.max(0, i - 12); h < i; h++) { var x = c.ops[h]; if (x.due < o.day && (x.repaidDay == null || x.repaidDay > o.day)) blk[o.id] = 1; } }); });
    run('C-06', 'Blocage après incident', 'Aucune avance accordée tant qu’une échéance dépassée reste due', 'À chaque demande', function (o) { return !blk[o.id]; });
    var B = balance(T, pr), g = function (k) { return B.filter(function (x) { return x.k === k; })[0].s; }, p = position(T);
    var gap = r2(g('cre') + g('com') + g('dou') - p.tot);
    C.push({ id: 'C-07', name: 'Comptabilité et gestion', rule: 'Solde comptable des créances = encours du registre des avances', freq: 'Quotidien', pop: p.n, ko: Math.abs(gap) > W ? [{}] : [], gap: gap });
    var eqb = r2(B.reduce(function (s, x) { return s + x.d - x.c; }, 0));
    C.push({ id: 'C-08', name: 'Équilibre des écritures', rule: 'Total des débits = total des crédits depuis l’ouverture', freq: 'Quotidien', pop: N, unit: 'journées', ko: Math.abs(eqb) > 1 ? [{}] : [], gap: eqb });
    return C;
  }

  root.EarnlyBank = { S2: S2, S3: S3, OFF: OFF, AGE: AGE, J: J, sum: sum, cap: cap, open: open, dpd: dpd, stage: stage, position: position, provision: provision, pnl: pnl, vintages: vintages, segments: segments, finalLoss: finalLoss, forecast: forecast, ACC: ACC, journal: journal, balance: balance, earnlyBill: earnlyBill, mkey: mkey, mstart: mstart, clients: CL, byId: byId, client: client, controls: controls };
})(typeof window !== 'undefined' ? window : globalThis);
