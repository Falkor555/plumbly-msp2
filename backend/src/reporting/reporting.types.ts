import type { StatutIntervention, Urgence } from '../generated/prisma/client.ts';
import type { InterventionApi } from '../interventions/interventions.types.js';

/** Période de reporting en jours calendaires de La Réunion, bornes incluses (AAAA-MM-JJ). */
export interface Periode {
  du: string;
  au: string;
}

/**
 * Requête 1 : une ligne par technicien actif, un compteur par statut. Seuls les statuts d'une
 * intervention rattachée à une tournée y figurent : à planifier et annulée n'en ont pas (#57).
 */
export interface InterventionsParStatut {
  idTechnicien: number;
  nom: string;
  prenom: string;
  total: number;
  planifiees: number;
  enCours: number;
  terminees: number;
}

/** Requête 4 : interventions sans tournée, donc sans technicien, comptées pour toute l'équipe. */
export interface InterventionsHorsTournee {
  /** Demandes reçues sur la période et toujours à planifier. */
  aPlanifier: number;
  /** Interventions annulées sur la période. */
  annulees: number;
}

/** Requête 2 : une étape de la tournée, dans l'ordre de passage. */
export interface EtapeTournee {
  ordre: number;
  idIntervention: number;
  statut: StatutIntervention;
  urgence: Urgence;
  debutPrevu: Date;
  finPrevue: Date;
  dureeEstimeeMin: number;
  typeIntervention: string;
  description: string;
  client: string;
  telephoneClient: string;
  rue: string;
  complement: string | null;
  codePostal: string;
  ville: string;
  infosAcces: string | null;
}

export interface TourneeDetaillee {
  idTournee: number;
  dateTournee: string;
  idTechnicien: number;
  nomTechnicien: string;
  prenomTechnicien: string;
  etapes: EtapeTournee[];
}

/**
 * Requête 3 : délai entre la demande et la fin (US27), en heures à une décimale, et durées
 * réelles sur place comparées aux durées estimées, en minutes.
 */
export interface TempsDeTraitement {
  nombreInterventions: number;
  delaiMoyenHeures: number | null;
  dureeMoyenneMin: number | null;
  dureeEstimeeMoyenneMin: number | null;
}

export interface TempsDeTraitementParType extends TempsDeTraitement {
  typeIntervention: string;
}

export interface TempsMoyenDeTraitement {
  parType: TempsDeTraitementParType[];
  ensemble: TempsDeTraitement;
}

// ---------- Réponses des routes du tableau de bord (contrat d'API, section 6.8) ----------

/** GET /dashboard/activity (US26). */
export interface ActiviteApi extends Periode {
  techniciens: InterventionsParStatut[];
  horsTournee: InterventionsHorsTournee;
}

/** GET /dashboard/processing-time (US27). */
export interface TempsDeTraitementApi extends Periode, TempsMoyenDeTraitement {}

/** Les trois listes d'alertes (US28), chacune limitée à 50 interventions. */
export interface ListesDAlertes<T> {
  urgencesNonPlanifiees: T[];
  enAttente: T[];
  enRetard: T[];
}

/** GET /dashboard/alerts (US28). */
export type AlertesApi = ListesDAlertes<InterventionApi>;

/** Instants à partir desquels une intervention entre dans une liste d'alertes. */
export interface SeuilsDAlerte {
  /** RG19 : urgente créée avant cet instant (4 h). */
  urgenceCreeeAvant: Date;
  /** US28 : à planifier créée avant cet instant (48 h). */
  demandeCreeeAvant: Date;
  /** RG20 : planifiée dont le début prévu précède cet instant (15 minutes). */
  debutPrevuAvant: Date;
}
