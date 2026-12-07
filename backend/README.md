# Plumbly : API (NestJS)

API REST de Plumbly, organisée en couches (ADR 0003). Toutes les routes sont préfixées par `/api/v1`.

## Commandes

| Commande | Rôle |
| --- | --- |
| `npm run start:dev` | Lance l'API avec rechargement à chaud (port 3000) |
| `npm run build` | Compile dans `dist/` |
| `npm run test` | Tests unitaires (Vitest, fichiers `src/**/*.spec.ts`) |
| `npm run test:e2e` | Tests d'intégration (Supertest + PostgreSQL et MongoDB éphémères via Testcontainers ; Docker doit tourner) |
| `npm run test:cov` | Tests unitaires avec le rapport de couverture (`coverage/index.html`) ; contrôleurs et dépôts y sont peu couverts, ils le sont par `test:e2e` |

Le lint et le formatage se lancent à la racine du dépôt (`npm run lint`, `npm run format`).

## Base de données (Prisma)

Le schéma `prisma/schema.prisma` traduit le MLD de [docs/modele-donnees.md](../docs/modele-donnees.md). Le client Prisma est généré dans `src/generated/prisma` (non versionné) par les scripts `build`, `start:dev` et `test`.

| Commande (dans `backend/`) | Rôle |
| --- | --- |
| `npx prisma migrate dev --name <nom>` | Crée une migration après une modification du schéma et l'applique |
| `npx prisma migrate deploy` | Applique les migrations en attente (lancé automatiquement par `npm run start:dev`) |
| `npx prisma db seed` | Vide la base et la remplit avec les données de test (`prisma/seed.ts`) |
| `npx prisma studio` | Explore les données dans le navigateur |

Dans Docker, préfixer par `docker compose exec backend`, par exemple `docker compose exec backend npx prisma db seed`.

Points d'attention :

- Les contraintes que Prisma ne sait pas décrire (CHECK, unicité différée du rang dans une tournée, colonne générée `fin_prevue`) sont écrites à la main à la fin de `prisma/migrations/20261124000000_schema_initial/migration.sql`. Une future migration qui touche ces colonnes doit les reprendre à la main.
- `fin_prevue` est calculée par PostgreSQL : ne jamais l'écrire depuis l'API.
- Les dates sont des `timestamptz` (stockées en UTC). La session PostgreSQL de l'API est forcée en UTC (`src/prisma/adaptateur-postgres.ts`) : sans ce réglage, l'adaptateur Prisma décale toutes les dates de 4 heures, car le conteneur tourne en `Indian/Reunion`.
- Le seed hache les mots de passe en argon2id avec `node:crypto` (Node 24) au format standard PHC, lisible par les bibliothèques argon2.

Dans Docker, l'API reçoit `DATABASE_URL` et `MONGODB_URI` depuis `docker-compose.yml`. Pour la lancer hors Docker, voir la fin de `.env.example`.

### Comptes des bases (ADR 0019)

Dans Docker, l'API se connecte avec des **comptes applicatifs limités** : `DATABASE_URL` (`POSTGRES_APP_USER`, lignes des tables seulement, signatures en ajout seul) et `MONGODB_URI` (`MONGO_APP_USER`, journal en ajout et lecture seulement). Les comptes propriétaires, `MIGRATION_DATABASE_URL` et `MONGODB_ADMIN_URI`, servent aux migrations, au seed et à `prisma/appliquer-comptes-base.ts`, qui crée et réaligne les comptes applicatifs à chaque `npm run start:dev`, y compris sur un volume existant.

Après une mise à jour du dépôt, ajouter dans `.env` les quatre variables `POSTGRES_APP_USER`, `POSTGRES_APP_PASSWORD`, `MONGO_APP_USER` et `MONGO_APP_PASSWORD` (voir `.env.example`), avec des noms différents de `POSTGRES_USER` et `MONGO_USER`, puis relancer `docker compose up -d`. Hors Docker, avec un seul compte dans `backend/.env`, les droits ne sont pas appliqués et un avertissement le dit.

**`MONGODB_URI` est obligatoire, même hors Docker** : sans elle, l'API refuse de démarrer. Copier la ligne `MONGODB_URI=…` de la fin de `.env.example` dans `backend/.env`. Si MongoDB est seulement éteint, l'API démarre avec un avertissement : les actions métier fonctionnent, le journal n'est pas écrit et l'historique des statuts répond `503`.

## Sauvegarde et restauration des bases

Deux scripts, lancés depuis la racine du dépôt pendant que les conteneurs tournent, sauvegardent et restaurent ensemble PostgreSQL (données métier) et MongoDB (journal des actions).

| Commande (à la racine) | Rôle |
| --- | --- |
| `npm run base:sauvegarder` | Écrit `postgres.dump` (`pg_dump`, format custom) et `mongo.archive` (`mongodump`, gzip) dans `sauvegardes/<date-heure>/` |
| `npm run base:restaurer -- sauvegardes\<date-heure>` | Arrête l'API, remplace toutes les données par celles de la sauvegarde, puis redémarre l'API ; demande de taper `OUI` (`-Force` pour s'en passer) |

Points d'attention :

- `sauvegardes/` n'est pas versionné : les fichiers contiennent des données personnelles et des mots de passe hachés. Les conserver hors du dépôt, sur un support chiffré.
- La restauration PostgreSQL se fait en une seule transaction : en cas d'erreur, rien n'est modifié.
- La sauvegarde contient la table `_prisma_migrations` : après une restauration, `prisma migrate deploy` (lancé au démarrage de l'API) applique les migrations plus récentes que la sauvegarde.
- Les outils utilisés sont ceux des conteneurs : rien à installer sur le poste.

## E-mails (US04, ADR 0016)

Seul `src/emails/envoi-des-emails-smtp.ts` importe nodemailer. Les services injectent `EnvoiDesEmails` ; les tests la remplacent par un faux, aucun ne dépend de Mailpit.

| Variable | Rôle | Dans Docker | Par défaut hors Docker |
| --- | --- | --- | --- |
| `SMTP_HOST` | Serveur SMTP | `mailpit` | `localhost` |
| `SMTP_PORT` | Port SMTP (une valeur invalide arrête le démarrage) | `1025` | `1025` |
| `MAIL_EXPEDITEUR` | Expéditeur | `Plumbly <no-reply@plumbly.local>` | idem |
| `URL_FRONT` | Adresse du front écrite dans les liens (une valeur invalide arrête le démarrage) | `http://localhost:5173` | idem |

Si le serveur SMTP ne répond pas, l'API fonctionne : l'échec est tracé dans les logs (e-mail masqué, code de l'erreur). C'est le cas de l'API lancée hors Docker, car Mailpit n'ouvre son port SMTP que sur le réseau de Docker.

## Tests d'intégration

Les fichiers `test/**/*.e2e-spec.ts` partagent une base PostgreSQL et une base MongoDB démarrées une seule fois par `test/support/base-de-test.global-setup.ts`. Leurs adresses arrivent dans `process.env.DATABASE_URL` et `process.env.MONGODB_URI`, comme en production. Seuls `test/journal.e2e-spec.ts` et `test/reinitialisation.e2e-spec.ts` écrivent dans MongoDB ; les autres fichiers simulent le journal. Les fichiers s'exécutent l'un après l'autre pour ne pas mélanger leurs données.
