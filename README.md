# QCM SSIAP 1 & SSIAP 2 — Générateur de QCM d'entraînement

Application web qui génère des **QCM (Questionnaires à Choix Multiple)** d'entraînement au
**SSIAP 1** (Service de Sécurité Incendie et d'Assistance à Personnes — niveau 1), à partir
d'une banque de questions issue des supports de formation AFMS.

> Site statique servi par un petit **Worker Cloudflare** qui contrôle l'accès (liens signés pour les apprenants, mot de passe pour
> les formateurs). Pas de base de données : chaque visiteur génère **son propre QCM** (tirage aléatoire) dans son navigateur.

> ℹ️ **Ne pas confondre avec le TFP APS.** Ce dépôt ne contient **que** le SSIAP 1.
> Le QCU du TFP APS est un projet **séparé** (dépôt `qcu-afms`). Rien n'est partagé entre les deux :
> banque de questions, correction, lien d'accès et mise en ligne sont propres à chaque formation.

---

## 🔗 Liens

| | Lien | Pour qui |
|---|---|---|
| **Quiz** | https://qcm-ssiap.accueil-ae4.workers.dev | Les candidats / apprenants (**accès via un lien** généré par le formateur) |
| **Console formateur** | https://qcm-ssiap.accueil-ae4.workers.dev/admin.html | Le formateur (réponses + génération des liens d'accès) |

## ✨ Ce que fait l'app

- ☑️ **Une OU plusieurs bonnes réponses** par question : il faut cocher **toutes** les bonnes (scoring par égalité exacte).
- ⏱️ **60 secondes par question** (chronomètre), **pas de retour en arrière**.
- 🎛️ **Deux formats** : *Révision libre* (5 / 10 / 20 / 40 / Max) et *Examen blanc* (**30 questions** tirées au hasard).
- 🔀 Propositions **mélangées** à chaque tirage pour éviter le par-cœur.
- ✅ **Correction immédiate** après chaque validation : bonnes réponses en vert, erreurs en rouge, **justification réglementaire + moyen mnémotechnique**.
- 🔐 **Accès par lien signé** fourni par le formateur, **valable 12 jours** (unique à chaque génération).
- 📄 **Export PDF** du corrigé.

## 🗂️ Structure du dépôt

```
qcm-ssiap/                        ← un seul dépôt, DEUX formations : SSIAP 1 et SSIAP 2
├── app/                          ← LE SITE (dossier servi par le Worker)
│   ├── index.html                ← le quiz (apprenants) : onglets SSIAP 1 / SSIAP 2
│   ├── admin.html                ← la console formateur : onglets SSIAP 1 / SSIAP 2
│   ├── app.js  admin.js  styles.css   ← le moteur, COMMUN aux deux formations (aucune question dedans)
│   ├── data/                     ← ⭐ LES DONNÉES, un dossier par formation
│   │   ├── ssiap1/
│   │   │   ├── questions-ssiap1.js    ← banque de questions SSIAP 1
│   │   │   └── answers-ssiap1.js      ← clé de correction SSIAP 1 — le fichier qu'on met à jour
│   │   ├── ssiap2/
│   │   │   ├── questions-ssiap2.js    ← banque de questions SSIAP 2 (avec thèmes)
│   │   │   └── answers-ssiap2.js      ← clé de correction SSIAP 2 — le fichier qu'on met à jour
│   │   └── README.md
│   ├── select.js  assets/        ← menu déroulant, logo
│   └── _headers
├── worker.js                     ← 🔐 contrôle d'accès côté serveur (liens apprenants + mot de passe formateur)
├── wrangler.jsonc                ← config du Worker Cloudflare (dossier servi, durée des liens…)
├── README.md
├── DEPLOIEMENT.md        ← 🚀 mise en ligne GitHub + Cloudflare (à faire une fois)
└── GUIDE_FORMATEUR.md    ← 🔄 quotidien du formateur (liens d'accès + mise à jour des réponses)
```

## 🔑 Accès apprenants (lien qui expire)

Le quiz est protégé : il faut un **lien signé** pour y entrer.
Le formateur génère ce lien depuis la console (`/admin.html` → « Générer un lien d'accès »).

- Chaque lien est **unique** et **valable 12 jours** (réglage : `LINK_DAYS` dans `wrangler.jsonc`).
- Le lien est vérifié **par le serveur** ; sans lien valide, aucun fichier du quiz n'est servi.
- Sans lien valide, la page affiche « 🔒 Accès réservé ».
- Le secret de signature (`ACCESS_SECRET`) est **propre à ce site**, stocké dans Cloudflare (jamais dans le dépôt) : un lien du TFP APS ne fonctionne pas ici, et inversement.

## 🔄 Mettre à jour les questions / réponses

Tout se fait dans la **console formateur** (`admin.html`), sans toucher au code :
clic pour (dé)cocher les bonnes réponses, double-clic pour corriger un texte,
**＋ Nouvelle question**, **Supprimer**, recherche, champ **justification** affichée à l'élève.

👉 Procédure complète (édition → export → publication) : **[GUIDE_FORMATEUR.md](GUIDE_FORMATEUR.md)**

En résumé : *modifier dans la console → « Exporter la clé SSIAP 1 / SSIAP 2 » → déposer ce fichier sur GitHub
(dossier `app/data/ssiap1/` ou `app/data/ssiap2/`) → Cloudflare republie automatiquement en ~1 min.*

## 🚀 Déploiement (une seule fois)

GitHub + Cloudflare Workers + secrets, étapes détaillées : **[DEPLOIEMENT.md](DEPLOIEMENT.md)**

## 🧠 Comment ça marche (l'essentiel)

- **Pas de base de données.** L'app tourne dans le navigateur (le Worker ne fait que l'accès). La « base » des bonnes réponses est le
  fichier **`answers-ssiap1.js`** (SSIAP 1) ou **`answers-ssiap2.js`** (SSIAP 2), dans `app/data/` — c'est le **seul** fichier à mettre à jour
  pour changer une correction, ajouter ou supprimer une question de ce niveau.
- **Publier une mise à jour = remplacer `app/data/ssiapN/answers-ssiapN.js`** sur GitHub → Cloudflare redéploie tout seul.
- `answers-ssiapN.js` : `answer` est une **liste** d'index (0-based) car un QCM peut avoir **plusieurs** bonnes réponses.
  Il peut aussi contenir des questions ajoutées à la main et des suppressions (`{ "deleted": true }`).
- Les bonnes réponses sont lisibles par qui a un lien valide et inspecte le code source
  (normal pour un outil d'entraînement, où la correction est de toute façon affichée).

---

*Banque de questions SSIAP 1 — AFMS Formation. Justifications indicatives (arrêté du 2 mai 2005,
règlement de sécurité ERP du 25 juin 1980, arrêté IGH du 30 décembre 2011, CCH, Code du travail),
à valider par le formateur.*
