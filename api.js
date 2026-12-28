/* Earnly — API d'intégration bancaire : spécification, bac à sable local et rendu de la documentation.
 * Source unique utilisée par la page « api.html » et par l'onglet API de la console.
 * SPÉCIFICATION PRÉLIMINAIRE : aucun serveur public. Le bac à sable calcule les réponses dans le navigateur
 * avec le moteur Earnly (core.js) ; aucune requête n'est envoyée. */
(function (root) {
  'use strict';
  var E = root.Earnly; if (!E) return;
  var BASE = 'https://api.earnly.example';
  var DAY = 864e5;
  var iso = function (t) { return new Date(t).toISOString().slice(0, 10); };
  var isoT = function (t) { return new Date(t).toISOString().replace(/\.\d+Z$/, 'Z'); };
  var r2 = E.round2;
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  /* ======================= 1. Spécification ======================= */
  var STATUSES = [
    ['pending_disbursement', 'En attente de versement', 'Avance créée après accord du client ; la banque doit verser les fonds.'],
    ['disbursed', 'Versée, à rembourser', 'Fonds crédités sur le compte du client ; remboursement attendu à la date de paie.'],
    ['repaid', 'Remboursée', 'Avance et frais prélevés à la paie. La commission est répartie (5 % banque, 0,5 % Earnly).'],
    ['late', 'En retard', 'Date de paie dépassée depuis 30 jours au plus, remboursement non reçu.'],
    ['unpaid', 'Impayée', 'Date de paie dépassée depuis plus de 30 jours.'],
    ['cancelled', 'Annulée', 'Annulée avant le versement. Aucun frais.']
  ];
  var ERRORS = [
    [400, 'invalid_request', 'Requête mal formée : champ manquant, type incorrect ou JSON invalide.'],
    [401, 'unauthorized', 'Jeton d’accès absent, expiré ou invalide.'],
    [403, 'forbidden', 'Le jeton n’a pas les droits nécessaires pour cette opération.'],
    [404, 'not_found', 'Client, devis ou avance introuvable.'],
    [409, 'conflict', 'Opération impossible dans l’état actuel (ex. : avance déjà versée), ou clé d’idempotence réutilisée avec une autre requête.'],
    [422, 'salary_invalid', 'Salaire mensuel nul ou négatif.'],
    [422, 'days_invalid', 'Aucun jour écoulé depuis la dernière paie : aucun salaire n’est encore acquis.'],
    [422, 'amount_invalid', 'Montant demandé nul ou négatif.'],
    [422, 'cap_exceeded', 'Le montant dépasse le montant disponible (40 % du salaire acquis, moins les avances en cours).'],
    [422, 'consent_required', 'Le client n’a pas validé l’avance après affichage des frais.'],
    [422, 'quote_expired', 'Le devis a plus de 15 minutes : en demander un nouveau.'],
    [429, 'rate_limited', 'Trop de requêtes. Réessayer après le délai indiqué dans l’en-tête Retry-After.'],
    [500, 'server_error', 'Erreur interne. La requête peut être rejouée avec la même clé d’idempotence.']
  ];
  var CORE_ERR = { salary: 'salary_invalid', days: 'days_invalid', amount: 'amount_invalid', cap: 'cap_exceeded' };

  /* f: [nom, type, obligatoire, description] */
  var EP = [
    { id: 'token', g: 'Authentification', m: 'POST', p: '/oauth/token', t: 'Obtenir un jeton d’accès',
      d: 'Échange les identifiants de la banque contre un jeton valable 1 heure. Toutes les autres requêtes l’envoient dans l’en-tête Authorization.',
      when: 'Au démarrage de votre service, puis avant expiration du jeton.', auth: false,
      body: [['grant_type', 'texte', true, 'Toujours « client_credentials ».'], ['client_id', 'texte', true, 'Identifiant fourni à la banque.'], ['client_secret', 'texte', true, 'Secret fourni à la banque, à conserver côté serveur.']],
      ex: { grant_type: 'client_credentials', client_id: 'banque_demo', client_secret: 'votre_secret' } },
    { id: 'customer', g: 'Clients', m: 'PUT', p: '/v1/customers/{customer_id}', t: 'Créer ou mettre à jour le profil de paie',
      d: 'La banque transmet les deux seules données nécessaires au calcul : le salaire mensuel net de référence et la date de la dernière paie. À rappeler à chaque nouvelle paie ou changement de salaire.',
      when: 'À l’activation du service pour un client, puis à chaque paie reçue.',
      path: [['customer_id', 'texte', true, 'Identifiant pseudonymisé du client dans la banque.']],
      body: [['monthly_salary', 'nombre (€)', true, 'Salaire mensuel net de référence.'], ['last_payday', 'date', true, 'Date de la dernière paie reçue (AAAA-MM-JJ).'], ['eligible', 'booléen', false, 'false pour suspendre l’accès du client (par défaut true).']],
      ex: function (S) { return { monthly_salary: 2400, last_payday: iso(S.now - 14 * DAY), eligible: true }; }, pv: { customer_id: 'CL-48272' } },
    { id: 'balance', g: 'Clients', m: 'GET', p: '/v1/customers/{customer_id}/balance', t: 'Lire le salaire acquis et le montant disponible',
      d: 'Renvoie le salaire acquis à date, le plafond de 40 %, les avances en cours et le montant encore disponible. C’est l’écran d’accueil du client dans votre application.',
      when: 'À chaque ouverture de l’écran « avance » dans votre application.',
      path: [['customer_id', 'texte', true, 'Identifiant du client.']], pv: { customer_id: 'CL-48272' } },
    { id: 'quote', g: 'Avances', m: 'POST', p: '/v1/advances/quotes', t: 'Calculer un devis (frais et montant à rembourser)',
      d: 'Calcule, pour un montant choisi par le client, les frais de 5,5 % (5 % banque, 0,5 % Earnly), le montant reçu et le montant prélevé à la paie. À afficher au client avant toute validation. Un devis est valable 15 minutes.',
      when: 'Quand le client choisit ou modifie un montant.',
      body: [['customer_id', 'texte', true, 'Identifiant du client.'], ['amount', 'nombre (€)', true, 'Montant demandé par le client.']],
      ex: { customer_id: 'CL-48272', amount: 300 } },
    { id: 'create', g: 'Avances', m: 'POST', p: '/v1/advances', t: 'Créer l’avance après accord du client',
      d: 'Enregistre l’avance à partir d’un devis, une fois que le client a validé les frais affichés. L’avance passe à « pending_disbursement » : la banque verse alors les fonds.',
      when: 'Quand le client appuie sur « Valider » dans votre application.', idem: true,
      body: [['quote_id', 'texte', true, 'Devis obtenu à l’étape précédente.'], ['customer_consent', 'booléen', true, 'true : le client a validé après affichage des frais.']],
      ex: function (S) { return { quote_id: S.lastQuote || 'qt_0001', customer_consent: true }; } },
    { id: 'disburse', g: 'Avances', m: 'POST', p: '/v1/advances/{advance_id}/disbursement', t: 'Confirmer le versement des fonds',
      d: 'La banque confirme qu’elle a crédité le compte du client. L’avance passe à « disbursed » et la date de remboursement (prochaine paie) est fixée.',
      when: 'Juste après le virement interne vers le compte du client.',
      path: [['advance_id', 'texte', true, 'Identifiant de l’avance.']],
      body: [['disbursed_at', 'date-heure', false, 'Horodatage du versement (par défaut : maintenant).']],
      ex: {}, pv: function (S) { return { advance_id: S.lastAdvance || 'AV-0001' }; } },
    { id: 'get', g: 'Avances', m: 'GET', p: '/v1/advances/{advance_id}', t: 'Consulter une avance',
      d: 'Renvoie l’avance, son statut et l’historique de ses événements.',
      path: [['advance_id', 'texte', true, 'Identifiant de l’avance.']], pv: function (S) { return { advance_id: S.lastAdvance || 'AV-0001' }; } },
    { id: 'list', g: 'Avances', m: 'GET', p: '/v1/advances', t: 'Lister les avances',
      d: 'Liste paginée des avances, filtrable par client, statut et période. Utile pour le rapprochement et le service client.',
      query: [['customer_id', 'texte', false, 'Filtrer sur un client.'], ['status', 'texte', false, 'Filtrer sur un statut (voir « Cycle de vie »).'], ['limit', 'nombre', false, '1 à 100 résultats (par défaut 20).']],
      qv: { customer_id: 'CL-48272', limit: 20 } },
    { id: 'cancel', g: 'Avances', m: 'POST', p: '/v1/advances/{advance_id}/cancel', t: 'Annuler une avance non versée',
      d: 'Annule une avance tant que les fonds n’ont pas été versés. Aucun frais n’est dû.',
      path: [['advance_id', 'texte', true, 'Identifiant de l’avance.']], ex: {}, pv: function (S) { return { advance_id: S.lastAdvance || 'AV-0001' }; } },
    { id: 'repay', g: 'Remboursements', m: 'POST', p: '/v1/repayments', t: 'Déclarer le remboursement à la paie',
      d: 'À réception du salaire, la banque prélève l’avance et les frais, puis le déclare. L’avance passe à « repaid » et la commission est répartie.',
      when: 'Le jour de la paie, après le prélèvement.', idem: true,
      body: [['advance_id', 'texte', true, 'Avance remboursée.'], ['amount', 'nombre (€)', true, 'Montant prélevé (avance + frais).'], ['collected_at', 'date', false, 'Date du prélèvement (par défaut : aujourd’hui).']],
      ex: function (S) { var a = S.advances[S.lastAdvance]; return { advance_id: S.lastAdvance || 'AV-0001', amount: a ? a.to_repay : 316.5, collected_at: iso(S.now) }; } },
    { id: 'report', g: 'Rapports', m: 'GET', p: '/v1/reports/fees', t: 'Rapport mensuel des commissions',
      d: 'Total des avances, des frais et de leur répartition sur un mois : base de la facturation entre la banque et Earnly.',
      when: 'En fin de mois, pour le rapprochement comptable.',
      query: [['period', 'texte', true, 'Mois au format AAAA-MM.']], qv: function (S) { return { period: iso(S.now).slice(0, 7) }; } }
  ];
  var WEBHOOKS = [
    ['customer.updated', 'Profil de paie créé ou modifié.'],
    ['advance.created', 'Le client a validé une avance : la banque doit verser les fonds.'],
    ['advance.disbursed', 'Versement confirmé ; date de remboursement fixée.'],
    ['advance.cancelled', 'Avance annulée avant versement.'],
    ['advance.repaid', 'Remboursement reçu ; commission répartie.'],
    ['advance.late', 'Date de paie dépassée sans remboursement (envoyé le lendemain).'],
    ['advance.unpaid', 'Toujours non remboursée 30 jours après la date de paie.']
  ];

  /* ======================= 2. Bac à sable (dans le navigateur) ======================= */
  function Sandbox() {
    var S = { now: Date.now(), customers: {}, quotes: {}, used: {}, advances: {}, idem: {}, events: [], seq: 1, token: null };
    var id = function (p) { return p + String(S.seq++).padStart(4, '0'); };
    var err = function (st, code, msg, extra) { var e = { error: { code: code, message: msg } }; if (extra) e.error.details = extra; return { status: st, body: e }; };
    var emit = function (type, data) { var ev = { id: id('evt_'), type: type, created_at: isoT(S.now), data: data }; S.events.unshift(ev); return ev; };
    function daysSince(c) { return Math.max(0, Math.min(30, Math.floor((S.now - Date.parse(c.last_payday + 'T00:00:00Z')) / DAY))); }
    function inFlight(cid) { var s = 0; Object.keys(S.advances).forEach(function (k) { var a = S.advances[k]; if (a.customer_id === cid && (a.status === 'pending_disbursement' || a.status === 'disbursed')) s += a.amount; }); return r2(s); }
    function balance(c) {
      var d = daysSince(c), q = E.quote({ salary: c.monthly_salary, days: d, alreadyAdvanced: inFlight(c.customer_id), amount: 0 });
      return { customer_id: c.customer_id, monthly_salary: c.monthly_salary, last_payday: c.last_payday, days_elapsed: d, earned_salary: q.earned, ceiling: q.ceiling, already_advanced: inFlight(c.customer_id), available: c.eligible === false ? 0 : q.available, eligible: c.eligible !== false, next_payday: iso(Date.parse(c.last_payday + 'T00:00:00Z') + 30 * DAY), currency: 'EUR' };
    }
    function pub(a) { var o = JSON.parse(JSON.stringify(a)); delete o.timeline; return o; }
    var H = {
      token: function (b) {
        if (!b || b.grant_type !== 'client_credentials' || !b.client_id || !b.client_secret) return err(400, 'invalid_request', 'grant_type, client_id et client_secret sont obligatoires.');
        S.token = 'sbx_' + Math.random().toString(36).slice(2, 14);
        return { status: 200, body: { access_token: S.token, token_type: 'Bearer', expires_in: 3600, scope: 'customers advances repayments reports' } };
      },
      customer: function (b, pv) {
        if (!pv.customer_id) return err(400, 'invalid_request', 'customer_id manquant dans l’URL.');
        if (typeof b.monthly_salary !== 'number' || b.monthly_salary <= 0) return err(422, 'salary_invalid', 'monthly_salary doit être un nombre supérieur à 0.');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(b.last_payday || '')) return err(400, 'invalid_request', 'last_payday doit être une date au format AAAA-MM-JJ.');
        var isNew = !S.customers[pv.customer_id];
        S.customers[pv.customer_id] = { customer_id: pv.customer_id, monthly_salary: r2(b.monthly_salary), last_payday: b.last_payday, eligible: b.eligible !== false };
        var out = balance(S.customers[pv.customer_id]); emit('customer.updated', { customer_id: pv.customer_id });
        return { status: isNew ? 201 : 200, body: out };
      },
      balance: function (b, pv) { var c = S.customers[pv.customer_id]; if (!c) return err(404, 'not_found', 'Client ' + pv.customer_id + ' inconnu : appelez d’abord PUT /v1/customers/{customer_id}.'); return { status: 200, body: balance(c) }; },
      quote: function (b) {
        var c = S.customers[b.customer_id]; if (!c) return err(404, 'not_found', 'Client ' + b.customer_id + ' inconnu.');
        if (c.eligible === false) return err(403, 'forbidden', 'Accès au service suspendu pour ce client.');
        if (typeof b.amount !== 'number') return err(400, 'invalid_request', 'amount doit être un nombre.');
        var q = E.quote({ salary: c.monthly_salary, days: daysSince(c), alreadyAdvanced: inFlight(c.customer_id), amount: b.amount });
        if (!q.valid) { var e0 = q.errors[0]; return err(422, CORE_ERR[e0.code] || 'invalid_request', e0.message, { available: q.available }); }
        var qt = { id: id('qt_'), customer_id: c.customer_id, amount: q.requested, fees: { rate: 0.055, total: q.fees.total, bank: q.fees.bank, earnly: q.fees.earnly }, net_received: q.netReceived, to_repay: q.toRepay, available_before: q.available, expires_at: isoT(S.now + 15 * 60e3) };
        S.quotes[qt.id] = qt; S.lastQuote = qt.id;
        return { status: 201, body: JSON.parse(JSON.stringify(qt)) };
      },
      create: function (b, pv, h) {
        var key = h['Idempotency-Key']; if (!key) return err(400, 'invalid_request', 'En-tête Idempotency-Key obligatoire.');
        var sig = JSON.stringify(b);
        if (S.idem[key]) { if (S.idem[key].sig !== sig) return err(409, 'conflict', 'Cette clé d’idempotence a déjà servi pour une autre requête.'); return { status: 200, body: pub(S.advances[S.idem[key].id]), replay: true }; }
        var qt = S.quotes[b.quote_id]; if (!qt) return err(404, 'not_found', 'Devis ' + b.quote_id + ' introuvable.');
        if (Date.parse(qt.expires_at) < S.now) return err(422, 'quote_expired', 'Devis expiré : en demander un nouveau.');
        if (b.customer_consent !== true) return err(422, 'consent_required', 'customer_consent doit valoir true : le client doit valider après affichage des frais.');
        if (S.used[qt.id]) return err(409, 'conflict', 'Ce devis a déjà été utilisé.');
        var c = S.customers[qt.customer_id];
        var q = E.quote({ salary: c.monthly_salary, days: daysSince(c), alreadyAdvanced: inFlight(c.customer_id), amount: qt.amount });
        if (!q.valid) return err(422, 'cap_exceeded', 'Le montant n’est plus disponible.', { available: q.available });
        S.used[qt.id] = true;
        var a = { id: 'AV-' + (8000 + S.seq++), status: 'pending_disbursement', customer_id: qt.customer_id, quote_id: qt.id, amount: qt.amount, fees: qt.fees, net_received: qt.net_received, to_repay: qt.to_repay, created_at: isoT(S.now), disbursed_at: null, due_date: null, repaid_at: null, timeline: [] };
        S.advances[a.id] = a; S.lastAdvance = a.id; S.idem[key] = { sig: sig, id: a.id };
        a.timeline.push(emit('advance.created', { advance_id: a.id, amount: a.amount }).type);
        return { status: 201, body: pub(a) };
      },
      disburse: function (b, pv) {
        var a = S.advances[pv.advance_id]; if (!a) return err(404, 'not_found', 'Avance ' + pv.advance_id + ' introuvable.');
        if (a.status !== 'pending_disbursement') return err(409, 'conflict', 'Avance au statut « ' + a.status + ' » : versement impossible.');
        var c = S.customers[a.customer_id];
        a.status = 'disbursed'; a.disbursed_at = b && b.disbursed_at ? b.disbursed_at : isoT(S.now); a.due_date = balance(c).next_payday;
        a.timeline.push(emit('advance.disbursed', { advance_id: a.id, due_date: a.due_date }).type);
        return { status: 200, body: pub(a) };
      },
      get: function (b, pv) { var a = S.advances[pv.advance_id]; if (!a) return err(404, 'not_found', 'Avance ' + pv.advance_id + ' introuvable.'); var o = pub(a); o.events = a.timeline.slice(); return { status: 200, body: o }; },
      list: function (b, pv, h, qv) {
        var L = Object.keys(S.advances).map(function (k) { return S.advances[k]; }).filter(function (a) { return (!qv.customer_id || a.customer_id === qv.customer_id) && (!qv.status || a.status === qv.status); }).reverse();
        var lim = Math.max(1, Math.min(100, +qv.limit || 20));
        return { status: 200, body: { data: L.slice(0, lim).map(pub), has_more: L.length > lim, next_cursor: L.length > lim ? 'cur_' + lim : null } };
      },
      cancel: function (b, pv) {
        var a = S.advances[pv.advance_id]; if (!a) return err(404, 'not_found', 'Avance ' + pv.advance_id + ' introuvable.');
        if (a.status !== 'pending_disbursement') return err(409, 'conflict', 'Seule une avance non versée peut être annulée (statut actuel : ' + a.status + ').');
        a.status = 'cancelled'; a.timeline.push(emit('advance.cancelled', { advance_id: a.id }).type);
        return { status: 200, body: pub(a) };
      },
      repay: function (b, pv, h) {
        var a = S.advances[b.advance_id]; if (!a) return err(404, 'not_found', 'Avance ' + b.advance_id + ' introuvable.');
        if (a.status !== 'disbursed' && a.status !== 'late') return err(409, 'conflict', 'Avance au statut « ' + a.status + ' » : rien à rembourser.');
        if (typeof b.amount !== 'number' || Math.abs(b.amount - a.to_repay) > 0.009) return err(422, 'amount_invalid', 'Le montant prélevé doit être égal au montant à rembourser (' + E.fmt.eur(a.to_repay) + ').', { to_repay: a.to_repay });
        a.status = 'repaid'; a.repaid_at = b.collected_at || iso(S.now);
        a.timeline.push(emit('advance.repaid', { advance_id: a.id, amount: a.to_repay }).type);
        return { status: 201, body: { id: id('rp_'), advance_id: a.id, amount: a.to_repay, collected_at: a.repaid_at, status: 'succeeded', fee_split: { bank: a.fees.bank, earnly: a.fees.earnly } } };
      },
      report: function (b, pv, h, qv) {
        if (!/^\d{4}-\d{2}$/.test(qv.period || '')) return err(400, 'invalid_request', 'period doit être au format AAAA-MM.');
        var o = { period: qv.period, advances: 0, volume: 0, fees_total: 0, bank_share: 0, earnly_share: 0, currency: 'EUR' };
        Object.keys(S.advances).forEach(function (k) { var a = S.advances[k]; if (a.status === 'cancelled' || !a.disbursed_at || a.disbursed_at.slice(0, 7) !== qv.period) return; o.advances++; o.volume += a.amount; o.fees_total += a.fees.total; o.bank_share += a.fees.bank; o.earnly_share += a.fees.earnly; });
        ['volume', 'fees_total', 'bank_share', 'earnly_share'].forEach(function (k) { o[k] = r2(o[k]); });
        return { status: 200, body: o };
      }
    };
    return {
      S: S,
      call: function (epId, body, pv, qv, headers) {
        var ep = EP.filter(function (e) { return e.id === epId; })[0];
        headers = headers || {};
        if (ep.auth !== false && headers.Authorization !== 'Bearer ' + S.token) return err(401, 'unauthorized', 'Jeton absent ou invalide : appelez d’abord POST /oauth/token.');
        var n = S.events.length, res = H[epId](body || {}, pv || {}, headers, qv || {});
        res.events = S.events.slice(0, S.events.length - n);
        return res;
      }
    };
  }

  /* Valeurs d'exemple d'un point d'accès pour un état donné */
  function val(v, S) { return typeof v === 'function' ? v(S) : (v || {}); }
  function fillPath(p, pv) { return p.replace(/\{(\w+)\}/g, function (m, k) { return encodeURIComponent(pv[k] != null ? pv[k] : '{' + k + '}'); }); }
  function qs(qv) { var k = Object.keys(qv || {}).filter(function (x) { return qv[x] !== '' && qv[x] != null; }); return k.length ? '?' + k.map(function (x) { return x + '=' + encodeURIComponent(qv[x]); }).join('&') : ''; }

  /* Parcours complet exécuté sur un bac à sable neuf : sert d'exemples à la documentation */
  function scenario() {
    var sb = Sandbox(), S = sb.S, out = {}, auth;
    var run = function (id, body, pv, qv, hd) { var ep = EP.filter(function (e) { return e.id === id; })[0]; var b = body !== undefined ? body : (ep.m === 'GET' ? null : val(ep.ex, S)); var p = pv || val(ep.pv, S), q = qv || val(ep.qv, S); var h = Object.assign({ Authorization: auth }, hd || {}); var r = sb.call(id, b, p, q, h); out[id] = { req: b, pv: p, qv: q, res: r, hd: h }; return r; };
    var t = run('token'); auth = 'Bearer ' + t.body.access_token;
    run('customer'); run('balance'); run('quote'); run('create', undefined, null, null, { 'Idempotency-Key': 'b2f1-7c9a-4e10' });
    run('disburse'); run('get'); run('list'); run('repay'); run('report');
    // annulation : nouvelle avance non versée
    var q2 = sb.call('quote', { customer_id: 'CL-48272', amount: 100 }, {}, {}, { Authorization: auth });
    sb.call('create', { quote_id: q2.body.id, customer_consent: true }, {}, {}, { Authorization: auth, 'Idempotency-Key': 'c9d2-11aa' });
    run('cancel');
    return out;
  }

  /* ======================= 3. Rendu ======================= */
  function json(o) {
    return esc(JSON.stringify(o, null, 2)).replace(/&quot;([^&]+?)&quot;:/g, '<span class="k">"$1"</span>:').replace(/: &quot;(.*?)&quot;/g, ': <span class="s">"$1"</span>').replace(/: (-?\d+\.?\d*)/g, ': <span class="n">$1</span>').replace(/: (true|false|null)/g, ': <span class="b">$1</span>');
  }
  function code(lang, ep, x) {
    var url = BASE + fillPath(ep.p, x.pv || {}) + qs(x.qv), body = x.req && Object.keys(x.req).length ? JSON.stringify(x.req, null, 2) : null;
    var tokenH = ep.auth === false ? null : 'Bearer $EARNLY_TOKEN', idem = ep.idem ? (x.hd && x.hd['Idempotency-Key']) || 'une-cle-unique' : null;
    if (lang === 'curl') return 'curl -X ' + ep.m + ' "' + url + '"' + (tokenH ? ' \\\n  -H "Authorization: ' + tokenH + '"' : '') + (idem ? ' \\\n  -H "Idempotency-Key: ' + idem + '"' : '') + (body ? ' \\\n  -H "Content-Type: application/json" \\\n  -d \'' + body + '\'' : '');
    if (lang === 'js') return 'const res = await fetch("' + url + '", {\n  method: "' + ep.m + '",\n  headers: {\n' + (tokenH ? '    Authorization: `Bearer ${process.env.EARNLY_TOKEN}`,\n' : '') + (idem ? '    "Idempotency-Key": "' + idem + '",\n' : '') + '    "Content-Type": "application/json"\n  }' + (body ? ',\n  body: JSON.stringify(' + body.replace(/\n/g, '\n  ') + ')' : '') + '\n});\nconst data = await res.json();';
    return 'import os, requests\n\nres = requests.' + ep.m.toLowerCase() + '(\n    "' + url + '",\n    headers={' + (tokenH ? '"Authorization": f"Bearer {os.environ[\'EARNLY_TOKEN\']}"' : '') + (idem ? ', "Idempotency-Key": "' + idem + '"' : '') + '}' + (body ? ',\n    json=' + body.replace(/true/g, 'True').replace(/false/g, 'False').replace(/null/g, 'None').replace(/\n/g, '\n    ') : '') + ',\n)\ndata = res.json()';
  }
  function fieldTable(title, rows) {
    if (!rows || !rows.length) return '';
    return '<h4>' + title + '</h4><div class="ad-tbl"><table><thead><tr><th>Champ</th><th>Type</th><th>Description</th></tr></thead><tbody>' + rows.map(function (r) { return '<tr><td><code>' + r[0] + '</code>' + (r[2] ? ' <span class="req">obligatoire</span>' : '') + '</td><td>' + r[1] + '</td><td>' + r[3] + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  var mpill = function (m) { return '<span class="ad-m ' + m.toLowerCase() + '">' + m + '</span>'; };
  function codeTabs(ep, x, uid) {
    var L = [['curl', 'cURL'], ['js', 'JavaScript'], ['py', 'Python']];
    return '<div class="ad-code" data-tabs><div class="ad-code-h"><div role="tablist">' + L.map(function (l, i) { return '<button type="button" role="tab" aria-selected="' + (i === 0) + '" data-lang="' + l[0] + '">' + l[1] + '</button>'; }).join('') + '</div><button type="button" class="ad-copy" data-copy>Copier</button></div>' +
      L.map(function (l, i) { return '<pre data-pane="' + l[0] + '"' + (i ? ' hidden' : '') + '>' + esc(code(l[0], ep, x)) + '</pre>'; }).join('') + '</div>';
  }

  function renderDoc(el) {
    var X = scenario(), groups = [];
    EP.forEach(function (e) { if (groups.indexOf(e.g) < 0) groups.push(e.g); });
    var ref = groups.map(function (g) {
      return '<h3 class="ad-group">' + g + '</h3>' + EP.filter(function (e) { return e.g === g; }).map(function (e) {
        var x = X[e.id], r = x.res;
        return '<article class="ad-ep" id="ep-' + e.id + '"><header><h3>' + mpill(e.m) + '<code>' + esc(e.p) + '</code></h3><p class="ad-t">' + e.t + '</p></header>' +
          '<div class="ad-ep-g"><div><p>' + e.d + '</p>' + (e.when ? '<p class="ad-when"><b>Quand l’appeler :</b> ' + e.when + '</p>' : '') +
          (e.idem ? '<p class="ad-when"><b>En-tête obligatoire :</b> <code>Idempotency-Key</code> (voir Conventions).</p>' : '') +
          fieldTable('Paramètres d’URL', e.path) + fieldTable('Paramètres de requête', e.query) + fieldTable('Corps de la requête (JSON)', e.body) +
          '<button type="button" class="ad-try" data-try="' + e.id + '">Essayer dans le bac à sable →</button></div>' +
          '<div>' + codeTabs(e, x) + '<div class="ad-res"><div class="ad-code-h"><span>Réponse</span><span class="ad-st s' + String(r.status)[0] + '">' + r.status + '</span></div><pre>' + json(r.body) + '</pre></div></div></div></article>';
      }).join('');
    }).join('');
    var ev = X.repay.res.events[0] || { id: 'evt_0001', type: 'advance.repaid', created_at: isoT(Date.now()), data: {} };
    el.innerHTML = el.innerHTML
      .replace('<!--ref-->', ref)
      .replace('<!--errors-->', '<div class="ad-tbl"><table><thead><tr><th>HTTP</th><th>Code</th><th>Signification</th></tr></thead><tbody>' + ERRORS.map(function (e) { return '<tr><td><span class="ad-st s' + String(e[0])[0] + '">' + e[0] + '</span></td><td><code>' + e[1] + '</code></td><td>' + e[2] + '</td></tr>'; }).join('') + '</tbody></table></div><pre class="ad-pre">' + json({ error: { code: 'cap_exceeded', message: 'Le montant dépasse le montant encore disponible (560,00 €).', details: { available: 560 } } }) + '</pre>')
      .replace('<!--statuses-->', '<div class="ad-life">' + STATUSES.map(function (s) { return '<div class="ad-life-i st-' + s[0] + '"><code>' + s[0] + '</code><b>' + s[1] + '</b><span>' + s[2] + '</span></div>'; }).join('') + '</div>')
      .replace('<!--webhooks-->', '<div class="ad-tbl"><table><thead><tr><th>Événement</th><th>Déclencheur</th></tr></thead><tbody>' + WEBHOOKS.map(function (w) { return '<tr><td><code>' + w[0] + '</code></td><td>' + w[1] + '</td></tr>'; }).join('') + '</tbody></table></div><h4>Exemple de notification</h4><pre class="ad-pre">' + json(ev) + '</pre>')
      .replace('<!--nav-->', groups.map(function (g) { return '<span class="ad-nav-g">' + g + '</span>' + EP.filter(function (e) { return e.g === g; }).map(function (e) { return '<a href="#ep-' + e.id + '">' + mpill(e.m) + e.t + '</a>'; }).join(''); }).join(''));
    wire(el);
  }

  /* Comportements : onglets de langage, copie */
  function wire(el) {
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-lang]');
      if (b) { var box = b.closest('[data-tabs]'); box.querySelectorAll('[data-lang]').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); }); box.querySelectorAll('[data-pane]').forEach(function (p) { p.hidden = p.getAttribute('data-pane') !== b.getAttribute('data-lang'); }); return; }
      var c = e.target.closest('[data-copy]');
      if (c) { var pre = c.closest('[data-tabs]').querySelector('[data-pane]:not([hidden])'); copy(pre.textContent, c); }
    });
  }
  function copy(t, btn) { var ok = function () { var o = btn.textContent; btn.textContent = 'Copié ✓'; setTimeout(function () { btn.textContent = o; }, 1400); }; if (navigator.clipboard) navigator.clipboard.writeText(t).then(ok, function () {}); }

  /* ======================= 4. Bac à sable interactif ======================= */
  function Playground(el, opt) {
    opt = opt || {};
    var sb = Sandbox(), S = sb.S, cur = EP[0], log = [];
    el.classList.add('pg');
    el.innerHTML =
      '<div class="pg-steps" role="list" aria-label="Parcours d’intégration">' +
        [['token', 'S’authentifier'], ['customer', 'Envoyer le profil de paie'], ['balance', 'Lire le disponible'], ['quote', 'Calculer un devis'], ['create', 'Créer l’avance'], ['disburse', 'Confirmer le versement'], ['repay', 'Déclarer le remboursement']]
          .map(function (s, i) { return '<button type="button" role="listitem" data-step="' + s[0] + '"><i>' + (i + 1) + '</i><span>' + s[1] + '</span></button>'; }).join('') +
      '</div>' +
      '<div class="pg-g">' +
        '<div class="pg-in">' +
          '<label class="pg-l">Point d’accès<select data-ep>' + EP.map(function (e) { return '<option value="' + e.id + '">' + e.m + ' ' + e.p + '</option>'; }).join('') + '</select></label>' +
          '<p class="pg-d" data-desc></p>' +
          '<div data-params></div>' +
          '<label class="pg-l" data-bodyw>Corps JSON <span class="pg-hint">modifiable</span><textarea data-body spellcheck="false" rows="7"></textarea></label>' +
          '<div class="pg-act"><button type="button" class="pg-send" data-send>Envoyer la requête</button><button type="button" class="pg-sec" data-auto>Jouer tout le parcours</button><button type="button" class="pg-sec" data-reset>Réinitialiser</button></div>' +
          '<p class="pg-note">Bac à sable local : la réponse est calculée dans votre navigateur par le moteur Earnly. Aucune donnée n’est envoyée.</p>' +
        '</div>' +
        '<div class="pg-out">' +
          '<div class="pg-out-h"><span data-line>—</span><span class="ad-st" data-st>—</span></div>' +
          '<pre data-res>Choisissez une étape ci-dessus, puis « Envoyer la requête ».</pre>' +
          '<div class="pg-ev"><b>Événements envoyés à la banque (webhooks)</b><ul data-ev><li class="muted">Aucun pour le moment.</li></ul></div>' +
        '</div>' +
      '</div>';
    var q = function (s) { return el.querySelector(s); };
    var sel = q('[data-ep]');
    function load(id) {
      cur = EP.filter(function (e) { return e.id === id; })[0]; sel.value = id;
      q('[data-desc]').innerHTML = '<b>' + cur.t + '.</b> ' + cur.d;
      var pv = val(cur.pv, S), qv = val(cur.qv, S), html = '';
      (cur.path || []).forEach(function (p) { html += '<label class="pg-l">' + p[0] + ' <span class="pg-hint">dans l’URL</span><input data-pv="' + p[0] + '" value="' + esc(pv[p[0]] || '') + '"></label>'; });
      (cur.query || []).forEach(function (p) { html += '<label class="pg-l">' + p[0] + ' <span class="pg-hint">paramètre</span><input data-qv="' + p[0] + '" value="' + esc(qv[p[0]] != null ? qv[p[0]] : '') + '"></label>'; });
      if (cur.idem) html += '<label class="pg-l">Idempotency-Key <span class="pg-hint">en-tête</span><input data-idem value="' + Math.random().toString(36).slice(2, 10) + '"></label>';
      q('[data-params]').innerHTML = html;
      var hasBody = cur.m !== 'GET';
      q('[data-bodyw]').hidden = !hasBody;
      q('[data-body]').value = hasBody ? JSON.stringify(val(cur.ex, S), null, 2) : '';
      el.querySelectorAll('[data-step]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-step') === id); });
    }
    function send() {
      var body = null;
      if (cur.m !== 'GET') { try { body = JSON.parse(q('[data-body]').value || '{}'); } catch (e) { show({ status: 400, body: { error: { code: 'invalid_request', message: 'JSON invalide : ' + e.message } }, events: [] }, cur, {}, {}); return; } }
      var pv = {}, qv = {}, h = { Authorization: S.token ? 'Bearer ' + S.token : '' };
      el.querySelectorAll('[data-pv]').forEach(function (i) { pv[i.getAttribute('data-pv')] = i.value.trim(); });
      el.querySelectorAll('[data-qv]').forEach(function (i) { if (i.value.trim() !== '') qv[i.getAttribute('data-qv')] = i.value.trim(); });
      var ik = q('[data-idem]'); if (ik) h['Idempotency-Key'] = ik.value.trim();
      var r = sb.call(cur.id, body, pv, qv, h);
      show(r, cur, pv, qv);
      if (r.status < 300) { var stp = el.querySelector('[data-step="' + cur.id + '"]'); if (stp) stp.classList.add('done'); }
      return r;
    }
    function show(r, ep, pv, qv) {
      q('[data-line]').innerHTML = mpill(ep.m) + ' <code>' + esc(fillPath(ep.p, pv) + qs(qv)) + '</code>';
      var st = q('[data-st]'); st.textContent = r.status + (r.replay ? ' (rejouée)' : ''); st.className = 'ad-st s' + String(r.status)[0];
      q('[data-res]').innerHTML = json(r.body);
      (r.events || []).forEach(function (e) { log.unshift(e); });
      q('[data-ev]').innerHTML = log.length ? log.slice(0, 8).map(function (e) { return '<li><code>' + e.type + '</code><span>' + e.created_at.slice(11, 19) + '</span></li>'; }).join('') : '<li class="muted">Aucun pour le moment.</li>';
    }
    sel.addEventListener('change', function () { load(sel.value); });
    q('[data-send]').addEventListener('click', send);
    q('[data-reset]').addEventListener('click', function () { sb = Sandbox(); S = sb.S; log = []; el.querySelectorAll('[data-step]').forEach(function (b) { b.classList.remove('done'); }); load('token'); q('[data-res]').textContent = 'Bac à sable réinitialisé.'; q('[data-ev]').innerHTML = '<li class="muted">Aucun pour le moment.</li>'; q('[data-st]').textContent = '—'; q('[data-st]').className = 'ad-st'; });
    el.querySelector('.pg-steps').addEventListener('click', function (e) { var b = e.target.closest('[data-step]'); if (b) load(b.getAttribute('data-step')); });
    q('[data-auto]').addEventListener('click', function () {
      var steps = ['token', 'customer', 'balance', 'quote', 'create', 'disburse', 'repay'], i = 0, btn = q('[data-auto]');
      btn.disabled = true;
      (function next() { if (i >= steps.length) { btn.disabled = false; return; } load(steps[i++]); setTimeout(function () { send(); setTimeout(next, 650); }, 350); })();
    });
    load('token');
    return { load: function (id) { load(id); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } };
  }

  root.EarnlyAPI = { EP: EP, STATUSES: STATUSES, ERRORS: ERRORS, WEBHOOKS: WEBHOOKS, Sandbox: Sandbox, scenario: scenario, renderDoc: renderDoc, Playground: Playground, json: json, BASE: BASE };

  /* Démarrage automatique */
  function boot() {
    var doc = document.querySelector('[data-api-doc]'), pg = null;
    if (doc) renderDoc(doc);
    if (doc && 'IntersectionObserver' in window) {
      var links = [].slice.call(doc.querySelectorAll('.ad-side a[href^="#"]'));
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { links.forEach(function (l) { l.classList.toggle('on', l.getAttribute('href') === '#' + e.target.id); }); } }); }, { rootMargin: '-20% 0px -70% 0px' });
      doc.querySelectorAll('.ad-sec[id], .ad-ep[id]').forEach(function (s) { io.observe(s); });
    }
    document.querySelectorAll('[data-api-play]').forEach(function (p) { pg = Playground(p); });
    document.addEventListener('click', function (e) { var b = e.target.closest('[data-try]'); if (b && pg) pg.load(b.getAttribute('data-try')); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof window !== 'undefined' ? window : globalThis);
