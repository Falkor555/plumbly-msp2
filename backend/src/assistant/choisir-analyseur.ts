import { Logger } from '@nestjs/common';
import type { AnalyseurDeDemande } from './analyseur-de-demande.js';
import { AnalyseurDesactive } from './analyseur-desactive.js';

/*
 * Choix de l'implémentation de AnalyseurDeDemande au démarrage (ADR 0012, point 4).
 *
 * L'adaptateur Claude (analyseur-claude.ts) est prêt mais n'est pas encore branché : il lui faut
 * le client du SDK officiel @anthropic-ai/sdk, dont l'ajout attend l'accord du binôme. D'ici là,
 * IA_ACTIVEE=true est signalé dans les logs et l'assistant reste désactivé.
 */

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
  logger: Pick<Logger, 'warn'> = new Logger('AssistantModule'),
): AnalyseurDeDemande {
  if (lireIaActivee(env)) {
    logger.warn(
      'IA_ACTIVEE=true ignorée : le client Anthropic n’est pas encore branché ' +
        '(dépendance @anthropic-ai/sdk en attente, issue #63). Assistant désactivé.',
    );
  }
  return new AnalyseurDesactive();
}
