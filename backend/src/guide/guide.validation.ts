import { lireEntier, lireObjet, signalerErreurs } from '../commun/validation.js';

/* Validation des données reçues par les routes du guide (contrat d'API, 6.14). */

// Le front augmente la version d'une unité par nouveau guide : 1 000 laisse de la marge et évite
// qu'une valeur aberrante, que RG37 interdit de faire redescendre, masque tous les guides à venir.
const VERSION_MAXIMUM = 1_000;

/** Version du guide terminée ou passée : entier de 1 à 1 000. */
export function lireVersionVue(corps: unknown): number {
  const champs = lireObjet(corps, ['version']);
  const erreurs: string[] = [];
  const version = lireEntier(champs, 'version', erreurs, { obligatoire: true });
  if (version !== undefined && version > VERSION_MAXIMUM) {
    erreurs.push(`version ne doit pas dépasser ${VERSION_MAXIMUM}`);
  }
  signalerErreurs(erreurs);
  return version as number;
}
