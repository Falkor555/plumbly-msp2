import { createTransport, type Transporter } from 'nodemailer';
import type { ConfigurationEmails } from './configuration-emails.js';
import { type Email, EnvoiDesEmails } from './envoi-des-emails.js';

// Les délais par défaut de nodemailer se comptent en minutes : un serveur muet retiendrait l'envoi.
const DELAI_MS = 10_000;

/** Seul fichier de l'API qui importe nodemailer (ADR 0016). */
export class EnvoiDesEmailsSmtp extends EnvoiDesEmails {
  private readonly transport: Transporter;

  /** Ne se connecte pas : une connexion est ouverte à chaque envoi. */
  constructor(private readonly configuration: ConfigurationEmails) {
    super();
    this.transport = createTransport({
      host: configuration.hote,
      port: configuration.port,
      connectionTimeout: DELAI_MS,
      greetingTimeout: DELAI_MS,
      socketTimeout: DELAI_MS,
      // Un message ne peut pas faire lire un fichier du serveur ni appeler une adresse.
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  }

  async envoyer({ a, sujet, texte }: Email): Promise<void> {
    await this.transport.sendMail({
      from: this.configuration.expediteur,
      // Forme { name, address } : l'adresse n'est pas analysée comme une liste de destinataires.
      to: { name: '', address: a },
      subject: sujet,
      text: texte,
    });
  }
}
