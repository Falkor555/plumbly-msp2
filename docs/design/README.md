# Design et identité visuelle

Références des maquettes Plumbly conçues dans Google Stitch (issue #78). Ce dossier sert de
**référence** pour l'intégration : rien n'y est importé par l'application.

## Contenu

| Chemin | Contenu | Source |
| --- | --- | --- |
| `DESIGN.md` | Système de design « Plumbly Precision Field System » (jetons, typographie, composants) | Export Stitch |
| `references-stitch/desktop/page-vitrine.html` | Page vitrine (export HTML) | Export Stitch |
| `references-stitch/desktop/` | Planning opérationnel coordinateur (SCREEN_36) | **À ajouter** (export Stitch) |
| `references-stitch/mobile/` | Ma tournée technicien (SCREEN_24) | **À ajouter** (export Stitch) |
| `captures/page-vitrine.png` | Capture de la page vitrine (442 × 1600 px) | Stitch |
| `captures/` | Captures haute résolution des prototypes ordinateur et mobile | **À ajouter** |
| `assets/logo-plumbly-horizontal.svg` | Logo horizontal (symbole « P » et nom) | Extrait de la page vitrine |
| `assets/logo-plumbly-symbole.svg` | Symbole seul | Extrait de la page vitrine |

Une seule version de chaque écran est versionnée : un nouvel export **remplace** le fichier
existant (même nom), il ne s'ajoute pas à côté. Git garde l'historique.

## Logo

Les deux SVG reprennent **à l'identique** les tracés du logo inclus dans l'export de la page
vitrine (chemins, épaisseurs, couleurs `#0F766E` et `#F97316`, transformation) ; seuls changent
l'enveloppe `<svg>` (attribut `viewBox` en casse XML, `role="img"`) et, pour le symbole, le cadrage.
On ne redessine pas le logo, on ne change ni ses couleurs ni ses proportions.

Le nom « Plumbly » est un élément `<text>` en Plus Jakarta Sans 700 : sans cette police, il
s'affiche dans la police de repli. Le vectoriser serait le redessiner : à faire dans Stitch ou
Figma si besoin, puis remplacer le fichier.

## Charte : ce qui fait foi

`DESIGN.md` est l'export brut de Stitch. Il emploie des jetons Material (`primary #005C55`) et
deux teintes qui diffèrent de la charte validée du dossier projet (5.5) :

| Rôle | `DESIGN.md` (Stitch) | Charte validée (`frontend/src/index.css`) |
| --- | --- | --- |
| Sarcelle | `#0F766E` | `#0F766E` (`sarcelle`) |
| Sarcelle profonde | `#0B4F4A` | `#0B4F4A` (`sarcelle-profonde`) |
| Orange | `#F97316` | `#AF4C00` (`chantier`) |
| Anthracite | `#1F2937` | `#27313F` (`anthracite`) |
| Fond | `#F6F8F8` | `#F6F8F8` (`fond`) |

Dans l'application, **les jetons de `index.css` font foi**. `#F97316` n'atteint que 2,8:1 sur
blanc : il ne sert jamais pour un texte. Il reste celui du point du logo, qui n'est pas soumis à
l'exigence de contraste.

## Intégration dans l'application

- Page vitrine : `frontend/src/vitrine/`, affichée à la racine sans session (US35). Le formulaire de
  démonstration, les liens « Mentions légales » et « Contact » ne sont pas repris.
- Logo : `frontend/src/commun/Logo.tsx` (page de connexion, vitrine) et `frontend/public/favicon.svg`.
- Captures de l'intégration : `captures/integration/`.

## Données de démonstration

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

Les maquettes et `DESIGN.md` évoquent des éléments qui **ne sont pas à intégrer** : photos,
signature client, GPS, stocks, devis, facturation, paiements, mode hors ligne, ainsi que le
« Diagnostic Meter », les références de pièces et le suivi en étapes « Dispatché / Sur place /
Diagnostic / Terminé » de `DESIGN.md`. La signature client déjà livrée (US33) n'est pas
concernée : il s'agit seulement de ne rien ajouter d'après les maquettes. Le formulaire
« Demander une démonstration » de la vitrine est une simulation : il n'envoie rien.
