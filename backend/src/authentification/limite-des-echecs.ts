import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { Horloge } from '../commun/horloge.js';

/** Échecs permis pour un même e-mail depuis une même adresse IP, sur la fenêtre (US01). */
export const ECHECS_PAR_COMPTE = 5;
/**
 * Échecs permis depuis une même adresse IP, tous e-mails confondus : protège contre l'essai de
 * nombreux e-mails, sans gêner un bureau dont tous les postes sortent par la même adresse.
 */
export const ECHECS_PAR_ADRESSE = 20;
export const FENETRE_MS = 15 * 60 * 1000;
export const TROP_DE_TENTATIVES = 'Trop de tentatives de connexion : réessayer dans 15 minutes.';

/** Au-delà, les compteurs expirés sont purgés : la mémoire reste bornée face à un attaquant. */
const PURGE_AU_DELA_DE = 10_000;

interface Compteur {
  echecs: number;
  /** Instant du premier échec de la fenêtre, en millisecondes. */
  depuis: number;
}

/**
 * Limite de POST /auth/login (US01, #83) : seuls les échecs (401) comptent. Une connexion réussie
 * remet à zéro le compteur de son e-mail, si bien qu'une démonstration peut enchaîner autant de
 * connexions qu'elle veut. Fenêtre fixe de 15 minutes, ouverte au premier échec.
 *
 * Compteurs en mémoire : ils repartent de zéro au redémarrage de l'API et ne sont pas partagés
 * entre plusieurs instances, ce qui suffit pour une seule instance (docker-compose.yml).
 * Les e-mails n'y servent que de clé : ils ne sont ni journalisés ni renvoyés.
 */
@Injectable()
export class LimiteDesEchecsDeConnexion {
  private readonly parCompte = new Map<string, Compteur>();
  private readonly parAdresse = new Map<string, Compteur>();

  constructor(private readonly horloge: Horloge) {}

  /** 429 si l'e-mail depuis cette adresse, ou l'adresse elle-même, a épuisé ses échecs. */
  verifier(adresse: string, email: string): void {
    const maintenant = this.horloge.maintenant().getTime();
    if (
      echecsEnCours(this.parCompte, cleDuCompte(adresse, email), maintenant) >= ECHECS_PAR_COMPTE ||
      echecsEnCours(this.parAdresse, adresse, maintenant) >= ECHECS_PAR_ADRESSE
    ) {
      throw new HttpException(TROP_DE_TENTATIVES, HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  noterEchec(adresse: string, email: string): void {
    const maintenant = this.horloge.maintenant().getTime();
    compter(this.parCompte, cleDuCompte(adresse, email), maintenant);
    compter(this.parAdresse, adresse, maintenant);
  }

  /**
   * Efface les échecs de cet e-mail depuis cette adresse. Le compteur de l'adresse est gardé :
   * sinon, un attaquant qui connaît un seul mot de passe pourrait le remettre à zéro à volonté.
   */
  noterReussite(adresse: string, email: string): void {
    this.parCompte.delete(cleDuCompte(adresse, email));
  }
}

function cleDuCompte(adresse: string, email: string): string {
  return `${adresse} ${email}`;
}

function echecsEnCours(compteurs: Map<string, Compteur>, cle: string, maintenant: number): number {
  const compteur = compteurs.get(cle);
  if (compteur === undefined) return 0;
  if (maintenant - compteur.depuis >= FENETRE_MS) {
    compteurs.delete(cle);
    return 0;
  }
  return compteur.echecs;
}

function compter(compteurs: Map<string, Compteur>, cle: string, maintenant: number): void {
  if (compteurs.size >= PURGE_AU_DELA_DE) purgerLesExpires(compteurs, maintenant);
  const echecs = echecsEnCours(compteurs, cle, maintenant);
  const depuis = echecs === 0 ? maintenant : (compteurs.get(cle) as Compteur).depuis;
  compteurs.set(cle, { echecs: echecs + 1, depuis });
}

function purgerLesExpires(compteurs: Map<string, Compteur>, maintenant: number): void {
  for (const [cle, { depuis }] of compteurs) {
    if (maintenant - depuis >= FENETRE_MS) compteurs.delete(cle);
  }
}
