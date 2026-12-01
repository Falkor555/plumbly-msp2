import { http, HttpResponse, type HttpHandler } from 'msw';
import type {
  DateIso,
  EntreeHistorique,
  FinDIntervention,
  Intervention,
  PersonneResume,
  StatutIntervention,
} from '../api/types';
import { jourMetier } from '../commun/dates';
import { BOM, type CelluleCsv, ecrireCsv } from './csvSimule';
import type { JeuDeDemonstration } from './donneesDemonstration';

/*
 * Simulation en mémoire des routes de terrain (docs/api.md, 6.3) : démarrer, terminer avec ou
 * sans signature, compléter le compte rendu, lire la signature ; et, pour le bureau, l'historique
 * des statuts (US19) et l'export CSV de la liste (US29). Seules les règles qui changent ce
 * que voit l'écran sont reprises, avec les messages de l'API ; les vraies règles sont dans le back.
 */

const STATUTS_EN_TOUTES_LETTRES: Record<StatutIntervention, string> = {
  A_PLANIFIER: 'à planifier',
  PLANIFIEE: 'planifiée',
  EN_COURS: 'en cours',
  TERMINEE: 'terminée',
  ANNULEE: 'annulée',
};

// L'empreinte n'est pas calculée ici : seul le serveur en a besoin.
const EMPREINTE_FICTIVE = '3f8a'.repeat(16);

/** Colonnes de GET /interventions/export (docs/api.md 6.12), sans coordonnées du client. */
const COLONNES_EXPORT_INTERVENTIONS = [
  'id',
  'cree_le',
  'client',
  'code_postal',
  'ville',
  'type_intervention',
  'description',
  'urgence',
  'statut',
  'duree_estimee_min',
  'debut_prevu',
  'technicien',
  'ordre_tournee',
  'terminee_le',
  'signee',
];

/** Le technicien vient de la tournée qui contient l'intervention : le jeu ne le recopie pas. */
function versLigneExport(
  intervention: Intervention,
  technicien: PersonneResume | null,
): CelluleCsv[] {
  return [
    intervention.id,
    intervention.creeLe,
    intervention.client.nomAffiche,
    intervention.adresse.codePostal,
    intervention.adresse.ville,
    intervention.type.libelle,
    intervention.description,
    intervention.urgence,
    intervention.statut,
    intervention.dureeEstimeeMin,
    intervention.debutPrevu,
    technicien ? `${technicien.prenom} ${technicien.nom}` : null,
    intervention.ordreTournee,
    intervention.termineeLe,
    intervention.signature ? 'oui' : 'non',
  ];
}

type Auteur = NonNullable<EntreeHistorique['auteur']>;

function versAuteur(personne: PersonneResume, role: Auteur['role']): Auteur {
  return { id: personne.id, nom: personne.nom, prenom: personne.prenom, role };
}

/** Transitions d'une intervention en tournée, dans l'ordre où elles se produisent (RG07). */
const TRANSITIONS: Array<[StatutIntervention, StatutIntervention]> = [
  ['A_PLANIFIER', 'PLANIFIEE'],
  ['PLANIFIEE', 'EN_COURS'],
  ['EN_COURS', 'TERMINEE'],
];

/**
 * Historique reconstitué à partir du statut et des dates de l'intervention, comme l'écrirait le
 * back à chaque transition : la simulation n'a pas de journal. Une date absente du jeu de
 * démonstration est remplacée par la dernière mise à jour. Du plus récent au plus ancien.
 */
function historiqueSimule(
  intervention: Intervention,
  technicienDeLaTournee: PersonneResume,
): EntreeHistorique[] {
  const gestionnaire = versAuteur(intervention.createur, 'GESTIONNAIRE');
  const technicien = versAuteur(technicienDeLaTournee, 'TECHNICIEN');
  const atteintes = TRANSITIONS.findIndex(([, apres]) => apres === intervention.statut) + 1;
  const dates = [
    intervention.majLe,
    intervention.demarreeLe ?? intervention.majLe,
    intervention.termineeLe ?? intervention.majLe,
  ];
  const entrees: EntreeHistorique[] = TRANSITIONS.slice(0, atteintes).map(
    ([avant, apres], rang) => ({
      date: dates[rang],
      action: 'STATUT_MODIFIE',
      auteur: rang === 0 ? gestionnaire : technicien,
      avant: { statut: avant },
      apres: { statut: apres },
    }),
  );
  if (intervention.signature) {
    entrees.push({
      date: intervention.signature.signeeLe,
      action: 'SIGNATURE_ENREGISTREE',
      auteur: technicien,
      contexte: { empreinte: EMPREINTE_FICTIVE },
    });
  }
  return entrees.reverse();
}

function erreur(statusCode: number, message: string | string[]) {
  return HttpResponse.json({ statusCode, message }, { status: statusCode });
}

interface Options {
  urlApi: (chemin: string) => string;
  aujourdhui: () => DateIso;
  maintenant?: () => Date;
}

export function creerHandlersInterventions(
  jeu: JeuDeDemonstration,
  { urlApi, aujourdhui, maintenant = () => new Date() }: Options,
): HttpHandler[] {
  function trouverDansUneTournee(id: number) {
    for (const technicien of jeu.techniciens) {
      for (const tournee of technicien.tournees) {
        const intervention = tournee.interventions.find((candidate) => candidate.id === id);
        if (intervention) return { technicien, tournee, intervention };
      }
    }
    return null;
  }

  function statutRefuse(intervention: Intervention, verbe: string) {
    return erreur(
      400,
      `Impossible ${verbe} une intervention ${STATUTS_EN_TOUTES_LETTRES[intervention.statut]}.`,
    );
  }

  function lignesDeLExport(): CelluleCsv[][] {
    const enTournee = jeu.techniciens.flatMap((technicien) =>
      technicien.tournees.flatMap((tournee) =>
        tournee.interventions.map((intervention) => versLigneExport(intervention, technicien)),
      ),
    );
    const aPlanifier = jeu.interventionsAPlanifier.map((intervention) =>
      versLigneExport(intervention, null),
    );
    return [...aPlanifier, ...enTournee];
  }

  return [
    // Avant GET /interventions/:id, qui lirait « export » comme un identifiant. Les filtres ne
    // sont pas repris : la liste simulée (handlersPlanning.ts) ne filtre pas non plus.
    http.get(urlApi('/interventions/export'), () => {
      return HttpResponse.text(BOM + ecrireCsv(COLONNES_EXPORT_INTERVENTIONS, lignesDeLExport()), {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="interventions-${jourMetier(maintenant())}.csv"`,
        },
      });
    }),

    http.get(urlApi('/interventions/:id/history'), ({ params }) => {
      const trouvee = trouverDansUneTournee(Number(params.id));
      if (!trouvee) return erreur(404, 'Intervention introuvable.');
      return HttpResponse.json(historiqueSimule(trouvee.intervention, trouvee.technicien));
    }),

    http.get(urlApi('/interventions/:id'), ({ params }) => {
      const trouvee = trouverDansUneTournee(Number(params.id));
      if (!trouvee) return erreur(404, 'Intervention introuvable.');
      return HttpResponse.json(trouvee.intervention);
    }),

    http.post(urlApi('/interventions/:id/start'), ({ params }) => {
      const trouvee = trouverDansUneTournee(Number(params.id));
      if (!trouvee) return erreur(404, 'Intervention introuvable.');
      const { tournee, intervention } = trouvee;
      if (intervention.statut !== 'PLANIFIEE') return statutRefuse(intervention, 'de démarrer');
      if (tournee.dateTournee !== aujourdhui()) {
        return erreur(
          400,
          `Cette intervention est prévue le ${tournee.dateTournee} : elle ne peut être démarrée que ce jour-là.`,
        );
      }
      Object.assign(intervention, { statut: 'EN_COURS', demarreeLe: maintenant().toISOString() });
      return HttpResponse.json(intervention);
    }),

    http.post(urlApi('/interventions/:id/complete'), async ({ params, request }) => {
      const trouvee = trouverDansUneTournee(Number(params.id));
      if (!trouvee) return erreur(404, 'Intervention introuvable.');
      const { technicien, intervention } = trouvee;
      // Le corps est facultatif : sans compte rendu ni signature, l'écran n'envoie rien.
      const texte = await request.text();
      const fin = (texte ? JSON.parse(texte) : {}) as FinDIntervention;
      if (fin.signature && !fin.compteRendu?.trim()) {
        return erreur(400, ['compteRendu est obligatoire']);
      }
      if (intervention.statut !== 'EN_COURS') return statutRefuse(intervention, 'de terminer');
      const termineeLe = maintenant().toISOString();
      Object.assign(intervention, {
        statut: 'TERMINEE',
        termineeLe,
        compteRendu: fin.compteRendu?.trim() ?? intervention.compteRendu,
        signature: fin.signature
          ? { nomSignataire: fin.signature.nomSignataire.trim(), signeeLe: termineeLe }
          : null,
      });
      if (fin.signature && intervention.signature) {
        jeu.signatures[intervention.id] = {
          ...intervention.signature,
          auteur: { id: technicien.id, nom: technicien.nom, prenom: technicien.prenom },
          empreinte: EMPREINTE_FICTIVE,
          integre: true,
          image: fin.signature.image,
        };
      }
      return HttpResponse.json(intervention);
    }),

    http.patch(urlApi('/interventions/:id/report'), async ({ params, request }) => {
      const trouvee = trouverDansUneTournee(Number(params.id));
      if (!trouvee) return erreur(404, 'Intervention introuvable.');
      const { intervention } = trouvee;
      const { compteRendu } = (await request.json()) as { compteRendu?: string };
      if (intervention.statut !== 'TERMINEE') {
        return erreur(
          400,
          `Le compte rendu se complète sur une intervention terminée (statut actuel : ${STATUTS_EN_TOUTES_LETTRES[intervention.statut]}).`,
        );
      }
      if (intervention.signature) {
        return erreur(400, 'Le compte rendu d’une intervention signée ne se modifie plus.');
      }
      if (!compteRendu?.trim()) return erreur(400, ['compteRendu ne peut pas être vide']);
      intervention.compteRendu = compteRendu.trim();
      return HttpResponse.json(intervention);
    }),

    http.get(urlApi('/interventions/:id/signature'), ({ params }) => {
      const id = Number(params.id);
      if (!trouverDansUneTournee(id)) return erreur(404, 'Intervention introuvable.');
      const signature = jeu.signatures[id];
      if (!signature) return erreur(404, 'Cette intervention n’a pas été signée.');
      return HttpResponse.json(signature);
    }),
  ];
}
