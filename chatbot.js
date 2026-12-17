/* Earnly — assistant du site.
 * Mode local (par défaut) : réponses rédigées + calculs via Earnly (core.js). Aucun envoi réseau.
 * Mode IA (facultatif) : définir window.EA_CHAT_API = 'https://…/chat' (voir earnly-chat-worker.js).
 * Les taux ne sont jamais écrits ici : ils viennent de Earnly.RULES.
 */
(function () {
  'use strict';
  if (window.__eaChat) return; window.__eaChat = 1;
  var E = window.Earnly; if (!E) return;
  var F = E.fmt, R = E.RULES;
  var API = window.EA_CHAT_API || '';
  var KEY = 'earnly.chat';
  var P = function (r, d) { return F.pct(r, d == null ? 1 : d).replace(',0 %', ' %'); };

  var norm = function (s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ').replace(/[^a-z0-9€%,.\s-]/g, ' ').replace(/\s+/g, ' ').trim(); };
  function lev(a, b) { if (Math.abs(a.length - b.length) > 2) return 9; var m = [], i, j; for (i = 0; i <= b.length; i++) m[i] = [i]; for (j = 0; j <= a.length; j++) m[0][j] = j; for (i = 1; i <= b.length; i++) for (j = 1; j <= a.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (b[i - 1] === a[j - 1] ? 0 : 1)); return m[b.length][a.length]; }
  function has(words, kw) { return words.some(function (w) { return w === kw || (kw.length > 4 && w.length > 3 && lev(w, kw) <= (kw.length > 7 ? 2 : 1)) || (kw.length > 5 && w.indexOf(kw) === 0); }); }

  /* ---------- Sujets ---------- */
  var T = [
    { k: ['principe', 'concept', 'quoi', 'fonctionne', 'fonctionnement', 'earnly', 'comment', 'marche', 'explique'], a: function () { return 'Earnly permet à une banque de proposer à ses clients une avance sur la part de salaire déjà acquise dans le mois. Le client voit le montant disponible et les frais, valide, reçoit l’argent de sa banque, puis rembourse automatiquement à la réception de son salaire. Earnly fournit la technologie ; la banque finance.'; }, l: [['Pour les utilisateurs', 'utilisateurs.html'], ['Pour les banques', 'banques.html']] },
    { k: ['calcul', 'calcule', 'acquis', 'formule', 'jours'], a: function () { return 'Salaire acquis = salaire mensuel × jours écoulés / ' + R.DAYS_IN_CYCLE + '. Exemple : 2 000 € au jour 15 → ' + F.eur(E.earnedSalary(2000, 15)) + '. Vous pouvez ensuite demander jusqu’à ' + P(R.ADVANCE_CAP, 0) + ' de ce montant. Donnez-moi votre salaire et le jour, par exemple « 1800 € jour 12 », et je fais le calcul.'; }, l: [['Le calcul détaillé', 'utilisateurs.html#calcul']] },
    { k: ['plafond', 'maximum', 'max', 'limite', 'demander', 'puis', '40'], a: function () { return 'Le plafond est de ' + P(R.ADVANCE_CAP, 0) + ' du salaire acquis, moins les avances déjà demandées sur le cycle. Avec 2 000 € de salaire au jour 15 : salaire acquis ' + F.eur(E.earnedSalary(2000, 15)) + ', plafond ' + F.eur(E.advanceCeiling(E.earnedSalary(2000, 15))) + '.'; }, l: [['Simuler', 'utilisateurs.html#simulateur']] },
    { k: ['frais', 'cout', 'coute', 'prix', 'tarif', 'commission', 'payer', '5,5', '5.5', 'cher'], a: function () { var f = E.fees(100); return 'Des frais de service de ' + P(R.FEE_TOTAL) + ' du montant avancé, affichés en euros avant validation. Pour 100 € : ' + F.eur(f.total) + ' de frais, dont ' + F.eur(f.bank) + ' pour la banque (' + P(R.FEE_BANK, 0) + ') et ' + F.eur(f.earnly) + ' pour Earnly (' + P(R.FEE_EARNLY) + '). Pas d’abonnement. Les conditions définitives sont celles de votre banque.'; }, l: [['Les frais en détail', 'utilisateurs.html#frais']] },
    { k: ['repartition', 'partage', 'touche', 'revenu', 'revenus', 'remuneration', 'gagne', 'part'], a: function () { return 'Sur les ' + P(R.FEE_TOTAL) + ' de frais, ' + P(R.FEE_BANK, 0) + ' du montant avancé reviennent à la banque, qui finance l’avance, et ' + P(R.FEE_EARNLY) + ' à Earnly, qui fournit la technologie. La banque ne paie ni abonnement, ni licence, ni frais d’intégration.'; }, l: [['Modèle côté banque', 'banques.html#remuneration']] },
    { k: ['rembourse', 'remboursement', 'rembourser', 'prelevement', 'preleve', 'paie', 'retour'], a: function () { var q = E.quote({ salary: 1e6, days: 30, amount: 100 }); return 'Le remboursement est automatique : à la réception de votre salaire, la banque prélève le montant avancé et les frais. Pour 100 € demandés, vous recevez ' + F.eur(q.netReceived) + ' et ' + F.eur(q.toRepay) + ' sont prélevés le jour de paie (modèle de référence).'; } },
    { k: ['disponible', 'banque', 'ouvrir', 'inscrire', 'inscription', 'acceder', 'utiliser', 'quand', 'lancement', 'telecharger', 'application'], a: function () { return 'Le service n’est pas encore disponible. Il sera proposé uniquement par des banques partenaires, à leurs clients, selon leurs conditions d’éligibilité. Aucune banque partenaire n’est annoncée à ce jour.'; }, l: [['Conditions d’accès', 'utilisateurs.html#conditions']] },
    { k: ['credit', 'pret', 'emprunt', 'dette', 'decouvert'], a: function () { return 'Il s’agit d’une avance sur une rémunération déjà acquise, limitée à ' + P(R.ADVANCE_CAP, 0) + ' du salaire acquis et remboursée sur le salaire suivant. Les avances sont financées par la banque ; le cadre juridique précis est défini avec chaque établissement. Earnly n’accorde aucun crédit.'; } },
    { k: ['securite', 'donnees', 'confidentialite', 'rgpd', 'vie', 'privee', 'protection', 'employeur'], a: function () { return 'Earnly ne détient aucun fonds et ne traite que les données nécessaires au calcul (salaire de référence, jours écoulés, avances). Pas d’analyse de vos dépenses, pas de revente de données. Votre employeur n’intervient pas dans la demande.'; }, l: [['Sécurité et données', 'securite.html']] },
    { w: 5, k: ['api', 'webhook', 'endpoint', 'documentation', 'bac a sable', 'sandbox', 'developpeur', 'technique', 'json', 'rest'], a: function () { return 'L’API Earnly couvre le parcours en 7 appels : authentification, profil de paie du client, montant disponible, devis (frais de ' + P(R.FEE_TOTAL) + '), création de l’avance, confirmation du versement, puis remboursement à la paie. Elle est documentée avec des exemples de code, des webhooks et un bac à sable que vous pouvez tester. Il s’agit d’une spécification préliminaire, ouverte avec chaque banque partenaire.'; }, l: [['Documentation API', 'api.html'], ['Bac à sable', 'api.html#bac-a-sable']] },
    { k: ['partenaire', 'integration', 'integrer', 'api', 'console', 'dashboard', 'tableau', 'pilotage', 'banques', 'neobanque'], a: function () { return 'Pour une banque : Earnly fournit le moteur de calcul, le parcours client intégrable, le suivi des avances et une console de pilotage. La banque finance et perçoit ' + P(R.FEE_BANK, 0) + ' du montant de chaque avance, sans abonnement ni licence. Aucune intégration bancaire n’est encore active.'; }, l: [['Offre banques', 'banques.html'], ['Console de démonstration', 'tableau-de-bord.html']] },
    { k: ['contact', 'joindre', 'email', 'mail', 'parler', 'rendez', 'demo', 'demonstration'], a: function () { return 'Vous pouvez écrire à l’équipe via le formulaire de contact. Les démonstrations de la console et de l’espace client sont accessibles librement, avec des données fictives.'; }, l: [['Contact', 'contact.html'], ['Espace client démo', 'espace-client.html']] },
    { k: ['entreprise', 'employeur', 'rh', 'drh'], a: function () { return 'Earnly ne s’adresse pas aux entreprises : le service est proposé par les banques à leurs clients. L’employeur n’a aucune démarche à effectuer.'; } }
  ];

  var OFF = /\b(meteo|recette|football|film|blague|poeme|bitcoin|crypto|bourse|action|horoscope)\b/;
  var BAD = /\b(fraude|frauder|pirater|hacker|arnaque|blanchi|insulte|tuer)\b/;
  var CRISIS = /\b(suicide|suicider|me tuer|en finir|plus envie de vivre)\b/;
  var SENS = [/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}\b/i, /\b(?:\d[ -]?){13,19}\b/, /\b(mot de passe|password|mdp)\s*[:=]?\s*\S+/i, /\bcode\s+(?:secret|pin|cb)\b/i];

  function calc(t) {
    var n = norm(t);
    var mSal = n.match(/(\d[\d\s.]{2,7})(?:,\d+)?\s*(?:€|euros?|e\b)/) || n.match(/salaire\s*(?:de|:)?\s*(\d[\d\s.]{2,7})/);
    var mDay = n.match(/(?:jour|j)\s*(\d{1,2})\b/) || n.match(/(\d{1,2})\s*jours?/);
    if (!mSal || !mDay) return null;
    var sal = +mSal[1].replace(/[\s.]/g, ''), d = +mDay[1];
    if (!(sal >= 100 && sal <= 100000) || d > 30) return null;
    var mAmt = n.match(/(?:avance|demande|emprunte|retire|veux|besoin)\D{0,12}(\d{1,5})/);
    var amt = mAmt ? +mAmt[1] : 0;
    var q = E.quote({ salary: sal, days: d, amount: amt });
    var s = 'Avec ' + F.eur(sal, 0) + ' de salaire au jour ' + q.days + ' : salaire acquis ' + F.eur(q.earned) + ', plafond (' + P(R.ADVANCE_CAP, 0) + ') ' + F.eur(q.ceiling) + '.';
    if (amt) s += q.valid ? ' Pour une avance de ' + F.eur(amt) + ' : frais ' + F.eur(q.fees.total) + ', vous recevez ' + F.eur(q.netReceived) + ' et ' + F.eur(q.toRepay) + ' sont remboursés le jour de paie.' : ' Une avance de ' + F.eur(amt) + ' dépasse le montant disponible.';
    else s += ' Pour 100 € demandés, les frais seraient de ' + F.eur(E.fees(100).total) + '.';
    return s + ' (Calcul indicatif, données non enregistrées.)';
  }

  function answer(t) {
    var n = norm(t);
    if (CRISIS.test(n)) return { a: 'Je suis désolé que vous traversiez un moment difficile. Si vous êtes en danger, appelez le 112. En France, le 3114 (numéro national de prévention du suicide) répond 24 h/24, gratuitement.' };
    if (BAD.test(n)) return { a: 'Je ne peux pas aider sur ce type de demande. Je peux en revanche expliquer le fonctionnement d’Earnly, ses frais ou son calcul.' };
    var c = calc(t); if (c) return { a: c, l: [['Ouvrir le simulateur', 'utilisateurs.html#simulateur']] };
    if (/^(merci|super|parfait|top|ok)\b/.test(n)) return { a: 'Avec plaisir. Une autre question ?' };
    if (/^(bonjour|salut|hello|bonsoir|coucou)\b/.test(n) && n.split(' ').length < 4) return { a: 'Bonjour ! Posez-moi une question sur Earnly : le calcul, les frais, le remboursement, la sécurité ou l’offre pour les banques.' };
    var words = n.split(' '), best = null, bs = 0;
    T.forEach(function (tp) { var s = 0; tp.k.forEach(function (k) { if (has(words, norm(k))) s += (k.length > 3 ? 2 : 1) * (tp.w || 1); }); if (s > bs) { bs = s; best = tp; } });
    if (best && bs >= 2) return { a: best.a(), l: best.l };
    if (OFF.test(n)) return { a: 'Je suis l’assistant d’Earnly et ne peux répondre qu’aux questions sur le service : fonctionnement, calcul, frais, remboursement, sécurité ou offre banques.' };
    return null;
  }

  /* ---------- Interface ---------- */
  var css = document.createElement('style');
  css.textContent = '.eac-b{position:fixed;right:20px;bottom:20px;z-index:90;display:flex;align-items:center;gap:8px;height:46px;padding:0 18px 0 14px;border-radius:23px;border:0;background:#0f172a;color:#fff;font:600 14px/1 var(--f);cursor:pointer;box-shadow:0 10px 30px -10px rgba(15,23,42,.5)}.eac-b svg{width:18px;height:18px}.eac-b:hover{background:#1f2a40}.eac{position:fixed;right:20px;bottom:20px;z-index:91;width:380px;max-width:calc(100vw - 24px);height:560px;max-height:calc(100vh - 40px);background:#fff;border:1px solid var(--line);border-radius:14px;box-shadow:var(--sh-3);display:none;flex-direction:column;overflow:hidden}.eac.open{display:flex;animation:pop .2s var(--ease)}.eac-h{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid var(--line)}.eac-h b{font-size:15px}.eac-h small{display:block;font-size:12px;color:var(--mut)}.eac-m{flex:1;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:10px}.eac-m .u,.eac-m .a{max-width:88%;padding:10px 13px;border-radius:12px;font-size:14px;line-height:1.5}.eac-m .u{align-self:flex-end;background:#0f172a;color:#fff;border-bottom-right-radius:4px}.eac-m .a{align-self:flex-start;background:var(--bg);border-bottom-left-radius:4px}.eac-m .a a{color:var(--pu-ink);font-weight:600}.eac-m .ls{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.eac-m .ls a{font-size:12.5px;background:#fff;border:1px solid var(--line);padding:4px 9px;border-radius:999px;text-decoration:none}.eac-q{display:flex;gap:6px;flex-wrap:wrap;padding:0 16px 10px}.eac-q button{border:1px solid var(--line-2);background:#fff;border-radius:999px;padding:5px 10px;font-size:12.5px;cursor:pointer}.eac-q button:hover{border-color:var(--ink-3)}.eac-f{display:flex;gap:8px;padding:12px;border-top:1px solid var(--line)}.eac-f input{flex:1;height:40px;border:1px solid var(--line-2);border-radius:8px;padding:0 12px;font-size:14px}.eac-f input:focus{outline:none;border-color:var(--pu)}.eac-n{font-size:11.5px;color:var(--mut);padding:0 14px 10px}.eac-t{display:inline-flex;gap:3px}.eac-t i{width:6px;height:6px;border-radius:50%;background:var(--mut-2);animation:eacb 1s infinite}.eac-t i:nth-child(2){animation-delay:.15s}.eac-t i:nth-child(3){animation-delay:.3s}@keyframes eacb{50%{opacity:.3}}@media (max-width:520px){.eac{right:0;bottom:0;width:100vw;max-width:100vw;height:100%;max-height:100%;border-radius:0}.eac-b{right:14px;bottom:14px}}body.app .eac-b{display:none}';
  document.head.appendChild(css);
  var btn = document.createElement('button'); btn.className = 'eac-b'; btn.type = 'button'; btn.setAttribute('aria-haspopup', 'dialog');
  btn.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 4h12v9H9l-4 3v-3H4z"/></svg>Une question ?';
  var box = document.createElement('div'); box.className = 'eac'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Assistant Earnly');
  box.innerHTML = '<div class="eac-h"><div><b>Assistant Earnly</b><small>Réponses sur le service, ses frais et son calcul</small></div><div style="display:flex;gap:4px"><button class="btn btn-g btn-xs" type="button" data-c="clear">Effacer</button><button class="x" type="button" data-c="close" aria-label="Fermer l’assistant"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m5 5 10 10M15 5 5 15"/></svg></button></div></div>' +
    '<div class="eac-m" aria-live="polite"></div><div class="eac-q"><button type="button">Combien puis-je demander ?</button><button type="button">Combien ça coûte ?</button><button type="button">Comment je rembourse ?</button><button type="button">Que gagne la banque ?</button></div>' +
    '<form class="eac-f"><label class="sr" for="eacIn">Votre question</label><input id="eacIn" autocomplete="off" maxlength="400" placeholder="Ex. : 2000 € jour 15, avance 150"><button class="btn btn-p btn-s" type="submit">Envoyer</button></form>' +
    '<p class="eac-n">' + (API ? 'Certaines questions peuvent être transmises à un service d’IA. ' : 'Assistant local : rien n’est envoyé. ') + 'Ne saisissez aucune donnée bancaire ou de paie.</p>';
  document.body.appendChild(btn); document.body.appendChild(box);
  var M = box.querySelector('.eac-m'), IN = box.querySelector('input');
  var H = []; try { H = JSON.parse(sessionStorage.getItem(KEY) || '[]'); } catch (e) {}
  function store() { try { sessionStorage.setItem(KEY, JSON.stringify(H.slice(-40))); } catch (e) {} }
  var escH = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function bubble(m) {
    var d = document.createElement('div'); d.className = m.r;
    d.innerHTML = escH(m.t) + (m.l && m.l.length ? '<div class="ls">' + m.l.map(function (x) { return '<a href="' + escH(x[1]) + '">' + escH(x[0]) + ' →</a>'; }).join('') + '</div>' : '');
    M.appendChild(d); M.scrollTop = M.scrollHeight;
  }
  function hello() { if (!H.length) H.push({ r: 'a', t: 'Bonjour ! Je réponds aux questions sur Earnly : calcul du montant disponible, frais, remboursement, sécurité, offre pour les banques. Vous pouvez aussi m’écrire votre salaire et le jour du mois, par exemple « 2000 € jour 15 ».' }); }
  function draw() { M.innerHTML = ''; hello(); H.forEach(bubble); }
  async function ask(t) {
    t = t.trim(); if (!t) return;
    var sensitive = SENS.some(function (re) { return re.test(t); });
    var u = { r: 'u', t: sensitive ? '[message masqué : données sensibles détectées]' : t }; H.push(u); bubble(u);
    if (sensitive) { var w = { r: 'a', t: 'Par sécurité, votre message a été masqué et n’a pas été traité : ne partagez jamais d’IBAN, de numéro de carte ou de mot de passe, ici ou ailleurs.' }; H.push(w); bubble(w); store(); return; }
    var res = answer(t);
    if (!res && API) {
      var typing = document.createElement('div'); typing.className = 'a'; typing.innerHTML = '<span class="eac-t"><i></i><i></i><i></i></span>'; M.appendChild(typing);
      try {
        var ac = new AbortController(), to = setTimeout(function () { ac.abort(); }, 15000);
        var r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: t, lang: 'fr', audience: document.body.getAttribute('data-page') || '', history: H.slice(-8).map(function (h) { return { role: h.r === 'u' ? 'user' : 'assistant', content: h.t }; }) }), signal: ac.signal });
        clearTimeout(to); var j = await r.json(); if (r.ok && (j.answer || j.reply)) res = { a: String(j.answer || j.reply).slice(0, 1600) };
      } catch (e) {}
      typing.remove();
    }
    if (!res) res = { a: 'Je n’ai pas de réponse fiable à cette question. Je peux vous aider sur le calcul, les frais, le remboursement, la disponibilité du service, la sécurité ou l’offre pour les banques.', l: [['Questions fréquentes', 'utilisateurs.html#faq'], ['Contact', 'contact.html']] };
    var m = { r: 'a', t: res.a, l: res.l }; H.push(m); bubble(m); store();
  }
  function open() { box.classList.add('open'); btn.style.display = 'none'; draw(); IN.focus(); }
  function close() { box.classList.remove('open'); btn.style.display = ''; btn.focus(); }
  btn.addEventListener('click', open);
  box.addEventListener('click', function (e) {
    var c = e.target.closest('[data-c]'); if (c) { if (c.getAttribute('data-c') === 'close') close(); else { H = []; store(); draw(); } return; }
    var q = e.target.closest('.eac-q button'); if (q) ask(q.textContent);
  });
  box.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  box.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); var v = IN.value; IN.value = ''; ask(v); });
  window.EarnlyChat = { answer: answer, calc: calc }; // exposé pour les tests
})();
