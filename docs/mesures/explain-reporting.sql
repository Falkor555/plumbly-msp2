-- Plans d'exécution des requêtes 1 et 3 du reporting (backend/src/reporting/reporting.repository.ts),
-- avec les paramètres d'un mois. À lancer après volume-de-mesure.sql (docs/eco-conception.md).
SET TimeZone = 'UTC';

\echo '=== Requête 1 : interventions par technicien et par statut (novembre 2026)'
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
SELECT t.id_technicien, u.nom, u.prenom,
  count(i.id_intervention)::int AS total,
  count(i.id_intervention) FILTER (WHERE i.statut = 'TERMINEE')::int AS terminees
FROM technicien t
JOIN utilisateur u ON u.id_utilisateur = t.id_utilisateur
LEFT JOIN tournee tr
  ON tr.id_technicien = t.id_technicien
  AND tr.date_tournee BETWEEN '2026-11-01'::date AND '2026-11-30'::date
LEFT JOIN intervention i ON i.id_tournee = tr.id_tournee
WHERE NOT t.archive
GROUP BY t.id_technicien, u.nom, u.prenom
ORDER BY u.nom, u.prenom, t.id_technicien;

\echo '=== Requête 3 : temps moyen de traitement par type (novembre 2026)'
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
SELECT ti.libelle, count(*)::int,
  round(avg(extract(epoch FROM i.terminee_le - i.demarree_le)) / 60)::int,
  round(avg(i.duree_estimee_min))::int
FROM intervention i
JOIN type_intervention ti ON ti.id_type_intervention = i.id_type_intervention
WHERE i.statut = 'TERMINEE'
  AND i.demarree_le IS NOT NULL
  AND i.terminee_le >= '2026-11-01'::date::timestamp AT TIME ZONE 'Indian/Reunion'
  AND i.terminee_le < ('2026-11-30'::date + 1)::timestamp AT TIME ZONE 'Indian/Reunion'
GROUP BY ROLLUP (ti.libelle)
ORDER BY ti.libelle NULLS LAST;
