# Mise en ligne — GitHub + Cloudflare Workers

Le site est un **Worker Cloudflare** (`worker.js`) qui contrôle l'accès puis sert les fichiers du dossier `app/`.
Le formateur met à jour les questions **sans code** : il exporte le fichier de corrections de son niveau
(`answers-ssiap1.js` ou `answers-ssiap2.js`) depuis la console, le dépose sur GitHub, et **Cloudflare republie tout seul**.

> ⚠️ Projet **distinct** du TFP APS (dépôt et Worker séparés) : aucune confusion possible entre les deux formations.

---

## Étape 1 — Le dépôt GitHub

Dépôt `AFMS-Formation/qcm-ssiap`, branche `main`. Chaque push sur `main` redéploie le site.

## Étape 2 — Le Worker Cloudflare

1. **dash.cloudflare.com** → **Workers & Pages** → **Create application** → **Import a repository** → dépôt `qcm-ssiap`.
2. **Project name** : `qcm-ssiap`. **Build command** : vide. **Deploy command** : `npx wrangler deploy` (valeur par défaut).
   Tout le reste (`worker.js`, dossier `app`, durée des liens…) est lu dans **`wrangler.jsonc`**.
3. Adresse obtenue : `https://qcm-ssiap.accueil-ae4.workers.dev`
   - **Quiz (apprenants)** : accessible **uniquement avec un lien** généré par le formateur
   - **Console formateur** : `https://qcm-ssiap.accueil-ae4.workers.dev/admin.html` (mot de passe)

## Étape 3 — Les deux secrets (obligatoire)

Tant qu'ils ne sont pas créés, le site **reste fermé** (message « Configuration incomplète »).

Dans Cloudflare : **Workers & Pages → `qcm-ssiap` → Settings → Variables and Secrets → Add**, type **Secret** :

| Nom | Valeur |
|---|---|
| `ADMIN_PASSWORD` | le mot de passe de la console formateur (au choix) |
| `ACCESS_SECRET` | une longue chaîne aléatoire qui signe les liens d'accès — à générer avec `openssl rand -hex 32` dans un Terminal |

Puis **Deploy** pour appliquer. Ces valeurs ne sont **jamais** dans le dépôt GitHub.

- **Changer le mot de passe** : modifier `ADMIN_PASSWORD` (Settings → Variables and Secrets) puis redéployer. Aucun fichier à toucher.
- **Invalider tous les liens déjà distribués** (par ex. en cas de fuite) : changer `ACCESS_SECRET`.
- **Durée de validité des liens** : `LINK_DAYS` dans `wrangler.jsonc` (12 jours).

## Comment l'accès est protégé

- **Apprenants** : le lien `…/?acces=JETON` est vérifié par le serveur (signature + date d'expiration). S'il est valide,
  le serveur pose un cookie et le site s'ouvre ; sinon la page « 🔒 Accès réservé » s'affiche et **aucun fichier** (questions,
  réponses, scripts) n'est servi.
- **Formateurs** : tout `/admin*` demande le mot de passe, vérifié par le serveur (5 essais par minute et par adresse IP).
  Le bouton « Générer un lien d'accès » appelle le serveur : le secret de signature ne quitte jamais Cloudflare.
- Le mot de passe et le secret **ne doivent pas** être écrits dans ce dépôt (il est public).

## Tester en local (facultatif)

```bash
printf 'ADMIN_PASSWORD=essai\nACCESS_SECRET=essai-local-long-0123456789\n' > .dev.vars   # fichier ignoré par Git
npx wrangler dev          # puis http://127.0.0.1:8787
```

## Note
- Les bonnes réponses sont dans des fichiers `app/data/…/answers-ssiapN.js` : une fois un lien valide, elles sont lisibles par
  qui inspecte le code source. Normal pour un outil d'entraînement où la correction est de toute façon affichée.
