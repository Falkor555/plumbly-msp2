import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  creerJeuDeDemonstration,
  type JeuDeDemonstration,
  planifier,
} from '../simulation/donneesDemonstration';
import { creerHandlersPlanning } from '../simulation/handlersPlanning';
import { serveurApi, urlApi } from '../test/msw/serveur';
import { PagePlanning } from './PagePlanning';

const LUNDI = '2026-11-23';

interface RequeteEnvoyee {
  methode: string;
  chemin: string;
  corps: unknown;
}

let ecritures: RequeteEnvoyee[];
let jeu: JeuDeDemonstration;

beforeEach(() => {
  ecritures = [];
  jeu = creerJeuDeDemonstration(LUNDI);
  serveurApi.use(...creerHandlersPlanning(jeu, { urlApi, aujourdhui: () => LUNDI }));
  serveurApi.events.on('request:start', async ({ request }) => {
    if (request.method === 'GET') return;
    ecritures.push({
      methode: request.method,
      chemin: new URL(request.url).pathname.replace('/api/v1', ''),
      corps: await request.clone().json(),
    });
  });
  return () => serveurApi.events.removeAllListeners();
});

async function ouvrirAffectation(technicien: string, jour = 'lundi 23 novembre 2026') {
  const utilisateur = userEvent.setup();
  render(<PagePlanning aujourdhui={LUNDI} />);
  await utilisateur.click(
    await screen.findByRole('button', {
      name: `Affecter une intervention à ${technicien} le ${jour}`,
    }),
  );
  const fenetre = await screen.findByRole('dialog', { name: 'Affecter une intervention' });
  await within(fenetre).findByLabelText('Intervention à planifier');
  return { utilisateur, fenetre };
}

describe("affectation d'une intervention à une tournée", () => {
  it("crée la tournée du technicien qui n'en a pas, affecte l'intervention et l'affiche au planning", async () => {
    const { utilisateur, fenetre } = await ouvrirAffectation('Paul Lebon');
    expect(fenetre).toHaveTextContent('une tournée sera créée');

    await utilisateur.selectOptions(
      within(fenetre).getByLabelText('Intervention à planifier'),
      within(fenetre).getByRole('option', { name: /Rosemay Nativel/ }),
    );
    await utilisateur.clear(within(fenetre).getByLabelText('Heure de début'));
    await utilisateur.type(within(fenetre).getByLabelText('Heure de début'), '09:30');
    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Affecter' }));

    expect(
      await screen.findByRole('article', { name: /09:30–10:30, Rosemay Nativel/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(ecritures).toEqual([
      { methode: 'POST', chemin: '/tours', corps: { technicienId: 3, dateTournee: LUNDI } },
      {
        methode: 'POST',
        chemin: '/tours/1000/interventions',
        // 9 h 30 à La Réunion = 5 h 30 UTC.
        corps: { interventionId: 4, debutPrevu: '2026-11-23T05:30:00.000Z' },
      },
    ]);
  });

  it("affiche le conflit renvoyé par l'API et garde la fenêtre ouverte", async () => {
    const { utilisateur, fenetre } = await ouvrirAffectation('Jean Rivière');

    await utilisateur.selectOptions(
      within(fenetre).getByLabelText('Intervention à planifier'),
      within(fenetre).getByRole('option', { name: /Rosemay Nativel/ }),
    );
    await utilisateur.clear(within(fenetre).getByLabelText('Heure de début'));
    await utilisateur.type(within(fenetre).getByLabelText('Heure de début'), '08:30');
    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Affecter' }));

    expect(await within(fenetre).findByRole('alert')).toHaveTextContent(
      "Ce créneau chevauche l'intervention n° 1 (08:00–09:00).",
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    // La tournée existe déjà : elle n'est pas recréée.
    expect(ecritures.map(({ chemin }) => chemin)).toEqual(['/tours/10/interventions']);
  });

  it("ne recrée pas la tournée au nouvel essai quand l'affectation a échoué après sa création", async () => {
    serveurApi.use(
      http.post(
        urlApi('/tours/:id/interventions'),
        () =>
          HttpResponse.json(
            { statusCode: 400, message: 'Le créneau doit se terminer avant 19 h (RG11).' },
            { status: 400 },
          ),
        { once: true },
      ),
    );
    const { utilisateur, fenetre } = await ouvrirAffectation('Paul Lebon');
    await utilisateur.selectOptions(
      within(fenetre).getByLabelText('Intervention à planifier'),
      within(fenetre).getByRole('option', { name: /Rosemay Nativel/ }),
    );

    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Affecter' }));
    expect(await within(fenetre).findByRole('alert')).toHaveTextContent('avant 19 h (RG11)');
    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Affecter' }));

    expect(
      await screen.findByRole('article', { name: /08:00–09:00, Rosemay Nativel/ }),
    ).toBeInTheDocument();
    expect(ecritures.filter(({ chemin }) => chemin === '/tours')).toHaveLength(1);
  });

  it('ferme la fenêtre sans rien envoyer avec « Annuler » ou la touche Échap', async () => {
    const { utilisateur, fenetre } = await ouvrirAffectation('Jean Rivière');

    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Annuler' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await utilisateur.click(
      screen.getByRole('button', {
        name: 'Affecter une intervention à Jean Rivière le mardi 24 novembre 2026',
      }),
    );
    await screen.findByRole('dialog');
    await utilisateur.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(ecritures).toEqual([]);
  });

  it('RGAA 12.8 : au clavier, Tab reste dans la fenêtre et Échap rend le focus au bouton qui l’a ouverte', async () => {
    const { utilisateur, fenetre } = await ouvrirAffectation('Paul Lebon');
    const boutonDOrigine = screen.getByRole('button', {
      name: 'Affecter une intervention à Paul Lebon le lundi 23 novembre 2026',
    });

    within(fenetre).getByRole('button', { name: 'Annuler' }).focus();
    await utilisateur.tab();
    expect(fenetre).toContainElement(document.activeElement as HTMLElement);
    await utilisateur.tab();
    expect(fenetre).toContainElement(document.activeElement as HTMLElement);

    await utilisateur.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(boutonDOrigine).toHaveFocus();
  });

  it("prévient quand aucune intervention n'attend d'être planifiée", async () => {
    serveurApi.use(
      http.get(urlApi('/interventions'), () =>
        HttpResponse.json({ data: [], meta: { page: 1, limit: 100, total: 0, totalPages: 0 } }),
      ),
    );
    const utilisateur = userEvent.setup();
    render(<PagePlanning aujourdhui={LUNDI} />);
    await utilisateur.click(
      await screen.findByRole('button', {
        name: 'Affecter une intervention à Paul Lebon le lundi 23 novembre 2026',
      }),
    );

    const fenetre = await screen.findByRole('dialog');
    expect(
      await within(fenetre).findByText("Aucune intervention n'attend d'être planifiée."),
    ).toBeInTheDocument();
    expect(within(fenetre).getByRole('button', { name: 'Affecter' })).toBeDisabled();
  });

  it('ne demande que les interventions à planifier', async () => {
    const statutsDemandes: (string | null)[] = [];
    serveurApi.events.on('request:start', ({ request }) => {
      const url = new URL(request.url);
      if (url.pathname.endsWith('/interventions'))
        statutsDemandes.push(url.searchParams.get('statut'));
    });

    await ouvrirAffectation('Paul Lebon');

    expect(statutsDemandes).toEqual(['A_PLANIFIER']);
  });
});

describe('position de l’intervention dans la tournée', () => {
  const MARDI = 'mardi 24 novembre 2026';
  const LIBELLE = 'Position dans la tournée';

  function positionsProposees(fenetre: HTMLElement): (string | null)[] {
    return within(within(fenetre).getByLabelText(LIBELLE))
      .getAllByRole('option')
      .map((option) => option.textContent);
  }

  /** Débouchage chez Rosemay Nativel à 11 h, libre chez Marie le mardi (robinet de 9 h à 9 h 45). */
  async function choisirDebouchageA11h(
    utilisateur: ReturnType<typeof userEvent.setup>,
    fenetre: HTMLElement,
  ): Promise<void> {
    await utilisateur.selectOptions(
      within(fenetre).getByLabelText('Intervention à planifier'),
      within(fenetre).getByRole('option', { name: /Rosemay Nativel · Débouchage/ }),
    );
    await utilisateur.clear(within(fenetre).getByLabelText('Heure de début'));
    await utilisateur.type(within(fenetre).getByLabelText('Heure de début'), '11:00');
  }

  it('US21 : sans choix, la position est la dernière et la requête n’a pas d’ordreTournee', async () => {
    const { utilisateur, fenetre } = await ouvrirAffectation('Marie Técher', MARDI);
    expect(positionsProposees(fenetre)).toEqual([
      '1 – avant Jean-Yves Fontaine (09:00–09:45)',
      '2 – en dernier',
    ]);
    expect(within(fenetre).getByLabelText(LIBELLE)).toHaveDisplayValue('2 – en dernier');

    await choisirDebouchageA11h(utilisateur, fenetre);
    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Affecter' }));

    expect(
      await screen.findByRole('article', { name: /11:00–12:00, Rosemay Nativel/ }),
    ).toBeInTheDocument();
    expect(ecritures).toEqual([
      {
        methode: 'POST',
        chemin: '/tours/20/interventions',
        corps: { interventionId: 4, debutPrevu: '2026-11-24T07:00:00.000Z' },
      },
    ]);
  });

  it('US21 : choisir la position 1 envoie ordreTournee 1 et le planning est relu', async () => {
    const { utilisateur, fenetre } = await ouvrirAffectation('Marie Técher', MARDI);
    await choisirDebouchageA11h(utilisateur, fenetre);

    await utilisateur.selectOptions(
      within(fenetre).getByLabelText(LIBELLE),
      '1 – avant Jean-Yves Fontaine (09:00–09:45)',
    );
    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Affecter' }));

    const inseree = await screen.findByRole('article', {
      name: /11:00–12:00, Rosemay Nativel/,
    });
    const decalee = screen.getByRole('article', { name: /09:00–09:45, Jean-Yves Fontaine/ });
    expect(inseree.compareDocumentPosition(decalee)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(ecritures).toEqual([
      {
        methode: 'POST',
        chemin: '/tours/20/interventions',
        corps: { interventionId: 4, debutPrevu: '2026-11-24T07:00:00.000Z', ordreTournee: 1 },
      },
    ]);
  });

  it('US21 : revenir à « en dernier » après un autre choix n’envoie pas d’ordreTournee', async () => {
    const { utilisateur, fenetre } = await ouvrirAffectation('Marie Técher', MARDI);
    await choisirDebouchageA11h(utilisateur, fenetre);
    const liste = within(fenetre).getByLabelText(LIBELLE);

    await utilisateur.selectOptions(liste, '1');
    await utilisateur.selectOptions(liste, '2 – en dernier');
    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Affecter' }));

    await screen.findByRole('article', { name: /11:00–12:00, Rosemay Nativel/ });
    expect(ecritures.map(({ corps }) => corps)).toEqual([
      { interventionId: 4, debutPrevu: '2026-11-24T07:00:00.000Z' },
    ]);
  });

  it('RG15, RG16 : avec une intervention en cours au rang 2, seules 3 et « en dernier » sont proposées', async () => {
    const [residence] = jeu.interventionsAPlanifier.splice(1, 1);
    jeu.techniciens[0].tournees[0].interventions.push(planifier(residence, LUNDI, '14:00', 3));

    const { fenetre } = await ouvrirAffectation('Jean Rivière');

    expect(positionsProposees(fenetre)).toEqual([
      '3 – avant Résidence Les Lataniers (14:00–16:00)',
      '4 – en dernier',
    ]);
  });

  it('US21 : après une intervention en cours, le rang intermédiaire choisi est celui envoyé', async () => {
    const [residence] = jeu.interventionsAPlanifier.splice(1, 1);
    jeu.techniciens[0].tournees[0].interventions.push(planifier(residence, LUNDI, '14:00', 3));
    const { utilisateur, fenetre } = await ouvrirAffectation('Jean Rivière');
    await choisirDebouchageA11h(utilisateur, fenetre);
    await utilisateur.clear(within(fenetre).getByLabelText('Heure de début'));
    await utilisateur.type(within(fenetre).getByLabelText('Heure de début'), '12:00');

    await utilisateur.selectOptions(
      within(fenetre).getByLabelText(LIBELLE),
      '3 – avant Résidence Les Lataniers (14:00–16:00)',
    );
    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Affecter' }));

    await screen.findByRole('article', { name: /12:00–13:00, Rosemay Nativel/ });
    expect(ecritures.map(({ corps }) => corps)).toEqual([
      { interventionId: 4, debutPrevu: '2026-11-23T08:00:00.000Z', ordreTournee: 3 },
    ]);
  });

  it('RG16 : après une dernière intervention terminée, seule la position « en dernier » est proposée', async () => {
    jeu.techniciens[1].tournees[0].interventions[0].statut = 'TERMINEE';

    const { fenetre } = await ouvrirAffectation('Marie Técher', MARDI);

    expect(positionsProposees(fenetre)).toEqual(['2 – en dernier']);
  });

  it('US21 : la liste n’apparaît pas pour une tournée vide', async () => {
    jeu.techniciens[1].tournees[0].interventions = [];

    const { fenetre } = await ouvrirAffectation('Marie Técher', MARDI);

    expect(within(fenetre).queryByLabelText(LIBELLE)).not.toBeInTheDocument();
  });

  it('US21 : la liste n’apparaît pas pour une tournée créée dans la fenêtre, même après un refus', async () => {
    serveurApi.use(
      http.post(urlApi('/tours/:id/interventions'), () =>
        HttpResponse.json(
          { statusCode: 409, message: 'Technicien indisponible.' },
          { status: 409 },
        ),
      ),
    );
    const { utilisateur, fenetre } = await ouvrirAffectation('Paul Lebon');
    expect(within(fenetre).queryByLabelText(LIBELLE)).not.toBeInTheDocument();

    await choisirDebouchageA11h(utilisateur, fenetre);
    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Affecter' }));

    await within(fenetre).findByRole('alert');
    expect(ecritures.map(({ chemin }) => chemin)).toEqual(['/tours', '/tours/1000/interventions']);
    expect(within(fenetre).queryByLabelText(LIBELLE)).not.toBeInTheDocument();
  });

  it('US21 : l’aide sur les heures est la description accessible de la liste', async () => {
    const { fenetre } = await ouvrirAffectation('Marie Técher', MARDI);

    expect(within(fenetre).getByLabelText(LIBELLE)).toHaveAccessibleDescription(
      "La position ne change pas les heures prévues : choisissez une heure cohérente avec l'ordre.",
    );
  });

  it('US21 : un rang refusé en 400 par l’API s’affiche tel quel et la fenêtre reste ouverte', async () => {
    const { utilisateur, fenetre } = await ouvrirAffectation('Marie Técher', MARDI);
    await choisirDebouchageA11h(utilisateur, fenetre);
    await utilisateur.selectOptions(within(fenetre).getByLabelText(LIBELLE), '1');
    // Le technicien démarre l'intervention pendant que la fenêtre est ouverte.
    jeu.techniciens[1].tournees[0].interventions[0].statut = 'EN_COURS';

    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Affecter' }));

    expect(await within(fenetre).findByRole('alert')).toHaveTextContent(
      'Impossible d’insérer avant l’intervention n° 3 (EN_COURS) : sa place ne peut plus changer.',
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(within(fenetre).getByLabelText(LIBELLE)).toHaveValue('1');
    expect(within(fenetre).getByRole('button', { name: 'Affecter' })).toBeEnabled();
  });
});
