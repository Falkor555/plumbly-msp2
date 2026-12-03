# 0018. Appels à l'API par un client maison, sans TanStack Query ni bibliothèque de formulaires

- **Statut** : Acceptée
- **Date** : 2026-12-03
- **Décideurs** : Loïc BOTSY, Arnaud BIDEL

## Contexte

L'ADR 0004 proposait **TanStack Query** pour les appels à l'API et leur cache. Le cahier des charges ajoutait **React Hook Form et Zod** pour les formulaires. L'ADR 0004 s'appuyait aussi sur des maquettes Figma et sur une charte placée dans la configuration de Tailwind. Le front livré n'utilise aucune de ces bibliothèques, et ses maquettes viennent de Google Stitch (#78). Cet ADR enregistre ce qui a été fait.

Les contraintes étaient les suivantes :
- le jeton d'accès reste en mémoire (ADR 0007) ;
- il est renouvelé par le cookie `httpOnly` quand l'API répond 401, même si plusieurs requêtes échouent en même temps ;
- les erreurs de l'API s'affichent en français sur tous les écrans ;
- aucune dépendance n'est ajoutée sans accord du binôme.

## Décision

- **Appels réseau** :
  - tout passe par `frontend/src/api/` ;
  - `clientHttp.ts` est la seule porte d'entrée vers le réseau : il ajoute le jeton, renouvelle la session une seule fois pour plusieurs 401 simultanés et transforme les erreurs en `ErreurApi` ;
  - chaque ressource a son fichier (`clients.api.ts`, `interventions.api.ts`…) ;
  - les écrans chargent leurs données avec le hook `useChargement` (`frontend/src/commun/`), qui annule la lecture précédente ;
  - il n'y a pas de cache partagé entre les écrans.
- **Formulaires** : des composants React contrôlés, avec une validation de confort écrite à la main (fichiers `saisie.ts`). Les règles qui font foi sont vérifiées par l'API (ADR 0017).
- **Charte** : Tailwind 4 se configure en CSS. Les jetons de la charte (`sarcelle`, `chantier`, `anthracite`…) sont déclarés dans le bloc `@theme` de `frontend/src/index.css`.
- **Maquettes** : Google Stitch, versionnées dans `docs/design/` (#78), à la place de Figma.

React, Vite, Tailwind CSS et React Router restent ceux de l'ADR 0004.

## Alternatives envisagées

| Option | Avantages | Inconvénients |
| --- | --- | --- |
| Client maison et hook `useChargement` | Aucune dépendance ; jeton, renouvellement et erreurs traités au même endroit ; simple à simuler avec MSW | Pas de cache entre les écrans : une page relit ses données en revenant |
| TanStack Query (ADR 0004) | Cache, relecture et invalidation automatiques | Une dépendance de plus ; le renouvellement du jeton reste à écrire ; inutile pour des écrans qui relisent peu de données |
| React Hook Form et Zod | Formulaires typés et validation déclarative | Deux dépendances pour des formulaires courts ; la validation qui fait foi reste celle de l'API |

## Conséquences

- **Positives** :
  - le front n'a que quatre dépendances d'exécution (`react`, `react-dom`, `react-router`, `driver.js`) ;
  - le code JavaScript chargé reste léger (`docs/eco-conception.md`) ;
  - les tests interceptent tout le réseau avec MSW.
- **Négatives** : une page relit ses données quand on y revient ; c'est acceptable avec les volumes d'une entreprise de 3 à 20 techniciens.
- **À faire** : rien. L'ADR 0004 passe au statut « Acceptée, en partie remplacée par 0018 ».
