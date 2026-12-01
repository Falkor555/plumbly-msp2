import type { TypeIntervention } from '../api/types';
import type {
  ModificationTypeIntervention,
  NouveauTypeIntervention,
} from '../api/typesIntervention.api';

/** Bornes de POST et PATCH /intervention-types (backend : types-intervention.validation.ts). */
export const LONGUEUR_LIBELLE_MAXIMUM = 100;
export const DUREE_MINIMUM_MIN = 15;
export const DUREE_MAXIMUM_MIN = 720;

/** Saisie du formulaire, telle que tapée : la durée reste un texte jusqu'à l'envoi. */
export interface SaisieType {
  libelle: string;
  duree: string;
}

export type ErreursType = Partial<Record<keyof SaisieType, string>>;

export const SAISIE_VIDE: SaisieType = { libelle: '', duree: '' };

export function versSaisie(type: TypeIntervention): SaisieType {
  return { libelle: type.libelle, duree: String(type.dureeDefautMin) };
}

/**
 * Contrôles de confort, les mêmes que l'API, qui reste seule juge : libellé obligatoire et
 * borné, durée entière de 15 à 720 minutes. L'unicité du libellé n'est connue que du serveur (409).
 */
export function erreursDuType(saisie: SaisieType): ErreursType {
  const libelle = saisie.libelle.trim();
  const duree = saisie.duree.trim();
  const erreurs: ErreursType = {};
  if (libelle === '') erreurs.libelle = 'Saisissez le libellé.';
  else if (libelle.length > LONGUEUR_LIBELLE_MAXIMUM) {
    erreurs.libelle = `${LONGUEUR_LIBELLE_MAXIMUM} caractères au plus.`;
  }
  if (duree === '') erreurs.duree = 'Saisissez la durée par défaut.';
  else if (!/^\d+$/.test(duree) || !dureeAdmise(Number(duree))) {
    erreurs.duree = `Saisissez un nombre entier de minutes entre ${DUREE_MINIMUM_MIN} et ${DUREE_MAXIMUM_MIN}.`;
  }
  return erreurs;
}

function dureeAdmise(minutes: number): boolean {
  return minutes >= DUREE_MINIMUM_MIN && minutes <= DUREE_MAXIMUM_MIN;
}

/** Corps de POST /intervention-types ; à n'appeler qu'avec une saisie sans erreur. */
export function versNouveauType(saisie: SaisieType): NouveauTypeIntervention {
  return { libelle: saisie.libelle.trim(), dureeDefautMin: Number(saisie.duree.trim()) };
}

/** Corps de PATCH /intervention-types/:id : les seuls champs changés, vide si rien n'a changé. */
export function versModification(
  type: TypeIntervention,
  saisie: SaisieType,
): ModificationTypeIntervention {
  const nouveau = versNouveauType(saisie);
  const modification: ModificationTypeIntervention = {};
  if (nouveau.libelle !== type.libelle) modification.libelle = nouveau.libelle;
  if (nouveau.dureeDefautMin !== type.dureeDefautMin) {
    modification.dureeDefautMin = nouveau.dureeDefautMin;
  }
  return modification;
}

/** Ordre de GET /intervention-types : par libellé. */
export function comparerTypes(a: TypeIntervention, b: TypeIntervention): number {
  return a.libelle.localeCompare(b.libelle, 'fr', { sensitivity: 'base' });
}

/** « 45 min », « 1 h », « 1 h 30 ». */
export function libelleDuree(minutes: number): string {
  const heures = Math.floor(minutes / 60);
  const reste = minutes % 60;
  if (heures === 0) return `${reste} min`;
  return reste === 0 ? `${heures} h` : `${heures} h ${String(reste).padStart(2, '0')}`;
}
