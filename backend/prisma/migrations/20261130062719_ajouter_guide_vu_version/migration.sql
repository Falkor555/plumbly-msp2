-- AlterTable
ALTER TABLE "utilisateur" ADD COLUMN     "guide_vu_version" INTEGER;

-- =====================================================================
-- SQL écrit à la main : ce que schema.prisma ne sait pas exprimer
-- (docs/modele-donnees.md, section 5.1 ; ADR 0015).
-- =====================================================================

-- RG37 : une version de guide commence à 1 ; « jamais vu » s'écrit NULL, pas 0 (filet de sécurité
-- pour une écriture qui passerait à côté de l'API).
ALTER TABLE "utilisateur" ADD CONSTRAINT "utilisateur_guide_vu_version_check" CHECK ("guide_vu_version" >= 1);
