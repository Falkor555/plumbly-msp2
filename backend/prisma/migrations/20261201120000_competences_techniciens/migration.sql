-- CreateTable
CREATE TABLE "competence" (
    "id_competence" SERIAL NOT NULL,
    "libelle" VARCHAR(50) NOT NULL,

    CONSTRAINT "competence_pkey" PRIMARY KEY ("id_competence")
);

-- CreateTable
CREATE TABLE "technicien_competence" (
    "id_technicien" INTEGER NOT NULL,
    "id_competence" INTEGER NOT NULL,

    CONSTRAINT "technicien_competence_pkey" PRIMARY KEY ("id_technicien","id_competence")
);

-- CreateIndex
CREATE UNIQUE INDEX "competence_libelle_key" ON "competence"("libelle");

-- CreateIndex
CREATE INDEX "technicien_competence_id_competence_idx" ON "technicien_competence"("id_competence");

-- AddForeignKey
ALTER TABLE "technicien_competence" ADD CONSTRAINT "technicien_competence_id_technicien_fkey" FOREIGN KEY ("id_technicien") REFERENCES "technicien"("id_technicien") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "technicien_competence" ADD CONSTRAINT "technicien_competence_id_competence_fkey" FOREIGN KEY ("id_competence") REFERENCES "competence"("id_competence") ON DELETE RESTRICT ON UPDATE CASCADE;

-- =====================================================================
-- SQL écrit à la main : ce que schema.prisma ne sait pas exprimer
-- (docs/modele-donnees.md, section 5.1 ; US13).
-- =====================================================================

-- Un libellé n'est jamais vide (filet de sécurité pour une écriture qui passerait à côté de l'API).
ALTER TABLE "competence" ADD CONSTRAINT "competence_libelle_check" CHECK (btrim("libelle") <> '');

-- Liste de référence des compétences (US13) : données de l'application, pas de démonstration.
-- Le seed les retrouve par leur libellé ; l'API ne les crée ni ne les modifie.
INSERT INTO "competence" ("libelle") VALUES
    ('Chauffage'),
    ('Chauffe-eau'),
    ('Débouchage'),
    ('Recherche de fuite'),
    ('Sanitaire');
