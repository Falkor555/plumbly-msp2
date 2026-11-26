# Éco-conception et performance : mesures

Ce document garde les mesures qui justifient les choix de sobriété de Plumbly. Règle suivie : on
mesure avant d'optimiser, et on n'optimise que ce qui coûte réellement.

Mesures du 26/11/2026 (base de données, API) et du 30/11/2026 (front-end) sur `develop`
(`7832312`), puis avec la branche `23-optimisations-mesurees`.
Elles ont été faites sur une machine de développement Linux avec PostgreSQL 16 et Node 22 : les
valeurs absolues dépendent du poste, seules les comparaisons avant / après comptent.

## 1. Front-end : poids du JavaScript

`npm run build` (Vite 8). Tailles brutes, et compressées en gzip entre parenthèses.

| Version | JavaScript chargé à l'ouverture | CSS |
| --- | --- | --- |
| Un seul paquet (avant) | 441,9 ko (126,4 ko) | identique |
| Écrans chargés à la demande (après) | 277,9 ko (88,1 ko) | identique |

Répartition du paquet unique, mesurée avec la carte des sources (`vite build --sourcemap`), sans
outil supplémentaire : socle React (`react-dom`, `react-router`, `react`, `scheduler`) 58 %, code de
Plumbly 41 %. Le socle ne peut pas être réduit sans changer de bibliothèque ; le code des écrans,
lui, peut attendre qu'on en ait besoin. Le chargement à la demande (`React.lazy` dans
`frontend/src/App.tsx`, 9 écrans) le retire de la page de connexion. Le technicien ne télécharge
que « Ma tournée » (18,2 ko), pas le planning (22,3 ko) ni les écrans clients et techniciens
(70,5 ko à eux quatre).

## 2. Front-end : chargement de la page de connexion

Chromium piloté par Playwright, écran de 412 px, réseau 4G lente simulée (1,6 Mb/s, 150 ms de
latence) et processeur ralenti 4 fois, comme le profil mobile de Lighthouse. Build servi
compressé en gzip, médiane de 5 chargements.

| Version | Requêtes | Dont tierces | Octets transférés | FCP | LCP |
| --- | --- | --- | --- | --- | --- |
| Avant | 7 | 3 | 207,2 Kio | 1 168 ms | 1 344 ms |
| Après | 7 | 3 | 169,9 Kio | 916 ms | 1 108 ms |

Les polices Google Fonts représentent 77 Kio (Inter 47,9 Kio, Plus Jakarta Sans 27,5 Kio, CSS
1,5 Kio), soit près de la moitié de la page. Les graisses chargées sont limitées à celles qui
servent (Inter 400, 500, 600 ; Plus Jakarta Sans 600, 700) et le navigateur ne télécharge que le
sous-ensemble latin. Héberger ces polices avec l'application supprimerait les 3 requêtes vers
Google : piste d'évolution (section 6).

## 3. API : nombre de requêtes et poids des réponses

Volume de mesure : `docs/mesures/volume-de-mesure.sql` (3 ans d'activité, 12 techniciens,
3 000 clients, 69 608 interventions).

| Lecture | Requêtes SQL | Réponse brute | gzip |
| --- | --- | --- | --- |
| Page de 20 interventions | 11 : 2 écrites à la main (compte, identifiants triés), 9 par Prisma | 17,2 Kio | 1,6 Kio |
| Planning d'une semaine, 12 techniciens (432 interventions) | 13 | 371,6 Kio | 20,1 Kio |

Pas de requête N+1 : Prisma charge chaque relation (type, adresse, client, tournée, technicien,
signature) en une requête groupée `WHERE id IN (…)`. Une page de 100 interventions demande les
mêmes 9 requêtes Prisma qu'une page de 20 (requêtes comptées avec le journal `query` de Prisma). L'API
renvoie 17 fois moins d'octets quand la réponse est compressée ; elle ne compresse pas
aujourd'hui (piste d'évolution, section 6).

## 4. Base de données : plans d'exécution

`EXPLAIN (ANALYZE, BUFFERS)` sur le volume de mesure, médiane de 7 exécutions. Requêtes :
`docs/mesures/explain-reporting.sql`. Un bloc fait 8 Kio.

| Requête | Plan | Temps | Blocs lus |
| --- | --- | --- | --- |
| Reporting 2 : étapes d'une tournée | Index (`intervention_tournee_ordre_key`, clés primaires) | 0,2 ms | 45 |
| Reporting 3 : temps moyen de traitement, sans index | Parcours complet d'`intervention` | 11,6 ms | 1 329 |
| Reporting 3, avec l'index `intervention_terminee_le_idx` | Index sur `terminee_le` | 1,5 ms | 45 |
| Reporting 1 : interventions par technicien et statut | Parcours complet d'`intervention` | 19 ms | 1 338 |
| Liste des interventions, tri par défaut (RG18), une mesure | Parcours complet et tri des 20 premières | 30 ms | 1 576 |

L'index sur `terminee_le` (migration `20261126102550_index_fin_des_interventions`) divise par 30
les blocs lus par la requête 3, pour 1,5 Mo de stockage. Il confirme le choix déjà fait dans la
requête : les bornes sont converties une fois en instants UTC au lieu de convertir `terminee_le`
ligne par ligne, ce qui laisse l'index utilisable.

Pour la requête 1, PostgreSQL choisit le parcours complet alors qu'un plan par index lit 2,0 ms.
C'est le réglage par défaut `random_page_cost = 4`, prévu pour des disques mécaniques, qui le
pousse à ce choix : le passer à 1,1 sur un disque SSD relève de la configuration du serveur de
production (hors périmètre, CCP 3). Les autres temps restent sous 50 ms à ce volume : ils ne
justifient pas d'index de plus, qui coûterait à chaque écriture.

## 5. Ce qui limite déjà les données et les traitements

- Listes paginées côté API (20 par défaut, 100 au plus) et exports limités à 5 000 lignes
  (`docs/api.md`, section 4).
- Réponses construites champ par champ (`*.presentation.ts`) : jamais une ligne Prisma entière, ni
  le hash du mot de passe (`select` sur l'utilisateur).
- Image de signature dans sa propre table (ADR 0013) : les listes et le planning n'en lisent que
  le nom du signataire et la date.
- Corps de requête limités à 100 Ko, 1,5 Mo pour l'import CSV (`configurer-application.ts`).
- Journaux d'accès supprimés par MongoDB après 6 mois (index TTL, `docs/modele-donnees.md` 8.3).
- Front : recherche lancée à la validation du formulaire, pas à chaque frappe ; lecture
  précédente annulée (`AbortController`, `useChargement`) ; aucun rafraîchissement périodique.
  `useCallback` garde stable la fonction de lecture dont dépend l'effet de `useChargement`, et
  `useMemo` la valeur du contexte de session ; pas de `React.memo`, faute de rendu coûteux mesuré.
- Aucun média hors logo et signature, une seule transition CSS, aucun service tiers hors polices.

## 6. Pistes d'évolution

| Piste | Gain mesuré ou attendu | Condition |
| --- | --- | --- |
| Compression gzip ou brotli des réponses de l'API | Planning de la semaine : 371,6 Kio → 20,1 Kio | Serveur de production (CCP 3) ou dépendance `compression`, à valider en binôme |
| Polices hébergées avec l'application | 3 requêtes tierces en moins, aucune adresse IP transmise à Google | Fichiers `woff2` dans `frontend/public/` |
| En-têtes de cache longs sur les fichiers de `dist/assets/` (noms hachés) | Rien à retélécharger d'une visite à l'autre | Serveur de production |
| `random_page_cost = 1,1` sur SSD | Reporting 1 : 19 ms → 2 ms | Configuration PostgreSQL de production |
| Index trigramme (`pg_trgm`) pour la recherche de clients | Utile au-delà de quelques dizaines de milliers de clients | Mesurer d'abord : 5 ms pour 3 000 clients aujourd'hui |
