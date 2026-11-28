# Guide du formateur — QCM SSIAP 1 & SSIAP 2

Tout se pilote depuis la **console formateur**, sans toucher au code.

- **Console** : `⟨URL du site⟩/admin.html` (ex. `https://qcm-ssiap.accueil-ae4.workers.dev/admin.html`)
- **Mot de passe** : celui qui t'a été communiqué (il n'est écrit nulle part dans ce dépôt). Une page de connexion s'affiche ;
  la session reste ouverte 12 heures.

---

## 1) Donner l'accès aux apprenants (lien valable 12 jours)

1. Ouvre la console → encart **« 🔑 Accès apprenants »**.
2. Clique **« Générer un lien d'accès »**.
3. **Copie le lien** et envoie-le aux apprenants (mail, groupe, QR code…).

- Chaque clic génère un **lien unique**, **valable 12 jours**.
- Sans lien valide, la page du quiz affiche « 🔒 Accès réservé » et **aucune donnée n'est servie**.
- Le lien est vérifié par le serveur : un lien expiré, modifié ou inventé est refusé.
- Tu peux générer autant de liens que tu veux (par session, par groupe…).

## 2) Corriger / compléter les réponses

Dans la console, chaque question s'affiche avec ses propositions :

- **Clic sur une proposition** = la marquer (ou non) comme **bonne réponse**. Un QCM peut en avoir **plusieurs** : coche **toutes** les bonnes (badge « ✓ bonne »).
- **Double-clic sur le texte** d'une proposition = corriger l'orthographe.
- Champ **« Justification / correction »** = le texte affiché à l'élève après validation (argument réglementaire, mnémo…).
- **＋ Nouvelle question**, **Supprimer**, **recherche**, filtre **« ⚠ à revérifier »** (questions dont la justification contient « à revérifier »).
- Tout est **sauvegardé automatiquement** dans ton navigateur pendant que tu travailles.

## 2 bis) Deux onglets : SSIAP 1 et SSIAP 2

La console a un onglet **SSIAP 1** et un onglet **SSIAP 2**, chacun avec **sa propre banque** :
ajouter, supprimer ou corriger une question dans un onglet **ne touche jamais l'autre**.
- Onglet SSIAP 2 : un menu **« Thème du programme »** permet de classer chaque question.
- Les modifications de chaque onglet sont sauvegardées séparément dans ton navigateur.

## 3) Publier tes modifications

1. Dans l'onglet voulu, clique **« Exporter la clé SSIAP 1 »** (ou **SSIAP 2**) → un fichier est téléchargé :
   - SSIAP 1 → `answers-ssiap1.js` → à déposer dans **`app/data/ssiap1/`**
   - SSIAP 2 → `answers-ssiap2.js` → à déposer dans **`app/data/ssiap2/`**
2. Sur GitHub, dans le bon dossier, **Add file → Upload files** (ou glisser-déposer), puis **Commit**.
   Le nom du fichier indique le niveau : un fichier SSIAP 2 ne peut pas écraser le SSIAP 1.
3. **Cloudflare republie tout seul** en ~1 minute. Les apprenants voient la nouvelle version au rechargement.

> 💡 Chaque fichier `answers-ssiapN.js` contient **toute** ta validation de ce niveau : bonnes réponses, justifications,
> questions ajoutées et suppressions. C'est le **seul** fichier à redéposer pour ce niveau.

## 4) Bon à savoir

- Le lien du quiz et celui de la console sont **volontairement séparés** : la console n'est liée nulle part depuis le quiz.
- Le mot de passe de la console est vérifié par le serveur Cloudflare (pas dans le navigateur). Pour le changer : voir DEPLOIEMENT.md → « Les deux secrets ».
- Seul ton compte GitHub peut **publier** des modifications de questions.
- **Ne mélange pas avec le TFP APS** : ce dépôt et ce site ne concernent que le **SSIAP 1 et le SSIAP 2**.
