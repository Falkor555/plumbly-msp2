# 0019. Comptes de base de données à moindre privilège pour l'API

- **Statut** : Acceptée
- **Date** : 2026-12-07
- **Décideurs** : Arnaud BIDEL

## Contexte

Jusqu'ici, l'API se connectait à PostgreSQL avec le compte propriétaire des tables (`POSTGRES_USER`), qui peut créer, modifier, vider et supprimer les tables, et à MongoDB avec le compte administrateur (`MONGO_USER`, `authSource=admin`). Une injection ou une faille dans l'API aurait donc eu tous les droits sur les deux bases. Le cahier des charges demande d'assurer la confidentialité et l'intégrité des données ; l'ANSSI et l'OWASP recommandent le moindre privilège pour les comptes applicatifs.

## Décision

Séparer les comptes. Les comptes propriétaires ne servent plus qu'aux migrations, au seed, aux sauvegardes et à la création des comptes applicatifs ; l'API se connecte avec deux comptes limités, créés et réalignés à chaque démarrage par `backend/prisma/appliquer-comptes-base.ts` (après `prisma migrate deploy`) :

- **PostgreSQL** (`POSTGRES_APP_USER`) : `SELECT`, `INSERT`, `UPDATE`, `DELETE` sur les tables du schéma `public` et usage des séquences ; ni `CREATE`, ni `ALTER`, ni `DROP`, ni `TRUNCATE`, ni accès à `_prisma_migrations` ; ni `UPDATE` ni `DELETE` sur `signature_intervention` (RG32 : une signature ne peut être ni modifiée, ni effacée puis remplacée par l'API) ; ni superutilisateur, ni création de base ou de rôle. `CREATE` sur le schéma et la base est retiré à `PUBLIC`.
- **MongoDB** (`MONGO_APP_USER`, déclaré dans la base `plumbly`) : rôle `journalEnAjoutSeul`, limité à la collection `journal_actions` (`find`, `insert`, `createIndex`, `listIndexes`, `createCollection`) ; le journal ne peut être ni modifié ni effacé par l'API, seulement complété et lu. L'expiration des entrées (index TTL) reste faite par le serveur.

Les noms et mots de passe sont échappés côté serveur (`format('%I', '%L')`) : aucune valeur n'est concaténée dans une instruction.

## Alternatives envisagées

| Option | Avantages | Inconvénients |
| --- | --- | --- |
| Comptes créés et réalignés au démarrage de l'API (retenue) | Marche aussi sur des volumes Docker existants ; les droits suivent chaque nouvelle migration | Le conteneur de l'API connaît encore les comptes propriétaires, pour lancer les migrations |
| Script d'initialisation du conteneur (`docker-entrypoint-initdb.d`) | Comptes propriétaires absents de l'API | Ne s'exécute qu'à la création du volume ; les tables créées ensuite par les migrations ne reçoivent pas de droits sans `ALTER DEFAULT PRIVILEGES` |
| Rôle MongoDB intégré `readWrite` | Plus simple | Permet de modifier, d'effacer ou de supprimer le journal : il ne serait plus une preuve |

## Conséquences

- **Positives** : une faille de l'API ne peut ni détruire le schéma, ni vider une table d'un coup, ni effacer ou réécrire le journal des actions ; prouvé par `test/comptes-base.e2e-spec.ts` (TS-08, TS-09).
- **Négatives** : quatre variables de plus dans `.env` (`POSTGRES_APP_USER`, `POSTGRES_APP_PASSWORD`, `MONGO_APP_USER`, `MONGO_APP_PASSWORD`) ; hors Docker avec un seul compte, les droits ne sont pas appliqués et un avertissement le dit.
- **À faire** : en production (CCP 3), lancer les migrations depuis un job séparé, pour que le conteneur de l'API ne reçoive plus du tout les comptes propriétaires.
