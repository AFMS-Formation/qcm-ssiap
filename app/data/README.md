# Données des QCM — un dossier par formation

| Dossier | Contenu | Fichier qu'on met à jour (export console formateur) |
|---|---|---|
| `ssiap1/` | banque + corrections **SSIAP 1** | `answers-ssiap1.js` |
| `ssiap2/` | banque + corrections **SSIAP 2** | `answers-ssiap2.js` |

- Chaque formation a **ses propres fichiers**, avec des noms différents : impossible de déposer la clé d'un niveau dans l'autre sans s'en apercevoir.
- `questions-ssiapN.js` = les questions (intitulé + propositions, + thème pour le SSIAP 2).
- `answers-ssiapN.js` = les bonnes réponses, justifications, questions ajoutées / supprimées / corrigées depuis la console.
- Le moteur (`index.html`, `app.js`, `admin.js`…) est commun et ne contient aucune question.
