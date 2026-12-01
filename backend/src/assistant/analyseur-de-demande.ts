import type { TypePropose } from './assistant.types.js';
import type { TexteMinimise } from './minimisation.js';

/**
 * Ce que l'analyseur rend au service. Une proposition n'est qu'une valeur reçue de l'extérieur :
 * le service la valide champ par champ (ADR 0012, point 5) avant d'en faire une suggestion.
 */
export type ResultatAnalyseur =
  | { statut: 'PROPOSITION'; proposition: Record<string, unknown> }
  | { statut: 'INSUFFISANT' }
  | { statut: 'INDISPONIBLE' };

/** Ce que l'analyseur reçoit : le texte déjà minimisé et les types existants, rien d'autre. */
export interface DemandeMinimisee {
  texte: TexteMinimise;
  types: readonly TypePropose[];
}

/**
 * Port de l'assistant de saisie (ADR 0012, point 4), sur le modèle de JournalDesActions : le
 * service ne connaît ni le fournisseur ni son SDK, et les tests le remplacent par un double qui
 * n'appelle jamais le réseau.
 *
 * Contrat pour une implémentation :
 * - ne jamais lever : une panne, un délai dépassé ou une réponse illisible donnent INDISPONIBLE ;
 * - ne jamais journaliser le texte reçu, ni le contenu d'un refus du modèle.
 */
export abstract class AnalyseurDeDemande {
  /** false : l'IA est désactivée (IA_ACTIVEE) et le service répond sans lire aucune donnée. */
  abstract readonly actif: boolean;

  abstract analyser(demande: DemandeMinimisee): Promise<ResultatAnalyseur>;
}
