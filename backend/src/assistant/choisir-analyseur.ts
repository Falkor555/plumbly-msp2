import { AnalyseurClaude, type ClientMessagesClaude } from './analyseur-claude.js';
import type { AnalyseurDeDemande } from './analyseur-de-demande.js';
import { AnalyseurDesactive } from './analyseur-desactive.js';
import { creerClientClaude } from './client-claude.js';

/* Choix de l'implémentation de AnalyseurDeDemande au démarrage (ADR 0012, point 4). */

/** IA_ACTIVEE : true ou false ; absente ou vide, false. Toute autre valeur arrête le démarrage. */
export function lireIaActivee(env: NodeJS.ProcessEnv = process.env): boolean {
  const valeur = env.IA_ACTIVEE?.trim() ?? '';
  if (valeur === '' || valeur === 'false') {
    return false;
  }
  if (valeur === 'true') {
    return true;
  }
  // Une faute de frappe (« ture », « oui ») ne doit ni activer ni désactiver en silence.
  throw new Error('IA_ACTIVEE doit valoir true ou false.');
}

export function choisirAnalyseur(
  env: NodeJS.ProcessEnv = process.env,
  creerClient: (env: NodeJS.ProcessEnv) => ClientMessagesClaude = creerClientClaude,
): AnalyseurDeDemande {
  return lireIaActivee(env) ? new AnalyseurClaude(creerClient(env)) : new AnalyseurDesactive();
}
