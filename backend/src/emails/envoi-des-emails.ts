/** E-mail en texte brut : ni HTML à échapper, ni image, ni pièce jointe. */
export interface Email {
  /** Adresse du destinataire, seule. */
  a: string;
  sujet: string;
  texte: string;
}

/**
 * Envoi d'e-mails (US04, ADR 0016). Les services injectent cette classe, jamais nodemailer : les
 * tests la remplacent par un faux qui garde les e-mails reçus.
 *
 * envoyer() lève une erreur si le serveur SMTP refuse ou ne répond pas. Son message peut citer
 * l'adresse du destinataire : l'appelant ne journalise que codeDErreur().
 */
export abstract class EnvoiDesEmails {
  abstract envoyer(email: Email): Promise<void>;
}

/** Code technique d'une erreur (ECONNREFUSED, EENVELOPE, P2002…), sans son message. */
export function codeDErreur(erreur: unknown): string {
  if (!(erreur instanceof Error)) {
    return 'erreur inconnue';
  }
  const { code } = erreur as { code?: unknown };
  return typeof code === 'string' ? code : erreur.name;
}
