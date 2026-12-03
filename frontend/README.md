# Plumbly : front-end (React + Vite)

Application monopage de Plumbly (ADR 0004).

## Commandes

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement sur http://localhost:5173 |
| `npm run dev:simule` | Même serveur, avec l'API simulée par MSW et des données de démonstration |
| `npm run build` | Vérifie les types puis construit dans `dist/` |
| `npm run preview` | Sert la version construite |
| `npm run test` | Tests Vitest + React Testing Library (fichiers `src/**/*.test.{ts,tsx}`) |
| `npm run test:watch` | Mêmes tests, relancés à chaque modification |
| `npm run test:cov` | Mêmes tests avec la couverture de tout `src/` (rapport HTML dans `coverage/index.html`) |

Les appels vers `/api` sont relayés par Vite vers l'API (`http://localhost:3000` par défaut, `http://backend:3000` dans Docker).

## Mode simulé

`npm run dev:simule` affiche les écrans sans back-end : MSW répond dans le navigateur (`src/simulation/`, service worker `public/mockServiceWorker.js`) avec des données de démonstration et une connexion simulée. Le code de simulation n'entre pas dans `npm run build`.

Sans session, http://localhost:5173/ affiche la vitrine (US35), dont « Se connecter » mène à `/connexion` ; après connexion avec un compte de démonstration (ci-dessous), le gestionnaire arrive sur `/planning` (puis `/clients`, `/techniciens`) et le technicien sur `/ma-tournee`.

### Ce qui est simulé

Tous les écrans du gestionnaire et du technicien tournent sans back-end. Les faux serveurs sont réunis par `creerHandlersDeSimulation` (`src/simulation/handlersDeSimulation.ts`) : le mode simulé et le test du parcours complet (`parcoursSimule.test.tsx`, connexion, planning, clients, techniciens, déconnexion) utilisent la même liste, et ce test échoue si l'un des écrans qu'il parcourt appelle une route non simulée ou n'affiche pas ses données. Les autres écrans (ma tournée, formulaires, export, assistant d'import) ont leurs propres tests ; les faux serveurs de la connexion, des clients, des techniciens et de l'export-import sont testés à part (`handlers*.test.ts`).

| Domaine | Routes simulées | Faux serveur |
| --- | --- | --- |
| Connexion | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/forgot-password` (aucun e-mail envoyé), `POST /auth/reset-password` (jeton `demonstration` seulement), `GET /users/me` | `handlersAuthentification.ts` |
| Guide de première connexion | `GET /onboarding`, `PUT /onboarding` | `handlersGuide.ts` |
| Planning | `GET /tours`, `POST /tours`, `POST /tours/:id/interventions` (au rang demandé ou en dernier, mêmes refus de rang que l'API), `DELETE /tours/:id/interventions/:interventionId`, `PUT /tours/:id/order`, `POST /tours/:id/urgent-insertions` (sans contrôle des indisponibilités), `GET /interventions`, `GET /tours/me/today` | `handlersPlanning.ts` |
| Interventions (terrain) | `GET /interventions/:id`, démarrage, fin avec ou sans signature, compte rendu, signature | `handlersInterventions.ts` |
| Clients et adresses | liste, fiche, création, modification, archivage, adresses, historique | `handlersClients.ts` |
| Techniciens et indisponibilités | liste, fiche, création, modification, archivage, indisponibilités, compétences (US13 : `GET /competences`, `PUT /technicians/:id/competences`, filtre `competence`) ; `GET /users` (ADMIN) | `handlersTechniciens.ts` |
| Comptes (ADMIN) | `POST /users`, `PATCH /users/:id`, `POST /users/:id/deactivate`, `POST /users/:id/activate` | `handlersComptes.ts` |
| Export et import CSV des clients | `GET /clients/export`, `POST /clients/import/analysis`, `POST /clients/import` | `handlersExportImport.ts`, avec `csvSimule.ts` et `analyseImportSimulee.ts` |
| Types d'intervention | `GET /intervention-types` ; `POST /intervention-types` et `PATCH /intervention-types/:id` (ADMIN), types du seed | `handlersTypesIntervention.ts` |
| Tableau de bord | `GET /dashboard/activity`, `GET /dashboard/alerts` ; `GET /dashboard/processing-time` répond 403 au gestionnaire, comme l'API | `handlersTableauDeBord.ts` |

### Comptes de démonstration

La connexion est simulée elle aussi (`src/simulation/handlersAuthentification.ts`, comptes dans `src/simulation/comptesDemonstration.ts`) : sur http://localhost:5173 (vitrine, puis « Se connecter ») ou directement http://localhost:5173/connexion, saisir l'un des e-mails ci-dessous et **n'importe quel mot de passe non vide**. Aucun mot de passe n'est défini, il n'y a donc aucun secret dans le dépôt ; un e-mail inconnu ou un mot de passe vide est refusé comme le ferait l'API.

| E-mail | Rôle | Écrans accessibles |
| --- | --- | --- |
| `admin@plumbly.demo` | ADMIN (Nadia Hoarau) | Tout le bureau, plus la gestion des comptes (`/comptes`) et des types d'intervention (`/types-intervention`) |
| `gestion@plumbly.demo` | GESTIONNAIRE (Sophie Payet) | Tableau de bord, planning, clients, techniciens |
| `technicien@plumbly.demo` | TECHNICIEN (Jean Rivière) | Ma tournée du jour, détail et fin d'intervention, signature |

« Mon compte » est simulé (`PATCH /users/me` pour le prénom et le nom, `PATCH /users/me/password`) : le nom changé est gardé jusqu'au rechargement de la page ; l'ancien mot de passe n'est pas vérifié (aucun mot de passe de démonstration n'existe), le nouveau doit respecter la politique, puis la session est fermée comme sur le vrai serveur. La gestion des comptes est simulée (`POST /users`, `PATCH /users/:id`, désactivation, réactivation) et répond 403 au gestionnaire, comme l'API ; un compte créé apparaît dans la liste mais ne peut pas se connecter. La session simulée survit à un rechargement de la page : le faux serveur retient l'e-mail du compte connecté dans `sessionStorage` (clé `plumbly-simulation.compte`), jamais de jeton ; se déconnecter l'efface.

**Mot de passe oublié** (US04) : aucun e-mail n'est envoyé en mode simulé. Pour la suite du parcours, ouvrir http://localhost:5173/reinitialiser-mot-de-passe#jeton=demonstration ; tout autre jeton est refusé avec le message de l'API. Ce jeton, public, peut resservir ; aucun mot de passe n'est enregistré et la limite de 3 demandes (429) n'est pas simulée.

### Données de démonstration

Le jeu (`src/simulation/donneesDemonstration.ts`) est recréé à chaque chargement de la page, en mémoire : tout ce qui est créé, modifié ou archivé disparaît au rechargement.

- **Clients** (`clientsDemonstration.ts`) : treize clients de La Réunion aux noms accentués (Hélène Payet, Boulangerie Chez Mémé Grondin, Marie-Claude Hoarau…), dont un archivé (Marie-Thérèse Dijoux), un client à deux adresses (Hélène Payet) et un client dont l'ancienne adresse est archivée (Jean-Bernard Técher). La recherche ignore les accents et la casse et porte sur les mêmes champs que l'API (nom, prénom, raison sociale, téléphone, ville des adresses en service). Les interventions du planning et de la tournée du jour sont rattachées à ces clients : leur historique (`GET /clients/:id/interventions`) les montre.
- **Techniciens** : les trois techniciens du planning (Jean Rivière, Marie Técher, Paul Lebon) ont une fiche complète, plus une fiche archivée (Sébastien Payet). Une fiche créée ou archivée depuis l'écran apparaît ou disparaît aussitôt du planning. Jean a les compétences Débouchage et Sanitaire, Marie Chauffage et Chauffe-eau, Paul Recherche de fuite et Sanitaire (filtre « Compétence » du planning). Chacun a une indisponibilité la semaine suivante ; Marie a en plus une formation le jeudi de la semaine en cours, visible au planning.
- **Comptes utilisateurs** (`comptesDemonstration.ts`) : pour créer une fiche technicien, saisir l'identifiant d'un compte TECHNICIEN libre, **8** (Julie Roche) ou **9** (Rémi Dijoux). Les autres identifiants reproduisent les refus de l'API : 10 (compte désactivé, 400), 1 (gestionnaire, 400), 4, 5, 6 ou 7 (déjà une fiche, 409), tout autre numéro (compte inexistant, 400).
- **Ordre d'une tournée** (US22) : le bouton « Ordre » apparaît en vue jour pour une tournée d'au moins deux interventions. Dans le jeu, la seule tournée de deux interventions (Jean, le lundi) a sa deuxième intervention en cours : rien ne peut bouger (RG15). Pour essayer, affecter d'abord le débouchage à Marie Técher le mardi (« + Affecter »), puis ouvrir « Ordre » sur sa tournée. Le compte technicien de démonstration étant Jean, ce nouvel ordre ne se voit pas dans « Ma tournée » ; `handlersPlanning.test.ts` vérifie que `GET /tours/me/today` suit l'ordre enregistré (US24).

Les faux serveurs (`handlersClients.ts`, `handlersTechniciens.ts`, `handlersExportImport.ts`) reprennent les contrôles de l'API et leurs messages exacts (400 de validation, 404, 409 d'archivage ou de chevauchement d'une indisponibilité avec une intervention) ; `validationSimulee.ts` recopie les lecteurs de `backend/src/commun/validation.ts`.

### Export et import CSV

- **Export** (« Exporter en CSV » sur la liste des clients) : un vrai fichier `clients-AAAA-MM-JJ.csv` (jour de La Réunion), comme celui de l'API : UTF-8 avec BOM, séparateur `;`, fins de ligne CRLF, colonnes du back dans le même ordre (`id;type_client;nom;prenom;raison_sociale;telephone;email;rue;complement;code_postal;ville;infos_acces;archive;cree_le`), une ligne par adresse en service, mêmes filtres et même tri que la liste affichée, guillemets RFC 4180 et formules neutralisées par une apostrophe (RG26).
- **Import** (« Importer ») : l'analyse découpe le fichier, propose la correspondance des colonnes et classe chaque ligne (`VALIDE`, `DOUBLON` d'un client existant par le téléphone ou l'e-mail, `INVALIDE` avec les motifs de l'API), sans rien enregistrer. L'import, en ignorant les doublons ou en mettant à jour les clients existants, crée ou modifie réellement les clients du jeu : ils apparaissent aussitôt dans la liste et sur leur fiche. Un fichier exporté puis réimporté tel quel ne donne que des doublons.

Fichier d'essai, à enregistrer en UTF-8 (la ligne 3 est un doublon d'Hélène Payet, la ligne 4 a un téléphone invalide) :

```csv
nom;prenom;Tél.;Courriel;adresse;CP;ville
Grondin;Lucette;0692 55 66 77;;5 rue des Goyaviers;97410;Saint-Pierre
Payet;Hélène;0692 12 34 56;;12 rue des Lilas;97400;Saint-Denis
Hoarau;Alix;06921;;3 rue du Port;97420;Le Port
```

### Limites du mode simulé

- **Comptes** : seuls les comptes de démonstration se connectent. Un compte créé sur l'écran des comptes apparaît dans la liste et peut recevoir une fiche technicien, mais ne peut pas se connecter. Connecté en gestionnaire, la création d'une fiche technicien demande l'identifiant du compte (8 ou 9, voir plus haut) ; en administrateur, les comptes TECHNICIEN sans fiche sont proposés dans une liste.
- **Séparateur de l'import** : `;` ou `,` seulement, détecté sur la ligne d'en-têtes (`;` à égalité) ou choisi dans l'assistant.
- **En-têtes de l'import** : reconnus sans tenir compte de la casse, des accents, des espaces, de `_`, `-` et `.`, par les seuls synonymes de l'API (`Tel`, `Mobile`, `Portable`, `Courriel`, `CP`, `Commune`, `Digicode`…, liste complète dans `docs/import-export-csv.md`, section 4.3). Toute autre colonne est ignorée, sauf si l'assistant lui attribue un champ ; un champ obligatoire sans colonne (téléphone, rue, code postal, ville, nom ou raison sociale) fait refuser le fichier.
- **Taille** : 1 Mo au plus, contrôlé par l'écran avant l'envoi ; 1 000 000 caractères et 1 000 lignes de données au plus, refusés en 400 par le faux serveur. Le 413 de l'API (corps de plus de 1,5 Mo) n'est pas simulé. L'export est limité à 5 000 lignes comme l'API.
- **Guide de première connexion** : la version vue est gardée en mémoire ; le guide se relance donc après chaque rechargement de la page.
- Ni journal des actions (RG25), ni verrou d'import (409 « Un import est déjà en cours »), ni transaction (RG29) : tout se passe en mémoire, dans un seul onglet.
- Hors connexion, guide, comptes (`/users`), types d'intervention et délai de traitement, les faux serveurs ne contrôlent ni le jeton ni le rôle : ce sont les routes protégées de l'application qui renvoient vers la connexion.

Le lint et le formatage se lancent à la racine du dépôt (`npm run lint`, `npm run format`).

## Vitrine et logo

La racine du site (`/`) affiche la page de présentation à un visiteur sans session (US35, #78), et l'accueil du rôle à un utilisateur connecté (`src/vitrine/AccueilPublic.tsx`). Une adresse inconnue mène toujours à `/connexion`.

- **Vitrine** : `src/vitrine/`, refaite d'après `docs/design/04-maquettes/ordinateur/page-vitrine/code.html` avec les jetons de la charte. Ni appel à l'API ni formulaire. Les aperçus du planning et de la tournée sont décoratifs (`aria-hidden`), résumés par un `figcaption` en `sr-only` ; leurs données (`donneesDemo.ts`) sont vérifiées par `PageVitrine.test.tsx`.
- **Logo** : `src/commun/Logo.tsx` reprend à l'identique `docs/design/assets/` ; `Logo.test.tsx` compare les deux (d'où `server.fs.allow` dans `vitest.config.ts`). Le favicon est le symbole. Ne pas redessiner le logo.
- **Pictogrammes** : SVG en ligne (`src/vitrine/Icone.tsx`), pas de police d'icônes.
- **Connexion** : écran partagé ; le panneau de marque (`src/connexion/PanneauDeMarque.tsx`) n'apparaît qu'à partir de 1024 px. Ses lignes de tournée se tracent une seule fois en 2,5 s (`.trace-tournee` dans `index.css`), sans mouvement sous `prefers-reduced-motion` : moins de 5 s, elles n'appellent pas de bouton pause (WCAG 2.2.2). Le lien « Mot de passe oublié ? » mène à `/mot-de-passe-oublie` (US04).

## Guide de première connexion

Un guide de quelques bulles se lance à la première connexion (US34, RG36, RG37, ADR 0015), dans `src/guide/` :

- **Étapes** : `etapes.ts`, une liste par rôle. Une étape cible un élément par son attribut `data-guide` ; sans `cible`, la bulle est centrée.
- **Ajouter une étape** : poser `data-guide="ma-cible"` sur l'élément, dans une page d'accueil de rôle (`/planning`, `/ma-tournee`) ou dans la barre commune, puis ajouter `{ cible: 'ma-cible', titre, texte }` à la liste. Titre et texte sont du texte fixe : Driver.js les insère en HTML. `etapes.test.tsx` échoue si une cible manque à l'écran ; une cible absente à l'usage (technicien sans intervention) fait seulement ignorer l'étape.
- **Relancer le guide chez tous** : après une nouvelle fonctionnalité, augmenter `VERSION_GUIDE` d'une unité dans `etapes.ts`.
- **Page qui charge des données** : poser `data-guide-attente` sur ses messages de chargement et d'échec (et sur une action en cours) ; le guide ne se lance qu'une fois l'attribut retiré (`pagePrete.ts`).
- **Driver.js** : seul `moteurVisite.ts` l'importe ; le style de la bulle est dans `index.css`, sous `.guide-plumbly`.

## Tests

Les tests tournent dans jsdom et n'appellent jamais le réseau : MSW intercepte les requêtes (`src/test/msw/`). Une requête qu'aucun handler ne simule fait échouer le test. Pour simuler une réponse dans un test :

```ts
serveurApi.use(http.get(urlApi('/clients'), () => HttpResponse.json([])));
```
