# Vérification du MVP de bout en bout (#23)

Recette faite le 30/11/2026 sur `develop` (a7d7e32), avec l'application lancée par `docker compose up -d --build` puis `docker compose exec backend npx prisma db seed`. Chaque parcours a été joué dans un navigateur (Chromium piloté par Playwright) contre l'API réelle, PostgreSQL et MongoDB : aucun appel simulé.

## 1. Tests automatisés

| Commande | Résultat avant #23 | Résultat après #23 |
| --- | --- | --- |
| `npm run lint` | Aucune erreur | Aucune erreur |
| `npm run format:check` | Conforme | Conforme |
| `npm run test` (back) | 1 049 tests, verts | 1 050 tests, verts |
| `npm run test` (front) | 887 tests, verts | 894 tests, verts |
| `npm run test:e2e` | 470 tests, verts | 471 tests, verts |

## 2. User stories Must, parcours par parcours

| US | Parcours joué | Résultat |
| --- | --- | --- |
| US01 | Connexion des trois rôles, redirection vers l'accueil du rôle, message générique sur mauvais identifiants | Conforme, sauf la limite de tentatives (voir 4). Le bureau arrive sur `/planning` (RG36), alors que le texte d'US01 annonçait le tableau de bord : aligné depuis (bug 10) |
| US02 | Déconnexion, puis « Précédent » du navigateur | Conforme : retour à la connexion, aucune page protégée |
| US03 | Création d'un compte (par l'API), mot de passe provisoire imposé à la première connexion | API conforme ; **aucun écran** de gestion des comptes (voir 4) |
| US06 | Création d'un client : champs obligatoires signalés, e-mail mal formé refusé, client créé | Conforme |
| US07 | Ajout d'une adresse, refus d'archiver la dernière adresse (RG21) | Conforme |
| US08 | Recherche sans casse ni accent, par nom, ville, téléphone ; saisie `' OR 1=1 --` | Conforme |
| US10 | Modification des coordonnées, archivage après confirmation, fiche en lecture seule | Conforme |
| US11 | Fiche technicien d'un compte technicien ; refus pour un compte gestionnaire | Conforme (le compte doit exister : dépend de l'écran US03, livré depuis, bug 7) |
| US12 | Indisponibilité avec fin avant début refusée, puis ajoutée et grisée au planning | Conforme |
| US14 | Création : durée préremplie par le type, urgence, statut « à planifier » | Conforme |
| US15 | Filtres combinés, conservés au rechargement | **Filtre par technicien absent** : corrigé |
| US16 | Modification, annulation sans motif refusée, puis avec motif ; fiche annulée non modifiable | Conforme |
| US17 | Technicien : terminer avec compte rendu et signature, démarrer l'étape suivante | Conforme |
| US20, US21 | Affectation depuis le planning (tournée créée au besoin) ; refus pendant une indisponibilité (RG10), hors horaires (RG11), sur un créneau occupé (RG09) | Conforme ; **retrait de la tournée (RG04) sans écran** : corrigé |
| US22 | Réordonner une tournée | Pas d'écran : issue #75 déjà ouverte ; corrigé depuis (bug 9) |
| US23 | Vues jour et semaine, filtre technicien, indisponibilités grisées, détail au clic | Conforme |
| US24 | Ma tournée du jour sur téléphone (390 px), liens Appeler et Itinéraire, message sans tournée | Conforme |
| US26 | Tableau de bord de l'administrateur sur une période | Conforme ; délai de traitement incohérent sur le seed : corrigé |

Le journal MongoDB contient bien `STATUT_MODIFIE`, `INTERVENTION_ANNULEE` et `SIGNATURE_ENREGISTREE` après ces parcours. Les connexions et la gestion des comptes (`CONNEXION_REUSSIE`, `CONNEXION_ECHOUEE`, `COMPTE_CREE`, `COMPTE_DESACTIVE`) ne l'étaient pas encore : corrigé depuis (#88).

## 3. Responsive et accessibilité

Écrans contrôlés à 1366 px et 390 px de large (tableau de bord, planning, interventions, nouvelle intervention, fiche intervention, clients, fiche client, techniciens, fiche technicien, mot de passe, ma tournée), avec axe-core 4.10 (règles WCAG 2.1 A et AA, et bonnes pratiques) :

- aucun défilement horizontal de la page, à aucune des deux largeurs ;
- trois défauts corrigés : liste de définitions mal formée sur la fiche intervention (WCAG 1.3.1), tableaux défilables non atteignables au clavier sur téléphone (RGAA 12.8), en-têtes de jour du planning sous 24 px (WCAG 2.5.8) ;
- après correction, axe-core ne relève plus aucune violation sur ces écrans.

Reste à l'appréciation du binôme : sur téléphone, l'en-tête de navigation occupe environ 220 px de haut (menu sur trois lignes), avant le titre de la page.

## 4. Bugs trouvés

| # | Constat | Partie | Suite |
| --- | --- | --- | --- |
| 1 | US15 : pas de filtre par technicien dans la liste des interventions, alors que l'API l'accepte | Front, #18 | Corrigé |
| 2 | US21 : aucun écran ne retire une intervention de sa tournée (RG04) ; seule l'annulation était possible | Front, #20 | Corrigé |
| 3 | Refus RG10 et RG11 écrits « du 2026-12-01 08:00 » | Back, #19 | Corrigé (JJ/MM/AAAA) |
| 4 | Seed : interventions « demandées » après leur début ou leur annulation ; délai de 0,2 h pour plus de 5 h sur place au tableau de bord | Seed, #57 | Corrigé, test TI09 |
| 5 | Accessibilité : `<dl>` de la fiche intervention, tableaux défilables, cibles de 20 px | Front, #18, #57, #20 | Corrigé |
| 6 | Téléphone affiché brut (0692000102) et collé au nom dans le choix du client | Front, #18, #20 | Corrigé |
| 7 | US03 : aucun écran de gestion des comptes | Front, #13, #14 (Loïc) | Corrigé (#82) : écran `/comptes` |
| 8 | US01 : la limite de 5 tentatives compte aussi les connexions réussies, par adresse IP : la 6e connexion correcte reçoit 429 | Back, #13 (Loïc) | Corrigé (#83) : seuls les échecs comptent |
| 9 | US22 : aucun écran pour réordonner une tournée | Front | Corrigé (#75) |
| 10 | Accueil du bureau : `/planning` dans le code et RG36, « tableau de bord » dans le texte d'US01 | Docs | Corrigé : le texte d'US01 et `docs/api.md` suivent le code (`/planning`), comme le guide (RG36) et la démonstration |
