import { BadRequestException } from '@nestjs/common';
import { lireObjet, validerPeriode } from '../commun/validation.js';
import type { Periode } from './reporting.types.js';

/** Un an au plus : au-delà, les compteurs ne servent plus au suivi et la requête s'alourdit. */
export const JOURS_DE_REPORTING_MAXIMUM = 366;

const MILLISECONDES_PAR_JOUR = 86_400_000;

/**
 * Paramètres du et au de GET /dashboard/activity et /dashboard/processing-time. Sans période,
 * le mois en cours ; avec, les deux bornes sont obligatoires, comme pour GET /tours.
 */
export function lirePeriodeDuTableauDeBord(
  requete: Record<string, unknown>,
  moisParDefaut: Periode,
): Periode {
  const { du, au } = lireObjet(requete, ['du', 'au']);
  if (du === undefined && au === undefined) {
    return moisParDefaut;
  }
  if (du === undefined || au === undefined) {
    throw new BadRequestException(['du et au vont ensemble : préciser les deux ou aucun']);
  }
  // Un paramètre répété (?du=…&du=…) arrive en tableau : il est refusé comme une date invalide.
  if (typeof du !== 'string' || typeof au !== 'string') {
    throw new BadRequestException(['du et au doivent être des dates AAAA-MM-JJ']);
  }
  const periode = validerPeriode({ du, au });
  if (nombreDeJours(periode) > JOURS_DE_REPORTING_MAXIMUM) {
    throw new BadRequestException([
      `La période ne peut pas dépasser ${JOURS_DE_REPORTING_MAXIMUM} jours`,
    ]);
  }
  return periode;
}

function nombreDeJours({ du, au }: Periode): number {
  return (Date.parse(au) - Date.parse(du)) / MILLISECONDES_PAR_JOUR + 1;
}
