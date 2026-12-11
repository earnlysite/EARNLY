/* Earnly — simulateur public. Toutes les valeurs affichées proviennent de Earnly.quote() (core.js). */
(function () {
  'use strict';
  var E = window.Earnly; if (!E) return;
  var F = E.fmt;

  function pctOf(v, min, max) { return max > min ? ((v - min) / (max - min)) * 100 : 0; }
  function paint(r) { r.style.setProperty('--p', pctOf(+r.value, +r.min, +r.max) + '%'); }
  function parse(v) { var n = Number(String(v).replace(/\s| /g, '').replace(',', '.')); return isFinite(n) ? n : NaN; }

  document.querySelectorAll('[data-sim]').forEach(function (root) {
    var q = function (s) { return root.querySelector(s); };
    var mode = root.getAttribute('data-fee-mode') || E.RULES.FEE_MODE;
    var st = {
      salary: +(q('[data-in=salary]') || {}).value || 2000,
      days: +(q('[data-in=days]') || {}).value || 15,
      already: +(q('[data-num=already]') || {}).value || 0,
      amount: +(q('[data-in=amount]') || {}).value || 0
    };

    function out(k, v) { root.querySelectorAll('[data-o="' + k + '"]').forEach(function (el) { el.textContent = v; }); }

    function render(src) {
      var r = E.quote({ salary: st.salary, days: st.days, alreadyAdvanced: st.already, amount: st.amount, feeMode: mode });

      // synchronisation curseurs / champs (sans réécrire le champ en cours de saisie)
      ['salary', 'days'].forEach(function (k) {
        var rg = q('[data-in=' + k + ']'), nb = q('[data-num=' + k + ']');
        if (rg) { rg.value = st[k]; paint(rg); }
        if (nb && src !== nb) nb.value = st[k];
      });
      var ra = q('[data-in=amount]'), na = q('[data-num=amount]');
      if (ra) {
        ra.max = Math.max(0, Math.floor(r.available));
        ra.disabled = r.available < 1;
        ra.value = Math.min(st.amount, +ra.max); paint(ra);
      }
      if (na && src !== na) na.value = st.amount;
      out('amountMax', F.eur(r.available, 0));

      out('salary', F.eur(r.salary, 0));
      out('days', r.days);
      out('earned', F.eur(r.earned));
      out('ceiling', F.eur(r.ceiling));
      out('already', F.eur(r.alreadyAdvanced));
      out('available', F.eur(r.available));
      out('requested', F.eur(r.requested));
      out('fee', F.eur(r.fees.total));
      out('feeEarnly', F.eur(r.fees.earnly));
      out('feeBank', F.eur(r.fees.bank));
      out('net', F.eur(r.netReceived));
      out('repay', F.eur(r.toRepay));
      out('after', F.eur(r.salaryAfterRepayment));
      out('remaining', F.eur(r.remainingAfter));
      out('share', F.pct(r.shareOfEarned, 0));
      out('daysLeft', E.RULES.DAYS_IN_CYCLE - r.days);
      out('formula', '');

      var fm = q('[data-formula]');
      if (fm) fm.innerHTML =
        '<b>' + F.eur(r.salary, 0) + '</b> × ' + r.days + ' / 30 = <b>' + F.eur(r.earned) + '</b> salaire acquis<br>' +
        F.eur(r.earned) + ' × 40 % = <b>' + F.eur(r.ceiling) + '</b> plafond<br>' +
        F.eur(r.requested) + ' × 5,5 % = <b>' + F.eur(r.fees.total) + '</b> frais (' + F.eur(r.fees.earnly) + ' Earnly + ' + F.eur(r.fees.bank) + ' banque)';

      // jauge : déjà avancé / demandé / reste disponible / au-delà du plafond, rapportés au salaire acquis
      var bar = q('[data-bar]');
      if (bar) {
        var base = r.earned || 1;
        var a = Math.min(r.alreadyAdvanced, r.ceiling), rq = Math.min(r.requested, Math.max(0, r.ceiling - a)), rest = Math.max(0, r.ceiling - a - rq);
        bar.querySelector('[data-seg=adv]').style.width = (a / base * 100) + '%';
        bar.querySelector('[data-seg=req]').style.width = (rq / base * 100) + '%';
        bar.querySelector('[data-seg=rest]').style.width = (rest / base * 100) + '%';
        bar.setAttribute('aria-label', 'Plafond de ' + F.eur(r.ceiling) + ' sur un salaire acquis de ' + F.eur(r.earned) + ', dont ' + F.eur(r.requested) + ' demandés');
      }

      var err = q('[data-err]');
      var blocking = r.errors.filter(function (e) { return e.code !== 'amount'; });
      if (err) {
        err.classList.toggle('show', blocking.length > 0);
        var t = err.querySelector('span'); if (t) t.textContent = blocking.map(function (e) { return e.message; }).join(' ');
      }
      if (na) na.setAttribute('aria-invalid', r.errors.some(function (e) { return e.code === 'cap'; }) ? 'true' : 'false');
      root.classList.toggle('is-invalid', !r.valid);
      return r;
    }

    root.addEventListener('input', function (e) {
      var t = e.target, k;
      if ((k = t.getAttribute('data-in'))) {
        st[k] = +t.value;
        if (k !== 'amount') { // garder une demande cohérente avec le nouveau plafond
          var r = E.quote({ salary: st.salary, days: st.days, alreadyAdvanced: st.already, amount: 0 });
          if (st.amount > r.available) st.amount = Math.floor(r.available);
        }
        render(t);
      } else if ((k = t.getAttribute('data-num'))) {
        var v = parse(t.value); if (isNaN(v)) return;
        var min = +t.min || 0, max = t.max !== '' ? +t.max : Infinity;
        if (k === 'amount' || k === 'already') st[k] = Math.max(0, v);
        else st[k] = Math.min(max, Math.max(min, v));
        render(t);
      }
    });
    root.addEventListener('change', function (e) { if (e.target.getAttribute('data-num')) render(); });
    root.querySelectorAll('[data-preset]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.getAttribute('data-preset').split(',');
        st.salary = +p[0]; st.days = +p[1]; st.amount = +p[2]; st.already = 0;
        var al = q('[data-num=already]'); if (al) al.value = 0;
        render();
      });
    });
    render();
  });

  /* Exemples statiques calculés : <div data-example="salaire,jours,déjà avancé,montant"> … [data-x="earned"] … */
  document.querySelectorAll('[data-example]').forEach(function (root) {
    var p = root.getAttribute('data-example').split(',').map(Number);
    var r = E.quote({ salary: p[0], days: p[1], alreadyAdvanced: p[2] || 0, amount: p[3] || 0 });
    var map = {
      salary: F.eur(r.salary, 0), days: r.days, earned: F.eur(r.earned), ceiling: F.eur(r.ceiling), available: F.eur(r.available),
      requested: F.eur(r.requested), fee: F.eur(r.fees.total), feeEarnly: F.eur(r.fees.earnly), feeBank: F.eur(r.fees.bank),
      net: F.eur(r.netReceived), repay: F.eur(r.toRepay), after: F.eur(r.salaryAfterRepayment), remaining: F.eur(r.remainingAfter),
      earned0: F.eur(r.earned, 0), ceiling0: F.eur(r.ceiling, 0), available0: F.eur(r.available, 0), requested0: F.eur(r.requested, 0),
      progress: Math.round(r.days / E.RULES.DAYS_IN_CYCLE * 100) + '%', capShare: r.earned ? Math.round(r.ceiling / r.salary * 100) + '%' : '0%'
    };
    root.querySelectorAll('[data-x]').forEach(function (el) { var k = el.getAttribute('data-x'); if (k in map) el.textContent = map[k]; });
    root.querySelectorAll('[data-w]').forEach(function (el) { var k = el.getAttribute('data-w'); if (k in map) el.style.width = map[k]; });
  });

  /* Tableau des frais par montant : <tbody data-fee-table="50,100,200,400"> */
  document.querySelectorAll('[data-fee-table]').forEach(function (tb) {
    tb.innerHTML = tb.getAttribute('data-fee-table').split(',').map(Number).map(function (a) {
      var f = E.fees(a), r = E.quote({ salary: 1e9, days: 30, amount: a });
      return '<tr><td>' + F.eur(a) + '</td><td class="r">' + F.eur(f.total) + '</td><td class="r">' + F.eur(f.earnly) + '</td><td class="r">' + F.eur(f.bank) + '</td><td class="r"><b>' + F.eur(r.netReceived) + '</b></td><td class="r">' + F.eur(r.toRepay) + '</td></tr>';
    }).join('');
  });

  /* Projection banque : hypothèses saisies par la banque, aucun résultat présenté comme acquis. */
  document.querySelectorAll('[data-projection]').forEach(function (root) {
    var q = function (s) { return root.querySelector(s); };
    function run() {
      var v = function (n) { var x = parse(q('[name="' + n + '"]').value); return isNaN(x) ? 0 : x; };
      var p = E.bankProjection({ clients: v('clients'), adoption: v('adoption') / 100, advancesPerYear: v('freq'), averageAmount: v('avg') });
      var set = function (k, t) { root.querySelectorAll('[data-p="' + k + '"]').forEach(function (el) { el.textContent = t; }); };
      set('users', E.fmt.int(p.users)); set('advances', E.fmt.int(p.advances)); set('volume', F.eur(p.volume, 0));
      set('fees', F.eur(p.totalFees, 0)); set('bank', F.eur(p.bankRevenue, 0)); set('earnly', F.eur(p.earnlyRevenue, 0));
      var b = q('[data-p-bar]'); if (b && p.totalFees > 0) { b.querySelector('.b-pu').style.width = (p.bankRevenue / p.totalFees * 100) + '%'; b.querySelector('.b-ink').style.width = (p.earnlyRevenue / p.totalFees * 100) + '%'; }
    }
    root.addEventListener('input', run); run();
  });
})();
