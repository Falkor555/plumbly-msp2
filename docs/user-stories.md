# User stories — Plumbly

Ce document détaille les 35 user stories de Plumbly, regroupées en 7 epics. Chacune suit le format « En tant que…, je veux…, afin de… », porte une priorité MoSCoW et des critères d'acceptation au format « Étant donné / Quand / Alors ». Les acteurs sont décrits dans les [personas](personas.md) et les règles de gestion (RG) dans le [cahier des charges](cahier-des-charges.md#5-règles-de-gestion).

## Priorisation MoSCoW

| Priorité | Signification | Nombre |
| --- | --- | --- |
| **M** — Must | Indispensable au MVP, livré en semaine 2 | 19 |
| **S** — Should | Important, livré si le temps le permet | 12 |
| **C** — Could | Confort, à livrer après les Must et les Should | 4 |
| **W** — Won't | Hors périmètre de cette version (voir cahier des charges, 3.3) | — |

Les 35 user stories, Must, Should et Could, sont livrées dans la version présentée le 4 décembre 2026.

## Vue d'ensemble

| ID | Epic | User story (résumé) | Acteur | Priorité | Card |
| --- | --- | --- | --- | --- | --- |
| US01 | Comptes | Se connecter | Tous | M | #13, #14 |
| US02 | Comptes | Se déconnecter | Tous | M | #13, #14 |
| US03 | Comptes | Gérer les comptes utilisateurs | Administrateur | M | #13 |
| US04 | Comptes | Réinitialiser son mot de passe | Tous | S | #13, #14 |
| US05 | Comptes | Modifier son profil | Tous | C | — |
| US34 | Comptes | Suivre un guide à la première connexion | Tous | C | #62 |
| US35 | Comptes | Découvrir Plumbly avant de se connecter | Visiteur | C | #78 |
| US06 | Clients | Créer un client | Gestionnaire | M | #15, #16 |
| US07 | Clients | Gérer les adresses d'un client | Gestionnaire | M | #15, #16 |
| US08 | Clients | Rechercher un client | Gestionnaire | M | #15, #16 |
| US09 | Clients | Voir l'historique d'un client | Gestionnaire | S | #15, #16 |
| US10 | Clients | Modifier ou archiver un client | Gestionnaire | M | #15, #16 |
| US11 | Techniciens | Créer une fiche technicien | Gestionnaire | M | #15, #16 |
| US12 | Techniciens | Saisir des indisponibilités | Gestionnaire | M | #15, #16 |
| US13 | Techniciens | Renseigner les compétences | Gestionnaire | C | — |
| US14 | Interventions | Créer une intervention | Gestionnaire | M | #17, #18 |
| US15 | Interventions | Filtrer les interventions | Gestionnaire | M | #17, #18 |
| US16 | Interventions | Modifier ou annuler une intervention | Gestionnaire | M | #17, #18 |
| US17 | Interventions | Changer le statut sur le terrain | Technicien | M | #17, #18 |
| US18 | Interventions | Rédiger un compte rendu | Technicien | S | #17, #18 |
| US19 | Interventions | Consulter l'historique des statuts | Gestionnaire | S | #27 |
| US30 | Interventions | Pré-remplir une intervention depuis la demande | Gestionnaire | S | #63 |
| US20 | Tournées | Créer une tournée | Gestionnaire | M | #19, #20 |
| US21 | Tournées | Affecter une intervention | Gestionnaire | M | #19, #20 |
| US22 | Tournées | Réordonner une tournée | Gestionnaire | M | #19, #20 |
| US23 | Tournées | Voir le planning jour / semaine | Gestionnaire | M | #19, #20 |
| US24 | Tournées | Voir sa tournée du jour | Technicien | M | #19, #20 |
| US25 | Tournées | Insérer une urgence | Gestionnaire | S | #19, #20 |
| US26 | Tableau de bord | Interventions par statut et technicien | Administrateur | M | #21 |
| US27 | Tableau de bord | Délai moyen de traitement | Administrateur | S | #21 |
| US28 | Tableau de bord | Interventions en retard | Gestionnaire | S | #21 |
| US29 | Import et export | Exporter les interventions en CSV | Gestionnaire | S | #47 |
| US33 | Interventions | Faire signer le client à la clôture | Technicien | S | #17, #18 |
| US31 | Import et export | Importer des clients depuis un fichier CSV | Gestionnaire | S | #47 |
| US32 | Import et export | Exporter les clients en CSV | Gestionnaire | S | #47 |

---

## Epic 1 — Authentification et comptes

### US01 — Se connecter · Must

**En tant qu'**utilisateur, **je veux** me connecter avec mon e-mail et mon mot de passe **afin d'**accéder à mon espace.

- **Étant donné** un compte actif, **quand** je saisis un e-mail et un mot de passe corrects, **alors** j'arrive sur mon écran d'accueil : le planning pour l'administrateur et le gestionnaire, « Ma tournée du jour » pour le technicien (RG36) ; le tableau de bord reste à un clic dans la navigation.
- **Étant donné** des identifiants incorrects, **quand** je valide, **alors** un message générique s'affiche (« E-mail ou mot de passe incorrect »), sans préciser lequel est faux.
- **Étant donné** 5 échecs en moins de 15 minutes, **quand** je réessaie, **alors** la connexion est temporairement bloquée.
- **Étant donné** un compte désactivé, **quand** je saisis les bons identifiants, **alors** la connexion est refusée.

### US02 — Se déconnecter · Must

**En tant qu'**utilisateur, **je veux** me déconnecter **afin de** sécuriser ma session.

- **Étant donné** que je suis connecté, **quand** je clique sur « Se déconnecter », **alors** mon jeton de rafraîchissement est révoqué côté serveur et je reviens à la page de connexion.
- **Étant donné** que je suis déconnecté, **quand** j'utilise le bouton « Précédent » du navigateur, **alors** je n'accède à aucune page protégée.

### US03 — Gérer les comptes utilisateurs · Must

**En tant qu'**administrateur, **je veux** créer, modifier et désactiver des comptes **afin de** contrôler l'accès à l'application.

- **Étant donné** un formulaire rempli (nom, prénom, e-mail, rôle), **quand** je le valide, **alors** le compte est créé avec un mot de passe provisoire à changer à la première connexion.
- **Étant donné** un e-mail déjà utilisé, **quand** je crée le compte, **alors** un message indique que l'e-mail existe déjà (RG23).
- **Étant donné** un compte actif, **quand** je le désactive, **alors** l'utilisateur ne peut plus se connecter mais ses données restent dans l'historique.
- **Étant donné** que je suis gestionnaire ou technicien, **quand** j'essaie d'accéder à la gestion des comptes, **alors** l'accès est refusé.
- **Étant donné** la liste des comptes, **quand** je tape un nom ou un e-mail, ou choisis un rôle ou un état (actifs, désactivés), **alors** seuls les comptes correspondants restent affichés, avec leur nombre.

### US04 — Réinitialiser son mot de passe · Should

**En tant qu'**utilisateur, **je veux** réinitialiser mon mot de passe **afin de** retrouver l'accès à mon compte.

- **Étant donné** mon e-mail saisi sur « Mot de passe oublié », **quand** je valide, **alors** un message neutre s'affiche, que l'e-mail existe ou non.
- **Étant donné** le lien reçu, **quand** je l'ouvre dans les 30 minutes, **alors** je peux choisir un nouveau mot de passe conforme à la politique de sécurité.
- **Étant donné** un lien déjà utilisé ou expiré, **quand** je l'ouvre, **alors** il est refusé.

### US05 — Modifier son profil · Could

**En tant qu'**utilisateur, **je veux** consulter et modifier mes informations **afin de** les garder à jour.

- **Étant donné** ma page « Mon compte », **quand** je modifie mon prénom ou mon nom, **alors** les changements sont enregistrés et affichés aussitôt dans la barre du haut.
- **Étant donné** ma page « Mon compte », **quand** je la consulte, **alors** mon e-mail et mon rôle sont affichés en lecture seule : seul un administrateur les modifie (US03). Le téléphone appartient à la fiche technicien, tenue par le bureau (US11).
- **Étant donné** que je change mon mot de passe, **quand** je valide, **alors** l'ancien mot de passe m'est demandé.

### US34 — Suivre un guide à la première connexion · Could

**En tant qu'**utilisateur, **je veux** un guide court à ma première connexion **afin de** trouver seul les fonctions utiles de mon écran.

- **Étant donné** que je n'ai ni terminé ni passé le guide et que mon mot de passe provisoire est changé, **quand** j'arrive sur la page d'accueil de mon rôle, **alors** le guide de mon rôle se lance (RG36).
- **Étant donné** que mon mot de passe provisoire n'est pas encore changé, **quand** je me connecte, **alors** le guide ne se lance pas (RG36).
- **Étant donné** une version du guide plus récente que celle que j'ai vue, **quand** j'arrive sur ma page d'accueil, **alors** le guide se lance (RG36).
- **Étant donné** le guide affiché, **quand** je clique sur « Terminer » ou « Passer le guide », **alors** il ne se relance plus, même sur un autre appareil (RG37).
- **Étant donné** le guide affiché, **quand** je le ferme avec la croix ou `Échap`, **alors** rien n'est enregistré et il revient au prochain chargement de l'application (RG37).
- **Étant donné** un guide déjà vu, **quand** je clique sur « Revoir le guide », **alors** il se relance sur ma page d'accueil (RG37).
- **Étant donné** que je suis technicien et que je n'ai pas d'intervention aujourd'hui, **quand** le guide se lance, **alors** les étapes sur les interventions sont ignorées.

### US35 — Découvrir Plumbly avant de se connecter · Could

**En tant que** visiteur, **je veux** une page qui présente Plumbly **afin de** comprendre ce que l'application apporte avant de me connecter.

- **Étant donné** que je n'ai pas de session, **quand** j'ouvre la racine du site, **alors** la page de présentation s'affiche (et non plus la connexion).
- **Étant donné** la page de présentation, **quand** je clique sur « Se connecter », **alors** j'arrive sur la page de connexion, dont le logo me ramène à la présentation.
- **Étant donné** que je suis déjà connecté, **quand** j'ouvre la racine du site, **alors** j'arrive sur la page d'accueil de mon rôle.
- **Étant donné** la page de présentation, **quand** elle s'affiche, **alors** elle n'appelle pas l'API et ne collecte aucune donnée (pas de formulaire).
- **Étant donné** la page de présentation ou la page de connexion, **quand** je clique sur « Mentions légales et confidentialité », **alors** une page publique donne l'éditeur, le responsable du traitement, les données et leurs finalités, les durées de conservation, les destinataires, le cookie de session et mes droits (cahier des charges, 6.2).

---

## Epic 2 — Clients

### US06 — Créer un client · Must

**En tant que** gestionnaire, **je veux** créer un client avec ses coordonnées **afin de** l'associer à des interventions.

- **Étant donné** un formulaire avec type (particulier ou professionnel), nom, téléphone et une adresse, **quand** je le valide, **alors** le client est créé.
- **Étant donné** un nom ou un téléphone manquant, **quand** je valide, **alors** le champ concerné est signalé et rien n'est enregistré.
- **Étant donné** un e-mail mal formé, **quand** je valide, **alors** un message indique le format attendu.

### US07 — Gérer les adresses d'un client · Must

**En tant que** gestionnaire, **je veux** ajouter plusieurs adresses d'intervention à un client **afin de** gérer ses différents logements.

- **Étant donné** la fiche d'un client, **quand** j'ajoute une adresse (rue, code postal, ville, informations d'accès), **alors** elle apparaît dans sa liste d'adresses.
- **Étant donné** un client avec une seule adresse, **quand** j'essaie de la supprimer, **alors** la suppression est refusée (RG21).

### US08 — Rechercher un client · Must

**En tant que** gestionnaire, **je veux** rechercher un client par nom, téléphone ou ville **afin de** le retrouver pendant un appel.

- **Étant donné** la liste des clients, **quand** je tape au moins 2 caractères, **alors** les résultats se filtrent, sans tenir compte des majuscules ni des accents.
- **Étant donné** plus de 20 résultats, **quand** la liste s'affiche, **alors** elle est paginée.
- **Étant donné** une saisie contenant des caractères spéciaux (`' OR 1=1 --`), **quand** je recherche, **alors** aucune erreur ni résultat inattendu n'apparaît.

### US09 — Voir l'historique d'un client · Should

**En tant que** gestionnaire, **je veux** consulter l'historique des interventions d'un client **afin de** connaître ses antécédents.

- **Étant donné** la fiche d'un client, **quand** j'ouvre l'onglet « Historique », **alors** ses interventions s'affichent de la plus récente à la plus ancienne, avec date, type, statut et technicien.

### US10 — Modifier ou archiver un client · Must

**En tant que** gestionnaire, **je veux** modifier ou archiver un client **afin de** garder une base à jour.

- **Étant donné** la fiche d'un client, **quand** je modifie ses coordonnées, **alors** les changements sont enregistrés.
- **Étant donné** un client lié à des interventions, **quand** je l'archive après confirmation, **alors** il disparaît des listes et des recherches mais reste visible dans l'historique (RG22).

---

## Epic 3 — Techniciens

### US11 — Créer une fiche technicien · Must

**En tant que** gestionnaire, **je veux** créer une fiche technicien liée à un compte **afin de** lui affecter des interventions.

- **Étant donné** un compte de rôle technicien, **quand** je crée sa fiche (téléphone, couleur de planning), **alors** il apparaît dans la liste des techniciens et dans le planning.
- **Étant donné** un compte qui n'a pas le rôle technicien, **quand** je tente de lui créer une fiche, **alors** c'est refusé.

### US12 — Saisir des indisponibilités · Must

**En tant que** gestionnaire, **je veux** saisir les indisponibilités d'un technicien **afin de** ne pas le planifier à tort.

- **Étant donné** la fiche d'un technicien, **quand** j'ajoute une période (début, fin, motif), **alors** elle apparaît grisée dans le planning.
- **Étant donné** une date de fin antérieure à la date de début, **quand** je valide, **alors** un message d'erreur s'affiche.
- **Étant donné** une indisponibilité, **quand** j'essaie d'affecter une intervention sur cette période, **alors** l'affectation est refusée (RG10).

### US13 — Renseigner les compétences · Could

**En tant que** gestionnaire, **je veux** renseigner les compétences d'un technicien **afin de** choisir le bon profil.

- **Étant donné** une liste de compétences (sanitaire, chauffage, débouchage…), **quand** je les associe à un technicien, **alors** je peux filtrer les techniciens par compétence lors d'une affectation.
- **Étant donné** la fiche d'un technicien, **quand** je coche ou décoche ses compétences puis enregistre, **alors** la fiche et la liste des techniciens les affichent ; un technicien archivé ne se modifie plus.
- **Étant donné** le planning, **quand** je choisis une compétence, **alors** seules les lignes des techniciens qui l'ont restent affichées, pour affecter la bonne personne.

---

## Epic 4 — Interventions

### US14 — Créer une intervention · Must

**En tant que** gestionnaire, **je veux** créer une intervention **afin d'**enregistrer la demande d'un client.

- **Étant donné** un client et une de ses adresses, un type, une description, un niveau d'urgence et une durée estimée, **quand** je valide, **alors** l'intervention est créée au statut « à planifier » (RG01).
- **Étant donné** un type d'intervention choisi, **quand** le formulaire s'affiche, **alors** la durée estimée est préremplie avec la durée par défaut du type.
- **Étant donné** un administrateur sur la page « Types d'intervention », **quand** il crée un type ou change sa durée par défaut (15 à 720 minutes, libellé unique), **alors** les nouvelles interventions reprennent cette durée, et celles déjà créées gardent la leur.
- **Étant donné** une urgence « urgente », **quand** l'intervention est créée, **alors** elle apparaît en tête de la liste « à planifier » (RG18).

### US15 — Filtrer les interventions · Must

**En tant que** gestionnaire, **je veux** filtrer les interventions par statut, urgence, technicien et date **afin de** prioriser mon travail.

- **Étant donné** la liste des interventions, **quand** je combine plusieurs filtres, **alors** seules les interventions correspondant à tous les filtres s'affichent.
- **Étant donné** des filtres actifs, **quand** je recharge la page, **alors** ils sont conservés.

### US16 — Modifier ou annuler une intervention · Must

**En tant que** gestionnaire, **je veux** modifier ou annuler une intervention **afin de** suivre les changements demandés par le client.

- **Étant donné** une intervention non terminée, **quand** je modifie sa description, son urgence ou sa durée, **alors** les changements sont enregistrés.
- **Étant donné** une intervention non terminée, **quand** je l'annule en saisissant un motif, **alors** elle passe au statut « annulée » (RG05).
- **Étant donné** une annulation sans motif, **quand** je valide, **alors** elle est refusée.
- **Étant donné** une intervention « terminée » ou « annulée », **quand** j'essaie de la modifier, **alors** c'est refusé (RG06).

### US17 — Changer le statut sur le terrain · Must

**En tant que** technicien, **je veux** passer une intervention à « en cours » puis à « terminée » **afin d'**informer le gestionnaire sans téléphoner.

- **Étant donné** une intervention « planifiée » qui m'est affectée, **quand** j'appuie sur « Démarrer », **alors** elle passe à « en cours ».
- **Étant donné** une intervention « en cours » qui m'est affectée, **quand** j'appuie sur « Terminer », **alors** elle passe à « terminée » avec l'heure de fin.
- **Étant donné** une intervention affectée à un collègue, **quand** j'essaie de changer son statut, **alors** c'est refusé (RG03).
- **Étant donné** une intervention « à planifier », **quand** j'essaie de la passer directement à « terminée », **alors** la transition est refusée.

### US18 — Rédiger un compte rendu · Should

**En tant que** technicien, **je veux** ajouter un compte rendu à une intervention terminée **afin de** tracer ce qui a été fait.

- **Étant donné** une intervention que je viens de terminer, **quand** je saisis un compte rendu, **alors** il est enregistré et visible par le gestionnaire.
- **Étant donné** un texte de plus de 2 000 caractères, **quand** je valide, **alors** un message indique la limite.

### US19 — Consulter l'historique des statuts · Should

**En tant que** gestionnaire, **je veux** voir l'historique des changements de statut d'une intervention **afin de** savoir qui a fait quoi et quand.

- **Étant donné** la fiche d'une intervention, **quand** j'ouvre l'historique, **alors** chaque changement apparaît avec la date, l'auteur, l'ancien et le nouveau statut (RG07).
- **Étant donné** un changement de statut, **quand** il est enregistré, **alors** une entrée est ajoutée au journal des actions dans MongoDB.

### US30 — Pré-remplir une intervention depuis la demande · Should

**En tant que** gestionnaire, **je veux** pré-remplir le formulaire d'une intervention à partir du texte libre de la demande du client (e-mail, notes d'appel) **afin de** la saisir plus vite.

Le modèle de langage propose, la gestionnaire décide (ADR 0012) : la suggestion remplit le formulaire de l'US14, rien n'est créé sans son clic sur « Créer l'intervention ».

- **Étant donné** le texte d'une demande, **quand** j'appuie sur « Pré-remplir », **alors** le type, l'urgence, la durée estimée et la description sont remplis, et un message me demande de les relire.
- **Étant donné** des champs pré-remplis, **quand** je les modifie puis crée l'intervention, **alors** elle est créée avec mes valeurs, au statut « à planifier » (RG01).
- **Étant donné** un client choisi, **quand** je demande un pré-remplissage, **alors** son nom, son téléphone, son e-mail et ses adresses sont retirés du texte avant l'envoi au modèle, et son identifiant n'est pas transmis (RG38).
- **Étant donné** une suggestion avec un type inexistant, une urgence inconnue, une durée hors de 15 à 480 minutes ou une description trop longue, **quand** l'analyse se termine, **alors** aucun champ n'est rempli (RG39).
- **Étant donné** l'assistant désactivé, un texte trop vague ou le modèle indisponible, **quand** j'appuie sur « Pré-remplir », **alors** un message l'explique et je remplis le formulaire à la main.
- **Étant donné** un technicien, **quand** il demande une analyse, **alors** c'est refusé.
- **Étant donné** une analyse, **quand** elle se termine, **alors** le journal des actions garde l'utilisateur, la date et le résultat, jamais le texte de la demande.

### US33 — Faire signer le client à la clôture · Should

**En tant que** technicien, **je veux** faire signer le client sur mon mobile au moment où je termine une intervention **afin que** la gestionnaire ait une confirmation de réalisation par le client.

La signature est dessinée au doigt sur l'écran du technicien. Elle ne crée pas de nouveau statut : l'intervention passe à « terminée » comme dans l'US17, avec une preuve associée. C'est une signature électronique simple, présentée comme une confirmation de réalisation et non comme une signature qualifiée (ADR 0013).

- **Étant donné** une intervention « en cours » qui m'est affectée, un compte rendu saisi, le nom du signataire et une signature dessinée, **quand** je valide, **alors** l'intervention passe à « terminée » et la signature est enregistrée avec l'horodatage du serveur, dans la même opération (RG30, RG31).
- **Étant donné** la zone de signature vide, **quand** j'appuie sur « Valider », **alors** la validation est refusée avec un message.
- **Étant donné** une signature dessinée et pas encore validée, **quand** j'appuie sur « Effacer », **alors** la zone redevient vide.
- **Étant donné** un client absent ou qui refuse de signer, **quand** je termine sans signature, **alors** l'intervention passe à « terminée » sans signature, comme dans l'US17.
- **Étant donné** une intervention à planifier, planifiée, annulée, déjà terminée, ou affectée à un collègue, **quand** j'essaie d'enregistrer une signature, **alors** c'est refusé (RG03, RG30).
- **Étant donné** une intervention signée, **quand** j'essaie de modifier son compte rendu ou sa signature, **alors** c'est refusé (RG32, RG33).
- **Étant donné** une intervention signée, **quand** la gestionnaire ouvre sa fiche, **alors** elle voit la signature, le nom du signataire, la date et l'heure, le technicien, et si le contenu signé est intact (RG34).

---

## Epic 5 — Tournées et planning

### US20 — Créer une tournée · Must

**En tant que** gestionnaire, **je veux** créer la tournée d'un technicien pour une date **afin d'**organiser sa journée.

- **Étant donné** un technicien actif et non archivé et une date future, **quand** je crée la tournée, **alors** elle apparaît vide dans le planning.
- **Étant donné** un technicien qui a déjà une tournée ce jour-là, **quand** je crée une tournée, **alors** c'est refusé (RG08).
- **Étant donné** une date passée, **quand** je crée une tournée, **alors** c'est refusé (RG12).

### US21 — Affecter une intervention · Must

**En tant que** gestionnaire, **je veux** affecter une intervention à une tournée sur un créneau **afin de** la planifier.

- **Étant donné** une intervention « à planifier » et un créneau libre, **quand** je l'affecte, **alors** elle passe à « planifiée » (RG02) et apparaît dans la tournée.
- **Étant donné** un créneau qui chevauche une autre intervention du technicien, **quand** je l'affecte, **alors** l'affectation est refusée avec un message indiquant le conflit (RG09).
- **Étant donné** un créneau hors des horaires d'ouverture, **quand** je l'affecte, **alors** c'est refusé (RG11).
- **Étant donné** une intervention planifiée, **quand** je la retire de la tournée, **alors** elle revient à « à planifier » (RG04).
- **Étant donné** une tournée qui a déjà des interventions, **quand** j'affecte une intervention en choisissant sa position, **alors** elle s'insère à ce rang, les suivantes sont décalées d'un rang et les heures prévues ne changent pas ; une position avant une intervention en cours ou terminée n'est pas proposée (RG15, RG16).

### US22 — Réordonner une tournée · Must

**En tant que** gestionnaire, **je veux** réordonner les interventions d'une tournée **afin d'**optimiser les trajets.

- **Étant donné** une tournée de plusieurs interventions, **quand** je change leur ordre, **alors** le nouvel ordre est enregistré dans une transaction (RG13, RG14) et visible immédiatement par le technicien.
- **Étant donné** une intervention « en cours » ou « terminée », **quand** j'essaie de la déplacer, **alors** c'est refusé (RG15, RG16).

### US23 — Voir le planning jour / semaine · Must

**En tant que** gestionnaire, **je veux** voir le planning de tous les techniciens par jour et par semaine **afin de** repérer les créneaux libres.

- **Étant donné** la vue jour, **quand** elle s'affiche, **alors** chaque technicien a une ligne avec ses interventions placées sur leurs créneaux et ses indisponibilités grisées.
- **Étant donné** la vue semaine, **quand** je filtre sur un technicien, **alors** seules ses tournées s'affichent.
- **Étant donné** une intervention du planning, **quand** je clique dessus, **alors** son détail s'ouvre.

### US24 — Voir sa tournée du jour · Must

**En tant que** technicien, **je veux** voir ma tournée du jour sur mon téléphone **afin de** savoir où aller.

- **Étant donné** que je me connecte, **quand** l'écran d'accueil s'affiche, **alors** je vois mes interventions du jour dans l'ordre, avec horaire, client, adresse et nature du problème.
- **Étant donné** une adresse, **quand** je l'appuie, **alors** mon application de navigation s'ouvre.
- **Étant donné** un numéro de téléphone, **quand** je l'appuie, **alors** l'appel se lance.
- **Étant donné** que je n'ai aucune intervention ce jour-là, **quand** l'écran s'affiche, **alors** un message l'indique clairement.

### US25 — Insérer une urgence · Should

**En tant que** gestionnaire, **je veux** insérer une urgence dans une tournée déjà planifiée **afin de** réagir rapidement.

- **Étant donné** une intervention urgente et une tournée en cours, **quand** je l'insère à une position, **alors** le décalage des interventions suivantes m'est proposé, et n'est enregistré qu'après ma validation.
- **Étant donné** que le décalage dépasse 19 h 00, **quand** je valide, **alors** un avertissement indique les interventions concernées.

---

## Epic 6 — Tableau de bord

### US26 — Interventions par statut et par technicien · Must

**En tant qu'**administrateur, **je veux** voir le nombre d'interventions par statut et par technicien sur une période **afin de** suivre l'activité.

- **Étant donné** une période choisie, **quand** le tableau de bord s'affiche, **alors** il présente les totaux par statut et par technicien.
- **Étant donné** le jeu de données de test, **quand** je compare les totaux, **alors** ils correspondent aux données (requête SQL écrite à la main, card #21).

### US27 — Délai moyen de traitement · Should

**En tant qu'**administrateur, **je veux** connaître le délai moyen entre la demande et la fin d'intervention **afin de** mesurer la réactivité.

- **Étant donné** des interventions terminées sur la période, **quand** le tableau de bord s'affiche, **alors** le délai moyen apparaît en heures, par type d'intervention.

### US28 — Interventions en retard · Should

**En tant que** gestionnaire, **je veux** voir les interventions non planifiées depuis plus de 48 h **afin de** les traiter en priorité.

- **Étant donné** des interventions « à planifier » créées il y a plus de 48 h, **quand** j'ouvre le tableau de bord, **alors** elles apparaissent dans une liste triée de la plus ancienne à la plus récente.
- **Étant donné** une intervention urgente non planifiée depuis plus de 4 h, **quand** j'ouvre le tableau de bord, **alors** elle est signalée en tête (RG19).
- **Étant donné** une intervention planifiée non démarrée 15 minutes après son heure de début, **quand** j'ouvre le tableau de bord, **alors** elle apparaît comme en retard (RG20).

---

## Epic 7 — Import et export

Règles de gestion RG25 à RG29 ; format des fichiers et règles détaillées dans le [contrat d'API](api.md) (section 6.12) et dans [import-export-csv.md](import-export-csv.md).

### US29 — Exporter les interventions en CSV · Should

**En tant que** gestionnaire ou administrateur, **je veux** exporter la liste des interventions filtrée en CSV **afin de** la suivre ou l'archiver dans un tableur.

- **Étant donné** une liste d'interventions filtrée (statut, urgence, technicien, client, période, recherche), **quand** je clique sur « Exporter en CSV », **alors** un fichier contenant uniquement les lignes filtrées, dans le même ordre, est téléchargé.
- **Étant donné** le fichier téléchargé, **quand** je l'ouvre dans Excel ou LibreOffice, **alors** les accents s'affichent correctement et chaque champ est dans sa colonne (RG26).
- **Étant donné** une description qui commence par `=`, `+`, `-` ou `@`, **quand** j'ouvre le fichier, **alors** le tableur l'affiche comme du texte et n'exécute aucune formule (RG26).
- **Étant donné** que je suis technicien, **quand** j'appelle l'export, **alors** l'accès est refusé (403) (RG25).
- **Étant donné** un export réussi, **alors** le journal des actions enregistre qui a exporté, quoi et combien de lignes, sans aucune donnée de client (RG25).
- **Étant donné** des filtres qui donnent plus de 5 000 interventions, **quand** j'exporte, **alors** l'export est refusé avec un message qui demande d'affiner les filtres (RG26).

### US31 — Importer des clients depuis un fichier CSV · Should

**En tant que** gestionnaire, **je veux** importer une liste de clients depuis un fichier CSV **afin d'**éviter de ressaisir une base existante à la mise en place de Plumbly.

- **Étant donné** un fichier CSV UTF-8 de 1 Mo et 1 000 lignes au plus, **quand** je le choisis, **alors** l'application affiche les en-têtes, les 10 premières lignes et la correspondance proposée entre les colonnes et les champs client, sans rien enregistrer.
- **Étant donné** des en-têtes comme « Tel », « Mobile » ou « Courriel », **alors** la correspondance proposée les rattache au bon champ, et je peux la modifier.
- **Étant donné** une correspondance où il manque un champ obligatoire (téléphone, rue, code postal, ville, et nom ou raison sociale), **alors** l'import est impossible et l'application dit lequel manque.
- **Étant donné** des lignes invalides, **alors** chacune est listée avec son numéro de ligne dans le fichier et la raison du rejet, et elle n'empêche pas l'import des autres (RG27).
- **Étant donné** une ligne dont le téléphone ou l'e-mail correspond à un client existant, ou à une ligne précédente du fichier, **alors** elle est signalée comme doublon dans l'aperçu (RG28).
- **Étant donné** des doublons, **quand** je lance l'import, **alors** je choisis explicitement de les ignorer (par défaut) ou de mettre à jour les clients existants ; aucun client n'est créé en double, et aucune donnée existante n'est effacée (RG28).
- **Étant donné** un import lancé, **alors** un rapport donne le nombre de clients créés, mis à jour, ignorés et rejetés, avec le détail par ligne.
- **Étant donné** une erreur de la base pendant l'enregistrement, **alors** aucun client du fichier n'est enregistré (RG29).
- **Étant donné** un import réussi, **alors** le journal enregistre l'auteur et les compteurs, sans nom, téléphone ni e-mail (RG25).
- **Étant donné** que je suis technicien, **alors** l'accès est refusé (403).
### US32 — Exporter les clients en CSV · Should

**En tant que** gestionnaire ou administrateur, **je veux** exporter les clients en CSV **afin de** les relire, les sauvegarder ou les transmettre à un autre outil.

- **Étant donné** la liste des clients filtrée (recherche, type, archivés), **quand** je clique sur « Exporter en CSV », **alors** un fichier avec une ligne par adresse non archivée de chaque client est téléchargé.
- **Étant donné** ce fichier, **quand** je le réimporte sans le modifier, **alors** toutes les lignes sont reconnues comme doublons : les colonnes de l'export sont reconnues par l'import.
- Mêmes critères que US29 pour l'encodage, la neutralisation des formules, les droits, la limite de 5 000 lignes et le journal.

---

## Définition de « prêt » et de « terminé »

**Une user story est prête à être développée quand :**

- [ ] sa formulation et ses critères d'acceptation sont validés par le binôme ;
- [ ] les maquettes des écrans concernés existent ;
- [ ] les tables et routes nécessaires sont identifiées.

**Une user story est terminée quand :**

- [ ] tous ses critères d'acceptation sont respectés ;
- [ ] les règles de gestion concernées sont vérifiées par des tests unitaires ;
- [ ] ses tests d'intégration passent en local ;
- [ ] le code a été relu par l'autre membre du binôme et fusionné dans `develop`.
