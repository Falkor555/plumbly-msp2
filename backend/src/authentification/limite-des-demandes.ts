import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { Horloge } from '../commun/horloge.js';

/** Demandes permises pour un même e-mail depuis une même adresse IP, sur la fenêtre (US04). */
export const DEMANDES_PAR_COMPTE = 3;
/**
 * Demandes permises depuis une même adresse IP, tous e-mails confondus, comme pour la connexion :
 * empêche d'inonder de messages toute une liste d'e-mails sans gêner un bureau entier.
 */
export const DEMANDES_PAR_ADRESSE = 20;
export const FENETRE_MS = 15 * 60 * 1000;
export const TROP_DE_DEMANDES = 'Trop de demandes de réinitialisation : réessayer dans 15 minutes.';

/** Au-delà, les compteurs expirés sont purgés : la mémoire reste bornée face à un attaquant. */
const PURGE_AU_DELA_DE = 10_000;

interface Compteur {
  demandes: number;
  /** Instant de la première demande de la fenêtre, en millisecondes. */
  depuis: number;
}

/**
 * Limite de POST /auth/forgot-password (US04), sur le modèle de LimiteDesEchecsDeConnexion :
 * compteurs en mémoire, fenêtre fixe de 15 minutes ouverte à la première demande. Toute demande
 * bien formée compte, que l'e-mail existe ou non : sinon, le 429 révélerait les comptes.
 */
@Injectable()
export class LimiteDesDemandesDeReinitialisation {
  private readonly parCompte = new Map<string, Compteur>();
  private readonly parAdresse = new Map<string, Compteur>();

  constructor(private readonly horloge: Horloge) {}

  /** Compte la demande, ou lève un 429 si l'e-mail ou l'adresse a épuisé les siennes. */
  compter(adresse: string, email: string): void {
    const maintenant = this.horloge.maintenant().getTime();
    const cleDuCompte = `${adresse} ${email}`;
    if (
      demandesEnCours(this.parCompte, cleDuCompte, maintenant) >= DEMANDES_PAR_COMPTE ||
      demandesEnCours(this.parAdresse, adresse, maintenant) >= DEMANDES_PAR_ADRESSE
    ) {
      throw new HttpException(TROP_DE_DEMANDES, HttpStatus.TOO_MANY_REQUESTS);
    }
    ajouter(this.parCompte, cleDuCompte, maintenant);
    ajouter(this.parAdresse, adresse, maintenant);
  }
}

function demandesEnCours(
  compteurs: Map<string, Compteur>,
  cle: string,
  maintenant: number,
): number {
  const compteur = compteurs.get(cle);
  return compteur === undefined || estExpire(compteur, maintenant) ? 0 : compteur.demandes;
}

function ajouter(compteurs: Map<string, Compteur>, cle: string, maintenant: number): void {
  if (compteurs.size >= PURGE_AU_DELA_DE) purgerLesExpires(compteurs, maintenant);
  const compteur = compteurs.get(cle);
  if (compteur === undefined || estExpire(compteur, maintenant)) {
    compteurs.set(cle, { demandes: 1, depuis: maintenant });
  } else {
    compteur.demandes += 1;
  }
}

function purgerLesExpires(compteurs: Map<string, Compteur>, maintenant: number): void {
  for (const [cle, compteur] of compteurs) {
    if (estExpire(compteur, maintenant)) compteurs.delete(cle);
  }
}

function estExpire({ depuis }: Compteur, maintenant: number): boolean {
  return maintenant - depuis >= FENETRE_MS;
}
