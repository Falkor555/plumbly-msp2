# Design et identité visuelle

Toute la démarche de conception de l'interface de Plumbly, du zoning aux prototypes, réalisée dans
**Google Stitch** (#78, #122), puis les captures de l'application livrée. Ce dossier est une
**référence** : rien n'y est importé par l'application. Chaque écran est refait avec nos
composants, nos jetons Tailwind et nos textes.

## Où trouver quoi

Les dossiers sont numérotés dans l'ordre de la démarche.

| Étape | Dossier | Contenu |
| --- | --- | --- |
| 1. Zoning | [`01-zoning/`](01-zoning/) | Trois planches des écrans Z01 à Z08 : zoning épuré, fonctionnel, puis optimisé, avec l'arborescence par rôle et les parcours |
| 2. Identité visuelle | [`02-identite-visuelle/`](02-identite-visuelle/) | Direction artistique, charte graphique, cinq planches de recherche du logo, système de design « Precision Field » |
| 3. Wireframes | [`03-wireframes/`](03-wireframes/) | Mobile (technicien, W05 à W08) ; ordinateur (gestionnaire, W01 à W04 et W09 à W11) en deux étapes |
| 4. Maquettes | [`04-maquettes/`](04-maquettes/) | Écrans haute fidélité ordinateur et mobile, et leur système de design (`DESIGN.md`) |
| 5. Prototypes | [`05-prototypes/`](05-prototypes/) | Prototypes interactifs ordinateur (gestionnaire) et mobile (technicien) |
| 6. Intégration | [`06-integration/`](06-integration/) | Captures de l'application livrée (vitrine et connexion, ordinateur et téléphone) |
| — | [`assets/`](assets/) | Logo validé (SVG), repris tel quel par l'application |
| — | [`DESIGN.md`](DESIGN.md) | Système de design Stitch « Plumbly Precision Field System » (jetons, typographie, composants) |

### Convention de nommage

- **Un dossier par écran** : `ecran.png` (capture) et `code.html` (export Stitch). Un prototype a `prototype.html` et `apercu.png`.
- **Noms en français, sans accents, en minuscules et avec des tirets.** Les wireframes gardent leur numéro d'écran (`w05-ma-tournee`), ce qui relie le wireframe, la maquette et l'écran livré.
- **Une seule version de chaque écran** : un nouvel export remplace le fichier existant, sous le même nom, sans s'ajouter à côté. Git garde l'historique.

## Détail par étape

### 1. Zoning

| Dossier | Planche |
| --- | --- |
| `1-zoning-epure-z01-z08/` | Arborescence par rôle, schémas fonctionnels des parcours et zoning épuré des écrans Z01 à Z08 (et Z01-B) |
| `2-zoning-fonctionnel-z01-z08/` | Zoning fonctionnel : écrans ordinateur du coordinateur et du gérant (1440 × 900 px), écrans mobile du plombier (390 × 844 px) |
| `3-zoning-optimise-z01-z08/` | Version optimisée de la première planche (arborescence, parcours, zoning Z01 à Z08 et Z01-B) |

### 2. Identité visuelle

| Fichier ou dossier | Contenu |
| --- | --- |
| `direction-artistique.md` | Brief de marque : cible, promesse, personnalité, pistes de logo |
| `charte-graphique.png` | Planche de la charte graphique |
| `logo-1-planche-comparative/` à `logo-5-specifications-corrigees/` | Recherche du logo, de la comparaison des pistes aux spécifications finales |
| `systeme-de-design-precision-field/` | Planche du système de design décrit par `DESIGN.md` à la racine |

### 3. Wireframes

**Mobile (technicien)**, un dossier par écran : W05 « Ma tournée » (et après clôture), W06 détail
avant démarrage et en cours, W07 compte rendu, confirmation, états de clôture et alertes,
W07-D clôture avec signature du client (réalisé a posteriori), W08 historique.

**Ordinateur (gestionnaire, administrateur)**, en deux étapes :

| Dossier | Étape |
| --- | --- |
| `ordinateur/etape-1-neutre/` | Wireframes en niveaux de gris : W01 planning (et aperçu latéral), W02 liste des interventions, W03 création (trois variantes), W04 détail, W09 à W11 comptes, tournée et profil |
| `ordinateur/etape-2-hierarchique/` | Mêmes écrans avec la hiérarchie visuelle et les couleurs de la charte : W01 à W04, W09 gestion des comptes, W10 réordonner une tournée, W11 mon compte |

### 4. Maquettes haute fidélité

| Écran | Ordinateur | Mobile |
| --- | --- | --- |
| Page vitrine (US35) | `ordinateur/page-vitrine/` | — |
| Connexion (US01) | `ordinateur/connexion/` | `mobile/connexion/` |
| Choix du mot de passe (US03, US04) | `ordinateur/choix-du-mot-de-passe/` | `mobile/choix-du-mot-de-passe/` |
| Liste des interventions, urgences à planifier (US15) | `ordinateur/liste-des-interventions/` | `mobile/liste-des-interventions/` |
| Détail d'une intervention (US14, US24) | `ordinateur/detail-d-une-intervention/` | `mobile/detail-d-une-intervention/` |
| Modification d'une intervention (US16) | — | `mobile/modifier-une-intervention/` |
| Annulation d'une intervention (US16) | `ordinateur/annulation-d-une-intervention/` | `mobile/annulation-d-une-intervention/` |

**Logo corrigé sur cinq maquettes mobiles** (connexion, liste, détail, modification, annulation) : l'export Stitch appelait le logo par une image hébergée chez Google dont l'adresse ne répond pas (erreurs 400 et 403), et la capture montrait une image cassée. Dans ces cinq `code.html`, la balise `<img>` est remplacée par le symbole de `assets/logo-plumbly-symbole.svg`, repris tel quel. Les `ecran.png` ont été recapturés avec Edge sans fenêtre, à 390 px de large en double densité. Le reste de l'export est inchangé.

**Police des titres corrigée sur huit exports** : Stitch y demandait Plus Jakarta Sans en graisses 100 à 900, alors que la police n'existe qu'en 200 à 800. Google Fonts ignorait alors la police sans erreur visible, et les titres s'affichaient dans la police serif du navigateur. La plage est ramenée à 200 à 800 dans trois maquettes mobiles (détail, modification, annulation), deux planches de logo (`logo-4`, `logo-5`) et trois wireframes (`w09` à `w11` de l'étape 2). Les captures concernées ont été refaites : 390 px de large en double densité pour le mobile, 1280 px pour les planches.

`04-maquettes/DESIGN.md` est le système de design exporté avec ces maquettes. Il diffère de
`DESIGN.md` à la racine sur les couleurs secondaires (orange `#9D4400` au lieu d'un vert sarcelle).

### 5. Prototypes

| Dossier | Contenu |
| --- | --- |
| `ordinateur-gestionnaire/` | Prototype haute fidélité du coordinateur : liste des interventions, dossier d'une intervention |
| `mobile-technicien/` | Prototype mobile interactif du technicien : planning journalier, détail d'une intervention |

Ouvrir `prototype.html` dans un navigateur, connecté à Internet : comme tous les exports Stitch, il charge Tailwind et les polices depuis leurs CDN.

## Logo

Les deux SVG de `assets/` reprennent **à l'identique** les tracés du logo inclus dans l'export de
la page vitrine (chemins, épaisseurs, couleurs `#0F766E` et `#F97316`, transformation) ; seuls
changent l'enveloppe `<svg>` (attribut `viewBox` en casse XML, `role="img"`) et, pour le symbole,
le cadrage. On ne redessine pas le logo, on ne change ni ses couleurs ni ses proportions.

Le nom « Plumbly » est un élément `<text>` en Plus Jakarta Sans 700 : sans cette police, il
s'affiche dans la police de repli. Le vectoriser serait le redessiner : à faire dans Stitch si
besoin, puis remplacer le fichier.

## Charte : ce qui fait foi

Les deux `DESIGN.md` sont des exports bruts de Stitch. Ils emploient des jetons Material
(`primary #005C55`) et des teintes qui diffèrent de la charte validée :

| Rôle | Exports Stitch | Charte validée (`frontend/src/index.css`) |
| --- | --- | --- |
| Sarcelle | `#0F766E` | `#0F766E` (`sarcelle`) |
| Sarcelle profonde | `#0B4F4A` | `#0B4F4A` (`sarcelle-profonde`) |
| Orange | `#F97316`, `#9D4400` | `#AF4C00` (`chantier`) |
| Anthracite | `#1F2937`, `#121C29` | `#27313F` (`anthracite`) |
| Fond | `#F6F8F8`, `#F8F9FF` | `#F6F8F8` (`fond`) |

Dans l'application, **les jetons de `index.css` font foi**. `#F97316` n'atteint que 2,8:1 sur
blanc : il ne sert jamais pour un texte. Il reste celui du point du logo, qui n'est pas soumis à
l'exigence de contraste.

## Intégration dans l'application

- Page vitrine : `frontend/src/vitrine/`, refaite d'après `04-maquettes/ordinateur/page-vitrine/`,
  affichée à la racine sans session (US35). Le formulaire de démonstration, les liens « Mentions
  légales » et « Contact » ne sont pas repris.
- Logo : `frontend/src/commun/Logo.tsx` (page de connexion, vitrine) et `frontend/public/favicon.svg`.
- Captures de l'intégration : `06-integration/`.

## Données de démonstration

Toutes les données des exports sont fictives : noms de clients, téléphones en `0692`, adresses
e-mail en `plumbly-service.fr` ou `plumbly.test`.

Les maquettes montrent la journée du **jeudi 24 octobre 2024** (c'était bien un jeudi) et les
interventions **IT-897 à IT-910** : IT-897 et IT-901 terminées, IT-904 en cours, IT-905 et
IT-907 planifiées, IT-908 à IT-910 à planifier. Les compteurs de la vue jour (3 à planifier,
2 planifiées, 1 en cours, 2 terminées) correspondent à ces interventions.

Points corrigés dans l'intégration (`frontend/src/vitrine/donneesDemo.ts`) ; les exports restent tels quels :

- l'heure affichée sur le mobile est 09:42, alors qu'IT-901 (09:00–11:30) est déjà « Terminée »
  (elle se termine désormais à 09:15) ;
- IT-905 est « Planifiée » à 08:30, donc en retard à 09:42 (elle commence désormais à 10:30) ;
- le bloc « Compte rendu » montre IT-904 « Validé & Clôturé » alors qu'elle est « En cours » dans
  le planning et sur le mobile ;
- le libellé « Validé & Clôturé » n'est pas un statut de l'application (À planifier, Planifiée,
  En cours, Terminée, Annulée).

## Périmètre

Les maquettes et les `DESIGN.md` évoquent des éléments qui **ne sont pas à intégrer** : photos,
GPS, stocks, devis, facturation, paiements, mode hors ligne, ainsi que le « Diagnostic Meter »,
les références de pièces et le suivi en étapes « Dispatché / Sur place / Diagnostic / Terminé ».
La signature du client déjà livrée (US33) n'est pas concernée : il s'agit seulement de ne rien
ajouter d'après les maquettes. Le formulaire « Demander une démonstration » de la vitrine est une
simulation : il n'envoie rien.
