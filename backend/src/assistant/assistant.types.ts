import type { Urgence } from '../generated/prisma/client.ts';

/*
 * Types de l'assistant de saisie (US30, ADR 0012, contrat d'API 6.15). Le modèle propose, la
 * gestionnaire décide : rien ici ne crée ni ne modifie une intervention.
 */

/** Corps de POST /assistant/analyse-demande, après validation. */
export interface DemandeAAnalyser {
  /** Texte libre de la demande, sans espaces de début et de fin, 2 000 caractères au plus. */
  texte: string;
  /** Client désigné : ses données connues sont retirées du texte, l'identifiant n'est jamais envoyé. */
  clientId?: number;
}

/** Champs que le formulaire de création reprend tels quels (POST /interventions). */
export interface SuggestionApi {
  typeInterventionId: number;
  urgence: Urgence;
  dureeEstimeeMin: number;
  description: string;
}

/** Raison de l'absence de suggestion : une réponse 200, pas une erreur pour le front. */
export type MotifSansSuggestion = 'IA_DESACTIVEE' | 'INSUFFISANT' | 'INDISPONIBLE';

/** Réponse de la route : une suggestion, ou null et son motif. */
export type ReponseAnalyseApi =
  { suggestion: SuggestionApi; motif: null } | { suggestion: null; motif: MotifSansSuggestion };

/** Données personnelles connues d'un client, retirées du texte avant l'envoi (ADR 0012, point 3). */
export interface DonneesPersonnellesClient {
  /** Nom, prénom, raison sociale : ceux qui sont renseignés. */
  noms: string[];
  telephones: string[];
  emails: string[];
  /** Rue, complément, code postal, ville et infos d'accès de toutes ses adresses. */
  adresses: string[];
}

/** Type d'intervention proposé au modèle : l'identifiant, le libellé et la durée habituelle. */
export interface TypePropose {
  id: number;
  libelle: string;
  dureeDefautMin: number;
}
