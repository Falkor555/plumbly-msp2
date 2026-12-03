# Diagrammes UML de Plumbly

Diagrammes de conception (#3, suite #92), écrits en [Mermaid](https://mermaid.js.org/) : GitHub les affiche directement, et ils se mettent à jour avec le code dans la même pull request. Ils décrivent l'application telle qu'elle est codée ; les noms de classes et de fonctions sont ceux du dépôt.

1. [Cas d'utilisation](#1-cas-dutilisation) : qui fait quoi, par rôle.
2. [Séquence : affectation d'une intervention](#2-séquence--affectation-dune-intervention-us21) (US21), avec les verrous et le journal.
3. [Séquence : authentification](#3-séquence--authentification-us01-us02) (US01, US02), avec la rotation du jeton de rafraîchissement.
4. [Classes : un module de l'API en couches](#4-classes--un-module-de-lapi-en-couches-adr-0003) (ADR 0003).

## 1. Cas d'utilisation

Trois acteurs connectés, un par rôle (cahier des charges, section 2), et le visiteur sans compte. L'administrateur fait tout ce que fait le gestionnaire, et gère en plus les comptes, les types d'intervention et le délai de traitement. Un trait en pointillé entre deux cas marque une extension : le mot de passe oublié part de la connexion, les compétences partent de la fiche technicien.

```mermaid
flowchart LR
  admin(["👤 Administrateur"])
  gest(["👤 Gestionnaire"])
  tech(["👤 Technicien"])
  visiteur(["👤 Visiteur"])

  subgraph Plumbly
    direction TB
    vitrine(["Découvrir Plumbly<br/>US35"])
    connexion(["Se connecter, se déconnecter<br/>US01, US02"])
    profil(["Consulter et modifier son profil, suivre le guide<br/>US05, US34"])
    comptes(["Gérer les comptes<br/>US03"])
    types(["Paramétrer les types d'intervention<br/>US14"])
    oubli(["Réinitialiser son mot de passe<br/>US04"])
    clients(["Gérer les clients et leurs adresses<br/>US06 à US10, US31, US32"])
    techniciens(["Gérer les techniciens et leurs indisponibilités<br/>US11, US12"])
    competences(["Renseigner les compétences<br/>US13"])
    interventions(["Créer, filtrer, modifier, annuler une intervention<br/>US14 à US16, US19, US29, US30"])
    planning(["Planifier les tournées<br/>US20 à US23, US25"])
    tableau(["Consulter le tableau de bord<br/>US26, US28"])
    delai(["Consulter le délai de traitement<br/>US27"])
    tournee(["Voir sa tournée du jour<br/>US24"])
    terrain(["Démarrer, terminer, faire signer<br/>US17, US18, US33"])
  end

  visiteur --- vitrine
  admin --- connexion & comptes & types & delai
  admin -.->|comme le gestionnaire| gest
  gest --- connexion & profil & clients & techniciens & interventions & planning & tableau
  tech --- connexion & profil & tournee & terrain
  connexion -.- oubli
  techniciens -.- competences
```

## 2. Séquence : affectation d'une intervention (US21)

Le gestionnaire choisit une intervention « à planifier » et une heure dans la tournée d'un technicien. Les règles (RG09 à RG11) sont vérifiées sur des lignes verrouillées, toujours dans l'ordre **technicien → tournée → intervention** (`operations-verrouillees.ts`) : deux gestionnaires qui planifient le même technicien passent l'un après l'autre. Le journal MongoDB n'est écrit qu'**après** la validation de la transaction (ADR 0006).

```mermaid
sequenceDiagram
  autonumber
  actor G as Gestionnaire
  participant F as Front (FenetreAffectation)
  participant C as TourneesController
  participant S as TourneesService
  participant R as TourneesRepository
  participant P as PostgreSQL
  participant J as JournalDesActions
  participant M as MongoDB

  G->>F: choisit l'intervention et l'heure, « Affecter »
  F->>C: POST /api/v1/tours/:id/interventions<br/>Authorization: Bearer (jeton d'accès)
  Note over C: AuthentificationGuard puis RolesGuard<br/>(ADMIN, GESTIONNAIRE), sinon 401 / 403
  C->>C: lireAffectation(corps) : champ inconnu ou invalide → 400
  C->>S: affecterIntervention(idTournee, affectation, auteur)
  S->>R: modifierTournee(travail)
  R->>P: BEGIN
  R->>P: SELECT … FROM technicien FOR UPDATE
  R->>P: SELECT … FROM tournee FOR UPDATE
  R->>P: SELECT … FROM intervention FOR UPDATE
  S->>S: verifierAffectable (RG02), verifierHorairesOuvres (RG11)
  R->>P: interventions et indisponibilités du technicien sur le créneau
  S->>S: verifierAbsenceDeChevauchement (RG09), verifierDisponibilite (RG10)
  alt conflit
    S-->>C: ConflictException (409) ou BadRequestException (400)
    R->>P: ROLLBACK
    C-->>F: 409 « Le technicien a déjà l'intervention n° … »
  else créneau libre
    R->>P: UPDATE rangs suivants (+1), UPDATE intervention (PLANIFIEE)
    R->>P: COMMIT
    S->>J: enregistrer(STATUT_MODIFIE)
    J->>M: insertOne (auteur, avant / après, sans donnée personnelle)
    Note over J,M: ne lève jamais : MongoDB en panne,<br/>l'affectation reste valide (trace dans les logs)
    S-->>C: tournée à jour
    C-->>F: 200 Tournée
    F->>C: GET /api/v1/tours (relecture du planning)
  end
```

L'insertion d'une urgence (US25, `POST /tours/:id/urgent-insertions`) suit le même chemin, avec un décalage en cascade des étapes suivantes ; en simulation, la transaction est annulée à la fin (`SimulationTerminee`) et rien n'est journalisé.

## 3. Séquence : authentification (US01, US02)

Le jeton d'accès (JWT, 15 minutes) reste en mémoire dans le navigateur ; le jeton de rafraîchissement (7 jours) est dans un cookie `httpOnly`, `secure`, `sameSite=strict`, et n'est stocké en base que haché (ADR 0007). Chaque rafraîchissement remplace le jeton : un jeton déjà remplacé qui revient trahit une copie, et toutes les sessions du compte sont coupées. Seuls les échecs de connexion sont limités (#83), et chaque connexion est journalisée (#88).

```mermaid
sequenceDiagram
  autonumber
  actor U as Utilisateur
  participant F as Front (clientHttp)
  participant C as AuthentificationController
  participant L as LimiteDesEchecsDeConnexion
  participant S as AuthentificationService
  participant P as PostgreSQL
  participant J as JournalDesActions

  U->>F: e-mail et mot de passe
  F->>C: POST /api/v1/auth/login
  C->>C: lireConnexion(corps) : corps invalide → 400 (non compté)
  C->>L: verifier(adresse IP, e-mail)
  alt 5 échecs pour cet e-mail, ou 20 pour cette adresse, en 15 min
    L-->>F: 429 « Trop de tentatives… »
  else
    C->>S: connecter(identifiants)
    S->>P: compte par e-mail
    S->>S: argon2.verify (simulée si le compte n'existe pas : même durée)
    alt e-mail inconnu, mot de passe faux ou compte désactivé
      S->>J: CONNEXION_ECHOUEE (e-mail masqué k***@exemple.fr)
      S-->>C: 401 « E-mail ou mot de passe incorrect. »
      C->>L: noterEchec
    else
      S->>P: derniere_connexion, jeton de rafraîchissement haché
      S->>J: CONNEXION_REUSSIE
      S-->>C: jeton d'accès + jeton de rafraîchissement
      C->>L: noterReussite (efface les échecs de cet e-mail)
      C-->>F: 200 { accessToken, utilisateur } + Set-Cookie refresh_token
    end
  end

  Note over F: 15 minutes plus tard, une requête reçoit 401
  F->>C: POST /api/v1/auth/refresh (cookie)
  C->>S: rafraichir(jeton)
  alt jeton déjà remplacé (copie probable)
    S->>P: révoque tous les jetons du compte
    S-->>F: 401, retour à la connexion
  else jeton valide
    S->>P: remplace le jeton (rotation)
    S-->>F: 200 nouveau jeton d'accès + nouveau cookie
    F->>F: rejoue la requête refusée
  end

  U->>F: « Se déconnecter » (US02)
  F->>C: POST /api/v1/auth/logout
  C->>S: révoque le jeton de la session
  C-->>F: 204, cookie effacé
```

## 4. Classes : un module de l'API en couches (ADR 0003)

Chaque module métier suit le même découpage : le contrôleur ne connaît que HTTP, la validation lit les entrées, le service applique les règles sans HTTP ni SQL, et le repository est le seul à parler à PostgreSQL. Exemple du module des tournées :

```mermaid
classDiagram
  direction LR

  class TourneesController {
    +consulterPlanning(requete) PlanningApi
    +affecterIntervention(id, corps, utilisateur) TourneeApi
    +retirerIntervention(id, interventionId, utilisateur) TourneeApi
    +reordonner(id, corps) TourneeApi
    +insererUrgence(id, requete, corps, utilisateur) InsertionUrgenteApi
  }
  class tournees_validation {
    <<fonctions>>
    +lireAffectation(corps) Affectation
    +lireNouvelOrdre(corps) NouvelOrdre
    +lireInsertionUrgente(corps) InsertionUrgente
    +lireFiltresPlanning(requete) FiltresPlanning
  }
  class TourneesService {
    -depot TourneesRepository
    -horloge Horloge
    -journal JournalDesActions
    +affecterIntervention(...) TourneeApi
    +retirerIntervention(...) TourneeApi
    +reordonner(...) TourneeApi
    +insererUrgence(...) InsertionUrgenteApi
  }
  class regles_planification {
    <<fonctions pures>>
    +verifierHorairesOuvres() RG11
    +verifierAbsenceDeChevauchement() RG09
    +verifierDisponibilite() RG10
    +rangDInsertion() RG13 RG15 RG16
    +nouveauxRangs() RG14
    +decalerLesSuivantes() US25
  }
  class TourneesRepository {
    -prisma PrismaService
    +listerPlanning(du, au) TechnicienDuPlanning[]
    +modifierTournee(travail) T
  }
  class OperationsSurTournee {
    <<interface>>
    +verrouillerTechnicienDeLaTournee(id)
    +verrouillerTournee(id)
    +verrouillerIntervention(id)
    +planifier(id, planification)
    +decalerRangs(idTournee, rang, decalage)
  }
  class tournees_presentation {
    <<fonctions>>
    +versTourneeApi(tournee, maintenant) TourneeApi
    +versPlanningApi(...) PlanningApi
  }
  class JournalDesActions {
    <<abstract>>
    +enregistrer(action) void
    +historiqueDe(entite, limite) DocumentJournal[]
  }
  class JournalDesActionsDansMongoDb
  class Horloge {
    +maintenant() Date
  }

  TourneesController ..> tournees_validation : lit les entrées
  TourneesController --> TourneesService
  TourneesService ..> regles_planification : applique
  TourneesService --> TourneesRepository
  TourneesRepository ..> OperationsSurTournee : fournit dans la transaction
  TourneesService ..> tournees_presentation : met en forme
  TourneesService --> JournalDesActions
  TourneesService --> Horloge
  JournalDesActions <|-- JournalDesActionsDansMongoDb
```

`Horloge` et `JournalDesActions` sont injectés : les tests figent le temps et remplacent le journal sans toucher au service.
