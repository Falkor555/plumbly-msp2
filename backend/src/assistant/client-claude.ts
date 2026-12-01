import Anthropic from '@anthropic-ai/sdk';
import { DELAI_MS, type ClientMessagesClaude } from './analyseur-claude.js';

/**
 * Client du SDK officiel (ADR 0012, point 4). La clé n'est lue que dans l'environnement de
 * l'API (backend/.env) : elle n'apparaît ni dans le dépôt, ni dans les logs, ni côté front.
 * maxRetries 0 et le délai sont aussi passés à chaque requête par AnalyseurClaude.
 */
export function creerClientClaude(env: NodeJS.ProcessEnv = process.env): ClientMessagesClaude {
  const cle = env.ANTHROPIC_API_KEY?.trim() ?? '';
  if (cle === '') {
    // Activer l'IA sans clé ferait échouer chaque analyse en silence (INDISPONIBLE) : mieux vaut
    // refuser de démarrer.
    throw new Error('IA_ACTIVEE=true exige ANTHROPIC_API_KEY dans backend/.env.');
  }
  return new Anthropic({ apiKey: cle, maxRetries: 0, timeout: DELAI_MS }).messages;
}
