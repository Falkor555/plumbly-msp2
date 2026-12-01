import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

/** Accès à la version du guide vue : seul fichier du module qui parle à PostgreSQL. */
@Injectable()
export class GuideRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** null si l'utilisateur n'a ni terminé ni passé de guide. */
  async lireVersionVue(idUtilisateur: number): Promise<number | null> {
    const utilisateur = await this.prisma.utilisateur.findUnique({
      where: { id: idUtilisateur },
      select: { guideVuVersion: true },
    });
    return utilisateur?.guideVuVersion ?? null;
  }

  /**
   * RG37 : GREATEST dans la même instruction que l'écriture, pour que deux appareils qui
   * enregistrent en même temps ne puissent pas faire redescendre la version (lire puis écrire le
   * permettrait). SQL direct plutôt que Prisma : maj_le ne bouge pas, car voir le guide n'est pas
   * une modification du compte.
   */
  async enregistrerVersionVue(idUtilisateur: number, version: number): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE utilisateur
      SET guide_vu_version = GREATEST(COALESCE(guide_vu_version, 0), ${version}::int)
      WHERE id_utilisateur = ${idUtilisateur}`;
  }
}
