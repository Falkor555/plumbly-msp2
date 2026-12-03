---
name: Plumbly
colors:
  surface: '#f8f9ff'
  surface-dim: '#d0dbed'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e6eeff'
  surface-container-high: '#dee9fb'
  surface-container-highest: '#d9e3f6'
  on-surface: '#121c29'
  on-surface-variant: '#3e4947'
  inverse-surface: '#27313f'
  inverse-on-surface: '#eaf1ff'
  outline: '#6e7977'
  outline-variant: '#bdc9c6'
  surface-tint: '#006a63'
  primary: '#005c55'
  on-primary: '#ffffff'
  primary-container: '#0f766e'
  on-primary-container: '#a3faef'
  inverse-primary: '#80d5cb'
  secondary: '#9d4400'
  on-secondary: '#ffffff'
  secondary-container: '#ff8842'
  on-secondary-container: '#692b00'
  tertiary: '#1c5a55'
  on-tertiary: '#ffffff'
  tertiary-container: '#38736d'
  on-tertiary-container: '#b9f6ee'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#9cf2e8'
  primary-fixed-dim: '#80d5cb'
  on-primary-fixed: '#00201d'
  on-primary-fixed-variant: '#00504a'
  secondary-fixed: '#ffdbca'
  secondary-fixed-dim: '#ffb690'
  on-secondary-fixed: '#331100'
  on-secondary-fixed-variant: '#783200'
  tertiary-fixed: '#b2eee7'
  tertiary-fixed-dim: '#96d2cb'
  on-tertiary-fixed: '#00201d'
  on-tertiary-fixed-variant: '#0c4f4a'
  background: '#f8f9ff'
  on-background: '#121c29'
  surface-variant: '#d9e3f6'
typography:
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
  title-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 22px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  label-lg:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.04em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 0.75rem
  margin: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

Plumbly est une application mobile B2B dédiée à la gestion des tournées et interventions de plombiers à La Réunion. Elle s'adresse à des techniciens de terrain qui consultent leur planning, saisissent des comptes rendus et gèrent des urgences en conditions réelles, souvent en extérieur sous un fort ensoleillement.

Le système de design adopte une approche **Corporate / Modern** épurée, fonctionnelle et utilitaire. L'interface privilégie la lisibilité immédiate, le contraste élevé et l'efficacité opérationnelle : aucune fioriture décorative ne doit ralentir la lecture ou la saisie tactile. L'émotion recherchée est la fiabilité, la maîtrise et la clarté d'un outil professionnel de chantier.

## Colors

La palette est conçue pour offrir un contraste maximal en extérieur sur écran mobile, en mode clair (`light`) par défaut :

- **Primaire — Sarcelle (`#0F766E`)** : utilisée pour les boutons d'action principaux, l'onglet actif de navigation et les indicateurs de progression.
- **Sarcelle profonde (`#0B4F4A`)** : réservée aux liens textuels et aux états de survol/pression des éléments interactifs.
- **Sarcelle claire (`#E6F2F1`)** : utilisée pour les fonds d'éléments sélectionnés, les états actifs subtils et les bannières de succès.
- **Secondaire — Orange chantier (`#AF4C00` sur fond `#FDEEE3`)** : strictement réservée aux alertes et badges d'urgence (ex. « URGENTE ») afin de préserver son impact visuel.
- **Texte principal — Anthracite (`#27313F`)** et **Texte secondaire — Gris (`#4B5563`)** : garantissent une lecture nette sur fond clair sans la dureté du noir pur.
- **Surfaces** : fond de page gris très pâle (`#F6F8F8`) et cartes blanches (`#FFFFFF`) délimitées par une bordure nette (`#E5E7EB`).
- **Erreur (`#B91C1C` sur fond `#FEF2F2`)** : utilisée pour les messages d'erreur de validation et les alertes critiques.

## Typography

Le système associe **Plus Jakarta Sans** (graisse semi-grasse `600`) pour les titres afin d'apporter une structure géométrique moderne et lisible, et **Inter** pour l'ensemble du texte courant, des formulaires et des libellés.

- **Prévention du zoom automatique** : la taille de base des champs de saisie et du texte courant (`body-lg`) est impérativement fixée à `16px` pour éviter le zoom automatique des navigateurs mobiles (notamment iOS Safari) lors de la prise de focus.
- **Hiérarchie mobile** : l'échelle est calibrée pour un écran de `390px` de large, avec des titres principaux à `24px` (`headline-lg`) et des titres de cartes à `16px` (`title-md`).
- **Badges et statuts** : le niveau `label-sm` (`12px`, semi-gras, espacement des lettres `0.04em`) est utilisé en petites majuscules (`text-transform: uppercase`) pour les badges de statut.

## Layout & Spacing

L'application est conçue exclusivement pour un format téléphone **390 × 844 px**, selon une **grille fluide à une seule colonne** (`100%` de largeur utile). Aucun défilement horizontal n'est toléré.

- **Marges latérales** : fixées à `16px` (`1rem`) de chaque côté de l'écran, laissant une zone de contenu de `358px`.
- **Gouttières et espacements** : les cartes et blocs de contenu s'empilent verticalement avec un espacement de `12px` (`0.75rem`) à `16px` (`1rem`). Les marges internes des cartes sont de `16px` (`space-md`).
- **Zones tactiles** : chaque élément interactif (bouton, lien d'action, case à cocher, onglet) doit respecter une zone tactile minimale de **44 × 44 px**, avec des espacements suffisants (`space-sm` minimum) entre deux cibles adjacentes pour éviter les erreurs de frappe sur le terrain.

## Elevation & Depth

Pour garantir une lisibilité optimale en plein soleil, le système de design rejette les ombres portées diffuses et les effets de transparence. La hiérarchie visuelle repose sur des **bordures nettes à faible contraste (Low-contrast outlines)** et une différenciation tonale franche :

- **Niveau 0 (Fond de page)** : surface `#F6F8F8`.
- **Niveau 1 (Cartes et conteneurs)** : surface blanche `#FFFFFF` dotée d'une bordure solide de `1px` en `#E5E7EB`, sans ombre portée.
- **Niveau 2 (Barre de navigation inférieure / modales)** : surface blanche `#FFFFFF` séparée du contenu par une bordure supérieure `#E5E7EB` de `1px` (ou un léger voile d'arrière-plan `#27313F` à `40%` d'opacité pour les modales).

## Shapes

Le langage de formes est **arrondi (`roundedness: 2`)**, avec un rayon de courbure standard de **8 px (`0.5rem`)** appliqué de manière uniforme aux boutons, champs de saisie, cartes et bannières d'alerte. Les badges de statut utilisent un arrondi plus compact (`4px` à `6px`) ou en pilule légère pour se distinguer visuellement des boutons cliquables.

## Components

Tous les composants respectent une hauteur minimale de zone tactile de `44px` et une hauteur standard de `48px` pour les contrôles principaux :

- **Boutons** :
  - *Principal* : pleine largeur (`100%`), hauteur `48px`, fond sarcelle `#0F766E`, texte blanc `#FFFFFF` en `16px` semi-gras, coins arrondis `8px`.
  - *Secondaire* : hauteur `48px`, fond blanc `#FFFFFF`, bordure `1px` `#E5E7EB` (ou `#0F766E`), texte `#0F766E`, coins arrondis `8px`.
- **Champs de saisie (Input fields)** :
  - Libellé (`label-lg`, `#27313F`) placé systématiquement **au-dessus** du champ (`space-xs` d'écart).
  - Hauteur `48px`, texte `16px` (Inter) pour éviter le zoom automatique, fond `#FFFFFF`, bordure `1px` `#E5E7EB`, coins arrondis `8px`. En cas d'erreur, bordure `#B91C1C` et message d'erreur `#B91C1C` sous le champ.
- **Cartes d'intervention** :
  - Fond `#FFFFFF`, bordure `1px` `#E5E7EB`, coins arrondis `8px`, padding interne `16px`. Contiennent le titre de l'intervention, l'adresse, l'horaire et le badge de statut.
- **Badges de statut** :
  - Texte en petites majuscules (`12px`, `600`, `letter-spacing: 0.04em`), padding `4px 8px`, coins arrondis `4px`.
  - *Urgence* : texte `#AF4C00` sur fond `#FDEEE3` avec le libellé explicite « URGENTE ».
  - *Succès / Terminé* : texte `#0B4F4A` sur fond `#E6F2F1`.
- **Navigation par onglets (Tab bar)** :
  - Fixée en bas de l'écran, hauteur `64px` (incluant les zones tactiles ≥ `44 × 44 px`), fond `#FFFFFF`, bordure supérieure `#E5E7EB`. L'onglet actif utilise la couleur `#0F766E`, les onglets inactifs utilisent `#4B5563`.
- **Cases à cocher & boutons radio** :
  - Contrôle visuel de `20 × 20 px` intégré dans une zone tactile de `44 × 44 px` minimum, couleur active `#0F766E`.