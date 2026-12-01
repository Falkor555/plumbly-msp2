import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import type {
  EntreeHistorique,
  Intervention,
  StatutIntervention,
  TypeIntervention,
} from '../api/types';
import { fabriquerIntervention, planifier } from '../simulation/donneesDemonstration';
import { serveurApi, urlApi } from '../test/msw/serveur';
import { PageFicheIntervention } from './PageFicheIntervention';

const TYPES: TypeIntervention[] = [
  { id: 40, libelle: 'Recherche de fuite', dureeDefautMin: 60 },
  { id: 3, libelle: 'Débouchage', dureeDefautMin: 45 },
];

/** Intervention n° 4, type n° 40 (fabriquerIntervention multiplie l'identifiant par 10). */
function intervention(statut: StatutIntervention = 'A_PLANIFIER'): Intervention {
  return {
    ...fabriquerIntervention({
      id: 4,
      client: 'Mme Hoarau',
      type: 'Recherche de fuite',
      ville: 'Saint-Denis',
      dureeEstimeeMin: 60,
    }),
    statut,
  };
}

/** Planifiée dans la tournée de Kévin Hoarau du 24 novembre. */
function interventionPlanifiee(): Intervention {
  return {
    ...planifier(intervention(), '2026-11-24', '08:00', 1),
    tournee: {
      id: 11,
      dateTournee: '2026-11-24',
      technicien: { id: 2, nom: 'Hoarau', prenom: 'Kévin' },
    },
  };
}

interface Appels {
  modifications: unknown[];
  annulations: unknown[];
}

/** GET de la fiche et des types ; PATCH et annulation renvoient l'intervention changée. */
function simulerApi(depart: Intervention = intervention()): Appels {
  const appels: Appels = { modifications: [], annulations: [] };
  serveurApi.use(
    http.get(urlApi('/intervention-types'), () => HttpResponse.json(TYPES)),
    http.get(urlApi('/interventions/4'), () => HttpResponse.json(depart)),
    http.patch(urlApi('/interventions/4'), async ({ request }) => {
      const corps = (await request.json()) as Partial<Intervention>;
      appels.modifications.push(corps);
      return HttpResponse.json({ ...depart, ...corps });
    }),
    http.post(urlApi('/interventions/4/cancel'), async ({ request }) => {
      const corps = (await request.json()) as { motif: string };
      appels.annulations.push(corps);
      return HttpResponse.json({
        ...depart,
        statut: 'ANNULEE',
        motifAnnulation: corps.motif,
        tournee: null,
        debutPrevu: null,
        finPrevue: null,
      });
    }),
  );
  return appels;
}

function afficher(chemin = '/interventions/4') {
  return render(
    <MemoryRouter initialEntries={[chemin]}>
      <Routes>
        <Route path="/interventions/:id" element={<PageFicheIntervention />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('fiche d’une intervention (US16)', () => {
  it('US16 : affiche le client, l’adresse, la description et l’état de l’intervention', async () => {
    simulerApi();
    afficher();

    expect(
      await screen.findByRole('heading', { name: 'Recherche de fuite · Mme Hoarau' }),
    ).toBeInTheDocument();
    expect(screen.getByText('À planifier')).toBeInTheDocument();
    expect(screen.getByText('4 rue des Flamboyants')).toBeInTheDocument();
    expect(screen.getByText('Recherche de fuite chez Mme Hoarau')).toBeInTheDocument();
    expect(screen.getByText('Non affectée')).toBeInTheDocument();
  });

  it('RGAA 1.3.1 : la liste des rubriques ne contient que des groupes terme / définition', async () => {
    simulerApi();
    const { container } = afficher();
    await screen.findByRole('heading', { name: 'Recherche de fuite · Mme Hoarau' });

    const liste = container.querySelector('dl') as HTMLDListElement;
    const enfants = Array.from(liste.children);
    expect(enfants.length).toBeGreaterThan(0);
    for (const enfant of enfants) {
      expect(enfant.tagName).toBe('DIV');
      expect(Array.from(enfant.children).map(({ tagName }) => tagName)).toEqual(['DT', 'DD']);
    }
  });

  it('US24 : propose d’appeler le client et d’ouvrir l’itinéraire vers l’adresse', async () => {
    simulerApi();
    afficher();

    expect(await screen.findByRole('link', { name: 'Appeler Mme Hoarau' })).toHaveAttribute(
      'href',
      'tel:0692123456',
    );
    expect(screen.getByRole('link', { name: 'Itinéraire (nouvel onglet)' })).toHaveAttribute(
      'href',
      expect.stringContaining('destination=4%20rue%20des%20Flamboyants%2C%2097400%20Saint-Denis'),
    );
  });

  it('US16 : modifie l’urgence et la description, en n’envoyant que les champs changés', async () => {
    const appels = simulerApi();
    afficher();

    await userEvent.click(await screen.findByRole('button', { name: 'Modifier' }));
    const formulaire = screen.getByRole('form', { name: 'Modifier l’intervention' });
    expect(within(formulaire).getByLabelText('Durée estimée (minutes)')).toHaveValue(60);
    await userEvent.click(within(formulaire).getByRole('radio', { name: 'Prioritaire' }));
    const description = within(formulaire).getByLabelText('Description de la demande');
    await userEvent.clear(description);
    await userEvent.type(description, 'Fuite au plafond de la salle de bain');
    await userEvent.click(within(formulaire).getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Modifications enregistrées.');
    expect(appels.modifications).toEqual([
      { urgence: 'PRIORITAIRE', description: 'Fuite au plafond de la salle de bain' },
    ]);
    expect(screen.getByText('Fuite au plafond de la salle de bain')).toBeInTheDocument();
    expect(screen.getByText('Prioritaire')).toBeInTheDocument();
  });

  it('US16 : n’appelle pas l’API quand rien n’a changé', async () => {
    const appels = simulerApi();
    afficher();

    await userEvent.click(await screen.findByRole('button', { name: 'Modifier' }));
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Aucune modification à enregistrer.');
    expect(appels.modifications).toHaveLength(0);
  });

  it('US16 : refuse une durée hors limites dans la modification, sans appeler l’API', async () => {
    const appels = simulerApi();
    afficher();

    await userEvent.click(await screen.findByRole('button', { name: 'Modifier' }));
    const duree = screen.getByLabelText('Durée estimée (minutes)');
    await userEvent.clear(duree);
    await userEvent.type(duree, '5');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'La durée estimée doit être un nombre entier de minutes, entre 15 et 720.',
    );
    expect(appels.modifications).toHaveLength(0);
  });

  it('US16 : « Abandonner » referme le formulaire sans rien envoyer ni garder la saisie', async () => {
    const appels = simulerApi();
    afficher();

    await userEvent.click(await screen.findByRole('button', { name: 'Modifier' }));
    const description = screen.getByLabelText('Description de la demande');
    await userEvent.clear(description);
    await userEvent.type(description, 'Texte abandonné');
    await userEvent.click(screen.getByRole('button', { name: 'Abandonner' }));

    expect(screen.queryByRole('form', { name: 'Modifier l’intervention' })).not.toBeInTheDocument();
    expect(screen.getByText('Recherche de fuite chez Mme Hoarau')).toBeInTheDocument();
    expect(screen.queryByText('Texte abandonné')).not.toBeInTheDocument();
    expect(appels.modifications).toHaveLength(0);
  });

  it('RG09 : affiche le conflit renvoyé par l’API et garde la saisie', async () => {
    simulerApi(interventionPlanifiee());
    serveurApi.use(
      http.patch(urlApi('/interventions/4'), () =>
        HttpResponse.json(
          { statusCode: 409, message: 'Cette durée chevauche l’intervention suivante.' },
          { status: 409 },
        ),
      ),
    );
    afficher();

    await userEvent.click(await screen.findByRole('button', { name: 'Modifier' }));
    const duree = screen.getByLabelText('Durée estimée (minutes)');
    await userEvent.clear(duree);
    await userEvent.type(duree, '240');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Cette durée chevauche l’intervention suivante.',
    );
    expect(duree).toHaveValue(240);
  });

  it('US16 et RG05 : annule l’intervention avec un motif', async () => {
    const appels = simulerApi();
    afficher();

    await userEvent.click(await screen.findByRole('button', { name: 'Annuler l’intervention' }));
    const fenetre = screen.getByRole('dialog', { name: 'Annuler l’intervention' });
    await userEvent.type(within(fenetre).getByLabelText('Motif de l’annulation'), 'Client parti');
    await userEvent.click(within(fenetre).getByRole('button', { name: 'Confirmer l’annulation' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Intervention annulée.');
    expect(appels.annulations).toEqual([{ motif: 'Client parti' }]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Client parti')).toBeInTheDocument();
    // RG06 : une intervention annulée ne se modifie plus.
    expect(screen.queryByRole('button', { name: 'Modifier' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Annuler l’intervention' }),
    ).not.toBeInTheDocument();
  });

  it('RG05 : refuse une annulation sans motif, sans appeler l’API', async () => {
    const appels = simulerApi();
    afficher();

    await userEvent.click(await screen.findByRole('button', { name: 'Annuler l’intervention' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer l’annulation' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Indiquez le motif de l’annulation.');
    expect(appels.annulations).toHaveLength(0);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('US16 : prévient que l’annulation retire l’intervention de sa tournée', async () => {
    simulerApi(interventionPlanifiee());
    afficher();

    await userEvent.click(await screen.findByRole('button', { name: 'Annuler l’intervention' }));

    expect(screen.getByRole('dialog')).toHaveTextContent(
      /Elle sera retirée de la tournée de Kévin Hoarau/,
    );
  });

  it('RG15 : une intervention en cours s’annule encore, mais ne se modifie plus', async () => {
    simulerApi(intervention('EN_COURS'));
    afficher();

    expect(
      await screen.findByRole('button', { name: 'Annuler l’intervention' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Modifier' })).not.toBeInTheDocument();
    expect(
      screen.getByText('En cours : elle ne se modifie plus, mais peut encore être annulée.'),
    ).toBeInTheDocument();
  });

  it('RG06 : une intervention terminée ne propose ni modification ni annulation', async () => {
    simulerApi(intervention('TERMINEE'));
    afficher();

    expect(
      await screen.findByText('Cette intervention est terminée : elle ne se modifie plus.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Modifier' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Annuler l’intervention' }),
    ).not.toBeInTheDocument();
  });

  it('US16 : signale une intervention introuvable', async () => {
    serveurApi.use(
      http.get(urlApi('/intervention-types'), () => HttpResponse.json(TYPES)),
      http.get(urlApi('/interventions/99'), () =>
        HttpResponse.json(
          { statusCode: 404, message: 'Intervention introuvable.' },
          { status: 404 },
        ),
      ),
    );
    afficher('/interventions/99');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "L'élément demandé est introuvable.",
    );
    expect(screen.getByRole('link', { name: 'Retour à la liste' })).toHaveAttribute(
      'href',
      '/interventions',
    );
  });

  it('US16 : ne demande rien à l’API pour un numéro d’intervention invalide', async () => {
    afficher('/interventions/abc');
    // Aucun handler : une requête partie ferait échouer le test (onUnhandledFrame: 'error' dans src/test/setup.ts).
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});

/** Historique de l'intervention n° 4 : chaque lecture est comptée. */
function simulerHistorique(...reponses: Array<() => Response>): { lectures: number } {
  const compteur = { lectures: 0 };
  serveurApi.use(
    http.get(urlApi('/interventions/4/history'), () => {
      const reponse = reponses[Math.min(compteur.lectures, reponses.length - 1)];
      compteur.lectures += 1;
      return reponse();
    }),
  );
  return compteur;
}

const GESTIONNAIRE = { id: 5, nom: 'Payet', prenom: 'Sophie', role: 'GESTIONNAIRE' } as const;
const TECHNICIEN = { id: 2, nom: 'Hoarau', prenom: 'Kévin', role: 'TECHNICIEN' } as const;

/** Du plus récent au plus ancien, comme le renvoie l'API. */
const HISTORIQUE_TERMINEE: EntreeHistorique[] = [
  {
    date: '2026-11-24T06:10:00.000Z',
    action: 'SIGNATURE_ENREGISTREE',
    auteur: TECHNICIEN,
    contexte: { empreinte: 'a'.repeat(64) },
  },
  {
    date: '2026-11-24T06:10:00.000Z',
    action: 'STATUT_MODIFIE',
    auteur: TECHNICIEN,
    avant: { statut: 'EN_COURS' },
    apres: { statut: 'TERMINEE' },
  },
  {
    date: '2026-11-24T04:05:00.000Z',
    action: 'STATUT_MODIFIE',
    auteur: TECHNICIEN,
    avant: { statut: 'PLANIFIEE' },
    apres: { statut: 'EN_COURS' },
  },
  {
    date: '2026-11-20T09:30:00.000Z',
    action: 'STATUT_MODIFIE',
    auteur: GESTIONNAIRE,
    avant: { statut: 'A_PLANIFIER' },
    apres: { statut: 'PLANIFIEE' },
  },
];

function sectionHistorique(): HTMLElement {
  return screen.getByRole('region', { name: 'Historique des statuts' });
}

describe('historique des statuts sur la fiche (US19)', () => {
  it('US19 : liste les changements du plus récent au plus ancien, avec la date à La Réunion et l’auteur', async () => {
    simulerApi({ ...interventionPlanifiee(), statut: 'TERMINEE' });
    simulerHistorique(() => HttpResponse.json(HISTORIQUE_TERMINEE));
    afficher();

    await screen.findByText('Planifiée → En cours');
    const entrees = within(sectionHistorique()).getAllByRole('listitem');
    expect(entrees.map((entree) => entree.querySelector('p')?.textContent)).toEqual([
      'Signature du client enregistrée',
      'En cours → Terminée',
      'Planifiée → En cours',
      'À planifier → Planifiée',
    ]);
    // 06:10 UTC = 10:10 à La Réunion (UTC+4).
    expect(entrees[1]).toHaveTextContent('24/11/2026 10:10 · Kévin Hoarau (technicien)');
    expect(entrees[3]).toHaveTextContent('Sophie Payet (gestionnaire)');
    expect(within(entrees[3]).getByText('20/11/2026 13:30')).toHaveAttribute(
      'datetime',
      '2026-11-20T09:30:00.000Z',
    );
  });

  it('US19 : affiche le motif d’une annulation et l’auteur d’un compte supprimé ou inconnu', async () => {
    simulerApi({ ...intervention(), statut: 'ANNULEE', motifAnnulation: 'Client parti' });
    simulerHistorique(() =>
      HttpResponse.json<EntreeHistorique[]>([
        {
          date: '2026-11-21T08:00:00.000Z',
          action: 'INTERVENTION_ANNULEE',
          auteur: { id: 9, nom: null, prenom: null, role: 'ADMIN' },
          avant: { statut: 'PLANIFIEE' },
          apres: { statut: 'ANNULEE' },
          contexte: { motif: 'Client parti' },
        },
        {
          date: '2026-11-20T09:30:00.000Z',
          action: 'STATUT_MODIFIE',
          auteur: null,
          avant: { statut: 'A_PLANIFIER' },
          apres: { statut: 'PLANIFIEE' },
        },
      ]),
    );
    afficher();

    const annulation = (await screen.findByText('Planifiée → Annulée')).closest('li');
    expect(annulation).toHaveTextContent('Compte supprimé (administrateur)');
    expect(annulation).toHaveTextContent('Motif : Client parti');
    expect(within(sectionHistorique()).getAllByRole('listitem')[1]).toHaveTextContent(
      'Auteur inconnu',
    );
  });

  it('US19 : indique qu’aucun changement de statut n’est encore enregistré', async () => {
    simulerApi();
    simulerHistorique(() => HttpResponse.json<EntreeHistorique[]>([]));
    afficher();

    expect(await screen.findByText('Aucun changement de statut enregistré.')).toBeInTheDocument();
    expect(within(sectionHistorique()).queryByRole('list')).not.toBeInTheDocument();
  });

  it('US19 : un journal indisponible (503) n’empêche pas de modifier la fiche, et « Réessayer » relit l’historique', async () => {
    simulerApi();
    const historique = simulerHistorique(
      () =>
        HttpResponse.json(
          { statusCode: 503, message: 'Historique momentanément indisponible.' },
          { status: 503 },
        ),
      () => HttpResponse.json(HISTORIQUE_TERMINEE),
    );
    afficher();
    await screen.findByRole('heading', { name: 'Historique des statuts' });

    const alerte = await within(sectionHistorique()).findByRole('alert');
    expect(screen.getByRole('button', { name: 'Modifier' })).toBeInTheDocument();

    await userEvent.click(within(alerte).getByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByText('À planifier → Planifiée')).toBeInTheDocument();
    expect(within(sectionHistorique()).queryByRole('alert')).not.toBeInTheDocument();
    expect(historique.lectures).toBe(2);
  });

  it('US19 : relit l’historique après une annulation, qui change le statut', async () => {
    simulerApi();
    const historique = simulerHistorique(
      () => HttpResponse.json<EntreeHistorique[]>([]),
      () =>
        HttpResponse.json<EntreeHistorique[]>([
          {
            date: '2026-11-26T05:00:00.000Z',
            action: 'INTERVENTION_ANNULEE',
            auteur: GESTIONNAIRE,
            avant: { statut: 'A_PLANIFIER' },
            apres: { statut: 'ANNULEE' },
            contexte: { motif: 'Client parti' },
          },
        ]),
    );
    afficher();
    await screen.findByText('Aucun changement de statut enregistré.');

    await userEvent.click(screen.getByRole('button', { name: 'Annuler l’intervention' }));
    const fenetre = screen.getByRole('dialog', { name: 'Annuler l’intervention' });
    await userEvent.type(within(fenetre).getByLabelText('Motif de l’annulation'), 'Client parti');
    await userEvent.click(within(fenetre).getByRole('button', { name: 'Confirmer l’annulation' }));

    expect(await screen.findByText('À planifier → Annulée')).toBeInTheDocument();
    expect(historique.lectures).toBe(2);
  });

  it('US19 : une modification qui ne change pas le statut ne relit pas l’historique', async () => {
    simulerApi();
    const historique = simulerHistorique(() => HttpResponse.json<EntreeHistorique[]>([]));
    afficher();
    await screen.findByText('Aucun changement de statut enregistré.');

    await userEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    const formulaire = screen.getByRole('form', { name: 'Modifier l’intervention' });
    await userEvent.click(within(formulaire).getByRole('radio', { name: 'Prioritaire' }));
    await userEvent.click(within(formulaire).getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Modifications enregistrées.');
    expect(historique.lectures).toBe(1);
  });
});
