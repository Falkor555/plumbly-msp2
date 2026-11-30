import type { ActiviteTechnicien, PeriodeEnJours } from '../api/types';

/*
 * Mise en forme des nombres du tableau de bord, à la française (virgule décimale) et avec leur
 * unité dans le texte : un lecteur d'écran lit « 24,8 h », pas un nombre nu dans une colonne.
 */

const formatDecimal = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

/** Rien à mesurer (aucune intervention terminée) : un tiret, et non un zéro trompeur. */
export const VALEUR_ABSENTE = '–';

export function heures(valeur: number | null): string {
  return valeur === null ? VALEUR_ABSENTE : `${formatDecimal.format(valeur)} h`;
}

export function minutes(valeur: number | null): string {
  return valeur === null ? VALEUR_ABSENTE : `${valeur} min`;
}

/** « 1 intervention », « 3 interventions » : le pluriel suit le nombre. */
export function nombreDInterventions(nombre: number): string {
  return `${nombre} intervention${nombre > 1 ? 's' : ''}`;
}

/** Accord d'un participe avec le nombre qui le précède. */
function accorder(participe: string, nombre: number): string {
  return nombre > 1 ? `${participe}s` : participe;
}

/** Interventions sans technicien (US26) : ni à planifier ni annulée ne sont dans une tournée. */
export function phraseHorsTournee({
  aPlanifier,
  annulees,
}: {
  aPlanifier: number;
  annulees: number;
}): string {
  return (
    `Hors tournée sur la période : ${nombreDInterventions(aPlanifier)} ` +
    `${accorder('reçue', aPlanifier)} et encore à planifier, ` +
    `${nombreDInterventions(annulees)} ${accorder('annulée', annulees)}.`
  );
}

/** Ligne « Total » du tableau d'activité : la somme de chaque colonne. */
export function totalDeLEquipe(
  techniciens: ActiviteTechnicien[],
): Pick<ActiviteTechnicien, 'total' | 'planifiees' | 'enCours' | 'terminees'> {
  return techniciens.reduce(
    (somme, ligne) => ({
      total: somme.total + ligne.total,
      planifiees: somme.planifiees + ligne.planifiees,
      enCours: somme.enCours + ligne.enCours,
      terminees: somme.terminees + ligne.terminees,
    }),
    { total: 0, planifiees: 0, enCours: 0, terminees: 0 },
  );
}

/** Contrôle de saisie avant l'appel : l'API répondrait 400 avec le même motif. */
export function erreurDePeriode({ du, au }: PeriodeEnJours, joursMaximum: number): string | null {
  if (du === '' || au === '') return 'Indiquez le premier et le dernier jour de la période.';
  if (au < du) return 'Le dernier jour doit suivre le premier.';
  const jours = (Date.parse(au) - Date.parse(du)) / 86_400_000 + 1;
  if (jours > joursMaximum) return `La période ne peut pas dépasser ${joursMaximum} jours.`;
  return null;
}
