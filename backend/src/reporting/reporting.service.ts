import { Injectable } from '@nestjs/common';
import { jourMetier } from '../commun/fuseau-metier.js';
import { Horloge } from '../commun/horloge.js';
import { validerDate, validerIdentifiant, validerPeriode } from '../commun/validation.js';
import type { InterventionDetaillee } from '../interventions/intervention-detaillee.js';
import { versInterventionApi } from '../interventions/interventions.presentation.js';
import { ReportingRepository } from './reporting.repository.js';
import type {
  ActiviteApi,
  AlertesApi,
  Periode,
  SeuilsDAlerte,
  TempsDeTraitementApi,
  TourneeDetaillee,
} from './reporting.types.js';

const MILLISECONDES_PAR_MINUTE = 60_000;
const MILLISECONDES_PAR_HEURE = 60 * MILLISECONDES_PAR_MINUTE;
/** RG19 : une urgence non planifiée depuis plus de 4 h est signalée. */
const DELAI_URGENCE_MS = 4 * MILLISECONDES_PAR_HEURE;
/** US28 : une demande non planifiée depuis plus de 48 h est signalée. */
const DELAI_DEMANDE_MS = 48 * MILLISECONDES_PAR_HEURE;
/** RG20 : une intervention non démarrée 15 minutes après son début prévu est en retard. */
const TOLERANCE_DE_RETARD_MS = 15 * MILLISECONDES_PAR_MINUTE;

/**
 * Reporting du tableau de bord. Valide les paramètres avant tout accès à la base : les requêtes
 * sont déjà paramétrées, cette validation renvoie une erreur 400 claire au lieu d'une erreur SQL.
 */
@Injectable()
export class ReportingService {
  constructor(
    private readonly depot: ReportingRepository,
    private readonly horloge: Horloge,
  ) {}

  /** US26 : compteurs par technicien, et à part ceux des interventions sans technicien. */
  async consulterActivite(periode: Periode): Promise<ActiviteApi> {
    const periodeValide = validerPeriode(periode);
    const [techniciens, horsTournee] = await Promise.all([
      this.depot.compterInterventionsParTechnicienEtStatut(periodeValide),
      this.depot.compterInterventionsHorsTournee(periodeValide),
    ]);
    return { ...periodeValide, techniciens, horsTournee };
  }

  async detaillerTournee(idTechnicien: number, date: string): Promise<TourneeDetaillee | null> {
    return this.depot.detaillerTournee(validerIdentifiant(idTechnicien), validerDate(date));
  }

  /** US27 : délai depuis la demande et temps sur place des interventions terminées. */
  async consulterTempsDeTraitement(periode: Periode): Promise<TempsDeTraitementApi> {
    const periodeValide = validerPeriode(periode);
    const temps = await this.depot.calculerTempsMoyenDeTraitement(periodeValide);
    return { ...periodeValide, ...temps };
  }

  /** US28 : interventions à traiter en priorité, calculées à l'heure de l'horloge. */
  async consulterAlertes(): Promise<AlertesApi> {
    const maintenant = this.horloge.maintenant();
    const listes = await this.depot.listerAlertes(seuilsDAlerte(maintenant));
    const versApi = (interventions: InterventionDetaillee[]) =>
      interventions.map((intervention) => versInterventionApi(intervention, maintenant));
    return {
      urgencesNonPlanifiees: versApi(listes.urgencesNonPlanifiees),
      enAttente: versApi(listes.enAttente),
      enRetard: versApi(listes.enRetard),
    };
  }

  /** Période par défaut des routes du tableau de bord : le mois en cours à La Réunion. */
  moisEnCours(): Periode {
    return moisDuJour(jourMetier(this.horloge.maintenant()));
  }
}

export function seuilsDAlerte(maintenant: Date): SeuilsDAlerte {
  const instant = maintenant.getTime();
  return {
    urgenceCreeeAvant: new Date(instant - DELAI_URGENCE_MS),
    demandeCreeeAvant: new Date(instant - DELAI_DEMANDE_MS),
    debutPrevuAvant: new Date(instant - TOLERANCE_DE_RETARD_MS),
  };
}

/** Du premier au dernier jour du mois qui contient ce jour (AAAA-MM-JJ). */
export function moisDuJour(jour: string): Periode {
  const [annee, mois] = jour.split('-').map(Number);
  // Le jour 0 du mois suivant est le dernier jour de ce mois-ci.
  const dernierJour = new Date(Date.UTC(annee, mois, 0)).toISOString().slice(0, 10);
  return { du: `${jour.slice(0, 7)}-01`, au: dernierJour };
}
