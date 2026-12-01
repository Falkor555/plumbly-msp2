import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.ts';
import { PrismaService } from '../prisma/prisma.service.js';

/** Compte qui demande un lien : le strict nécessaire, sans l'empreinte du mot de passe. */
export interface CompteAReinitialiser {
  id: number;
  email: string;
  prenom: string;
  actif: boolean;
}

/** Jeton de réinitialisation retrouvé par son empreinte, avec l'état du compte. */
export interface JetonDeReinitialisation {
  id: number;
  idUtilisateur: number;
  expireLe: Date;
  utiliseLe: Date | null;
  compteActif: boolean;
}

export interface JetonAEnregistrer {
  idUtilisateur: number;
  hashJeton: string;
  expireLe: Date;
}

/**
 * Accès aux jetons de réinitialisation (US04). Les deux transactions verrouillent d'abord le
 * compte : deux demandes simultanées ne laissent pas deux liens valables, et une demande et une
 * réinitialisation simultanées ne peuvent pas s'interbloquer.
 */
@Injectable()
export class ReinitialisationRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** L'e-mail est comparé en minuscules : il est toujours enregistré ainsi. */
  trouverCompteParEmail(email: string): Promise<CompteAReinitialiser | null> {
    return this.prisma.utilisateur.findUnique({
      where: { email: email.toLowerCase() },
      select: { id: true, email: true, prenom: true, actif: true },
    });
  }

  /**
   * Invalide les liens encore inutilisés du compte, puis enregistre le nouveau. Renvoie false, sans
   * rien écrire, si le compte a été désactivé entre-temps.
   */
  remplacerLesJetons(nouveau: JetonAEnregistrer, le: Date): Promise<boolean> {
    return this.prisma.$transaction(async (transaction) => {
      if (!(await verrouillerCompteActif(transaction, nouveau.idUtilisateur))) {
        return false;
      }
      await transaction.jetonReinitialisation.updateMany({
        where: { idUtilisateur: nouveau.idUtilisateur, utiliseLe: null },
        data: { utiliseLe: le },
      });
      await transaction.jetonReinitialisation.create({ data: nouveau });
      return true;
    });
  }

  async trouverJeton(hashJeton: string): Promise<JetonDeReinitialisation | null> {
    const jeton = await this.prisma.jetonReinitialisation.findUnique({
      where: { hashJeton },
      select: {
        id: true,
        idUtilisateur: true,
        expireLe: true,
        utiliseLe: true,
        utilisateur: { select: { actif: true } },
      },
    });
    if (jeton === null) {
      return null;
    }
    const { utilisateur, ...champs } = jeton;
    return { ...champs, compteActif: utilisateur.actif };
  }

  /**
   * Consomme le jeton, change le mot de passe et coupe toutes les sessions du compte, d'un bloc. La
   * mise à jour conditionnelle (utiliseLe IS NULL) décide : si le même jeton arrive deux fois en
   * même temps, ou si un lien plus récent l'a invalidé, renvoie false sans rien changer.
   */
  reinitialiserMotDePasse(
    jeton: Pick<JetonDeReinitialisation, 'id' | 'idUtilisateur'>,
    motDePasseHash: string,
    le: Date,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (transaction) => {
      if (!(await verrouillerCompteActif(transaction, jeton.idUtilisateur))) {
        return false;
      }
      const consommes = await transaction.jetonReinitialisation.updateMany({
        where: { id: jeton.id, utiliseLe: null },
        data: { utiliseLe: le },
      });
      if (consommes.count === 0) {
        return false;
      }
      await transaction.utilisateur.update({
        where: { id: jeton.idUtilisateur },
        data: { motDePasseHash, mdpAChanger: false },
      });
      await transaction.jetonRafraichissement.updateMany({
        where: { idUtilisateur: jeton.idUtilisateur, revoqueLe: null },
        data: { revoqueLe: le },
      });
      return true;
    });
  }
}

async function verrouillerCompteActif(
  transaction: Prisma.TransactionClient,
  idUtilisateur: number,
): Promise<boolean> {
  const comptes = await transaction.$queryRaw<{ actif: boolean }[]>`
    SELECT actif FROM utilisateur WHERE id_utilisateur = ${idUtilisateur} FOR UPDATE`;
  return comptes[0]?.actif === true;
}
