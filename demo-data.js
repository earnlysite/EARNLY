/* Earnly — jeu de données de DÉMONSTRATION (entièrement fictif).
 * Généré dans le navigateur à partir d'une graine fixe : aucune donnée réelle, aucune banque réelle.
 * Chaque avance respecte les règles du moteur (core.js) : cumul du cycle ≤ 40 % du salaire acquis,
 * frais = 5,5 % (0,5 % Earnly + 5 % banque), remboursement à la date de paie (jour ouvré).
 * Un client ayant une échéance dépassée non réglée ne peut pas obtenir de nouvelle avance.
 * À remplacer par l'API de la banque partenaire lors de l'intégration (voir README, « À connecter »).
 */
(function (root) {
  'use strict';
  var E = root.Earnly; if (!E) throw new Error('core.js doit être chargé avant demo-data.js');
  var DAY = 864e5, HIST = 420, PAYDAY = 28;
  /* Échelle : banque fictive de 4 000 000 de clients. Chaque opération de l'échantillon représente W opérations réelles
     (l'échantillon garde la page légère ; tous les totaux, compteurs et graphiques sont multipliés par W). */
  var BANK_CLIENTS = 4000000, W = 330;
  var now = new Date();
  var today = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY);
  var dd = function (n) { return new Date(n * DAY); };

  var seed = 20260101;
  function rnd() { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  // Dates de paie fictives variées selon les clients (jour du mois, borné à la longueur du mois)
  var PAYDAYS = [25, 26, 27, 28, 28, 28, 30, 31, 31, 1, 5, 10];
  // Jours de fermeture des paiements interbancaires (calendrier TARGET) : week-ends, 1er janvier, vendredi saint, lundi de Pâques, 1er mai, 25 et 26 décembre
  function easter(y) { var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return Date.UTC(y, Math.floor(n / 31) - 1, n % 31 + 1) / DAY; }
  var HOL = {};
  for (var hy = now.getFullYear() - 2; hy <= now.getFullYear() + 1; hy++) { var es = easter(hy);[es - 2, es + 1, Date.UTC(hy, 0, 1) / DAY, Date.UTC(hy, 4, 1) / DAY, Date.UTC(hy, 11, 25) / DAY, Date.UTC(hy, 11, 26) / DAY].forEach(function (n) { HOL[n] = 1; }); }
  function closed(n) { var wd = dd(n).getUTCDay(); return wd === 0 || wd === 6 || !!HOL[n]; }
  // Paie tombant un jour de fermeture : versée le jour ouvré précédent
  function payOn(y, m, pd) { var last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), p = Date.UTC(y, m, Math.min(pd, last)) / DAY; while (closed(p)) p--; return p; }
  function workday(n) { while (closed(n)) n++; return n; }
  function prevPay(d, pd) { pd = pd || PAYDAY; var x = dd(d), y = x.getUTCFullYear(), m = x.getUTCMonth(); for (var k = 1; k > -3; k--) { var p = payOn(y, m + k, pd); if (p < d) return p; } }
  function nextPay(d, pd) { pd = pd || PAYDAY; var x = dd(d), y = x.getUTCFullYear(), m = x.getUTCMonth(); for (var k = 0; k < 3; k++) { var p = payOn(y, m + k, pd); if (p > d) return p; } }

  /* Clients fictifs (identifiants pseudonymisés, pas de noms) */
  var CLIENTS = [], used = {};
  function newId() { var id; do { id = 'CL-' + String(10000 + Math.floor(rnd() * 89999)); } while (used[id]); used[id] = 1; return id; }
  for (var c = 0; c < 1460; c++) CLIENTS.push({ id: newId(), ops: [], salary: Math.round((1450 + Math.pow(rnd(), 1.4) * 2600) / 10) * 10, payday: PAYDAYS[Math.floor(rnd() * PAYDAYS.length)] });

  var NWD = 50, NWE = 17;
  var ops = [], seq = 400000;
  for (var k = HIST; k >= 0; k--) {
    var d = today - k, wd = dd(d).getUTCDay();
    var growth = 0.8 + 0.2 * (HIST - k) / HIST;
    var n = Math.round((wd === 0 || wd === 6 ? NWE : NWD) * growth * (0.75 + rnd() * 0.5));
    for (var i = 0; i < n; i++) {
      var cl = CLIENTS[Math.floor(rnd() * CLIENTS.length)];
      var elapsed = Math.min(30, d - prevPay(d, cl.payday));
      if (elapsed < 8 && rnd() < 0.45) continue; // demandes plus rares en début de cycle
      var due = nextPay(d, cl.payday), already = 0, blocked = false;
      for (var h = cl.ops.length - 1; h >= 0 && h >= cl.ops.length - 12; h--) {
        var x = cl.ops[h];
        if (x.due === due) already += x.amount;
        if (x.due < d && (x.repaidDay == null || x.repaidDay > d)) blocked = true;
      }
      if (blocked) continue; // échéance dépassée non réglée : accès suspendu
      var q = E.quote({ salary: cl.salary, days: elapsed, alreadyAdvanced: already, amount: 0 });
      if (q.available < 20) continue;
      var amount = Math.max(20, Math.min(Math.floor(q.available / 10) * 10, Math.round((20 + Math.pow(rnd(), 1.45) * 430) / 10) * 10));
      var f = E.fees(amount);
      var o = {
        id: 'AV-' + (seq++), client: cl.id, day: d, salary: cl.salary, payday: cl.payday, days: elapsed, already: already,
        earned: q.earned, ceiling: q.ceiling, amount: amount, fee: f.total, feeEarnly: f.earnly, feeBank: f.bank,
        toRepay: E.round2(amount + f.total), due: due, repaidDay: null, status: 'pending', channel: rnd() < 0.82 ? 'Application mobile' : 'Espace web'
      };
      if (due <= today) {
        // Risque fictif un peu plus élevé quand le plafond est très utilisé et le salaire plus bas
        var risk = (0.55 + 0.75 * (already + amount) / q.ceiling) * (cl.salary < 1900 ? 1.25 : cl.salary > 2800 ? 0.75 : 1), r = rnd(), r2 = rnd();
        if (r < 0.008 * risk) { var rec = r2 < 0.4 ? workday(due + 32 + Math.floor(r2 / 0.4 * 100)) : null; if (rec != null && rec <= today) o.repaidDay = rec; }
        else if (r < 0.034 * risk) { var late = workday(due + 1 + Math.floor(Math.pow(r2, 2) * 26)); if (late <= today) o.repaidDay = late; }
        else o.repaidDay = due;
        o.status = o.repaidDay != null ? (o.repaidDay > due ? 'repaid_late' : 'repaid') : due === today ? 'pending' : today - due > 30 ? 'unpaid' : 'late';
      }
      cl.ops.push(o);
      ops.push(o);
    }
  }

  var STATUS = {
    pending: ['À rembourser', 'bl'], repaid: ['Remboursée', 'gr'], repaid_late: ['Remboursée en retard', 'am'],
    late: ['En retard', 'am'], unpaid: ['Impayée', 'rd']
  };
  /* Statut d'une avance à une date donnée (pour les analyses sur période passée) */
  function statusAt(o, t) {
    if (t == null || t >= today) return o.status;
    if (o.repaidDay != null && o.repaidDay <= t) return o.repaidDay > o.due ? 'repaid_late' : 'repaid';
    if (o.due >= t) return 'pending';
    return t - o.due > 30 ? 'unpaid' : 'late';
  }
  function statusPill(o, t) { var s = STATUS[statusAt(o, t)]; return '<span class="pill ' + s[1] + '">' + s[0] + '</span>'; }

  /* Agrégats : flux sur [f, t], encours à la date t */
  function aggregate(f, t) {
    var a = { advanced: 0, count: 0, fees: 0, feesBank: 0, feesEarnly: 0, repaid: 0, repaidCount: 0, collectedBank: 0, collectedEarnly: 0,
      outstanding: 0, outstandingCount: 0, late: 0, lateCount: 0, unpaid: 0, unpaidCount: 0, dueCount: 0, repaidOnTime: 0, clients: {} };
    for (var i = 0; i < ops.length; i++) {
      var o = ops[i];
      if (o.day >= f && o.day <= t) { a.advanced += o.amount; a.count++; a.fees += o.fee; a.feesBank += o.feeBank; a.feesEarnly += o.feeEarnly; a.clients[o.client] = 1; }
      if (o.repaidDay != null && o.repaidDay >= f && o.repaidDay <= t) { a.repaid += o.toRepay; a.repaidCount++; a.collectedBank += o.feeBank; a.collectedEarnly += o.feeEarnly; }
      if (o.due >= f && o.due <= t) { a.dueCount++; if (o.repaidDay === o.due) a.repaidOnTime++; }
      if (o.day <= t) {
        var s = statusAt(o, t);
        if (s === 'pending') { a.outstanding += o.toRepay; a.outstandingCount++; }
        else if (s === 'late') { a.late += o.toRepay; a.lateCount++; }
        else if (s === 'unpaid') { a.unpaid += o.toRepay; a.unpaidCount++; }
      }
    }
    a.activeClients = Object.keys(a.clients).length * W; delete a.clients;
    ['advanced', 'count', 'fees', 'feesBank', 'feesEarnly', 'repaid', 'repaidCount', 'collectedBank', 'collectedEarnly', 'outstanding', 'outstandingCount', 'late', 'lateCount', 'unpaid', 'unpaidCount', 'dueCount', 'repaidOnTime'].forEach(function (k) { a[k] *= W; });
    a.avg = a.count ? a.advanced / a.count : 0;
    ['advanced', 'fees', 'feesBank', 'feesEarnly', 'repaid', 'collectedBank', 'collectedEarnly', 'outstanding', 'late', 'unpaid', 'avg'].forEach(function (k) { a[k] = E.round2(a[k]); });
    return a;
  }

  /* Séries temporelles : jours (≤ 31 j), semaines (≤ 120 j), mois au-delà */
  var LOC = 'fr-FR', U = { timeZone: 'UTC' };
  function fd(n, o) { return dd(n).toLocaleDateString(LOC, Object.assign({}, U, o)); }
  function grouping(f, t) {
    var sp = t - f + 1;
    if (sp <= 31) return { kind: 'jour', n: sp, ix: function (d) { return d - f; }, lb: function (i) { return fd(f + i, { day: '2-digit', month: '2-digit' }); } };
    if (sp <= 120) return { kind: 'semaine', n: Math.ceil(sp / 7), ix: function (d) { return Math.floor((d - f) / 7); }, lb: function (i) { return fd(f + 7 * i, { day: '2-digit', month: '2-digit' }); } };
    var mi = function (d) { var x = dd(d); return x.getUTCFullYear() * 12 + x.getUTCMonth(); }, m0 = mi(f);
    return { kind: 'mois', n: mi(t) - m0 + 1, ix: function (d) { return mi(d) - m0; }, lb: function (i) { return fd(Date.UTC(Math.floor((m0 + i) / 12), (m0 + i) % 12, 1) / DAY, { month: 'short', year: '2-digit' }); } };
  }
  function series(f, t) {
    var g = grouping(f, t), z = function () { return new Array(g.n).fill(0); };
    var s = { kind: g.kind, labels: [], advanced: z(), count: z(), repaid: z(), feesBank: z(), feesEarnly: z() };
    for (var i = 0; i < g.n; i++) s.labels.push(g.lb(i));
    ops.forEach(function (o) {
      if (o.day >= f && o.day <= t) { var j = g.ix(o.day); s.advanced[j] += o.amount; s.count[j]++; s.feesBank[j] += o.feeBank; s.feesEarnly[j] += o.feeEarnly; }
      if (o.repaidDay != null && o.repaidDay >= f && o.repaidDay <= t) s.repaid[g.ix(o.repaidDay)] += o.toRepay;
    });
    ['advanced', 'count', 'repaid', 'feesBank', 'feesEarnly'].forEach(function (k) { s[k] = s[k].map(function (v) { return v * W; }); });
    return s;
  }

  /* Graphique en barres SVG (groupées ou empilées), accessible */
  function barSVG(labels, S, opt) {
    opt = opt || {};
    var W = opt.w || 720, H = opt.h || 240, padB = opt.compact ? 4 : 26, padT = opt.compact ? 4 : 18, n = labels.length;
    var stacked = !!opt.stacked, fm = opt.fmt || E.fmt.eurShort;
    var mx = 1;
    for (var i = 0; i < n; i++) { if (stacked) { var sum = 0; S.forEach(function (s) { sum += s.v[i]; }); mx = Math.max(mx, sum); } else S.forEach(function (s) { mx = Math.max(mx, s.v[i]); }); }
    var gw = W / n, bw = stacked ? Math.max(2, gw * 0.62) : Math.max(2, gw * 0.7 / S.length), k = Math.ceil(n / (opt.ticks || 8));
    var o = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="100%" preserveAspectRatio="none" role="img" aria-label="' + (opt.label || 'Graphique') + '" style="overflow:visible">';
    if (!opt.compact) for (var gl = 0; gl <= 3; gl++) { var y = padT + (H - padB - padT) * (gl / 3); o += '<line x1="0" x2="' + W + '" y1="' + y + '" y2="' + y + '" stroke="#e6e9ef" vector-effect="non-scaling-stroke"/>'; }
    for (i = 0; i < n; i++) {
      var acc = 0;
      S.forEach(function (s, j) {
        var h = (H - padB - padT) * s.v[i] / mx, x = i * gw + (gw - (stacked ? bw : bw * S.length)) / 2 + (stacked ? 0 : j * bw);
        var y0 = H - padB - h - (stacked ? acc : 0);
        o += '<rect x="' + x.toFixed(2) + '" y="' + y0.toFixed(2) + '" width="' + Math.max(1, bw - (stacked ? 0 : 1.5)).toFixed(2) + '" height="' + Math.max(0, h).toFixed(2) + '" fill="' + s.c + '" rx="1.5"><title>' + labels[i] + ' · ' + s.n + ' : ' + fm(s.v[i]) + '</title></rect>';
        if (stacked) acc += h;
      });
    }
    o += '</svg>';
    if (opt.compact) return o;
    // axes en HTML pour éviter la déformation du texte
    var ax = '<div class="ch-ax"><span>' + fm(mx) + '</span><span>' + fm(mx * 2 / 3) + '</span><span>' + fm(mx / 3) + '</span><span>0</span></div>';
    var xl = '<div class="ch-xl">' + labels.map(function (l, i) { return '<span style="left:' + ((i + 0.5) / n * 100) + '%">' + (i % k === 0 ? l : '') + '</span>'; }).join('') + '</div>';
    return '<div class="ch">' + ax + '<div class="ch-plot">' + o + xl + '</div></div>';
  }

  /* Écart de dates lisible */
  function fdate(n, long) { return fd(n, long ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: '2-digit', month: '2-digit', year: 'numeric' }); }
  function iso(n) { return dd(n).toISOString().slice(0, 10); }
  function fromIso(s) { return Math.floor(Date.parse(s + 'T00:00:00Z') / DAY); }

  root.EarnlyDemo = { W: W, BANK_CLIENTS: BANK_CLIENTS, ops: ops, clients: CLIENTS, today: today, first: today - HIST, PAYDAY: PAYDAY, STATUS: STATUS, statusAt: statusAt, statusPill: statusPill,
    aggregate: aggregate, series: series, barSVG: barSVG, fdate: fdate, iso: iso, fromIso: fromIso, prevPay: prevPay, nextPay: nextPay, closed: closed };
})(typeof window !== 'undefined' ? window : globalThis);
