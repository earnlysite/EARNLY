/* Earnly — moteur de calcul unique.
 * Toutes les pages (simulateurs, espace client, tableau de bord bancaire, assistant) utilisent
 * exclusivement ces fonctions. Ne dupliquez aucun taux ailleurs : modifiez-les ici uniquement.
 *
 * Règles métier validées (cahier des charges) :
 *  - Salaire acquis = salaire mensuel × jours écoulés / 30
 *  - Plafond d'avance = 40 % du salaire acquis
 *  - Frais de service = 5,5 % du montant avancé : 0,5 % Earnly + 5 % banque partenaire
 *  - Les frais sont affichés avant toute validation. Pas d'abonnement, de licence
 *    ni de frais d'intégration facturés à la banque.
 */
(function (root) {
  'use strict';

  var RULES = Object.freeze({
    DAYS_IN_CYCLE: 30,          // mois ramené par convention à 30 jours
    ADVANCE_CAP: 0.40,          // 40 % du salaire acquis
    FEE_TOTAL: 0.055,           // 5,5 % du montant avancé
    FEE_EARNLY: 0.005,          // 0,5 % conservé par Earnly
    FEE_BANK: 0.05,             // 5 % pour la banque partenaire
    // Modalité de référence : l'utilisateur reçoit le montant demandé ; l'avance et les frais
    // sont remboursés en une fois à réception du salaire. Modalité à confirmer avec chaque banque.
    FEE_MODE: 'added'           // 'added' (frais ajoutés au remboursement) | 'deducted' (frais retenus sur le versement)
  });

  /* Arrondi bancaire au centime, robuste aux erreurs de virgule flottante. */
  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function num(v, name) {
    var n = typeof v === 'string' ? Number(v.replace(/\s/g, '').replace(',', '.')) : Number(v);
    if (!isFinite(n)) throw new TypeError((name || 'valeur') + ' invalide');
    return n;
  }

  /* Salaire acquis estimé à date. Les jours sont bornés à [0, 30]. */
  function earnedSalary(monthlySalary, daysElapsed) {
    var s = Math.max(0, num(monthlySalary, 'salaire'));
    var d = Math.min(RULES.DAYS_IN_CYCLE, Math.max(0, Math.floor(num(daysElapsed, 'jours'))));
    return round2(s * d / RULES.DAYS_IN_CYCLE);
  }

  /* Plafond d'avance : 40 % du salaire acquis. */
  function advanceCeiling(earned) {
    return round2(Math.max(0, num(earned, 'salaire acquis')) * RULES.ADVANCE_CAP);
  }

  /* Répartition des frais. La part banque est calculée par différence pour que
     Earnly + banque = total au centime près. */
  function fees(amount) {
    var a = Math.max(0, num(amount, 'montant'));
    var total = round2(a * RULES.FEE_TOTAL);
    var earnly = round2(a * RULES.FEE_EARNLY);
    return { total: total, earnly: earnly, bank: round2(total - earnly) };
  }

  /* Situation complète d'un utilisateur et validation d'une demande. */
  function quote(input) {
    input = input || {};
    var mode = input.feeMode === 'deducted' ? 'deducted' : RULES.FEE_MODE;
    var salary = Math.max(0, num(input.salary || 0, 'salaire'));
    var days = Math.min(RULES.DAYS_IN_CYCLE, Math.max(0, Math.floor(num(input.days || 0, 'jours'))));
    var already = Math.max(0, num(input.alreadyAdvanced || 0, 'montant déjà avancé'));
    var requested = Math.max(0, num(input.amount || 0, 'montant demandé'));

    var earned = earnedSalary(salary, days);
    var ceiling = advanceCeiling(earned);
    var available = round2(Math.max(0, ceiling - already));
    var f = fees(requested);

    var errors = [];
    if (salary <= 0) errors.push({ code: 'salary', message: 'Indiquez un salaire mensuel supérieur à 0 €.' });
    if (days <= 0) errors.push({ code: 'days', message: 'Aucun jour écoulé : aucun salaire n’est encore acquis.' });
    if (requested <= 0) errors.push({ code: 'amount', message: 'Indiquez un montant à avancer.' });
    if (requested > available + 1e-9) errors.push({ code: 'cap', message: 'Le montant dépasse le montant encore disponible (' + eur(available) + ').' });

    var net = mode === 'deducted' ? round2(requested - f.total) : requested;
    var toRepay = mode === 'deducted' ? requested : round2(requested + f.total);

    return {
      feeMode: mode,
      salary: round2(salary),
      days: days,
      earned: earned,
      ceiling: ceiling,
      alreadyAdvanced: round2(already),
      available: available,
      requested: round2(requested),
      fees: f,
      netReceived: net,                       // montant crédité sur le compte
      toRepay: toRepay,                       // montant prélevé à réception du salaire
      salaryAfterRepayment: round2(salary - toRepay),
      remainingAfter: round2(Math.max(0, available - requested)),
      shareOfEarned: earned > 0 ? requested / earned : 0,
      valid: errors.length === 0,
      errors: errors
    };
  }

  /* Revenus générés par un volume d'avances (projection banque, à partir des hypothèses saisies par la banque). */
  function revenueForVolume(volume) {
    var f = fees(volume);
    return { volume: round2(volume), total: f.total, earnly: f.earnly, bank: f.bank };
  }

  /* Projection annuelle à partir d'hypothèses fournies par la banque (aucune valeur par défaut présentée comme un résultat). */
  function bankProjection(p) {
    var clients = Math.max(0, num(p.clients || 0));
    var adoption = Math.min(1, Math.max(0, num(p.adoption || 0)));
    var perYear = Math.max(0, num(p.advancesPerYear || 0));
    var avg = Math.max(0, num(p.averageAmount || 0));
    var users = Math.round(clients * adoption);
    var count = users * perYear;
    var volume = round2(count * avg);
    var r = revenueForVolume(volume);
    return { users: users, advances: count, volume: volume, totalFees: r.total, bankRevenue: r.bank, earnlyRevenue: r.earnly };
  }

  /* ---------- Formats (fr-FR) ---------- */
  var nf0 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
  var nf2 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function eur(n, decimals) {
    var v = Number(n) || 0;
    if (decimals === 0) return nf0.format(Math.round(v)) + ' €';
    return nf2.format(round2(v)) + ' €';
  }
  function eurShort(n) {
    var v = Number(n) || 0, a = Math.abs(v);
    if (a >= 1e6) return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(v / 1e6) + ' M€';
    if (a >= 1e4) return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(v / 1e3) + ' k€';
    return nf0.format(Math.round(v)) + ' €';
  }
  function pct(r, d) {
    return new Intl.NumberFormat('fr-FR', { minimumFractionDigits: d == null ? 1 : d, maximumFractionDigits: d == null ? 1 : d }).format(r * 100) + ' %';
  }
  function int(n) { return nf0.format(Math.round(Number(n) || 0)); }

  var api = {
    RULES: RULES, round2: round2, earnedSalary: earnedSalary, advanceCeiling: advanceCeiling,
    fees: fees, quote: quote, revenueForVolume: revenueForVolume, bankProjection: bankProjection,
    fmt: { eur: eur, eurShort: eurShort, pct: pct, int: int }
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Earnly = api;
})(typeof window !== 'undefined' ? window : globalThis);
