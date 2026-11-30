import { type ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { RequeteAuthentifiee } from '../commun/autorisation/utilisateur-connecte.js';

/** Analyses permises par utilisateur et par minute : une saisie en demande une ou deux. */
export const ANALYSES_PAR_MINUTE = 10;
export const UNE_MINUTE_MS = 60_000;

/**
 * Limite de débit propre à l'assistant (ADR 0012, point 1) : chaque analyse coûte un appel payant.
 * Comptée par utilisateur et non par adresse IP comme la connexion : derrière le même accès
 * Internet, les postes du bureau partagent une adresse. À placer APRÈS RolesGuard, pour qu'une
 * requête refusée (401, 403) ne soit pas comptée.
 */
@Injectable()
export class LimiteDesAnalyses extends ThrottlerGuard {
  protected override getTracker(requete: Pick<RequeteAuthentifiee, 'user'>): Promise<string> {
    return Promise.resolve(`utilisateur-${String(requete.user?.id)}`);
  }

  // Le message par défaut du module est celui de la connexion (authentification.module.ts).
  protected override getErrorMessage(_contexte: ExecutionContext): Promise<string> {
    return Promise.resolve('Trop d’analyses demandées : réessayer dans une minute.');
  }
}
