-- US27 : la requête du temps moyen de traitement (reporting.repository.ts, requête 3) filtre
-- les interventions terminées sur une période de terminee_le. Sans index, PostgreSQL parcourt
-- toute la table. Mesure sur 70 000 interventions (docs/eco-conception.md) : 1 329 blocs lus
-- et 11,6 ms sans index, 45 blocs et 1,5 ms avec, pour un index de 1,5 Mo.
-- CreateIndex
CREATE INDEX "intervention_terminee_le_idx" ON "intervention"("terminee_le");
