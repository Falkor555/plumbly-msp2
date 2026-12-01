import { api } from './clientHttp';
import type { Activite, Alertes, PeriodeEnJours, TempsDeTraitement } from './types';

/** Sans période, l'API prend le mois en cours à La Réunion et la renvoie dans la réponse. */
function parametresDePeriode(periode?: PeriodeEnJours) {
  return periode ? { du: periode.du, au: periode.au } : undefined;
}

export const tableauDeBordApi = {
  /** US26 : interventions par technicien et par statut. */
  consulterActivite: (periode?: PeriodeEnJours, signal?: AbortSignal): Promise<Activite> =>
    api.get<Activite>('/dashboard/activity', { parametres: parametresDePeriode(periode), signal }),

  /** US27 : délai moyen de traitement par type ; 403 pour un gestionnaire. */
  consulterTempsDeTraitement: (
    periode?: PeriodeEnJours,
    signal?: AbortSignal,
  ): Promise<TempsDeTraitement> =>
    api.get<TempsDeTraitement>('/dashboard/processing-time', {
      parametres: parametresDePeriode(periode),
      signal,
    }),

  /** US28 : urgences non planifiées (RG19), demandes en attente, interventions en retard (RG20). */
  consulterAlertes: (signal?: AbortSignal): Promise<Alertes> =>
    api.get<Alertes>('/dashboard/alerts', { signal }),
};
