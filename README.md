# Earnly — site et plateforme de démonstration

> Version « à plat » pour l’envoi par le site GitHub : tous les fichiers sont à la racine (pas de sous-dossier `assets/`). Les outils de développement (`tools/`, `tests/`) sont conservés dans le dossier `earnly` de la refonte, hors dépôt.

Site statique (HTML, CSS, JavaScript sans dépendance) prêt pour GitHub Pages, Netlify, Vercel ou Cloudflare Pages. Servir en **https** (requis par le service worker).

Earnly fournit aux banques l’infrastructure d’accès anticipé à la rémunération (modèle B2B2C). Deux audiences : **Banques** et **Utilisateurs**.

## Règles métier (source unique : `core.js`)

| Règle | Valeur |
|---|---|
| Salaire acquis | salaire mensuel × jours écoulés / 30 |
| Plafond d’avance | 40 % du salaire acquis, moins les avances déjà prises sur le cycle |
| Frais de service | 5,5 % du montant avancé, supportés par l’utilisateur, affichés avant validation |
| Répartition | 5 % banque partenaire · 0,5 % Earnly |
| Facturation banque | aucun abonnement, aucune licence, aucun frais d’intégration |
| Modalité de référence | l’utilisateur reçoit le montant demandé ; avance + frais remboursés à réception du salaire (modalité « frais retenus au versement » disponible en paramètre de simulation) |

Ne modifiez jamais un taux ailleurs que dans `RULES` (objet gelé). Toutes les pages, la console, l’espace client, l’assistant et les tests l’utilisent.

## Pages

| Fichier | Contenu |
|---|---|
| `index.html` | Accueil : double entrée Banques / Utilisateurs, fonctionnement, modèle, rôles |
| `banques.html` | Page commerciale : enjeux, circuit, responsabilités, rémunération, commission, projection, infrastructure, intégration, pilotage, sécurité, partenariat, FAQ, contact |
| `utilisateurs.html` | Principe, calcul, conditions, plafond, frais, simulateur, sécurité, FAQ |
| `plateforme.html` | Présentation des interfaces et état d’avancement (fonctionnel / démonstration / à connecter) |
| `tableau-de-bord.html` | Console bancaire de démonstration, 16 écrans classés par métier : pilotage, opérations, risques et conformité, finance, projet, administration |
| `espace-client.html` | Espace client de démonstration : accueil, demande avec double confirmation, activité, profil |
| `securite.html`, `a-propos.html`, `contact.html` | Pages communes |
| `mentions-legales.html`, `confidentialite.html`, `cookies.html`, `conditions.html` | Pages juridiques (passages `[à compléter]` en surbrillance) |
| `salarie.html`, `banque.html`, `app.html`, `entreprise.html` | Redirections des anciennes adresses |

## Structure

```
earnly.css     système de design (site)
app.css        interfaces applicatives (console, espace client)
console.css    habillage de la console bancaire
core.js         moteur de calcul + formats (aucune dépendance au DOM)
simulator.js    simulateur, exemples calculés, tableau des frais, projection banque
demo-data.js    jeu de données FICTIF de la console (graine fixe)
console-engine.js  calculs de la console : encours, retards, dépréciations, résultat, trésorerie, écritures, contrôles
bank-dashboard.js  écrans et interactions de la console
client-app.js   espace client
site.js         navigation, modales, notifications, formulaires
chatbot.js      assistant (local ; IA facultative)
tools/partials/           en-tête et pied de page communs
tools/build.mjs           injecte les partiels dans chaque page
tests/core.test.mjs       tests du moteur et des données de démonstration
```

## Commandes

```bash
node tools/build.mjs        # après toute modification de l’en-tête ou du pied de page
node --test tests/          # tests (Node 18+)
python3 -m http.server 8080 # aperçu local : http://localhost:8080
```

Après chaque mise en ligne, incrémentez `VERSION` dans `sw.js` (actuellement `earnly-v45`).

## Ce qui fonctionne réellement / ce qui reste à connecter

| Élément | État |
|---|---|
| Moteur de calcul, simulateurs, exemples | Opérationnel, testé (13 tests) |
| Formulaires de contact | Envoi réel via le relais FormSubmit vers l’adresse du porteur du projet. Au premier envoi depuis le domaine en ligne, FormSubmit envoie un e-mail d’activation : cliquer le lien. Tant que ce n’est pas fait, le site affiche un échec honnête et propose d’ouvrir la messagerie du visiteur. |
| Console bancaire | Démonstration sur données fictives générées dans le navigateur. Pour brancher une banque : remplacer `EarnlyDemo` par un client d’API exposant `ops`, `aggregate`, `series`. |
| Espace client | Démonstration, stockage local du navigateur. À connecter : authentification bancaire, API de demande, de versement et de remboursement. |
| Gestion des accès de la console | Démonstration locale, aucune invitation envoyée. À connecter : annuaire / SSO de la banque. |
| Assistant | Mode local sans réseau. Mode IA facultatif : déployer `earnly-chat-worker.js` (Cloudflare) puis définir `window.EA_CHAT_API`. |
| Hébergement de production, chiffrement, audits, AIPD | À mettre en place avec les partenaires — non revendiqués sur le site. |

Le domaine `https://earnlysite.github.io/EarnlyWS/` est utilisé dans les balises `canonical`/Open Graph, `sitemap.xml` et `robots.txt` : à remplacer en cas de domaine personnalisé.
