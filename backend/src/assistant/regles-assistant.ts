import { Urgence } from '../generated/prisma/client.ts';
import type { SuggestionApi } from './assistant.types.js';

/*
 * Règles de l'assistant de saisie (ADR 0012, point 5), sans HTTP ni base : la sortie structurée
 * garantit la forme de la réponse du modèle, pas son exactitude métier. Tout champ invalide fait
 * rejeter la suggestion entière, plutôt que d'en garder une partie qui induirait en erreur.
 */

export const LONGUEUR_TEXTE_MAX = 2_000;
export const DUREE_SUGGEREE_MIN = 15;
export const DUREE_SUGGEREE_MAX = 480;
export const LONGUEUR_DESCRIPTION_SUGGEREE_MAX = 1_000;

// En dessous de trois mots, aucun modèle ne peut deviner le type ni l'urgence : inutile de
// payer un appel ni d'envoyer le texte.
const MOTS_MINIMUM = 3;
const MOT = /\p{L}{2,}/gu;

export const URGENCES: readonly Urgence[] = Object.values(Urgence);

/** Vrai si le texte est trop court pour une analyse : « fuite », « urgent svp », « rappeler ». */
export function estTropVague(texte: string): boolean {
  return (texte.match(MOT) ?? []).length < MOTS_MINIMUM;
}

/**
 * Suggestion exploitable, ou null si un seul champ est hors des règles : type absent de la base,
 * urgence inconnue, durée hors de 15 à 480 minutes, description vide ou trop longue.
 */
export function validerProposition(
  proposition: Record<string, unknown>,
  idsDesTypes: ReadonlySet<number>,
): SuggestionApi | null {
  const { typeInterventionId, urgence, dureeEstimeeMin, description } = proposition;
  if (
    !estUnTypeExistant(typeInterventionId, idsDesTypes) ||
    !estUneUrgence(urgence) ||
    !estUneDureeAdmise(dureeEstimeeMin) ||
    !estUneDescriptionAdmise(description)
  ) {
    return null;
  }
  return { typeInterventionId, urgence, dureeEstimeeMin, description: description.trim() };
}

function estUnTypeExistant(valeur: unknown, idsDesTypes: ReadonlySet<number>): valeur is number {
  return typeof valeur === 'number' && idsDesTypes.has(valeur);
}

function estUneUrgence(valeur: unknown): valeur is Urgence {
  return URGENCES.includes(valeur as Urgence);
}

function estUneDureeAdmise(valeur: unknown): valeur is number {
  return (
    Number.isInteger(valeur) &&
    (valeur as number) >= DUREE_SUGGEREE_MIN &&
    (valeur as number) <= DUREE_SUGGEREE_MAX
  );
}

/**
 * Mêmes refus que lireTexte() pour POST /interventions : une description que la création
 * refuserait ensuite (caractère NUL) ne doit pas être proposée.
 */
function estUneDescriptionAdmise(valeur: unknown): valeur is string {
  if (typeof valeur !== 'string' || valeur.includes('\u0000')) {
    return false;
  }
  const texte = valeur.trim();
  return texte !== '' && texte.length <= LONGUEUR_DESCRIPTION_SUGGEREE_MAX;
}
