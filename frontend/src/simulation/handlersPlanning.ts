import { http, HttpResponse, type HttpHandler } from 'msw';
import type {
  Affectation,
  DateIso,
  Intervention,
  ListePaginee,
  NouvelleTournee,
  Planning,
  Tournee,
} from '../api/types';
import { heureMetier } from '../commun/dates';
import { creneau } from '../planning/presentation';
import { type JeuDeDemonstration, planifier } from './donneesDemonstration';
import { estUnIdentifiant } from './validationSimulee';

/*
 * Simulation en mémoire des routes de planification, fidèle au contrat (docs/api.md, 6.7) mais
 * simplifiée : à l'affectation, seuls le chevauchement dans la tournée (RG09) et le rang (RG13,
 * RG15, RG16) sont contrôlés. Les vraies règles sont dans l'API (#19).
 */

/** Technicien « connecté » du mode simulé, faute d'authentification (#13). */
const TECHNICIEN_CONNECTE_ID = 1;

function chevauche(a: Intervention, debut: Date, fin: Date): boolean {
  if (!a.debutPrevu || !a.finPrevue) return false;
  return debut < new Date(a.finPrevue) && fin > new Date(a.debutPrevu);
}

function erreur(statusCode: number, message: string | string[]) {
  return HttpResponse.json({ statusCode, message }, { status: statusCode });
}

/** Mêmes refus que l'API (regles-planification.ts, rangDInsertion) ; null si le rang est permis. */
function refusDuRang(interventions: Intervention[], rang: number) {
  const dernierRang = interventions.length + 1;
  if (rang < 1 || rang > dernierRang) {
    return erreur(400, `ordreTournee doit être compris entre 1 et ${dernierRang}.`);
  }
  const figee = interventions.slice(rang - 1).find(({ statut }) => statut !== 'PLANIFIEE');
  if (!figee) return null;
  return erreur(
    400,
    `Impossible d’insérer avant l’intervention n° ${figee.id} (${figee.statut}) : sa place ne peut plus changer.`,
  );
}

export function creerHandlersPlanning(
  jeu: JeuDeDemonstration,
  options: { urlApi: (chemin: string) => string; aujourdhui: () => DateIso },
): HttpHandler[] {
  const { urlApi } = options;
  let prochainIdTournee = 1000;

  function trouverTournee(id: number) {
    for (const technicien of jeu.techniciens) {
      const tournee = technicien.tournees.find((candidate) => candidate.id === id);
      if (tournee) return { technicien, tournee };
    }
    return null;
  }

  function versTournee(tourneeId: number): Tournee | null {
    const trouvee = trouverTournee(tourneeId);
    if (!trouvee) return null;
    const { id, nom, prenom, telephone, couleurPlanning } = trouvee.technicien;
    return { ...trouvee.tournee, technicien: { id, nom, prenom, telephone, couleurPlanning } };
  }

  return [
    http.get(urlApi('/tours'), ({ request }) => {
      const parametres = new URL(request.url).searchParams;
      const du = parametres.get('du') ?? '';
      const au = parametres.get('au') ?? '';
      const planning: Planning = {
        du,
        au,
        // Comme l'API : les techniciens en service seulement, une fiche archivée sort du planning.
        techniciens: jeu.techniciens
          .filter(({ archive }) => !archive)
          .map(({ id, nom, prenom, telephone, couleurPlanning, indisponibilites, tournees }) => ({
            id,
            nom,
            prenom,
            telephone,
            couleurPlanning,
            indisponibilites,
            tournees: tournees.filter(({ dateTournee }) => dateTournee >= du && dateTournee <= au),
          })),
      };
      return HttpResponse.json(planning);
    }),

    http.get(urlApi('/tours/me/today'), () => {
      const technicien = jeu.techniciens.find(({ id }) => id === TECHNICIEN_CONNECTE_ID);
      const tournee = technicien?.tournees.find(
        ({ dateTournee }) => dateTournee === options.aujourdhui(),
      );
      if (!tournee) return new HttpResponse(null, { status: 204 });
      return HttpResponse.json(versTournee(tournee.id));
    }),

    http.post(urlApi('/tours'), async ({ request }) => {
      const corps = (await request.json()) as NouvelleTournee;
      const technicien = jeu.techniciens.find(({ id }) => id === corps.technicienId);
      if (!technicien) return erreur(404, 'Technicien introuvable.');
      if (technicien.tournees.some(({ dateTournee }) => dateTournee === corps.dateTournee)) {
        return erreur(409, 'Ce technicien a déjà une tournée ce jour-là.');
      }
      const tournee = {
        id: prochainIdTournee++,
        dateTournee: corps.dateTournee,
        interventions: [],
      };
      technicien.tournees.push(tournee);
      return HttpResponse.json(versTournee(tournee.id), { status: 201 });
    }),

    http.post(urlApi('/tours/:id/interventions'), async ({ params, request }) => {
      const trouvee = trouverTournee(Number(params.id));
      if (!trouvee) return erreur(404, 'Tournée introuvable.');
      const corps = (await request.json()) as Affectation;
      if (corps.ordreTournee !== undefined && !estUnIdentifiant(corps.ordreTournee)) {
        return erreur(400, ['ordreTournee doit être un entier positif']);
      }
      const indexAPlanifier = jeu.interventionsAPlanifier.findIndex(
        ({ id }) => id === corps.interventionId,
      );
      if (indexAPlanifier === -1) return erreur(400, "Cette intervention n'est pas à planifier.");

      const { tournee } = trouvee;
      const rang = corps.ordreTournee ?? tournee.interventions.length + 1;
      const candidate = planifier(
        jeu.interventionsAPlanifier[indexAPlanifier],
        tournee.dateTournee,
        heureMetier(corps.debutPrevu),
        rang,
      );
      const debut = new Date(corps.debutPrevu);
      const fin = new Date(debut.getTime() + candidate.dureeEstimeeMin * 60_000);
      const conflit = tournee.interventions.find((existante) => chevauche(existante, debut, fin));
      if (conflit) {
        return erreur(
          409,
          `Ce créneau chevauche l'intervention n° ${conflit.id} (${creneau(conflit)}).`,
        );
      }
      const refus = refusDuRang(tournee.interventions, rang);
      if (refus) return refus;
      jeu.interventionsAPlanifier.splice(indexAPlanifier, 1);
      tournee.interventions.splice(rang - 1, 0, candidate);
      tournee.interventions.forEach(
        (intervention, index) => (intervention.ordreTournee = index + 1),
      );
      return HttpResponse.json(versTournee(tournee.id));
    }),

    // US25 : comme l'API, l'urgence va au rang demandé et les étapes suivantes qui la chevauchent
    // sont décalées en cascade ; avec ?simulation=true, rien n'est modifié. Simplifié : les
    // indisponibilités (RG10) ne sont pas contrôlées.
    http.post(urlApi('/tours/:id/urgent-insertions'), async ({ params, request }) => {
      const trouvee = trouverTournee(Number(params.id));
      if (!trouvee) return erreur(404, 'Tournée introuvable.');
      const simulation = new URL(request.url).searchParams.get('simulation') === 'true';
      const corps = (await request.json()) as Required<Affectation>;
      const indexAPlanifier = jeu.interventionsAPlanifier.findIndex(
        ({ id }) => id === corps.interventionId,
      );
      if (indexAPlanifier === -1) return erreur(400, "Cette intervention n'est pas à planifier.");
      const { tournee } = trouvee;
      const rang = corps.ordreTournee;
      const refus = refusDuRang(tournee.interventions, rang);
      if (refus) return refus;
      const urgence = planifier(
        jeu.interventionsAPlanifier[indexAPlanifier],
        tournee.dateTournee,
        heureMetier(corps.debutPrevu),
        rang,
      );
      const finDeLUrgence = new Date(urgence.finPrevue as string);
      const avant = tournee.interventions.slice(0, rang - 1);
      const conflit = avant.find((etape) =>
        chevauche(etape, new Date(urgence.debutPrevu as string), finDeLUrgence),
      );
      if (conflit) {
        return erreur(
          409,
          `Le technicien a déjà l’intervention n° ${conflit.id} sur ce créneau (${creneau(conflit)}).`,
        );
      }

      // Copies : en simulation, les étapes du jeu ne doivent pas bouger.
      const suivantes = tournee.interventions.slice(rang - 1).map((etape) => ({ ...etape }));
      const decalees: { interventionId: number; ancienDebut: string; nouveauDebut: string }[] = [];
      let finPrecedente = finDeLUrgence;
      for (const etape of suivantes) {
        const duree = etape.dureeEstimeeMin * 60_000;
        const debut = new Date(etape.debutPrevu as string);
        if (debut >= finPrecedente) {
          finPrecedente = new Date(debut.getTime() + duree);
          continue;
        }
        decalees.push({
          interventionId: etape.id,
          ancienDebut: etape.debutPrevu as string,
          nouveauDebut: finPrecedente.toISOString(),
        });
        etape.debutPrevu = finPrecedente.toISOString();
        finPrecedente = new Date(finPrecedente.getTime() + duree);
        etape.finPrevue = finPrecedente.toISOString();
      }
      const apresFermeture = suivantes
        .filter(({ id }) => decalees.some(({ interventionId }) => interventionId === id))
        .filter(({ finPrevue }) => heureMetier(finPrevue as string) > '19:00')
        .map(({ id }) => id);
      const interventions = [...avant, urgence, ...suivantes].map((etape, index) => ({
        ...etape,
        ordreTournee: index + 1,
      }));
      if (!simulation) {
        jeu.interventionsAPlanifier.splice(indexAPlanifier, 1);
        tournee.interventions = interventions;
      }
      return HttpResponse.json({
        simulation,
        tournee: { ...versTournee(tournee.id), interventions },
        decalees,
        apresFermeture,
      });
    }),

    // RG04 : comme l'API, seule une intervention planifiée se retire ; les suivantes remontent.
    http.delete(urlApi('/tours/:id/interventions/:interventionId'), ({ params }) => {
      const trouvee = trouverTournee(Number(params.id));
      if (!trouvee) return erreur(404, 'Tournée introuvable.');
      const { tournee } = trouvee;
      const rang = tournee.interventions.findIndex(
        ({ id }) => id === Number(params.interventionId),
      );
      if (rang === -1) return erreur(404, "Cette intervention n'est pas dans cette tournée.");
      const retiree = tournee.interventions[rang];
      if (retiree.statut !== 'PLANIFIEE') {
        return erreur(400, 'Seule une intervention planifiée peut être retirée de la tournée.');
      }
      tournee.interventions.splice(rang, 1);
      tournee.interventions.forEach(
        (intervention, index) => (intervention.ordreTournee = index + 1),
      );
      jeu.interventionsAPlanifier.push({
        ...retiree,
        statut: 'A_PLANIFIER',
        debutPrevu: null,
        finPrevue: null,
        ordreTournee: null,
        enRetard: false,
        tournee: null,
      });
      return HttpResponse.json(versTournee(tournee.id));
    }),

    // US22 : mêmes refus que l'API (regles-planification.ts, nouveauxRangs).
    http.put(urlApi('/tours/:id/order'), async ({ params, request }) => {
      const trouvee = trouverTournee(Number(params.id));
      if (!trouvee) return erreur(404, 'Tournée introuvable.');
      const { tournee } = trouvee;
      const { interventionIds } = (await request.json()) as { interventionIds: number[] };
      const nouvelOrdre = interventionIds.flatMap(
        (id) => tournee.interventions.find((intervention) => intervention.id === id) ?? [],
      );
      const memeContenu =
        interventionIds.length === tournee.interventions.length &&
        nouvelOrdre.length === interventionIds.length &&
        new Set(interventionIds).size === interventionIds.length;
      if (!memeContenu) {
        return erreur(
          400,
          'Le nouvel ordre doit contenir exactement les interventions de la tournée, une seule fois chacune.',
        );
      }
      const deplacee = nouvelOrdre.find(
        (intervention, index) =>
          intervention.statut !== 'PLANIFIEE' && intervention.ordreTournee !== index + 1,
      );
      if (deplacee) {
        return erreur(400, `L’intervention n° ${deplacee.id} ne peut plus changer de place.`);
      }
      nouvelOrdre.forEach((intervention, index) => (intervention.ordreTournee = index + 1));
      tournee.interventions = nouvelOrdre;
      return HttpResponse.json(versTournee(tournee.id));
    }),

    http.get(urlApi('/interventions'), () => {
      const liste: ListePaginee<Intervention> = {
        data: jeu.interventionsAPlanifier,
        meta: { page: 1, limit: 100, total: jeu.interventionsAPlanifier.length, totalPages: 1 },
      };
      return HttpResponse.json(liste);
    }),
  ];
}
