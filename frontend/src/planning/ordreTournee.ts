import type { Intervention } from '../api/types';

type AvecStatut = Pick<Intervention, 'statut'>;

/** RG15, RG16 : seule une intervention « planifiée » peut changer de place dans sa tournée. */
export function peutChangerDePlace(intervention: AvecStatut): boolean {
  return intervention.statut === 'PLANIFIEE';
}

/**
 * RG15, RG16 : premier rang où l'API accepte d'insérer une intervention. L'insertion décale d'un
 * rang toutes celles qui suivent : elles doivent donc toutes pouvoir changer de place.
 */
export function premierRangInsertion(interventions: readonly AvecStatut[]): number {
  const derniereFigee = interventions.findLastIndex(
    (intervention) => !peutChangerDePlace(intervention),
  );
  return derniereFigee + 2;
}

/**
 * Vrai si l'intervention à cette position peut échanger sa place avec sa voisine
 * (sens -1 : monter, 1 : descendre). Les deux doivent être « planifiées » : sinon l'échange
 * changerait le rang d'une intervention en cours ou terminée, et l'API le refuserait (400).
 */
export function peutDeplacer(
  liste: readonly AvecStatut[],
  position: number,
  sens: -1 | 1,
): boolean {
  const courante = liste[position];
  const voisine = liste[position + sens];
  return (
    courante !== undefined &&
    voisine !== undefined &&
    peutChangerDePlace(courante) &&
    peutChangerDePlace(voisine)
  );
}

/** Nouvelle liste où l'intervention a échangé sa place avec sa voisine ; liste inchangée sinon. */
export function deplacer<T extends AvecStatut>(
  liste: readonly T[],
  position: number,
  sens: -1 | 1,
): T[] {
  const nouvelle = [...liste];
  if (!peutDeplacer(liste, position, sens)) return nouvelle;
  [nouvelle[position], nouvelle[position + sens]] = [nouvelle[position + sens], nouvelle[position]];
  return nouvelle;
}
