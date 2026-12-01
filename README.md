# Plumbly

**Plumbly** est un progiciel de gestion des tournées de plombiers. Il permet aux entreprises de plomberie de planifier les interventions et de les répartir entre les techniciens. Il sert aussi à suivre leur réalisation au quotidien.

## Pourquoi Plumbly ?

Organiser les journées d'une équipe de plombiers est souvent fastidieux. Les demandes arrivent en continu, les urgences bousculent le planning, les déplacements coûtent du temps, et le suivi se fait encore souvent sur papier ou dans un tableur.

Plumbly centralise ces informations dans un outil unique :

- **pour le gestionnaire** : une vue claire du planning, des interventions à affecter et de la charge de chaque technicien ;
- **pour le plombier** : la liste de ses interventions du jour, dans l'ordre de la tournée, avec les informations utiles (client, adresse, nature du problème) ;
- **pour l'entreprise** : moins de temps perdu, moins d'oublis et un historique des interventions.

## Fonctionnalités

Les 35 user stories de `docs/user-stories.md` sont livrées, des « Must » du MVP (bilan dans `docs/verification-mvp.md`) aux « Could » :

- **Vitrine** (US35) : page de présentation publique à la racine du site, avec un lien « Se connecter ».
- **Connexion et rôles** : administrateur, gestionnaire, technicien ; mot de passe provisoire à changer à la première connexion, mot de passe oublié par e-mail (US04), guide de première connexion par rôle, « Mon compte » (prénom, nom, mot de passe).
- **Comptes** (administrateur) : liste filtrable (recherche, rôle, état), création avec un mot de passe provisoire affiché une seule fois et copiable, modification, désactivation et réactivation ; types d'intervention et leur durée par défaut.
- **Clients** : liste filtrée sans tenir compte des accents, fiche avec adresses et historique des interventions, export et import CSV.
- **Techniciens** : fiches, couleur au planning, indisponibilités, compétences (US13).
- **Interventions** : création, filtres (dont le technicien), annulation motivée, cycle de statuts (à planifier, planifiée, en cours, terminée, annulée), historique des statuts lu dans le journal MongoDB.
- **Planning** : vues jour et semaine, filtres par technicien et par compétence, affectation à une position choisie avec contrôle des conflits (créneau occupé, indisponibilité, horaires 7 h – 19 h), retrait d'une tournée, ordre de passage, insertion d'une urgence avec aperçu du décalage.
- **Terrain** : « Ma tournée du jour » sur téléphone, démarrage, compte rendu et signature du client à la clôture.
- **Tableau de bord** : alertes (urgences non planifiées, retards, demandes en attente), activité par technicien ; délai de traitement réservé à l'administrateur.
- **Assistant de saisie par IA** (US30) : désactivé par défaut, voir plus bas.

## Stack technique

| Couche | Technologies |
| --- | --- |
| Front-end | [React](https://react.dev/), [Vite](https://vitejs.dev/), [Tailwind CSS](https://tailwindcss.com/) |
| Back-end | [NestJS](https://nestjs.com/) (Node.js, TypeScript) |
| Base de données | [PostgreSQL](https://www.postgresql.org/) |
| Accès aux données | [Prisma](https://www.prisma.io/) (ORM) + requêtes SQL écrites à la main |
| Journal des actions | [MongoDB](https://www.mongodb.com/) (base NoSQL) |
| E-mails | [nodemailer](https://nodemailer.com/) ; [Mailpit](https://mailpit.axllent.org/) en développement (ADR 0016) |
| Conteneurisation | [Docker](https://www.docker.com/) / Docker Compose |

### Accès aux données

L'essentiel de l'accès à la base passe par **Prisma** :

- le schéma des données est défini dans `schema.prisma` ;
- les migrations sont générées et versionnées avec `prisma migrate` ;
- le client Prisma, typé en TypeScript, sert pour les opérations courantes (CRUD).

Certaines requêtes sont toutefois **écrites directement en SQL**, avec `$queryRaw` et `$executeRaw` de Prisma. Cela concerne par exemple les jointures complexes, les agrégations et les requêtes de reporting. Ce choix permet de garder la main sur les requêtes les plus importantes et de montrer la maîtrise du SQL.

## Tests

| Type de test | Front-end | Back-end |
| --- | --- | --- |
| Unitaires | [Vitest](https://vitest.dev/) + [React Testing Library](https://testing-library.com/docs/react-testing-library/intro/) | Vitest (configuré par défaut par NestJS 12) |
| Intégration | Vitest + [MSW](https://mswjs.io/) (simulation de l'API) | Vitest + [Supertest](https://github.com/ladjs/supertest) + [Testcontainers](https://testcontainers.com/) (PostgreSQL réel dans Docker) |

**Pourquoi ces choix :**

- **Vitest** reprend la configuration de Vite, s'exécute très vite et sert des deux côtés : une seule syntaxe de test dans tout le dépôt (ADR 0011).
- **React Testing Library** teste les composants comme l'utilisateur s'en sert (textes, boutons, formulaires), pas leurs détails d'implémentation.
- **MSW** intercepte les appels réseau, ce qui permet de tester le front sans lancer le back-end.
- **`@nestjs/testing`** construit un module Nest de test, où l'on remplace les repositories par des simulations.
- **Supertest** envoie de vraies requêtes HTTP à l'application NestJS pour vérifier les routes de bout en bout côté API.
- **Testcontainers** lance une vraie base PostgreSQL éphémère pendant les tests d'intégration. On teste donc sur le même moteur que l'application, et non sur une base simulée.

## Structure du projet

```
plumbly-msp2/
├── frontend/            # Application React (Vite) : voir frontend/README.md
├── backend/             # API NestJS : voir backend/README.md
├── docs/                # Cahier des charges, ADR, API, modèle de données, UML, démonstration
├── docker-compose.yml   # Front, API, PostgreSQL, MongoDB et Mailpit pour le développement
├── .env.example         # Modèle des variables d'environnement (copier en .env)
├── eslint.config.mjs    # Configuration ESLint commune au front et au back
├── .prettierrc.json     # Configuration Prettier commune
└── package.json         # Outillage commun (lint, formatage)
```

## Installation et lancement (Windows, PowerShell)

Les commandes ci-dessous se tapent dans **PowerShell**, pas dans l'invite `cmd` : fnm, qui fournit Node, n'y est pas chargé.

### 1. Prérequis

| Outil | Version | Vérification |
| --- | --- | --- |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) avec WSL2 | récent | `docker version` (Docker Desktop doit être lancé) |
| [Git](https://git-scm.com/) | 2.4x ou plus | `git --version` ; régler `git config --global core.autocrlf input` |
| [fnm](https://github.com/Schniz/fnm) et Node.js | 24 (fichier `.nvmrc`) | `node -v` doit afficher `v24.x` |

Si `node` est introuvable dans un nouveau PowerShell, ajouter cette ligne au profil (`notepad $PROFILE`) puis rouvrir PowerShell :

```powershell
fnm env --use-on-cd --shell powershell | Out-String | Invoke-Expression
```

### 2. Récupérer le projet et installer les dépendances

```powershell
git clone https://github.com/Falkor555/plumbly-msp2.git
cd plumbly-msp2
fnm use                      # Node 24, d'après .nvmrc
npm install                  # outillage commun : ESLint, Prettier
npm install --prefix backend
npm install --prefix frontend
```

Les dépendances du poste servent au lint, aux tests et à l'éditeur ; les conteneurs Docker ont les leurs.

### 3. Créer le fichier `.env`

```powershell
Copy-Item .env.example .env
notepad .env
```

Remplacer chaque `a-changer` :

| Variable | Valeur à mettre |
| --- | --- |
| `POSTGRES_PASSWORD`, `MONGO_PASSWORD` | Un mot de passe **en lettres et chiffres seulement** (il est inséré dans une URL de connexion : `@`, `:`, `/` ou `#` la casseraient) |
| `JWT_SECRET` | Une clé aléatoire, générée par `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`. **Sans elle, l'API refuse de démarrer** |
| `SEED_MOT_DE_PASSE` | Le mot de passe de tous les comptes de démonstration (12 caractères au moins, avec majuscule, minuscule, chiffre et caractère spécial, comme l'exige la politique de l'application) |
| `SMTP_HOST`, `SMTP_PORT`, `MAIL_EXPEDITEUR`, `URL_FRONT`, `MAILPIT_PORT` | Garder les valeurs du modèle (aucun secret) ; changer `URL_FRONT` avec `FRONT_PORT`, sinon les liens des e-mails ouvrent le mauvais port. Un `.env` plus ancien peut les omettre : `docker-compose.yml` prend les mêmes |
| `IA_ACTIVEE`, `ANTHROPIC_API_KEY` | Laisser vides : l'assistant de saisie reste désactivé et aucune donnée ne sort du poste |

`.env` n'est jamais versionné. Pour lancer l'API ou les commandes Prisma hors Docker, copier aussi les lignes commentées de la fin de `.env.example` dans `backend/.env`, avec les mêmes mots de passe.

### 4. Lancer l'application

```powershell
docker compose up --build            # premier lancement (quelques minutes)
docker compose up -d --build -V      # après l'ajout d'une dépendance (recrée node_modules)
```

| Service | Adresse | Rôle |
| --- | --- | --- |
| Front-end | http://localhost:5173 | Application React ; `/api` est relayé vers l'API |
| API | http://localhost:3000/api/v1 | API NestJS ; documentation Swagger sur http://localhost:3000/api/docs (hors production) |
| PostgreSQL | `localhost:5432` | Données métier (pgAdmin ou DBeaver) |
| MongoDB | `localhost:27017` | Journal des actions (MongoDB Compass) |
| Mailpit | http://localhost:8025 | E-mails envoyés par l'API en développement : tout est capturé, rien ne part au-dehors |

Les ports se changent dans `.env` si l'un d'eux est déjà pris (par exemple `POSTGRES_PORT=5433` quand un PostgreSQL est installé sur le poste). Les services tournent au fuseau `Indian/Reunion`. Le code de `frontend/` et `backend/` est monté dans les conteneurs : une modification est rechargée à chaud. Les migrations sont appliquées au démarrage de l'API.

Arrêt : `docker compose down` (ajouter `-v` pour effacer aussi les données des bases).

### 5. Charger le jeu de démonstration

Dans un second PowerShell, l'application étant lancée :

```powershell
docker compose exec backend npx prisma db seed
```

Le seed **vide toutes les tables** puis crée des données fictives datées à partir du jour courant : la tournée du jour, celle du jour ouvré suivant et l'historique des deux jours ouvrés précédents. Le relancer le matin d'une démonstration. Le journal MongoDB n'est pas vidé.

| Compte | Rôle | Pour montrer |
| --- | --- | --- |
| `admin@plumbly.test` | ADMIN (Arnaud Bidel) | Tableau de bord avec le délai de traitement, comptes techniciens sans fiche |
| `gestion@plumbly.test` | GESTIONNAIRE (Céline Payet) | Planning, interventions, clients, techniciens |
| `kevin.hoarau@plumbly.test` | TECHNICIEN | Tournée du jour : une terminée, une en cours, une planifiée |
| `mathieu.grondin@plumbly.test` | TECHNICIEN | Tournée de demain, historique terminé des deux jours précédents |
| `sarah.techer@plumbly.test` | TECHNICIEN | Sans tournée, en congés après-demain et le jour suivant |
| `lucas.payet@plumbly.test` | TECHNICIEN sans fiche | Mot de passe provisoire à changer ; fiche à créer par l'administrateur |

Mot de passe : la valeur de `SEED_MOT_DE_PASSE`. Après 5 échecs de connexion pour le même e-mail en un quart d'heure, l'API répond « Trop de tentatives » (les connexions réussies ne comptent pas) : `docker compose restart backend` remet les compteurs à zéro. Le scénario de démonstration est dans [docs/demonstration.md](docs/demonstration.md).

### Essayer le mot de passe oublié (US04)

1. Sur http://localhost:5173/connexion, cliquer sur « Mot de passe oublié ? », saisir `gestion@plumbly.test` puis « Envoyer le lien ». Le message affiché est le même pour un e-mail inconnu.
2. Ouvrir Mailpit, http://localhost:8025, et suivre le lien de l'e-mail reçu : le jeton disparaît aussitôt de la barre d'adresse.
3. Choisir un nouveau mot de passe : la page de connexion annonce la réinitialisation. L'ancien mot de passe est refusé et les sessions déjà ouvertes ne peuvent plus être renouvelées : recharger la page d'un autre navigateur connecté renvoie à la connexion (un jeton d'accès déjà émis vit 15 minutes au plus, ADR 0007).
4. Rouvrir le lien dans Mailpit et recommencer : il est refusé, il ne sert qu'une fois (30 minutes au plus).

Au-delà de 3 demandes pour le même e-mail en un quart d'heure, l'API répond « Trop de demandes » : `docker compose restart backend` remet les compteurs à zéro. Le seed remet le mot de passe de démonstration.

### Mode simulé, sans back-end

Pour montrer les écrans sans Docker, depuis `frontend/` :

```powershell
npm run dev:simule
```

MSW répond à la place de l'API, avec ses propres données (comptes `admin@plumbly.demo`, `gestion@plumbly.demo` et `technicien@plumbly.demo`, n'importe quel mot de passe non vide). Détails et limites dans [frontend/README.md](frontend/README.md).

### Assistant de saisie par IA (désactivé par défaut)

L'assistant qui préremplit une intervention à partir d'un message du client (US30, ADR 0012) n'est actif que si `backend/.env` contient `IA_ACTIVEE=true` et une `ANTHROPIC_API_KEY` (ce fichier est lu aussi dans Docker, le dossier `backend/` étant monté dans le conteneur). Vide ou absent, l'écran de création répond « Pré-remplissage indisponible pour le moment » et rien n'est envoyé à Anthropic. Toute autre valeur de `IA_ACTIVEE` arrête le démarrage de l'API.

## Qualité et tests

Depuis la racine du dépôt :

```powershell
npm run lint             # ESLint sur frontend/ et backend/
npm run format:check     # vérifie la mise en forme Prettier (npm run format pour l'appliquer)
npm run test             # tests unitaires du back-end puis du front-end
npm run test:e2e         # tests d'intégration de l'API : Docker Desktop doit tourner
```

Couverture, dans chaque dossier :

```powershell
npm run test:cov --prefix backend
npm run test:cov --prefix frontend
```

Le rapport s'ouvre dans `backend/coverage/index.html` et `frontend/coverage/index.html`. Côté back, contrôleurs et dépôts sont couverts par `test:e2e` plutôt que par les tests unitaires.

Les tests d'intégration démarrent eux-mêmes PostgreSQL 17 et MongoDB 8 jetables avec Testcontainers : `docker compose up` n'est pas nécessaire. Le premier lancement télécharge les images. Pour relancer un seul fichier pendant une correction : `npx vitest run chemin/du/fichier` dans `backend/` ou `frontend/`, ou `npx vitest run --config ./vitest.config.e2e.ts test/xxx.e2e-spec.ts` pour un test d'intégration.

## Dépannage

| Symptôme | Cause et solution |
| --- | --- |
| `npm` ou `node` introuvable | Commande lancée dans `cmd`, ou profil PowerShell sans `fnm env` (étape 1) |
| `JWT_SECRET manquant dans .env` | Renseigner `JWT_SECRET` (étape 3) |
| `port is already allocated` | Un autre service occupe le port : le changer dans `.env` |
| L'API ne joint pas PostgreSQL après un changement de mot de passe | Le volume garde l'ancien : `docker compose down -v`, puis relancer et refaire le seed |
| Module introuvable dans le conteneur après une mise à jour | `docker compose up -d --build -V` |
| « Trop de tentatives » à la connexion | Limite de 5 connexions par quart d'heure : `docker compose restart backend` |
| Aucun e-mail dans Mailpit | Compte inconnu ou désactivé (la réponse est la même, exprès), ou envoi impossible : `docker compose logs backend` affiche « Lien de réinitialisation non envoyé » et le code de l'erreur |
| `SEED_MOT_DE_PASSE manquante` | La renseigner dans `.env` puis `docker compose up -d` pour la transmettre au conteneur |

## Auteurs

- **Loïc BOTSY**
- **Arnaud BIDEL**

## Licence

Projet réalisé dans le cadre de la formation CDA9, tous droits réservés.
