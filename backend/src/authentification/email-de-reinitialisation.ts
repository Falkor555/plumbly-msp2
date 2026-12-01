import type { Email } from '../emails/envoi-des-emails.js';

/**
 * E-mail du lien de réinitialisation (US04) : le prénom et le lien, aucune autre donnée.
 *
 * Le jeton est dans le fragment (#) : le navigateur ne l'envoie à aucun serveur, il ne finit donc
 * ni dans les logs ni dans l'en-tête Referer. Le front l'efface de l'adresse dès l'ouverture.
 */
export function emailDeReinitialisation(
  { email, prenom }: { email: string; prenom: string },
  jeton: string,
  urlFront: string,
): Email {
  return {
    a: email,
    sujet: 'Réinitialisation de votre mot de passe Plumbly',
    texte: [
      `Bonjour ${prenom},`,
      '',
      'Vous avez demandé à réinitialiser votre mot de passe Plumbly.',
      'Pour en choisir un nouveau, ouvrez ce lien :',
      '',
      `${urlFront}/reinitialiser-mot-de-passe#jeton=${jeton}`,
      '',
      "Ce lien est valable 30 minutes et ne sert qu'une fois. Si vous n'avez rien demandé, ignorez ce message.",
      '',
      "L'équipe Plumbly",
    ].join('\n'),
  };
}
