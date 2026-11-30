import { lireEntier, lireObjet, lireTexte, signalerErreurs } from '../commun/validation.js';
import type { DemandeAAnalyser } from './assistant.types.js';
import { LONGUEUR_TEXTE_MAX } from './regles-assistant.js';

/* Validation du corps de POST /assistant/analyse-demande (contrat d'API, 6.15). */

/** texte obligatoire (1 à 2 000 caractères), clientId facultatif ; tout autre champ : 400. */
export function lireDemandeAAnalyser(corps: unknown): DemandeAAnalyser {
  const champs = lireObjet(corps, ['texte', 'clientId']);
  const erreurs: string[] = [];
  const texte = lireTexte(champs, 'texte', erreurs, {
    obligatoire: true,
    maximum: LONGUEUR_TEXTE_MAX,
  });
  const clientId = lireEntier(champs, 'clientId', erreurs, { obligatoire: false });
  signalerErreurs(erreurs);
  return clientId === undefined ? { texte: texte as string } : { texte: texte as string, clientId };
}
