# 0017. Validation des entrées par des fonctions écrites à la main, sans DTO

- **Statut** : Acceptée
- **Date** : 2026-12-03
- **Décideurs** : Loïc BOTSY, Arnaud BIDEL

## Contexte

L'ADR 0003 prévoyait que le contrôleur valide des **DTO**, c'est-à-dire des classes décorées par `class-validator` et transformées par `class-transformer`. Dès les premiers modules (tournées, #19, puis planning, #20), la validation a été écrite autrement, et tous les modules ont suivi. Cet ADR enregistre la décision réellement appliquée, pour que le dépôt ne décrive pas deux façons de faire.

Les besoins étaient les suivants :
- refuser **tout champ inconnu**, y compris dans un objet imbriqué (adresse, signature) ;
- renvoyer des messages d'erreur en français, identiques d'une route à l'autre ;
- garder la lecture des entrées testable sans démarrer NestJS ;
- ne pas ajouter de dépendance sans accord du binôme.

## Décision

Les corps et les paramètres de requête sont lus par des fonctions écrites à la main :
- les fonctions communes sont dans `backend/src/commun/validation.ts` (`lireObjet`, `lireTexte`, `lireEntier`, `signalerErreurs`…) ;
- chaque module a son fichier `*.validation.ts`, appelé par le contrôleur ;
- `lireObjet` reçoit la liste des champs autorisés et refuse les autres en 400.

Le module se découpe donc en contrôleur, validation, service, repository et présentation. Les noms des modules sont en français (`authentification`, `utilisateurs`, `clients`, `techniciens`, `interventions`, `tournees`, `reporting`, `journal`…). Les chemins de l'API restent en anglais (`/technicians`, `/tours`, `/dashboard`).

Le reste de l'ADR 0003 (NestJS, couches contrôleur, service et repository, `/api/v1`, Swagger) reste en vigueur. Les corps de requête sont décrits à la main dans Swagger avec `@ApiBody` (#91).

## Alternatives envisagées

| Option | Avantages | Inconvénients |
| --- | --- | --- |
| Fonctions de validation écrites à la main | Aucune dépendance ; champs inconnus refusés partout, même imbriqués ; messages en français maîtrisés ; testables comme des fonctions pures | Plus de code à écrire ; Swagger ne déduit pas le schéma des corps, il faut le décrire |
| DTO avec `class-validator` et `class-transformer` (ADR 0003) | Pratique documentée par NestJS ; schéma Swagger déduit des classes | Deux dépendances ; le refus des champs imbriqués inconnus demande une configuration fine ; messages en anglais à traduire |
| Schémas Zod | Typage déduit du schéma | Une dépendance de plus, et une intégration NestJS à écrire |

## Conséquences

- **Positives** : la validation se teste sans serveur. Le test TS-05 de `backend/test/securite.e2e-spec.ts` vérifie que chaque route refuse un champ inconnu.
- **Négatives** : chaque nouvelle route demande sa fonction de lecture et sa description `@ApiBody`.
- **À faire** : rien. L'ADR 0003 passe au statut « Acceptée, en partie remplacée par 0017 ».
