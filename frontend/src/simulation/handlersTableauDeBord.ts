import { http, HttpResponse, type HttpHandler } from 'msw';
import type {
  Activite,
  Alertes,
  DateIso,
  Intervention,
  MesuresDeTraitement,
  PeriodeEnJours,
  TempsDeTraitement,
} from '../api/types';
import { jourMetier } from '../commun/dates';
import type { JeuDeDemonstration } from './donneesDemonstration';
import { compteConnecte } from './handlersAuthentification';

/*
 * Simulation des routes du tableau de bord (docs/api.md, 6.8), calculée sur le jeu de
 * démonstration. Les règles sont celles de l'API (backend/src/reporting/), sans la validation
 * détaillée des paramètres : les vraies requêtes SQL et leurs tests sont dans le back.
 */

const MINUTE_MS = 60_000;
const HEURE_MS = 60 * MINUTE_MS;
const ALERTES_PAR_LISTE_MAXIMUM = 50;

interface Options {
  urlApi: (chemin: string) => string;
  aujourdhui: () => DateIso;
  maintenant: () => Date;
}

function erreur(statusCode: number, message: string) {
  return HttpResponse.json({ statusCode, message }, { status: statusCode });
}

/** du et au de l'URL, ou le mois du jour simulé. */
function periodeDemandee(request: Request, aujourdhui: DateIso): PeriodeEnJours {
  const parametres = new URL(request.url).searchParams;
  const du = parametres.get('du');
  const au = parametres.get('au');
  if (du && au) return { du, au };
  const [annee, mois] = aujourdhui.split('-').map(Number);
  const dernierJour = new Date(Date.UTC(annee, mois, 0)).toISOString().slice(0, 10);
  return { du: `${aujourdhui.slice(0, 7)}-01`, au: dernierJour };
}

function dansLaPeriode(jour: DateIso, { du, au }: PeriodeEnJours): boolean {
  return jour >= du && jour <= au;
}

function instantDansLaPeriode(instant: string | null, periode: PeriodeEnJours): boolean {
  return instant !== null && dansLaPeriode(jourMetier(instant), periode);
}

function toutesLesInterventions(jeu: JeuDeDemonstration): Intervention[] {
  const dansLesTournees = jeu.techniciens.flatMap(({ tournees }) =>
    tournees.flatMap(({ interventions }) => interventions),
  );
  return [...jeu.interventionsAPlanifier, ...dansLesTournees];
}

function activite(jeu: JeuDeDemonstration, periode: PeriodeEnJours): Activite {
  const techniciens = jeu.techniciens
    .filter(({ archive }) => !archive)
    .map(({ id, nom, prenom, tournees }) => {
      const interventions = tournees
        .filter(({ dateTournee }) => dansLaPeriode(dateTournee, periode))
        .flatMap((tournee) => tournee.interventions);
      const compter = (statut: Intervention['statut']) =>
        interventions.filter((intervention) => intervention.statut === statut).length;
      const [planifiees, enCours, terminees] = [
        compter('PLANIFIEE'),
        compter('EN_COURS'),
        compter('TERMINEE'),
      ];
      return {
        idTechnicien: id,
        nom,
        prenom,
        total: planifiees + enCours + terminees,
        planifiees,
        enCours,
        terminees,
      };
    })
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || a.prenom.localeCompare(b.prenom, 'fr'));
  const interventions = toutesLesInterventions(jeu);
  return {
    ...periode,
    techniciens,
    horsTournee: {
      aPlanifier: interventions.filter(
        (i) => i.statut === 'A_PLANIFIER' && instantDansLaPeriode(i.creeLe, periode),
      ).length,
      annulees: interventions.filter(
        (i) => i.statut === 'ANNULEE' && instantDansLaPeriode(i.annuleeLe, periode),
      ).length,
    },
  };
}

function moyenne(valeurs: number[]): number | null {
  return valeurs.length === 0 ? null : valeurs.reduce((a, b) => a + b, 0) / valeurs.length;
}

function mesures(interventions: Intervention[]): MesuresDeTraitement {
  const delais = interventions.map(
    (i) => (Date.parse(i.termineeLe ?? '') - Date.parse(i.creeLe)) / HEURE_MS,
  );
  const durees = interventions.map(
    (i) => (Date.parse(i.termineeLe ?? '') - Date.parse(i.demarreeLe ?? '')) / MINUTE_MS,
  );
  const delai = moyenne(delais);
  const duree = moyenne(durees);
  const estimee = moyenne(interventions.map(({ dureeEstimeeMin }) => dureeEstimeeMin));
  return {
    nombreInterventions: interventions.length,
    delaiMoyenHeures: delai === null ? null : Math.round(delai * 10) / 10,
    dureeMoyenneMin: duree === null ? null : Math.round(duree),
    dureeEstimeeMoyenneMin: estimee === null ? null : Math.round(estimee),
  };
}

function tempsDeTraitement(jeu: JeuDeDemonstration, periode: PeriodeEnJours): TempsDeTraitement {
  const terminees = toutesLesInterventions(jeu).filter(
    (i) =>
      i.statut === 'TERMINEE' &&
      i.demarreeLe !== null &&
      instantDansLaPeriode(i.termineeLe, periode),
  );
  const types = [...new Set(terminees.map(({ type }) => type.libelle))].sort((a, b) =>
    a.localeCompare(b, 'fr'),
  );
  return {
    ...periode,
    parType: types.map((typeIntervention) => ({
      typeIntervention,
      ...mesures(terminees.filter(({ type }) => type.libelle === typeIntervention)),
    })),
    ensemble: mesures(terminees),
  };
}

function alertes(jeu: JeuDeDemonstration, maintenant: Date): Alertes {
  const instant = maintenant.getTime();
  const interventions = toutesLesInterventions(jeu);
  const creeeAvant = (i: Intervention, delai: number) => Date.parse(i.creeLe) < instant - delai;
  const parAnciennete = (a: Intervention, b: Intervention) =>
    Date.parse(a.creeLe) - Date.parse(b.creeLe) || a.id - b.id;
  const aPlanifier = interventions.filter(({ statut }) => statut === 'A_PLANIFIER');
  const enRetard = interventions
    .filter(
      (i) =>
        i.statut === 'PLANIFIEE' &&
        i.debutPrevu !== null &&
        Date.parse(i.debutPrevu) < instant - 15 * MINUTE_MS,
    )
    .sort((a, b) => Date.parse(a.debutPrevu ?? '') - Date.parse(b.debutPrevu ?? '') || a.id - b.id)
    .map((i) => ({ ...i, enRetard: true }));
  const limiter = (liste: Intervention[]) => liste.slice(0, ALERTES_PAR_LISTE_MAXIMUM);
  return {
    urgencesNonPlanifiees: limiter(
      aPlanifier
        .filter((i) => i.urgence === 'URGENTE' && creeeAvant(i, 4 * HEURE_MS))
        .sort(parAnciennete),
    ),
    enAttente: limiter(aPlanifier.filter((i) => creeeAvant(i, 48 * HEURE_MS)).sort(parAnciennete)),
    enRetard: limiter(enRetard),
  };
}

export function creerHandlersTableauDeBord(
  jeu: JeuDeDemonstration,
  { urlApi, aujourdhui, maintenant }: Options,
): HttpHandler[] {
  return [
    http.get(urlApi('/dashboard/activity'), ({ request }) =>
      HttpResponse.json(activite(jeu, periodeDemandee(request, aujourdhui()))),
    ),
    http.get(urlApi('/dashboard/processing-time'), ({ request }) => {
      // US27 est réservée à l'administrateur, comme dans l'API.
      if (compteConnecte()?.role !== 'ADMIN') return erreur(403, 'Accès refusé.');
      return HttpResponse.json(tempsDeTraitement(jeu, periodeDemandee(request, aujourdhui())));
    }),
    http.get(urlApi('/dashboard/alerts'), () => HttpResponse.json(alertes(jeu, maintenant()))),
  ];
}
