import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { Horloge } from '../commun/horloge.js';
import { lireUrlFront } from '../emails/configuration-emails.js';
import { codeDErreur, EnvoiDesEmails } from '../emails/envoi-des-emails.js';
import { JournalDesActions } from '../journal/journal-des-actions.js';
import { masquerEmail } from '../journal/masquer-email.js';
import type { NouveauMotDePasse } from './authentification.types.js';
import { emailDeReinitialisation } from './email-de-reinitialisation.js';
import {
  DUREE_JETON_REINITIALISATION_MS,
  genererJetonReinitialisation,
  hacherJeton,
} from './jetons.js';
import { hacherMotDePasse } from './mots-de-passe.js';
import {
  type CompteAReinitialiser,
  type JetonDeReinitialisation,
  ReinitialisationRepository,
} from './reinitialisation.repository.js';

export const LIEN_INVALIDE =
  'Lien de réinitialisation invalide ou expiré : faites une nouvelle demande.';

/** Mot de passe oublié (US04 ; contrat d'API, 6.1). */
@Injectable()
export class ReinitialisationService {
  private readonly logger = new Logger(ReinitialisationService.name);
  // Lue à la création du service : une adresse mal écrite arrête le démarrage, pas une demande.
  private readonly urlFront = lireUrlFront();

  constructor(
    private readonly depot: ReinitialisationRepository,
    private readonly emails: EnvoiDesEmails,
    private readonly horloge: Horloge,
    private readonly journal: JournalDesActions,
  ) {}

  /**
   * Se termine dès que le compte est lu, qu'il existe ou non : le jeton et l'e-mail sont traités
   * ensuite, sans être attendus. Attendre le serveur SMTP, plus lent, révélerait par la durée de la
   * réponse quels e-mails ont un compte.
   */
  async demander(email: string): Promise<void> {
    const compte = await this.depot.trouverCompteParEmail(email);
    if (compte === null || !compte.actif) {
      return;
    }
    void this.envoyerUnLien(compte);
  }

  async reinitialiser({ jeton, nouveauMotDePasse }: NouveauMotDePasse): Promise<void> {
    const stocke = await this.depot.trouverJeton(hacherJeton(jeton));
    if (stocke === null || !this.estUtilisable(stocke)) {
      throw new BadRequestException(LIEN_INVALIDE);
    }
    const empreinte = await hacherMotDePasse(nouveauMotDePasse);
    const maintenant = this.horloge.maintenant();
    if (!(await this.depot.reinitialiserMotDePasse(stocke, empreinte, maintenant))) {
      // Une autre requête a consommé ou invalidé ce jeton pendant le calcul de l'empreinte.
      throw new BadRequestException(LIEN_INVALIDE);
    }
    await this.journal.enregistrer({
      type: 'MOT_DE_PASSE_REINITIALISE',
      utilisateurId: stocke.idUtilisateur,
    });
  }

  private estUtilisable({ utiliseLe, expireLe, compteActif }: JetonDeReinitialisation): boolean {
    return utiliseLe === null && expireLe > this.horloge.maintenant() && compteActif;
  }

  /** Ne rejette jamais : personne n'attend cette promesse. */
  private async envoyerUnLien(compte: CompteAReinitialiser): Promise<void> {
    try {
      const jeton = await this.enregistrerUnJeton(compte.id);
      if (jeton === null) {
        return;
      }
      await this.journal.enregistrer({
        type: 'REINITIALISATION_DEMANDEE',
        utilisateurId: compte.id,
      });
      await this.emails.envoyer(emailDeReinitialisation(compte, jeton, this.urlFront));
    } catch (erreur) {
      // Le code seul : le message de l'erreur peut contenir l'adresse complète, voire le lien.
      this.logger.error(
        `Lien de réinitialisation non envoyé à ${masquerEmail(compte.email)} : ${codeDErreur(erreur)}`,
      );
    }
  }

  /** Le jeton en clair, pour l'e-mail ; null si le compte a été désactivé entre-temps. */
  private async enregistrerUnJeton(idUtilisateur: number): Promise<string | null> {
    const maintenant = this.horloge.maintenant();
    const { jeton, hashJeton } = genererJetonReinitialisation();
    const expireLe = new Date(maintenant.getTime() + DUREE_JETON_REINITIALISATION_MS);
    const enregistre = await this.depot.remplacerLesJetons(
      { idUtilisateur, hashJeton, expireLe },
      maintenant,
    );
    return enregistre ? jeton : null;
  }
}
