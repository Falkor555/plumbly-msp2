import { Injectable } from '@nestjs/common';
import type { Role } from '../generated/prisma/client.ts';
import { PrismaService } from '../prisma/prisma.service.js';

/** Compte lu pour la connexion : seule lecture du hash du mot de passe dans toute l'API. */
export interface CompteAvecMotDePasse {
  id: number;
  email: string;
  nom: string;
  prenom: string;
  role: Role;
  actif: boolean;
  mdpAChanger: boolean;
  motDePasseHash: string;
}

/** Jeton de rafraîchissement retrouvé par son empreinte, avec l'état du compte. */
export interface JetonStocke {
  id: number;
  idUtilisateur: number;
  expireLe: Date;
  revoqueLe: Date | null;
  compte: { role: Role; actif: boolean };
}

/** Session à ouvrir, avec l'empreinte du mot de passe telle qu'elle a été vérifiée. */
export interface SessionAOuvrir {
  idUtilisateur: number;
  empreinteLue: string;
  hashJeton: string;
  expireLe: Date;
  le: Date;
}

const CHAMPS_CONNEXION = {
  id: true,
  email: true,
  nom: true,
  prenom: true,
  role: true,
  actif: true,
  mdpAChanger: true,
  motDePasseHash: true,
} as const;

/** Accès aux comptes et aux jetons de rafraîchissement, pour l'authentification. */
@Injectable()
export class AuthentificationRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** L'e-mail est comparé en minuscules : il est toujours enregistré ainsi. */
  trouverCompteParEmail(email: string): Promise<CompteAvecMotDePasse | null> {
    return this.prisma.utilisateur.findUnique({
      where: { email: email.toLowerCase() },
      select: CHAMPS_CONNEXION,
    });
  }

  /**
   * Ouvre la session d'une connexion acceptée, sauf si le compte a changé depuis la lecture du
   * mot de passe : une réinitialisation, un changement de mot de passe ou une désactivation
   * survenus pendant la vérification argon2 auraient déjà révoqué les sessions, et la nouvelle
   * passerait entre les mailles. Le verrou sur le compte attend la fin d'une telle transaction ;
   * l'empreinte relue tranche. Renvoie false, sans rien écrire, si le compte a changé.
   */
  ouvrirSession(session: SessionAOuvrir): Promise<boolean> {
    return this.prisma.$transaction(async (transaction) => {
      const comptes = await transaction.$queryRaw<{ motDePasseHash: string; actif: boolean }[]>`
        SELECT mot_de_passe_hash AS "motDePasseHash", actif
        FROM utilisateur WHERE id_utilisateur = ${session.idUtilisateur} FOR UPDATE`;
      const compte = comptes[0];
      if (compte === undefined || !compte.actif || compte.motDePasseHash !== session.empreinteLue) {
        return false;
      }
      await transaction.utilisateur.update({
        where: { id: session.idUtilisateur },
        data: { derniereConnexion: session.le },
      });
      await transaction.jetonRafraichissement.create({
        data: {
          idUtilisateur: session.idUtilisateur,
          hashJeton: session.hashJeton,
          expireLe: session.expireLe,
        },
      });
      return true;
    });
  }

  async trouverJetonRafraichissement(hashJeton: string): Promise<JetonStocke | null> {
    const jeton = await this.prisma.jetonRafraichissement.findUnique({
      where: { hashJeton },
      select: {
        id: true,
        idUtilisateur: true,
        expireLe: true,
        revoqueLe: true,
        utilisateur: { select: { role: true, actif: true } },
      },
    });
    return jeton === null ? null : { ...jeton, compte: jeton.utilisateur };
  }

  /**
   * Rotation, dans une transaction : l'ancien jeton n'est révoqué que s'il ne l'était pas encore.
   * Si deux requêtes présentent le même jeton au même instant, une seule le remplace ;
   * l'autre reçoit false et le service répond 401.
   */
  remplacerJetonRafraichissement(
    idAncienJeton: number,
    nouveau: { idUtilisateur: number; hashJeton: string; expireLe: Date },
    le: Date,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (transaction) => {
      const revoques = await transaction.jetonRafraichissement.updateMany({
        where: { id: idAncienJeton, revoqueLe: null },
        data: { revoqueLe: le },
      });
      if (revoques.count === 0) {
        return false;
      }
      await transaction.jetonRafraichissement.create({ data: nouveau });
      return true;
    });
  }

  /** Déconnexion : révoque le jeton de la session courante, s'il est encore actif. */
  async revoquerJetonRafraichissement(hashJeton: string, le: Date): Promise<void> {
    await this.prisma.jetonRafraichissement.updateMany({
      where: { hashJeton, revoqueLe: null },
      data: { revoqueLe: le },
    });
  }

  /** Toutes les sessions du compte : vol détecté, nouveau mot de passe, compte désactivé. */
  async revoquerTousLesJetons(idUtilisateur: number, le: Date): Promise<void> {
    await this.prisma.jetonRafraichissement.updateMany({
      where: { idUtilisateur, revoqueLe: null },
      data: { revoqueLe: le },
    });
  }
}
