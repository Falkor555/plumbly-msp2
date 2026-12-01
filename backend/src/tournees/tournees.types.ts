import type { Role } from '../generated/prisma/client.ts';
import type { InterventionApi } from '../interventions/interventions.types.js';

// ---------- Données reçues, une fois validées ----------

/** POST /tours (US20). */
export interface NouvelleTournee {
  technicienId: number;
  dateTournee: string;
}

/** POST /tours/:id/interventions (US21). */
export interface Affectation {
  interventionId: number;
  debutPrevu: Date;
  /** Rang voulu dans la tournée ; à défaut, l'intervention passe en dernier. */
  ordreTournee?: number;
}

/** POST /tours/:id/urgent-insertions (US25) : le rang est obligatoire, contrairement à US21. */
export interface InsertionUrgente {
  interventionId: number;
  ordreTournee: number;
  debutPrevu: Date;
}

/** PUT /tours/:id/order (US22) : tous les identifiants de la tournée, dans le nouvel ordre. */
export interface NouvelOrdre {
  interventionIds: number[];
}

/** GET /tours (US23). */
export interface FiltresPlanning {
  du: string;
  au: string;
  technicienId?: number;
}

export interface Auteur {
  id: number;
  role: Role;
}

// ---------- Données renvoyées (contrat d'API, section 6.7) ----------

export interface TechnicienResume {
  id: number;
  nom: string;
  prenom: string;
  telephone: string;
  couleurPlanning: string;
}

export interface TourneeApi {
  id: number;
  dateTournee: string;
  technicien: TechnicienResume;
  /** Triées par ordreTournee. */
  interventions: InterventionApi[];
}

/** Étape que l'insertion fait commencer plus tard (US25). */
export interface DecalageApi {
  interventionId: number;
  ancienDebut: Date;
  nouveauDebut: Date;
}

/**
 * Réponse de POST /tours/:id/urgent-insertions (US25), simulée ou enregistrée : la tournée
 * après insertion, les étapes décalées et celles qui finiraient après 19 h (avertissement).
 */
export interface InsertionUrgenteApi {
  simulation: boolean;
  tournee: TourneeApi;
  decalees: DecalageApi[];
  apresFermeture: number[];
}

export interface IndisponibiliteApi {
  id: number;
  debut: Date;
  fin: Date;
  motif: string | null;
}

export interface PlanningTechnicien extends TechnicienResume {
  indisponibilites: IndisponibiliteApi[];
  tournees: Omit<TourneeApi, 'technicien'>[];
}

/** Planning de tous les techniciens actifs, y compris ceux sans tournée (créneaux libres). */
export interface PlanningApi {
  du: string;
  au: string;
  techniciens: PlanningTechnicien[];
}
