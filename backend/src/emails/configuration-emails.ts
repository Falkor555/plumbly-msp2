/*
 * Réglages de l'envoi d'e-mails (.env.example, ADR 0016). Les valeurs par défaut sont celles du
 * développement : l'API démarre sans aucun réglage, et un envoi impossible n'arrête rien.
 */

export interface ConfigurationEmails {
  hote: string;
  port: number;
  expediteur: string;
}

const HOTE_PAR_DEFAUT = 'localhost';
const PORT_PAR_DEFAUT = '1025';
const PORT_MAXIMUM = 65_535;
const EXPEDITEUR_PAR_DEFAUT = 'Plumbly <no-reply@plumbly.local>';
const URL_FRONT_PAR_DEFAUT = 'http://localhost:5173';

export function lireConfigurationEmails(env: NodeJS.ProcessEnv = process.env): ConfigurationEmails {
  const port = Number(valeurOuDefaut(env.SMTP_PORT, PORT_PAR_DEFAUT));
  if (!Number.isInteger(port) || port < 1 || port > PORT_MAXIMUM) {
    throw new Error(`SMTP_PORT doit être un entier de 1 à ${PORT_MAXIMUM} (voir .env.example).`);
  }
  return {
    hote: valeurOuDefaut(env.SMTP_HOST, HOTE_PAR_DEFAUT),
    port,
    expediteur: valeurOuDefaut(env.MAIL_EXPEDITEUR, EXPEDITEUR_PAR_DEFAUT),
  };
}

/**
 * Adresse du front, sans barre finale, pour les liens des e-mails. Elle vient de la configuration,
 * jamais de l'en-tête Host de la requête : un appelant pourrait sinon faire envoyer à la victime un
 * lien vers son propre site, jeton compris.
 */
export function lireUrlFront(env: NodeJS.ProcessEnv = process.env): string {
  const url = valeurOuDefaut(env.URL_FRONT, URL_FRONT_PAR_DEFAUT);
  if (!URL.canParse(url) || !['http:', 'https:'].includes(new URL(url).protocol)) {
    throw new Error('URL_FRONT doit être une adresse http:// ou https:// (voir .env.example).');
  }
  return url.replace(/\/+$/, '');
}

/** Une variable déclarée sans valeur dans .env arrive comme un texte vide. */
function valeurOuDefaut(valeur: string | undefined, parDefaut: string): string {
  const texte = valeur?.trim() ?? '';
  return texte === '' ? parDefaut : texte;
}
