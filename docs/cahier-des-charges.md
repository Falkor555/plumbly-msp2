# Cahier des charges — Plumbly

Rédigé le 23 novembre 2026, mis à jour le 3 décembre 2026 pour décrire l'application livrée · Loïc BOTSY, Arnaud BIDEL

## 1. Présentation du projet

Plumbly est un progiciel web qui permet à une entreprise de plomberie de planifier, répartir et suivre les tournées de ses techniciens. Ce document sert de référence au binôme et au jury. Rédigé en début de projet, il a été mis à jour pour décrire l'application livrée.

### 1.1 Contexte

Une entreprise de plomberie de 3 à 20 techniciens reçoit chaque jour des demandes d'intervention par téléphone ou par e-mail : fuites, débouchages, remplacements de chauffe-eau, entretiens. Le gestionnaire les note, puis les répartit entre les plombiers selon leur disponibilité, leur secteur et l'urgence.

Aujourd'hui, cette organisation repose souvent sur un agenda papier, un tableur ou des messages. Les conséquences sont connues : doubles réservations, urgences mal placées, trajets inutiles, informations client perdues et aucun historique fiable.

### 1.2 Problème à résoudre

- Le gestionnaire n'a pas de vue d'ensemble de la charge de chaque technicien.
- Le technicien ne connaît pas toujours l'ordre de sa tournée ni le détail des interventions.
- L'entreprise ne peut pas mesurer son activité : nombre d'interventions, délais, répartition par technicien.

### 1.3 Objectifs

| Objectif | Indicateur de réussite |
| --- | --- |
| Centraliser les clients, techniciens et interventions | Toute intervention créée manuellement par le gestionnaire est enregistrée dans Plumbly |
| Planifier les tournées sans conflit | Aucun technicien affecté à deux interventions sur le même créneau |
| Donner au technicien sa tournée du jour sur mobile | Tournée consultable en moins de 3 clics après connexion |
| Suivre l'avancement | Le technicien met à jour le statut de ses interventions ; le gestionnaire dispose d'une vue consolidée |
| Mesurer l'activité | Tableau de bord avec au moins 3 indicateurs |

### 1.4 Équipe projet

| Membre | Rôle principal |
| --- | --- |
| Loïc BOTSY | Cahier des charges, user stories, UML, maquettes et données de ses écrans, tests d'intégration ; authentification, interventions et journal des actions (front et back) |
| Arnaud BIDEL | Modélisation des données, charte et maquettes, Docker, environnement de test ; clients, techniciens et tournées (front et back) |

Projet réalisé dans le cadre de la formation CDA9 chez Expernet (titre professionnel Concepteur Développeur d'Applications), pour la validation du CCP 2, dans le respect des compétences du CCP 1.

### 1.5 Cadre du projet

| Élément | Contenu |
| --- | --- |
| Organisme de formation | Expernet, qui fixe le cadre de la mise en situation professionnelle (MSP2) |
| Commanditaire (fictif) | Plomberie Durand, entreprise de plomberie de 8 techniciens à La Réunion, gérée par Michel Durand ([personas.md](personas.md)) |
| Éditeur | Plumbly, représenté par le binôme : conçoit, développe, teste et livre l'application |
| Réalisation | Du 23 novembre au 4 décembre 2026 |
| Soutenances | Du 7 au 11 décembre 2026 |

## 2. Acteurs et personas

Trois rôles utilisent Plumbly : l'administrateur, le gestionnaire et le technicien. Chaque rôle a des droits distincts (voir 5.6). Les personas complets (journée type, objectifs, critères d'ergonomie) sont détaillés dans [personas.md](personas.md).

| Acteur | Description | Usage principal | Support |
| --- | --- | --- | --- |
| Administrateur | Gérant de l'entreprise | Crée les comptes, paramètre les types d'intervention, consulte les statistiques | Ordinateur |
| Gestionnaire | Secrétaire ou responsable planning | Saisit les demandes, gère clients et techniciens, planifie les tournées | Ordinateur |
| Technicien | Plombier sur le terrain | Consulte sa tournée, met à jour le statut des interventions | Smartphone |

### 2.1 Persona gestionnaire : Sophie, 42 ans

Sophie gère le planning d'une entreprise de 8 plombiers. Elle reçoit 15 à 30 appels par jour et jongle entre un agenda papier et un tableur.

- **Besoins** : voir d'un coup d'œil qui est disponible, insérer une urgence sans tout casser, retrouver l'historique d'un client.
- **Frustrations** : les doubles réservations, les plombiers qui appellent pour demander leur prochaine adresse.
- **Aisance numérique** : moyenne, utilise quotidiennement un ordinateur.

### 2.2 Persona technicien : Karim, 31 ans

Karim est plombier depuis 10 ans. Il réalise 4 à 8 interventions par jour et passe sa journée en camionnette.

- **Besoins** : connaître sa tournée dès le matin, avoir l'adresse, le téléphone du client et la nature du problème, signaler qu'une intervention est terminée.
- **Frustrations** : les informations incomplètes, les changements de planning non communiqués.
- **Aisance numérique** : utilise son smartphone, peu de temps et souvent avec des gants.

### 2.3 Persona administrateur : Michel, 55 ans

Michel est le gérant. Il veut suivre l'activité sans entrer dans le détail du planning.

- **Besoins** : nombre d'interventions par période et par technicien, interventions en retard, gestion des comptes.
- **Frustrations** : aucune donnée fiable pour piloter l'entreprise.

## 3. Périmètre

Le MVP livré en deux semaines couvre l'authentification, la gestion des clients, des techniciens et des interventions, la planification des tournées, le journal des actions et un tableau de bord simple. Les 35 user stories, Must, Should et Could, sont livrées. Les évolutions ci-dessous restent hors de cette version.

### 3.1 Inclus dans le MVP

- Authentification et gestion des rôles (administrateur, gestionnaire, technicien)
- Gestion des clients et de leurs adresses d'intervention
- Gestion des techniciens et de leurs indisponibilités
- Création et suivi des interventions avec statuts
- Planification des tournées : affectation et ordre des interventions
- Vue planning jour / semaine par technicien
- Vue « ma tournée du jour » sur mobile pour le technicien
- Signature du client sur le mobile du technicien à la clôture d'une intervention (Should, US33)
- Import et export CSV des clients, export CSV des interventions filtrées (Should, US29, US31, US32)
- Pré-remplissage d'une intervention à partir du texte libre de la demande, par un modèle de langage désactivable (Should, US30, ADR 0012)
- Tableau de bord : indicateurs d'activité calculés en SQL
- Journal des actions dans MongoDB, incluant l'historique des changements de statut

### 3.2 Évolutions envisagées

- Carte des interventions et optimisation automatique de l'ordre de tournée (API de géolocalisation)
- Notifications par e-mail ou SMS au client (rappel, arrivée du technicien)
- Rapport d'intervention avec photos, export PDF du bon d'intervention signé
- Signature électronique avancée ou qualifiée, par un prestataire de confiance
- Gestion des devis et des factures
- Gestion du stock de pièces dans les camionnettes
- Application mobile installable (PWA) avec mode hors ligne
- Gestion des jours fériés dans le planning

### 3.3 Hors périmètre

- Paiement en ligne
- Comptabilité et paie
- Portail de prise de rendez-vous par le client final
- Gestion multi-entreprises (une instance = une entreprise)

## 4. Besoins fonctionnels

Les besoins sont exprimés en user stories, priorisées selon la méthode MoSCoW : M = Must (MVP), S = Should, C = Could, W = Won't (pas pour cette version). Les critères d'acceptation détaillés, au format « Étant donné / Quand / Alors », sont dans [user-stories.md](user-stories.md).

### 4.1 Authentification et comptes

| ID | User story | Priorité | Critères d'acceptation |
| --- | --- | --- | --- |
| US01 | En tant qu'utilisateur, je veux me connecter avec mon e-mail et mon mot de passe afin d'accéder à mon espace. | M | Identifiants invalides = message générique ; redirection selon le rôle |
| US02 | En tant qu'utilisateur, je veux me déconnecter afin de sécuriser ma session. | M | Le refresh token est révoqué côté serveur ; retour à la page de connexion |
| US03 | En tant qu'administrateur, je veux créer, modifier et désactiver des comptes afin de gérer l'accès à l'application. | M | Un compte désactivé ne peut plus se connecter |
| US04 | En tant qu'utilisateur, je veux réinitialiser mon mot de passe afin de retrouver l'accès à mon compte. | S | Lien à usage unique, valable 30 minutes |
| US05 | En tant qu'utilisateur, je veux consulter et modifier mes informations afin de les garder à jour. | C | Changement de mot de passe avec saisie de l'ancien |
| US34 | En tant qu'utilisateur, je veux un guide court à ma première connexion afin de trouver seul les fonctions utiles de mon écran. | C | Adapté au rôle ; lancé une fois le mot de passe provisoire changé (RG36) ; peut être passé, reporté ou revu (RG37) |
| US35 | En tant que visiteur, je veux une page qui présente Plumbly afin de comprendre ce que l'application apporte avant de me connecter. | C | Affichée à la racine sans session ; mène à la connexion ; ni appel à l'API ni formulaire |

### 4.2 Clients

| ID | User story | Priorité | Critères d'acceptation |
| --- | --- | --- | --- |
| US06 | En tant que gestionnaire, je veux créer un client avec ses coordonnées afin de l'associer à des interventions. | M | Nom et téléphone obligatoires ; e-mail au bon format |
| US07 | En tant que gestionnaire, je veux ajouter plusieurs adresses d'intervention à un client afin de gérer ses différents logements. | M | Au moins une adresse par client |
| US08 | En tant que gestionnaire, je veux rechercher un client par nom, téléphone ou ville afin de le retrouver rapidement. | M | Résultats paginés, recherche insensible à la casse |
| US09 | En tant que gestionnaire, je veux consulter l'historique des interventions d'un client afin de connaître ses antécédents. | S | Liste triée de la plus récente à la plus ancienne |
| US10 | En tant que gestionnaire, je veux modifier ou archiver un client afin de garder une base à jour. | M | Un client archivé n'apparaît plus dans les listes mais reste dans l'historique |

### 4.3 Techniciens

| ID | User story | Priorité | Critères d'acceptation |
| --- | --- | --- | --- |
| US11 | En tant que gestionnaire, je veux créer une fiche technicien liée à un compte afin de lui affecter des interventions. | M | Un technicien = un compte de rôle technicien |
| US12 | En tant que gestionnaire, je veux saisir les indisponibilités d'un technicien (congés, absence) afin de ne pas le planifier à tort. | M | Une affectation sur une indisponibilité est refusée |
| US13 | En tant que gestionnaire, je veux renseigner les compétences d'un technicien afin de choisir le bon profil. | C | Filtre par compétence lors de l'affectation |

### 4.4 Interventions

| ID | User story | Priorité | Critères d'acceptation |
| --- | --- | --- | --- |
| US14 | En tant que gestionnaire, je veux créer une intervention (client, adresse, type, description, urgence, durée estimée) afin d'enregistrer une demande. | M | Statut initial « à planifier » |
| US15 | En tant que gestionnaire, je veux filtrer les interventions par statut, urgence, technicien et date afin de prioriser mon travail. | M | Filtres combinables ; les interventions urgentes apparaissent en tête des listes « à planifier » |
| US16 | En tant que gestionnaire, je veux modifier ou annuler une intervention afin de suivre les changements du client. | M | Motif obligatoire en cas d'annulation |
| US17 | En tant que technicien, je veux passer une intervention à « en cours » puis « terminée » afin d'informer le gestionnaire. | M | Seules les transitions autorisées sont possibles (voir 5.1) |
| US18 | En tant que technicien, je veux ajouter un compte rendu à une intervention terminée afin de tracer ce qui a été fait. | S | Texte libre, 2 000 caractères maximum |
| US19 | En tant que gestionnaire, je veux voir l'historique des changements de statut afin de savoir qui a fait quoi et quand. | S | Date, auteur, ancien et nouveau statut, lus dans le journal des actions |
| US30 | En tant que gestionnaire, je veux pré-remplir une intervention à partir du texte de la demande du client afin de la saisir plus vite. | S | Type, urgence, durée et description proposés, que je relis et corrige ; l'intervention n'est créée que sur mon clic ; coordonnées du client retirées avant l'analyse (RG38) ; suggestion invalide rejetée entière (RG39) ; formulaire toujours utilisable à la main, même IA désactivée ; refusé au technicien ; analyse journalisée sans le texte |
| US33 | En tant que technicien, je veux faire signer le client sur mon mobile à la clôture d'une intervention afin que la gestionnaire ait une confirmation de réalisation. | S | Signature enregistrée en même temps que le passage à « terminée » ; compte rendu obligatoire ; signature et compte rendu définitifs (RG30 à RG35) |

### 4.5 Tournées et planning

| ID | User story | Priorité | Critères d'acceptation |
| --- | --- | --- | --- |
| US20 | En tant que gestionnaire, je veux créer la tournée d'un technicien pour une date afin d'organiser sa journée. | M | Une seule tournée par technicien et par jour ; technicien actif et non archivé |
| US21 | En tant que gestionnaire, je veux affecter une intervention à une tournée sur un créneau afin de la planifier. | M | Conflit de créneau ou indisponibilité = refus avec message explicite |
| US22 | En tant que gestionnaire, je veux réordonner les interventions d'une tournée afin d'optimiser les trajets. | M | Ordre enregistré et visible par le technicien ; opération transactionnelle |
| US23 | En tant que gestionnaire, je veux voir le planning de tous les techniciens par jour et par semaine afin de repérer les créneaux libres. | M | Vue jour et vue semaine, filtre par technicien |
| US24 | En tant que technicien, je veux voir ma tournée du jour sur mon téléphone afin de savoir où aller. | M | Ordre, horaire, adresse cliquable (ouvre l'application de navigation), téléphone cliquable |
| US25 | En tant que gestionnaire, je veux insérer une urgence dans une tournée déjà planifiée afin de réagir rapidement. | S | Le décalage des interventions suivantes est proposé au gestionnaire, puis validé avant enregistrement |

### 4.6 Tableau de bord

| ID | User story | Priorité | Critères d'acceptation |
| --- | --- | --- | --- |
| US26 | En tant qu'administrateur, je veux voir le nombre d'interventions par statut et par technicien sur une période afin de suivre l'activité. | M | Période paramétrable ; totaux cohérents avec les données de démonstration |
| US27 | En tant qu'administrateur, je veux connaître le délai moyen entre la demande et la réalisation afin de mesurer la réactivité. | S | Délai en heures, par type d'intervention |
| US28 | En tant que gestionnaire, je veux voir les interventions en retard ou non planifiées depuis plus de 48 h afin de les traiter en priorité. | S | Liste triée par ancienneté ; une intervention planifiée non démarrée 15 minutes après son heure de début prévue est considérée en retard |

### 4.7 Import et export

| ID | User story | Priorité | Critères d'acceptation |
| --- | --- | --- | --- |
| US29 | En tant que gestionnaire ou administrateur, je veux exporter la liste des interventions filtrée en CSV afin de la suivre ou l'archiver dans un tableur. | S | Seules les lignes filtrées, dans l'ordre de la liste ; accents lisibles dans Excel, formules neutralisées (RG26) ; ni téléphone, ni e-mail, ni adresse précise, ni signature ; 5 000 lignes au plus ; refusé au technicien ; export journalisé (RG25) |
| US31 | En tant que gestionnaire, je veux importer une liste de clients depuis un fichier CSV afin d'éviter de ressaisir une base existante à la mise en place de Plumbly. | S | Fichier CSV UTF-8 de 1 Mo et 1 000 lignes au plus ; aperçu et correspondance des colonnes modifiable sans rien enregistrer ; lignes invalides listées avec leur numéro sans bloquer les autres (RG27) ; doublons signalés, ignorés ou mis à jour selon un choix explicite, sans rien effacer (RG28) ; rapport des créés, mis à jour, ignorés et rejetés ; une erreur de la base n'enregistre aucun client (RG29) ; refusé au technicien ; import journalisé (RG25) |
| US32 | En tant que gestionnaire ou administrateur, je veux exporter les clients en CSV afin de les relire, les sauvegarder ou les transmettre à un autre outil. | S | Une ligne par adresse active ; colonnes reconnues par l'import ; mêmes règles d'encodage, de neutralisation, de droits, de limite et de journal que US29 |

## 5. Règles de gestion

Ces règles sont appliquées côté API (couche service) et vérifiées par les tests unitaires et d'intégration. Le front-end les répète seulement pour le confort de l'utilisateur.

### 5.1 Cycle de vie d'une intervention

```mermaid
stateDiagram-v2
    [*] --> APlanifier
    APlanifier: À planifier
    Planifiee: Planifiée
    EnCours: En cours
    Terminee: Terminée
    Annulee: Annulée

    APlanifier --> Planifiee: affectée à une tournée (gestionnaire)
    Planifiee --> APlanifier: retirée de la tournée avant démarrage
    Planifiee --> EnCours: démarre (technicien affecté, le jour de la tournée)
    EnCours --> Terminee: termine (technicien affecté)
    APlanifier --> Annulee: annulation + motif (gestionnaire)
    Planifiee --> Annulee: annulation + motif
    EnCours --> Annulee: annulation + motif
    Terminee --> [*]
    Annulee --> [*]
```

*Seul le technicien affecté démarre et termine une intervention ; « Terminée » et « Annulée » sont définitives.*

| ID | Règle |
| --- | --- |
| RG01 | Une intervention est créée au statut « à planifier ». |
| RG02 | Elle passe à « planifiée » uniquement lorsqu'elle est affectée à une tournée sur un créneau. |
| RG03 | Seul le technicien affecté peut la passer à « en cours », puis à « terminée ». |
| RG04 | Une intervention « planifiée » retirée de sa tournée avant son démarrage revient au statut « à planifier ». |
| RG05 | Une intervention peut être « annulée » par un gestionnaire tant qu'elle n'est pas « terminée » ; le motif est obligatoire. |
| RG06 | Une intervention « terminée » ou « annulée » n'est plus modifiable. |
| RG07 | Chaque changement de statut est historisé dans MongoDB : date, auteur, ancien et nouveau statut. |
| RG24 | Une intervention ne peut être démarrée que le jour de sa tournée, à l'heure de La Réunion. |
| RG30 | La signature du client s'enregistre uniquement lors du passage de « en cours » à « terminée », par le technicien affecté (RG03), dans la même transaction. Terminer sans signature reste possible (client absent ou refus). |
| RG31 | Une signature exige un compte rendu (1 à 2 000 caractères) et le nom du signataire (1 à 100 caractères). |
| RG32 | Une intervention a au plus une signature. Une signature enregistrée n'est jamais modifiée ni remplacée. |
| RG33 | Le compte rendu d'une intervention signée n'est plus modifiable (limite l'exception de l'US18). |
| RG34 | La signature est horodatée par le serveur et accompagnée d'une empreinte SHA-256 du contenu signé (intervention, compte rendu, signataire, date, auteur, image). L'empreinte est recalculée à chaque lecture ; un écart est signalé. |
| RG35 | L'image est un PNG d'au plus 48 Ko, de 100 à 1 200 px de large et de 50 à 600 px de haut. Seuls l'administrateur, le gestionnaire et le technicien affecté la consultent. |

### 5.2 Planification

| ID | Règle |
| --- | --- |
| RG08 | Un technicien actif et non archivé a au plus une tournée par jour. |
| RG09 | Deux interventions planifiées pour un même technicien ne doivent pas se chevaucher : pour toute intervention existante A, une nouvelle intervention B est refusée si B.debut < A.fin et B.fin > A.debut. |
| RG10 | On ne peut pas planifier un technicien sur une période d'indisponibilité. |
| RG11 | Les créneaux sont compris entre 7 h 00 et 19 h 00, du lundi au samedi, à l'heure de La Réunion (fuseau `Indian/Reunion`, UTC+4, sans heure d'été). La gestion des jours fériés est une évolution. |
| RG12 | Une tournée ne peut pas être créée pour une date passée. |
| RG13 | L'ordre des interventions dans une tournée est un entier unique par tournée, à partir de 1. |
| RG14 | Le réordonnancement des interventions est réalisé dans une transaction afin de ne jamais laisser deux interventions avec le même ordre. |
| RG15 | Une intervention « en cours » ne peut plus être déplacée ou réordonnée. |
| RG16 | Une intervention « terminée » ne peut pas être réordonnée. |

### 5.3 Urgences et retards

| ID | Règle |
| --- | --- |
| RG17 | Une intervention a un niveau d'urgence : normale, prioritaire ou urgente. |
| RG18 | Les interventions urgentes apparaissent en tête des listes « à planifier ». |
| RG19 | Une intervention urgente non planifiée depuis plus de 4 h est signalée sur le tableau de bord. |
| RG20 | Une intervention planifiée non démarrée 15 minutes après son heure de début prévue est considérée en retard. |

### 5.4 Clients et données

| ID | Règle |
| --- | --- |
| RG21 | Un client a au moins une adresse d'intervention. |
| RG22 | Un client ou un technicien lié à des interventions n'est jamais supprimé : il est archivé. |
| RG23 | L'e-mail d'un compte utilisateur est unique. |

### 5.5 Import et export

| ID | Règle |
| --- | --- |
| RG25 | L'import et l'export CSV sont réservés aux administrateurs et aux gestionnaires. Chaque import et chaque export réussi est journalisé dans MongoDB avec l'auteur, la ressource, les compteurs et le nom des filtres utilisés, jamais leurs valeurs ni une donnée de client. |
| RG26 | Un export est encodé en UTF-8 avec BOM, séparé par des points-virgules, avec des fins de ligne CRLF et des guillemets selon la RFC 4180. Toute cellule de texte qui commence par `=`, `+`, `-`, `@`, une tabulation ou un retour chariot est précédée d'une apostrophe. Un export est limité à 5 000 lignes. |
| RG27 | Un fichier importé est un CSV UTF-8 de 1 Mo et 1 000 lignes de données au plus, avec une ligne d'en-têtes. Chaque ligne est validée avec les règles de la création d'un client (US06, RG21). Une ligne invalide est rejetée sans bloquer les autres. |
| RG28 | Une ligne est un doublon si son téléphone (normalisé) ou son e-mail (sans tenir compte de la casse) est celui d'un client existant ou d'une ligne précédente du fichier. Un doublon n'est jamais créé. Selon le choix explicite de l'utilisateur, il est ignoré (par défaut) ou met à jour le client existant ; une mise à jour n'efface aucune valeur et ne touche jamais un client archivé. |
| RG29 | Les lignes valides d'un import sont enregistrées dans une seule transaction : en cas d'erreur, aucune n'est gardée. Deux imports ne s'exécutent jamais en même temps. |

### 5.6 Droits par rôle

| Action | Administrateur | Gestionnaire | Technicien |
| --- | --- | --- | --- |
| Gérer les comptes utilisateurs | Oui | Non | Non |
| Gérer clients et techniciens | Oui | Oui | Non |
| Créer et modifier des interventions | Oui | Oui | Non |
| Planifier les tournées | Oui | Oui | Non |
| Voir le planning de tous | Oui | Oui | Non |
| Voir sa propre tournée | — | — | Oui |
| Changer le statut de ses interventions | Non | Non | Oui |
| Faire signer le client à la clôture | Non | Non | Oui |
| Consulter la signature d'une intervention | Oui | Oui | Les siennes |
| Consulter le tableau de bord | Oui | Oui, sans le délai de traitement (US27) | Non |
| Paramétrer les types d'intervention | Oui | Non | Non |
| Import et export de données | Oui | Oui | Non |
| Suivre et revoir le guide de première connexion | Oui | Oui | Oui |
| Pré-remplir une intervention avec l'assistant de saisie | Oui | Oui | Non |

### 5.7 Guide de première connexion

| ID | Règle |
| --- | --- |
| RG36 | Le guide se lance automatiquement sur la page d'accueil du rôle (`/planning` ou `/ma-tournee`), une fois le mot de passe provisoire changé, si la version vue par l'utilisateur est absente ou inférieure à la version courante du guide. |
| RG37 | « Terminer » et « Passer le guide » enregistrent la version courante. Fermer la bulle (croix, `Échap`) n'enregistre rien : le guide revient au prochain chargement de l'application. La version enregistrée ne diminue jamais. « Revoir le guide » le relance à la demande, sans condition et sans rien enregistrer d'autre. |

### 5.8 Assistant de saisie

| ID | Règle |
| --- | --- |
| RG38 | Avant l'envoi au modèle, le texte de la demande est minimisé : le nom, le téléphone, l'e-mail et les adresses connus du client choisi sont remplacés par `[CLIENT]`, `[TEL]`, `[EMAIL]` et `[ADRESSE]`, puis tout motif reconnaissable de téléphone, d'e-mail ou d'adresse. L'identifiant du client n'est jamais transmis. |
| RG39 | Une suggestion n'est proposée que si le type existe, si l'urgence vaut `NORMALE`, `PRIORITAIRE` ou `URGENTE`, si la durée est un entier de 15 à 480 minutes et si la description fait de 1 à 1 000 caractères. Un seul champ invalide fait rejeter la suggestion entière. Elle ne crée rien : l'intervention est créée par la gestionnaire (US14). |

## 6. Besoins non fonctionnels

L'application doit être sécurisée dès la conception, conforme au RGPD, accessible et utilisable sur mobile par les techniciens.

### 6.1 Sécurité

Les mesures suivent l'[OWASP Top 10 2025](https://owasp.org/www-project-top-ten/) et les recommandations de l'ANSSI.

| Risque | Mesure prévue |
| --- | --- |
| Contrôle d'accès défaillant | Garde global `AuthentificationGuard` : jeton JWT vérifié sur toutes les routes, sauf celles marquées `@Public()` ; puis `RolesGuard` et `@Roles` sur chaque route (une route sans `@Roles` reste fermée) ; le service vérifie en plus le droit sur la ressource (un technicien n'accède qu'à ses propres interventions) |
| Stockage des mots de passe | Hachage avec argon2 ; jamais de mot de passe en clair ni dans les logs |
| Politique de mot de passe | 12 caractères minimum, majuscule, minuscule, chiffre et caractère spécial |
| Force brute | 5 échecs de connexion au plus par 15 minutes (`@nestjs/throttler`) ; les connexions réussies ne sont pas comptées (#83) |
| Injection SQL | Requêtes Prisma paramétrées ; requêtes SQL manuelles avec `$queryRaw` et paramètres liés, jamais de concaténation |
| Entrées invalides | Validation de tous les corps et paramètres de requête par des fonctions écrites à la main (`backend/src/commun/validation.ts` et fichiers `*.validation.ts`) ; tout champ inconnu, y compris dans un objet imbriqué (adresse, signature), est refusé en 400 |
| XSS | Pas de `dangerouslySetInnerHTML` ; React échappe l'affichage ; en-têtes de sécurité avec Helmet |
| CSRF et vol de session | Access token JWT de 15 minutes ; refresh token de 7 jours en cookie `httpOnly`, `Secure`, `SameSite=Strict` |
| Révocation de session | Refresh token révocable en base ; déconnexion, changement de mot de passe ou désactivation de compte invalident le refresh token |
| Configuration | CORS non activé : le front et l'API partagent la même origine (le serveur de Vite relaie `/api`), et le navigateur refuse les appels venus d'un autre site ; secrets dans des variables d'environnement, jamais dans le dépôt |
| Fichier déguisé en image | Signature acceptée seulement en PNG : préfixe `data:image/png;base64,`, en-tête PNG et dimensions vérifiés côté serveur, taille plafonnée (RG35) ; renvoyée en data URL affichée par `<img>`, jamais interprétée comme du HTML |
| Preuve modifiée après coup | Signature et compte rendu signé définitifs (RG32, RG33) ; déclencheur PostgreSQL qui refuse la mise à jour ; empreinte SHA-256 vérifiée à la lecture (RG34) |
| Injection de formule CSV | Dans un export, toute cellule de texte qui commence par `=`, `+`, `-`, `@`, une tabulation ou un retour chariot est précédée d'une apostrophe : le tableur l'affiche comme du texte et n'exécute rien (RG26, OWASP « CSV Injection ») |
| Dépendances vulnérables | `npm audit` lancé avant la livraison : résultats et traitement dans la veille du dossier de projet. Pas de Dependabot : l'intégration continue relève du CCP 3 |
| Traçabilité | Connexions, gestion des comptes, changements de statut, imports, exports et accès refusés (403) journalisés dans MongoDB ; e-mail masqué ; journaux d'accès supprimés après 6 mois (index TTL) |

### 6.2 RGPD

- **Responsable de traitement** : l'entreprise de plomberie fictive utilisée pour la démonstration.
- **Données personnelles traitées** : nom, téléphone, e-mail et adresse des clients ; identité et planning des techniciens.
- **Minimisation** : seules les données nécessaires à l'intervention sont collectées.
- **Durée de conservation** : 3 ans après la dernière intervention, proposés à l'entreprise ; l'anonymisation automatique à l'échéance n'est pas développée dans cette version (évolution). Les journaux d'accès (connexions, accès refusés) et les analyses de l'assistant sont supprimés automatiquement après 6 mois.
- **Droits des personnes** : droit d'accès par l'export CSV des clients (US32) ; un client archivé disparaît des listes. L'anonymisation d'un client sur demande (droit à l'effacement) est une évolution : la base l'a prévue, puisque la suppression d'une signature reste permise (ADR 0013).
- **Registre des traitements et mentions légales** : le registre est à tenir par l'entreprise avant une mise en production. La page publique « Mentions légales et confidentialité » (`/confidentialite`, US35) informe les personnes : responsable, données et finalités, durées, destinataires (Anthropic si l'assistant est activé, Google Fonts pour les polices), cookie de session et droits.
- **Données de test** : uniquement des données fictives (seed), jamais de vraies données clients.
- **Signature du client (US33)** : image de la signature et nom du signataire, avec l'horodatage et le technicien. Finalité : prouver la réalisation de l'intervention ; base légale : exécution du contrat de prestation. Le client est informé par la mention affichée au-dessus de la zone de signature. Seule l'image finale est gardée (pas la pression ni la vitesse du tracé) : ce n'est pas une donnée biométrique. Pas de géolocalisation. Conservation et anonymisation alignées sur celles du client ; l'anonymisation supprime l'image et le nom du signataire.
- **Assistant de saisie (US30, ADR 0012)** : le texte d'une demande est envoyé au fournisseur du modèle (Anthropic), sous-traitant au sens du RGPD, après minimisation (RG38). Finalité : pré-remplir la fiche d'intervention ; le texte n'est ni enregistré dans Plumbly ni journalisé ; le journal ne garde que l'auteur, la date et le résultat de l'analyse, supprimés automatiquement après 6 mois. Désactivé par défaut (`IA_ACTIVEE`). Fournisseur à inscrire au registre des traitements et aux mentions légales ; lieu de traitement et conservation chez le fournisseur à vérifier avant une mise en production.

### 6.3 Accessibilité et ergonomie

- Application des critères applicables du [RGAA 4.1.2](https://accessibilite.numerique.gouv.fr/) (WCAG 2.1 niveau AA) : contrastes, navigation au clavier, libellés de formulaires, textes alternatifs.
- Zones tactiles d'au moins 44 × 44 px sur la vue technicien.
- Messages d'erreur clairs, indiquant comment corriger.

### 6.4 Performance et disponibilité

- Temps de réponse de l'API inférieur à 500 ms pour 95 % des requêtes courantes, mesuré en local avec Docker sur le jeu de données de démonstration.
- Premier affichage de la tournée du jour en moins de 2 s sur une connexion 4G : objectif non mesuré sur cet écran ; la page de connexion s'affiche en 1,1 s (LCP) sur une 4G lente simulée ([eco-conception.md](eco-conception.md)).
- Listes paginées (20 éléments par page par défaut).

### 6.5 Compatibilité

- Navigateurs : deux dernières versions de Chrome, Firefox, Edge et Safari.
- Responsive : mobile (≥ 360 px), tablette et ordinateur ; la vue technicien est pensée mobile d'abord.
- Langue : interface en français.

### 6.6 Maintenabilité

- Code en TypeScript strict, côté front et back.
- ESLint et Prettier lancés avant chaque pull request.
- Conventions de commit ([Conventional Commits](https://www.conventionalcommits.org/fr/)) et relecture obligatoire des pull requests.
- Documentation de l'API avec Swagger (OpenAPI) ; les corps de requête y sont décrits à la main (ADR 0017).

## 7. Maquettage et ergonomie

Les maquettes sont réalisées dans **Google Stitch**, en trois étapes : zoning, wireframes, puis maquettes haute fidélité. Arnaud a conçu le zoning, les wireframes, la charte et la plupart des écrans (#5, #6) ; Loïc, les écrans de connexion et d'interventions (#26). Les références (exports Stitch, captures, logo, système de design) sont versionnées dans [docs/design](design/README.md) (#78). Ce sont des références visuelles : chaque écran est refait avec les composants et les jetons Tailwind du projet.

### 7.1 Liste des écrans

| Écran | Route | Rôles | Support prioritaire | User stories |
| --- | --- | --- | --- | --- |
| Page vitrine | `/` | Visiteur | Mobile et ordinateur | US35 |
| Mentions légales et confidentialité | `/confidentialite` | Visiteur | Mobile et ordinateur | US35 |
| Connexion, mot de passe oublié, réinitialisation | `/connexion`, `/mot-de-passe-oublie`, `/reinitialiser-mot-de-passe` | Tous | Mobile et ordinateur | US01, US04 |
| Changement du mot de passe provisoire | `/mot-de-passe` | Tous | Mobile et ordinateur | US03 |
| Tableau de bord | `/tableau-de-bord` | Administrateur, gestionnaire | Ordinateur | US26 à US28 |
| Planning jour / semaine | `/planning` | Administrateur, gestionnaire | Ordinateur | US20 à US23, US25 |
| Liste, création et fiche intervention | `/interventions`, `/interventions/nouvelle`, `/interventions/:id` | Administrateur, gestionnaire | Ordinateur | US14 à US16, US19, US29, US30 |
| Liste et fiche client, import CSV | `/clients`, `/clients/:id` | Administrateur, gestionnaire | Ordinateur | US06 à US10, US31, US32 |
| Liste et fiche technicien | `/techniciens`, `/techniciens/:id` | Administrateur, gestionnaire | Ordinateur | US11 à US13 |
| Ma tournée du jour, avec démarrage, clôture, compte rendu et signature du client | `/ma-tournee` | Technicien (le client signe) | Mobile | US17, US18, US24, US33 |
| Gestion des comptes | `/comptes` | Administrateur | Ordinateur | US03 |
| Types d'intervention | `/types-intervention` | Administrateur | Ordinateur | US14 |
| Mon compte | `/mon-compte` | Tous | Mobile et ordinateur | US05, US34 |

### 7.2 Charte graphique

La charte validée fait foi sur l'export Stitch ([docs/design/README.md](design/README.md)). Ses jetons sont déclarés dans le bloc `@theme` de `frontend/src/index.css`.

- **Couleurs** : sarcelle `#0F766E` (couleur principale), sarcelle profonde `#0B4F4A`, orange chantier `#AF4C00` (urgences et accents), anthracite `#27313F` (texte). Chaque texte a un contraste d'au moins 4,5:1 sur son fond, vérifié par des tests (`contrastesCharte.test.ts`).
- **Typographie** : Plus Jakarta Sans pour les titres, Inter pour le texte.
- **Logo** : repris tel quel depuis `docs/design/assets/`.
- **Composants** : boutons, champs, fenêtres, pagination et zones d'annonce, définis une fois dans `frontend/src/commun/`.

### 7.3 Principes d'ergonomie

- Mobile d'abord pour la vue technicien : grandes zones tactiles, informations essentielles en haut.
- Statut et urgence toujours visibles par une couleur **et** un libellé (accessibilité).
- Trois clics maximum pour accéder à une information clé.
- Confirmation avant toute action destructrice (annulation, archivage).

## 8. Architecture technique

Plumbly est une application web en trois tiers :
- un front-end React (SPA) ;
- une API REST NestJS organisée en couches ;
- une base PostgreSQL pour les données métier et une base MongoDB pour le journal des actions.

Le tout est conteneurisé avec Docker. Chaque choix est justifié dans un ADR (Architecture Decision Record), dans [docs/adr](adr/README.md).

```mermaid
flowchart TB
    G["Gestionnaire, admin<br/><small>navigateur sur ordinateur</small>"]
    T["Technicien<br/><small>navigateur sur smartphone</small>"]

    subgraph DC["Docker Compose"]
        F["Front-end React (SPA)<br/><small>Vite, Tailwind, React Router, client HTTP maison</small>"]
        subgraph API["API NestJS, architecture en couches"]
            GA["Gardes : jeton JWT (global), puis rôles"]
            C["Contrôleurs et fonctions de validation"]
            S["Services : règles de gestion (statuts, planning, droits sur la ressource)"]
            R["Repositories : seul accès à PostgreSQL"]
            J["Journal des actions"]
            GA --> C --> S --> R
            S --> J
        end
        PG[("PostgreSQL<br/><small>données métier relationnelles</small>")]
        MG[("MongoDB<br/><small>journal des actions</small>")]
    end

    G --> F
    T --> F
    F -- "REST JSON /api/v1, jeton JWT" --> GA
    R -- "Prisma et SQL manuel" --> PG
    J -- "driver MongoDB" --> MG
```

Le front-end ne contient aucune logique d'autorisation sensible : les droits sont contrôlés côté API. Les services ne manipulent ni Prisma, ni SQL, ni le driver MongoDB : ils passent par un repository ou par `JournalDesActions`.

### 8.1 Stack

| Couche | Technologie | Justification |
| --- | --- | --- |
| Front-end | React 19 + TypeScript, Vite 8 | Écosystème riche, composants réutilisables, build rapide (ADR 0004) |
| Style | Tailwind CSS 4 | Jetons de la charte déclarés dans `frontend/src/index.css`, responsive simple (ADR 0018) |
| Routes et données front | React Router ; client HTTP maison (`frontend/src/api/`) et hook `useChargement` | Jeton en mémoire, renouvellement de session et erreurs traités au même endroit, sans dépendance (ADR 0018) |
| Formulaires | Composants React contrôlés, validation de confort écrite à la main | La validation qui fait foi est celle de l'API (ADR 0017, ADR 0018) |
| Back-end | NestJS 12 (Node.js 24, TypeScript 6) | Architecture modulaire en couches, injection de dépendances, guards (ADR 0003) |
| Validation des entrées | Fonctions écrites à la main (`commun/validation.ts`, `*.validation.ts`) | Tout champ inconnu refusé, messages en français, aucune dépendance (ADR 0017) |
| ORM | Prisma 7 | Schéma déclaratif, migrations versionnées, client typé (ADR 0005) |
| SQL manuel | `$queryRaw` de Prisma, en gabarit paramétré | Reporting, verrous `FOR UPDATE`, jointures et agrégations maîtrisées |
| Base relationnelle | PostgreSQL 17 | Fiable, transactions, contraintes d'intégrité, open source |
| Base NoSQL | MongoDB 8 | Journal des actions : documents de structure variable, ajoutés sans jamais être modifiés (ADR 0006) |
| Authentification | `@nestjs/jwt` (HS256) et garde maison, argon2id | Jeton court en mémoire, cookie `httpOnly` de rafraîchissement, hachage recommandé par l'OWASP (ADR 0007) |
| E-mails | nodemailer ; Mailpit en développement | Lien de réinitialisation du mot de passe (US04, ADR 0016) |
| Documentation API | Swagger (OpenAPI) sur `/api/docs` | Routes déduites des décorateurs, corps décrits à la main (`@ApiBody`) |
| Tests | Vitest, React Testing Library, MSW, Supertest, Testcontainers | Un seul outil de test dans le monorepo (ADR 0011) |
| Conteneurs | Docker, Docker Compose | Environnement identique sur les postes du binôme, lancé en une commande (ADR 0009) |

### 8.2 Architecture en couches de l'API

Chaque module métier NestJS (`authentification`, `utilisateurs`, `clients`, `techniciens`, `interventions`, `types-intervention`, `tournees`, `reporting`, `guide`, `assistant`, `journal`) suit la même organisation :

1. **Contrôleur** (`*.controller.ts`) : reçoit la requête HTTP, déclare les rôles autorisés (`@Roles`), renvoie la réponse.
2. **Validation** (`*.validation.ts`) : lit le corps et les paramètres, refuse tout champ inconnu ou invalide en 400.
3. **Service** (`*.service.ts`) : porte les règles de gestion (section 5) et le droit sur la ressource ; ne connaît ni HTTP ni SQL.
4. **Repository** (`*.repository.ts`) : accède à PostgreSQL via Prisma ou SQL manuel ; seul point de contact avec la base.
5. **Présentation** (`*.presentation.ts`) : met en forme le JSON renvoyé, séparé des lignes de la base.

Le journal des actions est injecté dans les services sous la forme de la classe abstraite `JournalDesActions` ; seule son implémentation parle à MongoDB. Cette séparation permet de tester chaque couche isolément et de changer la source de données sans toucher au métier.

### 8.3 API REST

- Préfixe `/api/v1`, ressources au pluriel : `/clients`, `/technicians`, `/interventions`, `/tours`, `/dashboard`…
- Verbes HTTP standard et codes de retour cohérents (200, 201, 204, 400, 401, 403, 404, 409 pour un conflit de planning, 429 pour trop de tentatives).
- Format d'erreur unique : `{ statusCode, message, error }`.
- Pagination : `?page=1&limit=20`, réponse `{ data, meta }`, filtres en paramètres de requête.
- Contrat détaillé (routes, données envoyées, codes de retour, droits par rôle) dans `docs/api.md`, défini avant le développement (card #32), tenu à jour avec le code et publié avec Swagger sur `/api/docs`.

### 8.4 Données SQL et NoSQL

- **PostgreSQL** stocke les données métier structurées et liées : utilisateurs, jetons, clients, adresses, techniciens, compétences, indisponibilités, interventions, signatures, tournées.
- **MongoDB** stocke le journal des actions : qui a fait quoi, quand, et sur quelle entité. Ces documents sont nombreux, s'ajoutent sans jamais être modifiés et ont une structure variable selon l'action.

Chaque base est utilisée pour ce qu'elle fait le mieux (voir [ADR 0005](adr/0005-postgresql-prisma-et-sql-manuel.md) et [ADR 0006](adr/0006-mongodb-pour-le-journal-des-actions.md)). Ce choix couvre la compétence « Développer des composants d'accès aux données SQL et NoSQL » du CCP 2.

## 9. Modèle de données

Le modèle relationnel comporte 13 tables PostgreSQL, complétées par une collection MongoDB pour le journal des actions. Le détail (règles de gestion des données, dictionnaire, MCD, MLD, contraintes et index) est dans [modele-donnees.md](modele-donnees.md) ; cette section en donne la synthèse.

### 9.1 Entités principales

| Entité | Attributs principaux | Relations |
| --- | --- | --- |
| Utilisateur | id, e-mail (unique), mot de passe haché, nom, prénom, rôle, actif, mot de passe à changer, dernière connexion, version du guide vue, créé le | 0 ou 1 technicien ; 0 à n jetons |
| Jeton de rafraîchissement | id, empreinte du jeton, expire le, révoqué le | 1 utilisateur |
| Jeton de réinitialisation | id, empreinte du jeton, expire le, utilisé le | 1 utilisateur |
| Technicien | id, téléphone, couleur planning, archivé, archivé le | 1 utilisateur ; 0 à n indisponibilités ; 0 à n tournées ; 0 à n compétences |
| Compétence | id, libellé (liste de référence remplie par la migration) | 0 à n techniciens, par la table de jointure `technicien_competence` |
| Indisponibilité | id, début, fin, motif | 1 technicien |
| Client | id, type (particulier / professionnel), nom, prénom, raison sociale, téléphone, e-mail, archivé, archivé le | 1 à n adresses |
| Adresse | id, rue, complément, code postal, ville, informations d'accès (code, étage), archivée, archivée le | 1 client ; 0 à n interventions |
| Intervention | id, description, urgence, statut, durée estimée (minutes), début prévu, fin prévue (colonne calculée), ordre dans la tournée, compte rendu, motif d'annulation, démarrée le, terminée le, annulée le, créée le | 1 adresse (et donc 1 client) ; 1 type ; 0 ou 1 tournée ; 1 créateur |
| Signature d'intervention | intervention (clé), image PNG, nom du signataire, signée le, empreinte SHA-256 | 1 intervention ; 1 auteur (le technicien) |
| Tournée | id, date, créée le | 1 technicien ; 1 créateur ; 0 à n interventions ; unique par (technicien, date) |
| Type d'intervention | id, libellé, durée par défaut modifiable | 0 à n interventions |
| Journal des actions (MongoDB) | date, action, auteur, entité concernée, valeurs avant / après | Référence les identifiants PostgreSQL, sans jointure |

### 9.2 Contraintes d'intégrité

- Clés étrangères avec suppression restreinte : on archive au lieu de supprimer (RG22).
- Contrainte d'unicité sur (technicien, date) pour les tournées (RG08) et sur (tournée, ordre) pour les interventions (RG13).
- Statut, urgence, rôle et type de client stockés sous forme d'énumérations PostgreSQL.
- Contraintes `CHECK`, unicité différée du rang dans la tournée, colonne générée `fin_prevue` et déclencheur de la signature, écrits en SQL dans les migrations.
- Index sur les colonnes filtrées souvent : statut, date de tournée, nom du client, ville.

### 9.3 Requêtes SQL écrites à la main

Les requêtes de reporting sont écrites en SQL brut dans `backend/src/reporting/reporting.repository.ts` :

- nombre d'interventions par technicien et par statut sur une période (`GROUP BY`, agrégation) ;
- tournée détaillée d'un technicien avec client et adresse (jointures) ;
- délai moyen entre la demande et la fin d'intervention, par type (calcul sur dates, `GROUP BY ROLLUP`) ;
- interventions sans tournée et alertes du tableau de bord (filtres sur intervalles).

Les transactions de planning posent des verrous `SELECT … FOR UPDATE` paramétrés, toujours dans l'ordre technicien, tournée, intervention (`backend/src/tournees/operations-verrouillees.ts`). Le réordonnancement s'appuie sur l'unicité différée du rang (RG13, RG14).

Le jeu de données fictif (seed, `backend/prisma/seed.ts`) sert à la démonstration : 7 comptes, dont 4 techniciens, 5 clients et 6 adresses à La Réunion, 6 types d'intervention, 4 tournées et 13 interventions dans tous les statuts. Les mesures de performance utilisent un volume plus grand, généré pour l'occasion (70 000 interventions, [eco-conception.md](eco-conception.md)).

## 10. Stratégie de tests

Les scénarios de tests d'intégration sont rédigés dès la semaine 1 à partir des user stories Must. Leur implémentation débute dès que les contrats d'API et le socle technique sont disponibles, puis les tests sont maintenus au fil du développement. Une pull request n'est fusionnée que si tous les tests passent en local.

Les tests unitaires répondent aux attendus du CCP 1 (composants métier testés). Les tests d'intégration sont conservés comme outil de qualité. En revanche, le plan de tests formel, la recette et les tests end-to-end relèvent du CCP 3 et sont hors périmètre.

### 10.1 Niveaux de tests

| Niveau | Ce qui est testé | Outils | Objectif |
| --- | --- | --- | --- |
| Unitaire back | Services et règles de gestion (statuts, conflits de planning, droits) | Vitest, `@nestjs/testing`, mocks des repositories | 80 % de couverture sur les services ; 97,4 % des lignes mesurées le 3 décembre 2026 |
| Unitaire front | Composants, formulaires, hooks | Vitest, React Testing Library | Composants critiques couverts |
| Intégration back | Routes de l'API de bout en bout, avec de vraies bases | Vitest, Supertest, Testcontainers (PostgreSQL et MongoDB) | Chaque user story Must couverte |
| Intégration front | Écrans branchés sur une API simulée | Vitest, React Testing Library, MSW | Parcours principaux |
| Sécurité | Accès refusés, injections, entrées invalides, champs inconnus sur chaque route (TS-xx) | `backend/test/securite.e2e-spec.ts`, `npm audit` | Mesures de la section 6.1 prouvées par des tests nommés TS-xx (#48) |

### 10.2 Cas de test d'intégration

Le nom de chaque test commence par l'identifiant qu'il prouve. Les résultats ci-dessous sont ceux obtenus par `npm run test:e2e`.

| ID | Scénario | Résultat obtenu |
| --- | --- | --- |
| TI01 | Connexion avec un mot de passe faux, un e-mail inconnu ou un compte désactivé | 401, même message générique dans les trois cas |
| TI02 | Un technicien appelle GET /clients | 403 |
| TI03 | Création d'une intervention valide | 201, statut « à planifier », durée du type, client déduit de l'adresse |
| TI04 | Affectation sur un créneau déjà occupé | 409, rien n'est modifié |
| TI05 | Affectation pendant une indisponibilité | 409 |
| TI06 | Passage de « à planifier » directement à « terminée » | 400, rien n'est modifié |
| TI07 | Un technicien termine l'intervention d'un collègue | 403, rien n'est modifié en base |
| TI08 | Annulation sans motif, avec un motif vide ou trop long | 400, rien n'est modifié |
| TI09 | Tableau de bord sur une période | 200, totaux cohérents avec le seed |
| TI10 | Recherche client avec `' OR 1=1 --` | 200, aucun résultat inattendu |
| TI11 | Un technicien consulte la tournée d'un collègue | 403 (route réservée à l'administrateur et au gestionnaire) |
| TI12 | Création d'une tournée pour une date passée | 400 |
| TI13 | Création d'une deuxième tournée pour le même technicien et la même date | 409 |
| TI14 | Réordonnancement qui cite deux fois la même intervention | 400, rien n'est modifié |
| TI15 | Version du guide lue par un compte neuf | 200, version nulle |
| TI16 | Enregistrement de la version du guide | 204, version relue |
| TI17 | Enregistrement d'une version plus petite | 204, la plus grande version est gardée |
| TI18 | Version du guide invalide | 400, rien n'est écrit |
| TI19 | Routes du guide sans jeton | 401, rien n'est écrit |
| TI20 | Un technicien enregistre sa version du guide | La version de la gestionnaire ne change pas |
| TI21 | Routes du guide avec chacun des trois rôles | 200 et 204 |
| TI22 à TI29 | Assistant de saisie : suggestion validée, refus au technicien, minimisation, client inexistant, proposition invalide, texte trop long, limite de 10 analyses par minute, IA désactivée | 200, 403, 404, 400 ou 429 selon le cas ; rien n'est créé |

### 10.3 Organisation

Bases de test PostgreSQL et MongoDB créées à la volée par Testcontainers, migrations Prisma appliquées, puis données créées par chaque fichier de test.

Commandes : `npm run test` (unitaires) et `npm run test:e2e` (intégration de l'API) à la racine ; `npm run test:cov` (couverture) dans `backend/` ou `frontend/`.

Les tests sont lancés en local avant chaque pull request.

## 11. Environnement de développement et gestion du code

L'application tourne en local avec Docker Compose sur le poste de chaque membre du binôme ; la démonstration se fait sur cet environnement. Le déploiement en production et l'intégration continue (CI/CD) relèvent du CCP 3 et sont hors périmètre.

### 11.1 Environnement de développement

| Élément | Contenu | Lancement |
| --- | --- | --- |
| Services Docker | Front-end, API, PostgreSQL et MongoDB | `docker compose up` |
| Données | Migrations Prisma et jeu de données fictif (seed) | `npx prisma migrate dev`, `npx prisma db seed` |
| Tests | Bases éphémères créées par Testcontainers | `npm run test`, `npm run test:e2e` |
| Qualité | ESLint, Prettier, vérification des types TypeScript | `npm run lint`, `npm run format:check` ; `npm run build` dans `backend/` et `frontend/` |
| Sauvegarde | Copie des bases PostgreSQL et MongoDB, restauration après incident (#118) | `npm run base:sauvegarder`, `npm run base:restaurer` |

### 11.2 Gestion du code

- Branche `develop` par défaut : toutes les branches partent de `develop` et y sont fusionnées par pull request.
- Une seule fusion finale de `develop` vers `main`, à la fin du projet.
- Une branche par issue, créée depuis le GitHub Project.
- Avant chaque pull request : lint et tests en local ; relecture par l'autre membre du binôme.
- Messages de commit en français, au format [Conventional Commits](https://www.conventionalcommits.org/fr/), avec le numéro de l'issue.

### 11.3 Documentation technique

- `README.md` : présentation, installation, variables d'environnement, commandes.
- `.env.example` : liste de toutes les variables sans leurs valeurs secrètes.
- Documentation Swagger de l'API accessible sur `/api/docs` en développement.

## 12. Gestion de projet

Le projet suit une méthode agile inspirée de Kanban, sur deux semaines : une semaine de conception, une semaine de développement du MVP. Le projet s'est déroulé du 23 novembre au 4 décembre 2026. Les tâches (26 au départ, 50 issues à la fin, dont 2 abandonnées) sont suivies dans le [GitHub Project du dépôt](https://github.com/users/Falkor555/projects/6).

### 12.1 Organisation

- Kanban : Backlog → To do → In progress → In review → Done.
- Une card = une issue = une branche = une pull request ; `Closes #n` dans la pull request ferme l'issue.
- Point quotidien de 10 minutes : ce qui est fait, ce qui est prévu, ce qui bloque.
- Relecture croisée : chaque pull request est relue par l'autre membre du binôme.
- Outils : GitHub (code, issues, Project, pull requests), Google Stitch (maquettes), Discord (communication).

### 12.2 Planning

| Période | Jalon | Contenu |
| --- | --- | --- |
| Semaine 1, J1–J2 | Besoins définis | Cahier des charges, personas, user stories, MCD / MLD, UML |
| Semaine 1, J2–J4 | Maquettes validées | Zoning, wireframes, maquettes haute fidélité |
| Semaine 1, J3–J5 | Socle technique prêt | Docker, NestJS + Prisma, React + Vite + Tailwind, outils de test, tests d'intégration écrits |
| Semaine 1, J5 | Contrat d'API validé | Routes, données envoyées, codes de retour et droits par rôle dans `docs/api.md` ; Swagger configuré |
| Semaine 2, J6–J9 | MVP développé | Authentification, clients, techniciens, interventions, tournées, planning, requêtes SQL, journal des actions |
| Semaine 2, J10 | MVP terminé | Corrections, finalisation, README, préparation de la démo et du dossier |

### 12.3 Répartition

La répartition suit les cards du GitHub Project. En semaine 2, chaque membre développe ses fonctionnalités de bout en bout : API NestJS, accès aux données et écrans React.

| Domaine | Loïc BOTSY | Arnaud BIDEL |
| --- | --- | --- |
| Analyse des besoins | Cahier des charges (#1), personas et user stories (#2) | — |
| Conception | Diagrammes UML (#3) ; MCD / MLD : utilisateurs, interventions (#4) | MCD / MLD : clients, techniciens, tournées (#4) |
| Maquettage | Maquettes des écrans connexion et interventions (#26) | Zoning et wireframes (#5), maquettes et charte graphique (#6) |
| Socle technique | React, Vite et Tailwind (#9) | Monorepo et docker-compose (#7), NestJS et Prisma (#8), environnement de test (#11) |
| Contrat d'API (semaine 1) | Routes de l'authentification, des utilisateurs et des interventions (#32) | Routes des clients, des techniciens, des tournées et du tableau de bord (#32) |
| Tests (semaine 1) | Tests d'intégration de l'API (#12) | — |
| Back-end (semaine 2) | Authentification et rôles (#13), CRUD interventions et statuts (#17), journal des actions MongoDB (#27) | CRUD clients et techniciens (#15), planification des tournées (#19) |
| Front-end (semaine 2) | Connexion et routes protégées (#14), écrans des interventions (#18) | Écrans clients et techniciens (#16), vue planning (#20) |
| En commun | Requêtes SQL manuelles (#21), tests unitaires (#22), corrections et finalisation (#23), README, démo et dossier (#24) | Idem |

| Période | Loïc BOTSY | Arnaud BIDEL |
| --- | --- | --- |
| Semaine 1, J1–J2 | Cahier des charges (#1), user stories (#2), UML (#3), MCD / MLD (#4) | MCD / MLD (#4), zoning et wireframes (#5) |
| Semaine 1, J3–J4 | Maquettes de ses écrans (#26), init front (#9) | Maquettes et charte (#6), Docker (#7), NestJS et Prisma (#8) |
| Semaine 1, J4–J5 | Tests d'intégration de l'API (#12) | Environnement de test (#11) |
| Semaine 1, J5 | Contrat d'API : ses routes (#32) | Contrat d'API : ses routes, configuration de Swagger (#32) |
| Semaine 2, J6–J7 | Authentification : API (#13) et écrans (#14) | Clients et techniciens : API (#15) et écrans (#16) |
| Semaine 2, J8–J9 | Interventions : API (#17) et écrans (#18), journal MongoDB (#27) | Tournées et planning : API (#19) et écrans (#20) |
| Semaine 2, J9 | Requêtes SQL de son domaine (#21) | Requêtes SQL de son domaine (#21) |
| Semaine 2, J10 | Corrections, README, démo (#23, #24) | Corrections, README, démo (#23, #24) |

Points d'attention identifiés au lancement du projet :

- Le module d'authentification (#13) est utilisé par tous les autres. Ses guards seront livrés en premier, dès J6 ; d'ici là, Arnaud peut développer ses routes sans les guards.
- La planification (#19) s'appuie sur le modèle des interventions, déjà défini dans le schéma Prisma dès la semaine 1 (#8). Les deux membres doivent se mettre d'accord sur le service des interventions dès J8.

### 12.4 Livrables

- Cahier des charges (ce document)
- User stories, diagrammes UML, MCD et MLD
- Maquettes Google Stitch (`docs/design/`)
- Code source sur GitHub avec README
- Tests unitaires et d'intégration
- Application fonctionnelle en local (Docker) et démontrable
- Dossier de projet et support de présentation

### 12.5 Risques

| Risque | Conséquence | Parade |
| --- | --- | --- |
| Délai de deux semaines très court | MVP incomplet | Prioriser les Must, reporter les Should et Could |
| Planification plus complexe que prévu | Retard sur le cœur du produit | Commencer par une affectation simple sans calcul d'itinéraire |
| Dépendance entre front et back | Blocage du front | Contrat d'API défini en semaine 1 (#32, Swagger), API simulée avec MSW |
| Absence d'un membre | Retard | Relecture croisée pour que chacun connaisse tout le code |

## 13. Correspondance avec les CCP 1 et 2 du titre CDA

Plumbly est présenté pour la validation du CCP 2, et doit aussi respecter les compétences du CCP 1, sur lequel le CCP 2 s'appuie. Les 8 compétences de ces deux blocs sont couvertes par le projet. Les intitulés sont ceux du REAC du titre.

### CCP 1 : Développer une application sécurisée

| Compétence | Où elle est démontrée dans Plumbly | Sections | Cards |
| --- | --- | --- | --- |
| Installer et configurer son environnement de travail en fonction du projet | Docker Compose, Node, ESLint / Prettier, variables d'environnement, Git et GitHub, outils de test | 8.1, 11.1 | #7, #8, #9, #11 |
| Développer des interfaces utilisateur | Front React + Tailwind responsive et accessible, formulaires validés, vue mobile du technicien | 6.3, 7 | #14, #16, #18, #20 |
| Développer des composants métier | Services NestJS portant les règles de gestion : statuts, conflits de planning, droits | 5, 8.2 | #13, #15, #17, #19 |
| Contribuer à la gestion d'un projet informatique | Kanban GitHub Project, issues, branches, pull requests, relecture croisée, planning et répartition | 12 | toutes |

### CCP 2 : Concevoir et développer une application sécurisée organisée en couches

| Compétence | Où elle est démontrée dans Plumbly | Sections | Cards |
| --- | --- | --- | --- |
| Analyser les besoins et maquetter une application | Cahier des charges, personas, user stories priorisées, règles de gestion, zoning, wireframes, maquettes Google Stitch | 1 à 5, 7 | #1, #2, #5, #6, #26 |
| Définir l'architecture logicielle d'une application | Architecture trois tiers, API REST organisée en couches (contrôleur, service, repository), contrat d'API documenté avec Swagger, diagrammes UML, choix techniques justifiés | 8 | #3, #8, #32 |
| Concevoir et mettre en place une base de données relationnelle | Dictionnaire de données, MCD / MLD Merise, schéma Prisma, migrations, contraintes d'intégrité, index, jeu d'essai | 9 | #4, #8 |
| Développer des composants d'accès aux données SQL et NoSQL | Repositories Prisma, requêtes SQL écrites à la main (jointures, agrégations, transaction), requêtes paramétrées, journal des actions dans MongoDB | 8.4, 9.3 | #13, #15, #17, #19, #21, #27 |

La sécurité est présente à chaque niveau : validation des saisies et routes protégées dans l'interface, contrôle d'accès par rôle dans les composants métier, mots de passe hachés et contraintes d'intégrité en base, requêtes paramétrées contre l'injection SQL.

Le CCP 3 (plan de tests et recette, déploiement, CI/CD) n'est pas présenté : ces éléments ont été retirés du projet et du kanban. Les tests unitaires et les tests d'intégration sont conservés.

### 13.1 Ce que Loïc présente à l'oral

| CCP | Compétence | Éléments produits par Loïc |
| --- | --- | --- |
| 1 | Environnement de travail | React, Vite et Tailwind (#9), Git et branches par issue, sauvegarde et restauration des bases (#118) |
| 1 | Interfaces utilisateur | Connexion et routes protégées (#14), écrans des interventions (#18), gestion des comptes (#82), mot de passe oublié (#94) |
| 1 | Composants métier | Services d'authentification et des interventions : rôles, cycle de vie des statuts (#13, #17), avec leurs tests unitaires (#22) |
| 1 | Gestion de projet | Création et suivi du GitHub Project, issues, branches, pull requests, planning |
| 2 | Analyser les besoins et maquetter | Cahier des charges, personas et user stories (#1, #2) ; wireframes et maquettes des écrans connexion et interventions (#26) |
| 2 | Définir l'architecture | Diagrammes UML (#3) ; contrat d'API de ses routes (#32) ; modules authentification et interventions en couches (#13, #17) |
| 2 | Concevoir la base de données | MCD / MLD des utilisateurs et des interventions (#4) ; tables correspondantes dans le schéma Prisma (#13, #17) |
| 2 | Accès aux données SQL et NoSQL | Repositories des utilisateurs et des interventions, requêtes SQL de reporting et transaction (#17, #21), journal des actions dans MongoDB (#27) |

## 14. Décisions retenues et glossaire

### 14.1 Décisions retenues

- [x] **Horaires et jours ouvrés** : fixes, de 7 h à 19 h du lundi au samedi, à l'heure de La Réunion (RG11, constantes de `backend/src/tournees/regles-planification.ts`). Les rendre paramétrables reste une évolution.
- [x] **Durée de conservation des données client** : 3 ans proposés (6.2), à confirmer par l'entreprise avant une mise en production ; 6 mois pour les journaux d'accès.
- [x] **Types d'intervention et durées par défaut** (seed, modifiables par l'administrateur) : recherche de fuite 60 min, débouchage de canalisation 45 min, remplacement de chauffe-eau 180 min, entretien de chauffe-eau solaire 90 min, réparation de robinetterie 45 min, installation sanitaire 240 min.
- [x] **Maquettes** : Google Stitch, versionnées dans `docs/design/` (pas de fichier Figma).

### 14.2 Glossaire

| Terme | Définition |
| --- | --- |
| Intervention | Déplacement d'un technicien chez un client pour un problème donné |
| Tournée | Ensemble ordonné des interventions d'un technicien sur une journée |
| Créneau | Heure de début prévue et durée estimée d'une intervention |
| Indisponibilité | Période où un technicien ne peut pas être planifié |
| MVP | Minimum Viable Product : première version livrable avec les fonctions essentielles |
| MoSCoW | Méthode de priorisation : Must, Should, Could, Won't |
| ORM | Outil qui fait le lien entre le code et la base de données relationnelle (ici Prisma) |
| JWT | JSON Web Token : jeton signé qui prouve l'identité de l'utilisateur |
| REAC | Référentiel emploi activités compétences du titre professionnel |
| CCP | Certificat de compétences professionnelles, bloc du titre CDA (ici les CCP 1 et 2) |