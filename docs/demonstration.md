# Scénario de démonstration (#24)

Démonstration de bout en bout du MVP en **15 minutes**, sur l'application réelle (API, PostgreSQL, MongoDB), avec le jeu de données du seed. Elle suit une journée : le gestionnaire planifie une urgence, le technicien clôture une intervention chez le client, l'administrateur en voit l'effet au tableau de bord.

Le scénario a été joué le 30/11/2026 sur `develop`, avec Chromium ; les captures prises pendant ce passage servent de repère (dossier `captures-24` du dossier projet).

## 1. Préparation (la veille, puis 15 minutes avant)

La veille :

- `git switch develop`, `git pull`, puis `docker compose up -d --build` ;
- `.env` complet (voir le README, étape 3), avec un `SEED_MOT_DE_PASSE` connu des deux membres du binôme ;
- répéter le scénario une fois en entier.

Quinze minutes avant :

1. **Un jour ouvré** (lundi à samedi) : un dimanche, le seed place la « tournée du jour » au lundi et « Ma tournée du jour » est vide.
2. `docker compose exec backend npx prisma db seed` : remet le planning à la date du jour, remet les guides de première connexion et le mot de passe provisoire de Lucas.
3. Les connexions réussies ne sont pas limitées (#83) : la démonstration peut être répétée juste avant. Seuls 5 échecs pour un même e-mail bloquent ce compte un quart d'heure ; `docker compose restart backend` remet alors les compteurs à zéro.
4. Ouvrir deux fenêtres de navigateur : une normale (bureau, 1366 px ou plus) et une en navigation privée avec les outils de développement en mode téléphone (390 px) pour le technicien. Zoom à 100 %.
5. Garder ouverts, dans des onglets : http://localhost:3000/api/docs (Swagger) et MongoDB Compass connecté à `localhost:27017`, collection `journal_actions`.

L'heure de la démonstration change quelques badges : après 14 h 15, l'entretien de 14 h de Kévin porte le badge « En retard » et apparaît dans les alertes. C'est voulu : le dire plutôt que s'en étonner.

## 2. Déroulé minuté

| Temps | Rôle et compte | Action | Ce qu'on montre | US / RG |
| --- | --- | --- | --- | --- |
| 0:00 | Bureau | Ouvrir http://localhost:5173, puis « Se connecter » | Vitrine publique, puis connexion ; message générique sur un mauvais mot de passe | US35, US01, US02 |
| 0:45 | Gestionnaire `gestion@plumbly.test` | Se connecter | Guide de première connexion (6 bulles : en montrer deux, puis « Passer le guide ») | US34 |
| 1:30 | Gestionnaire | Tableau de bord | Urgence non planifiée (fuite cage d'escalier B, demandée il y a 5 h), demande en attente depuis 72 h, activité par technicien | US26, US28, RG19, RG20 |
| 2:30 | Gestionnaire | Planning, vue semaine | Trois tournées, congés de Sarah grisés, couleurs par technicien | US23 |
| 3:00 | Gestionnaire | « + Affecter » chez Sarah, **mercredi** (congés), fuite du syndic à 08:00 | Refus « Le technicien est indisponible du … (Congés) » | US20, RG10 |
| 3:45 | Gestionnaire | « + Affecter » chez Mathieu, **demain**, même intervention à 09:00 | Refus : créneau déjà occupé par le chauffe-eau de 8 h à 11 h | RG09 |
| 4:30 | Gestionnaire | « + Affecter » chez Sarah, **demain**, 08:00 | Tournée créée, intervention planifiée ; l'alerte d'urgence disparaît du tableau de bord | US20, US21, US25 |
| 5:15 | Gestionnaire | Interventions : filtre « Technicien » = Kévin Hoarau, puis « Exporter en CSV » | Filtres combinés, gardés au rechargement ; fichier `interventions-AAAA-MM-JJ.csv` des seules lignes filtrées, lisible dans Excel | US15, US29 |
| 5:45 | Gestionnaire | Clients : taper `techer`, puis `barachois` ; ouvrir la Boulangerie du Barachois | Recherche sans accent ni casse ; fiche avec adresses et historique (intervention en cours de Kévin, débouchage terminé par Mathieu) | US08, US09 |
| 7:00 | Technicien `kevin.hoarau@plumbly.test`, fenêtre téléphone | Se connecter | « Ma tournée du jour » : 3 étapes dans l'ordre, liens Appeler et Itinéraire, accès | US24 |
| 7:45 | Technicien | Étape 2 (Boulangerie, en cours) : « Terminer l'intervention » ; compte rendu, nom du signataire, signature au doigt ; « Faire signer et terminer » | Clôture signée ; badge Terminée | US17, US33, RG03, RG30 |
| 9:00 | Technicien | Étape 3 : « Démarrer » | Passage en cours, le jour de la tournée seulement | US17, RG03, RG24 |
| 9:30 | MongoDB Compass | Actualiser `journal_actions` | `STATUT_MODIFIE` (EN_COURS → TERMINEE), `SIGNATURE_ENREGISTREE` avec l'empreinte, auteur technicien | RG07, ADR 0006 |
| 10:15 | Administrateur `admin@plumbly.test` | Tableau de bord, période des 5 derniers jours, « Afficher » | Délai moyen de traitement par type (réservé à l'administrateur : le gestionnaire ne le voit pas) | US27 |
| 11:15 | Administrateur | Techniciens, « Nouveau technicien », compte « Lucas Payet », téléphone 0692000005 | Seuls les comptes TECHNICIEN sans fiche sont proposés ; fiche créée | US11 |
| 12:15 | Administrateur | Interventions : ouvrir l'intervention de la Boulangerie signée à 7:45 | « Historique des statuts » de la fiche : En cours → Terminée et signature du client, par Kévin Hoarau, heure de La Réunion, lus dans MongoDB | US19, RG07 |
| 13:00 | Technicien `lucas.payet@plumbly.test` | Se connecter | Changement de mot de passe imposé (politique : 12 caractères, majuscule, minuscule, chiffre, caractère spécial) | US03 |
| 13:45 | Bureau | Se déconnecter, puis bouton « Précédent » du navigateur | Aucune page protégée ne revient | US02 |
| 14:15 | — | Conclusion | Les 35 user stories sont livrées, US13 (compétences des techniciens, filtre du planning) comprise ; l'assistant IA est désactivé par défaut | |

Si le temps manque, sauter dans cet ordre : la recherche de clients (5:45), le filtre et l'export des interventions (5:15), l'historique des statuts (12:15).

### Écrans ajoutés le 01/12/2026 (à répéter avant de les montrer)

Ces écrans n'existaient pas lors du passage du 30/11 : ils n'ont pas encore été joués sur l'application réelle. À insérer après l'étape indiquée, ou à garder pour les questions du jury (environ 6 minutes en tout).

| Après | Rôle et compte | Action | Ce qu'on montre | US / RG |
| --- | --- | --- | --- | --- |
| 4:30 | Gestionnaire | Planning, vue jour, **demain** : « Urgence » sur la tournée de Mathieu ; choisir le remplacement du cumulus de Josiane Hoareau, position « Avant l'étape 2 », « Calculer le décalage », puis « Valider l'insertion » | Décalage des étapes suivantes calculé sans rien enregistrer, puis appliqué après validation ; avertissement si une étape finit après 19 h | US25, RG11 |
| 4:30 | Gestionnaire | Même jour : « Ordre » sur la tournée de Mathieu, « Monter » sur la dernière étape, « Enregistrer l'ordre » | Seuls les rangs changent, les heures prévues restent ; une étape en cours ou terminée garde sa place | US22, RG14 à RG16 |
| 4:30 | Gestionnaire | Planning, sélecteur « Compétence » : « Chauffe-eau », puis « Toutes les compétences » | Seul Mathieu Grondin reste affiché : on choisit le bon profil avant d'affecter | US13 |
| 4:30 | Gestionnaire | « + Affecter » sur une tournée qui a déjà des étapes : liste « Position dans la tournée » | Insertion à un rang précis, sans changer les heures ; les positions avant une étape démarrée ne sont pas proposées | US21, RG15, RG16 |
| 11:15 | Administrateur | Comptes : « Créer un compte » (technicien), puis recommencer avec l'e-mail `gestion@plumbly.test` | Mot de passe provisoire affiché une seule fois ; refus « Cet e-mail est déjà utilisé. » ; pas de « Désactiver » sur son propre compte | US03, RG23 |
| 11:15 | Administrateur | Comptes : « Rechercher » `techer`, puis « Rôle » Technicien et « État » Actifs | Filtre sans accents ni casse, compteur « N sur M comptes », « Effacer les filtres » | US03 |
| 11:15 | Administrateur | Techniciens, fiche de Sarah Técher, « Modifier les compétences » : cocher « Chauffage », enregistrer | Annonce « Compétences enregistrées. » ; la compétence apparaît sur la fiche et dans la colonne de la liste | US13 |
| 11:15 | Administrateur | Types d'intervention : passer « Débouchage de canalisation » à 60 minutes, puis Interventions, « Nouvelle intervention » avec ce type | La nouvelle durée préremplit le formulaire ; les interventions existantes gardent la leur | US14 |
| 13:45 | Tout rôle | « Mon compte » : changer le prénom | Le nom change aussitôt dans la barre du haut ; e-mail non modifiable | US05 |
| 13:45 | Déconnecté | Connexion, « Mot de passe oublié ? », e-mail `gestion@plumbly.test` ; ouvrir Mailpit (http://localhost:8025), suivre le lien, choisir un mot de passe | Même message que le compte existe ou non ; lien à usage unique ; retour à la connexion avec le message, qui reçoit le focus. Relancer le seed ensuite pour retrouver le mot de passe du seed | US04 |

## 3. Ce que le jeu de données garantit

Le seed (`backend/prisma/seed.ts`) date tout à partir du jour où il est lancé :

| Besoin du scénario | Donnée du seed |
| --- | --- |
| Une urgence à planifier, signalée au tableau de bord | Fuite cage d'escalier B (Syndic Résidence Les Lataniers), urgente, demandée 5 h avant le seed |
| Une demande en attente depuis plus de 48 h | Remplacement du cumulus de Josiane Hoareau, demandé 72 h avant |
| Un refus RG10 | Congés de Sarah Técher, de après-demain 7 h au jour suivant 19 h |
| Un refus RG09 | Tournée de demain de Mathieu : chauffe-eau de 8 h à 11 h, robinetterie à 13 h 30 |
| Une tournée du jour à jouer | Kévin : terminée (8 h), en cours (10 h), planifiée (14 h) |
| Un délai de traitement significatif | 5 interventions terminées : celle du jour de Kévin et 4 de Mathieu sur les deux jours ouvrés précédents, de types différents |
| Une fiche technicien à créer | Compte `lucas.payet@plumbly.test`, TECHNICIEN sans fiche, mot de passe provisoire |
| Des données qui ne doivent pas apparaître | Client archivé (Ludovic Fontaine), technicien archivé (Jean Robert), intervention annulée avec motif |

Les tests TI09 (`backend/test/tableau-de-bord.e2e-spec.ts`) et ceux du reporting (`backend/test/reporting.e2e-spec.ts`) rejouent le seed et vérifient ces totaux.

## 4. Plan B

- **L'API ne démarre pas** : `docker compose logs backend` ; le plus souvent `JWT_SECRET` ou un mot de passe de base modifié (voir le dépannage du README).
- **« Trop de tentatives »** à la connexion (5 échecs pour le même e-mail) : `docker compose restart backend`.
- **Pas de Docker** : `npm run dev:simule` dans `frontend/` montre les mêmes écrans avec des données simulées (comptes `@plumbly.demo`), sans journal MongoDB ; l'administrateur simulé est `admin@plumbly.demo`.
- **Rien ne marche** : dérouler les captures de `captures-24` dans l'ordre du tableau.
