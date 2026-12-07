import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Intervention } from '../api/types';
import {
  creerJeuDeDemonstration,
  type JeuDeDemonstration,
  planifier,
} from '../simulation/donneesDemonstration';
import { fabriquerTechnicien } from '../simulation/fabriques';
import { creerHandlersPlanning } from '../simulation/handlersPlanning';
import { serveurApi, urlApi } from '../test/msw/serveur';
import { PagePlanning } from './PagePlanning';

const LUNDI = '2026-11-23';
const MERCREDI = '2026-11-25';
const MARDI = '2026-11-24';

let requetesPlanning: URLSearchParams[];

beforeEach(() => {
  requetesPlanning = [];
  serveurApi.use(
    ...creerHandlersPlanning(creerJeuDeDemonstration(LUNDI), { urlApi, aujourdhui: () => LUNDI }),
  );
  serveurApi.events.on('request:start', ({ request }) => {
    const url = new URL(request.url);
    if (url.pathname.endsWith('/tours') && request.method === 'GET') {
      requetesPlanning.push(url.searchParams);
    }
  });
  return () => serveurApi.events.removeAllListeners();
});

function ligneDuTechnicien(nom: string): HTMLElement {
  const entete = screen.getByRole('rowheader', { name: new RegExp(nom) });
  return entete.closest('tr') as HTMLElement;
}

describe('planning du gestionnaire', () => {
  it("affiche la semaine du lundi au samedi qui contient aujourd'hui, avec une ligne par technicien", async () => {
    render(<PagePlanning aujourdhui={MERCREDI} />);

    expect(await screen.findByRole('rowheader', { name: /Jean Rivière/ })).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: /Marie Técher/ })).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: /Paul Lebon/ })).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader')).toHaveLength(7);
    expect(screen.getByText('Semaine du 23/11 au 28/11')).toBeInTheDocument();
    expect(requetesPlanning[0]?.get('du')).toBe('2026-11-23');
    expect(requetesPlanning[0]?.get('au')).toBe('2026-11-28');
  });

  it("place les interventions dans la case du technicien et du jour, à l'heure de La Réunion", async () => {
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });

    const caseLundi = within(ligneDuTechnicien('Jean Rivière')).getAllByRole('cell')[0];
    expect(
      within(caseLundi).getByRole('article', { name: /08:00–09:00, Marie-Claude Hoarau/ }),
    ).toBeInTheDocument();
    expect(within(caseLundi).getByText('Urgente')).toBeInTheDocument();
    expect(within(caseLundi).getByText('En cours')).toBeInTheDocument();
  });

  it('grise la journée où le technicien est indisponible, avec le motif', async () => {
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Marie Técher/ });

    const caseJeudi = within(ligneDuTechnicien('Marie Técher')).getAllByRole('cell')[3];
    expect(within(caseJeudi).getByText('Indisponible')).toBeInTheDocument();
    expect(within(caseJeudi).getByText(/Formation/)).toBeInTheDocument();
  });

  it('RGAA 6.1 : une carte de la vue semaine se lit en morceaux séparés (créneau, client, type, statut), pas collés', async () => {
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });

    const caseLundi = within(ligneDuTechnicien('Jean Rivière')).getAllByRole('cell')[0];
    const carte = within(caseLundi).getByRole('button', { name: /^08:00–09:00/ });
    expect(carte).toHaveAccessibleName(
      /^08:00–09:00, ?Marie-Claude Hoarau, ?Recherche de fuite · Saint-Denis, ?Planifiée$/,
    );
  });

  it('RGAA 6.1 : une indisponibilité se lit avec une pause entre le motif et la période', async () => {
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Marie Técher/ });

    const caseJeudi = within(ligneDuTechnicien('Marie Técher')).getAllByRole('cell')[3];
    const indisponibilite = within(caseJeudi).getByText('Indisponible').closest('p');
    expect(indisponibilite?.textContent).toMatch(/Formation,\u00a0\S/);
  });

  it('ne garde que le technicien choisi dans le filtre, et revient à tous', async () => {
    const utilisateur = userEvent.setup();
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });

    await utilisateur.selectOptions(screen.getByLabelText('Technicien'), 'Marie Técher');

    expect(screen.queryByRole('rowheader', { name: /Jean Rivière/ })).not.toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: /Marie Técher/ })).toBeInTheDocument();

    await utilisateur.selectOptions(screen.getByLabelText('Technicien'), 'Tous les techniciens');

    expect(screen.getAllByRole('rowheader')).toHaveLength(3);
  });

  it('passe à la semaine suivante et relit le planning de cette période', async () => {
    const utilisateur = userEvent.setup();
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });

    await utilisateur.click(screen.getByRole('button', { name: 'Semaine suivante' }));

    expect(await screen.findByText('Semaine du 30/11 au 05/12')).toBeInTheDocument();
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });
    expect(requetesPlanning.at(-1)?.get('du')).toBe('2026-11-30');
    expect(screen.queryByText('Marie-Claude Hoarau')).not.toBeInTheDocument();
  });

  it("bascule en vue jour sur la frise horaire et ne demande que ce jour à l'API", async () => {
    const utilisateur = userEvent.setup();
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });

    await utilisateur.click(screen.getByRole('button', { name: 'jour' }));

    const tourneeJean = await screen.findByRole('list', { name: 'Tournée de Jean Rivière' });
    const etapes = within(tourneeJean).getAllByRole('listitem');
    expect(etapes).toHaveLength(2);
    expect(etapes[0]).toHaveTextContent('Étape 1 : 08:00–09:00');
    expect(etapes[1]).toHaveTextContent('Étape 2 : 10:00–11:30');
    expect(requetesPlanning.at(-1)?.get('du')).toBe(LUNDI);
    expect(requetesPlanning.at(-1)?.get('au')).toBe(LUNDI);
  });

  it("annonce l'urgence et le statut des blocs de la vue jour, et les explique dans la légende", async () => {
    const utilisateur = userEvent.setup();
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });

    await utilisateur.click(screen.getByRole('button', { name: 'jour' }));

    const tourneeJean = await screen.findByRole('list', { name: 'Tournée de Jean Rivière' });
    const [fuite, chauffeEau] = within(tourneeJean).getAllByRole('button');
    expect(chauffeEau).toHaveAccessibleName(/^Urgente.*10:00–11:30.*En cours$/);
    expect(fuite).toHaveAccessibleName(/08:00–09:00.*Planifiée$/);
    expect(fuite).not.toHaveAccessibleName(/Urgente/);
    const legende = screen.getByRole('list', { name: 'Légende des statuts' });
    expect(
      within(legende)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Planifiée', 'En cours', 'Terminée', 'Annulée', 'Urgente ou prioritaire']);
  });

  it("ouvre la vue jour d'une date en cliquant sur l'en-tête de colonne", async () => {
    const utilisateur = userEvent.setup();
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });

    await utilisateur.click(screen.getByRole('button', { name: /Voir le mardi 24 novembre 2026/ }));

    expect(await screen.findByRole('list', { name: 'Tournée de Marie Técher' })).toHaveTextContent(
      'Jean-Yves Fontaine',
    );
    expect(screen.getByRole('button', { name: 'jour' })).toHaveAttribute('aria-pressed', 'true');
  });

  it("affiche un message générique et permet de réessayer quand l'API est en panne", async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    serveurApi.use(
      http.get(
        urlApi('/tours'),
        () => HttpResponse.json({ statusCode: 500, message: 'stack trace' }, { status: 500 }),
        {
          once: true,
        },
      ),
    );
    const utilisateur = userEvent.setup();
    render(<PagePlanning aujourdhui={LUNDI} />);

    const alerte = await screen.findByRole('alert');
    expect(alerte).toHaveTextContent('Une erreur est survenue. Réessayez plus tard.');
    expect(alerte).not.toHaveTextContent('stack trace');

    await utilisateur.click(within(alerte).getByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByRole('rowheader', { name: /Jean Rivière/ })).toBeInTheDocument();
  });
});

/** Le jeu de démonstration avec des infos d'accès sur l'intervention n° 1 (Marie-Claude Hoarau). */
function jeuAvecInfosAcces(infosAcces: string): JeuDeDemonstration {
  const jeu = creerJeuDeDemonstration(LUNDI);
  return {
    ...jeu,
    techniciens: jeu.techniciens.map((technicien) => ({
      ...technicien,
      tournees: technicien.tournees.map((tournee) => ({
        ...tournee,
        interventions: tournee.interventions.map((intervention) =>
          intervention.id === 1
            ? { ...intervention, adresse: { ...intervention.adresse, infosAcces } }
            : intervention,
        ),
      })),
    })),
  };
}

describe('filtre du planning par compétence (US13)', () => {
  /** Fiches renvoyées par GET /technicians?competence= ; les ids sont ceux du jeu de démonstration. */
  function titulairesDeLaCompetence(parCompetence: Record<string, number[]>) {
    const lues: string[] = [];
    serveurApi.use(
      http.get(urlApi('/technicians'), ({ request }) => {
        const competence = new URL(request.url).searchParams.get('competence') ?? '';
        lues.push(competence);
        const data = (parCompetence[competence] ?? []).map((id) =>
          fabriquerTechnicien({ id, nom: `Nom${id}`, prenom: `Prénom${id}` }),
        );
        return HttpResponse.json({
          data,
          meta: { page: 1, limit: 100, total: data.length, totalPages: 1 },
        });
      }),
    );
    return lues;
  }

  it('US13 : ne garde que les techniciens qui ont la compétence choisie, puis revient à tous', async () => {
    const lues = titulairesDeLaCompetence({ '5': [1, 3] });
    const utilisateur = userEvent.setup();
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });

    await utilisateur.selectOptions(await screen.findByLabelText('Compétence'), 'Sanitaire');

    await waitFor(() =>
      expect(screen.queryByRole('rowheader', { name: /Marie Técher/ })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('rowheader', { name: /Jean Rivière/ })).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: /Paul Lebon/ })).toBeInTheDocument();
    expect(lues).toEqual(['5']);

    await utilisateur.selectOptions(screen.getByLabelText('Compétence'), 'Toutes les compétences');

    expect(screen.getAllByRole('rowheader')).toHaveLength(3);
  });

  it('US13 : se combine avec le filtre par technicien', async () => {
    titulairesDeLaCompetence({ '5': [1, 3] });
    const utilisateur = userEvent.setup();
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });

    await utilisateur.selectOptions(await screen.findByLabelText('Compétence'), 'Sanitaire');
    await utilisateur.selectOptions(screen.getByLabelText('Technicien'), 'Marie Técher');

    expect(
      await screen.findByText('Aucun technicien affiché n’a cette compétence.'),
    ).toBeInTheDocument();
    expect(screen.queryAllByRole('rowheader')).toHaveLength(0);
  });

  it('US13 : signale un échec de lecture des titulaires sans masquer le planning', async () => {
    serveurApi.use(
      http.get(urlApi('/technicians'), () =>
        HttpResponse.json(
          { statusCode: 500, message: 'Une erreur interne est survenue.' },
          { status: 500 },
        ),
      ),
    );
    const utilisateur = userEvent.setup();
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });

    await utilisateur.selectOptions(await screen.findByLabelText('Compétence'), 'Débouchage');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Filtre par compétence indisponible/,
    );
    expect(screen.getAllByRole('rowheader')).toHaveLength(3);
  });

  it('US13 : masque le sélecteur de compétence si la liste de référence ne se lit pas', async () => {
    let refusee = false;
    serveurApi.use(
      http.get(urlApi('/competences'), () => {
        refusee = true;
        return HttpResponse.json({ statusCode: 500, message: 'Erreur' }, { status: 500 });
      }),
    );
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });
    await waitFor(() => expect(refusee).toBe(true));

    expect(screen.queryByLabelText('Compétence')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Technicien')).toBeInTheDocument();
  });
});

describe("détail d'une intervention du planning", () => {
  it("ouvre le détail au clic en vue semaine, sans nouvel appel à l'API", async () => {
    serveurApi.use(
      ...creerHandlersPlanning(jeuAvecInfosAcces('Portail vert, sonner deux fois'), {
        urlApi,
        aujourdhui: () => LUNDI,
      }),
    );
    const utilisateur = userEvent.setup();
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });
    const requetesAvantOuverture = requetesPlanning.length;
    const carte = screen.getByRole('article', { name: /08:00–09:00, Marie-Claude Hoarau/ });

    await utilisateur.click(within(carte).getByRole('button'));

    const detail = screen.getByRole('dialog', { name: 'Recherche de fuite' });
    expect(detail).toHaveTextContent('08:00–09:00');
    expect(within(detail).getByText('Planifiée')).toBeInTheDocument();
    expect(detail).toHaveTextContent('Marie-Claude Hoarau');
    expect(within(detail).getByRole('link', { name: '0692 44 55 66' })).toHaveAttribute(
      'href',
      'tel:0692445566',
    );
    expect(detail).toHaveTextContent('8 allée des Bougainvilliers');
    expect(detail).toHaveTextContent('97400 Saint-Denis');
    expect(detail).toHaveTextContent('Portail vert, sonner deux fois');
    expect(detail).toHaveTextContent('Recherche de fuite chez Marie-Claude Hoarau');
    expect(requetesPlanning).toHaveLength(requetesAvantOuverture);
  });

  it('US21 : retire une intervention planifiée de sa tournée après confirmation (RG04)', async () => {
    const retraits: string[] = [];
    serveurApi.events.on('request:start', ({ request }) => {
      if (request.method === 'DELETE') retraits.push(new URL(request.url).pathname);
    });
    const utilisateur = userEvent.setup();
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });
    const carte = screen.getByRole('article', { name: /08:00–09:00, Marie-Claude Hoarau/ });
    await utilisateur.click(within(carte).getByRole('button'));
    const detail = screen.getByRole('dialog', { name: 'Recherche de fuite' });

    await utilisateur.click(within(detail).getByRole('button', { name: 'Retirer de la tournée' }));
    expect(retraits).toEqual([]);
    await utilisateur.click(within(detail).getByRole('button', { name: 'Confirmer le retrait' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Intervention retirée de la tournée : elle est de nouveau à planifier.',
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(retraits).toHaveLength(1);
    expect(retraits[0]).toMatch(/\/tours\/\d+\/interventions\/\d+$/);
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });
    expect(
      screen.queryByRole('article', { name: /08:00–09:00, Marie-Claude Hoarau/ }),
    ).not.toBeInTheDocument();
  });

  it('US21 : garde l’intervention et affiche le refus de l’API quand le retrait échoue', async () => {
    serveurApi.use(
      http.delete(urlApi('/tours/:id/interventions/:interventionId'), () =>
        HttpResponse.json(
          { statusCode: 400, message: 'Impossible de retirer une intervention en cours.' },
          { status: 400 },
        ),
      ),
    );
    const utilisateur = userEvent.setup();
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });
    await utilisateur.click(
      within(screen.getByRole('article', { name: /08:00–09:00, Marie-Claude Hoarau/ })).getByRole(
        'button',
      ),
    );
    const detail = screen.getByRole('dialog', { name: 'Recherche de fuite' });

    await utilisateur.click(within(detail).getByRole('button', { name: 'Retirer de la tournée' }));
    await utilisateur.click(within(detail).getByRole('button', { name: 'Confirmer le retrait' }));

    expect(await within(detail).findByRole('alert')).toHaveTextContent(
      'Impossible de retirer une intervention en cours.',
    );
    expect(screen.getByRole('dialog', { name: 'Recherche de fuite' })).toBeInTheDocument();
  });

  it('US21 : ne propose pas le retrait d’une intervention déjà démarrée (RG15)', async () => {
    const utilisateur = userEvent.setup();
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });
    const caseLundi = within(ligneDuTechnicien('Jean Rivière')).getAllByRole('cell')[0];
    const enCours = within(caseLundi)
      .getAllByRole('article')
      .find((article) => within(article).queryByText('En cours') !== null) as HTMLElement;

    await utilisateur.click(within(enCours).getByRole('button'));

    expect(
      within(screen.getByRole('dialog')).queryByRole('button', { name: 'Retirer de la tournée' }),
    ).not.toBeInTheDocument();
  });

  it("n'affiche pas la rubrique Accès quand l'adresse n'a pas d'infos d'accès", async () => {
    const utilisateur = userEvent.setup();
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });

    await utilisateur.click(
      within(screen.getByRole('article', { name: /08:00–09:00, Marie-Claude Hoarau/ })).getByRole(
        'button',
      ),
    );

    const detail = screen.getByRole('dialog', { name: 'Recherche de fuite' });
    expect(within(detail).queryByText('Accès')).not.toBeInTheDocument();
  });

  it('se ferme avec Échap et rend le focus à la carte cliquée', async () => {
    const utilisateur = userEvent.setup();
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });
    const boutonCarte = within(
      screen.getByRole('article', { name: /08:00–09:00, Marie-Claude Hoarau/ }),
    ).getByRole('button');
    await utilisateur.click(boutonCarte);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await utilisateur.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(boutonCarte).toHaveFocus();
  });

  it('ouvre le détail avec Entrée en vue jour et se ferme par le bouton Fermer', async () => {
    const utilisateur = userEvent.setup();
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });
    await utilisateur.click(screen.getByRole('button', { name: 'jour' }));
    const tourneeJean = await screen.findByRole('list', { name: 'Tournée de Jean Rivière' });
    const blocChauffeEau = within(tourneeJean).getByRole('button', { name: /10:00–11:30/ });
    blocChauffeEau.focus();

    await utilisateur.keyboard('{Enter}');

    const detail = screen.getByRole('dialog', { name: 'Chauffe-eau' });
    expect(detail).toHaveTextContent('Boulangerie Chez Mémé Grondin');
    expect(within(detail).getByText('En cours')).toBeInTheDocument();
    expect(within(detail).getByText('Urgente')).toBeInTheDocument();
    expect(within(detail).getByRole('button', { name: 'Fermer' })).toHaveFocus();

    await utilisateur.click(within(detail).getByRole('button', { name: 'Fermer' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(blocChauffeEau).toHaveFocus();
  });
  it('US22 : propose « Ordre » en vue jour seulement pour une tournée d’au moins deux étapes', async () => {
    const utilisateur = userEvent.setup();
    render(<PagePlanning aujourdhui={LUNDI} />);
    await screen.findByRole('rowheader', { name: /Jean Rivière/ });

    await utilisateur.click(screen.getByRole('button', { name: 'jour' }));

    expect(
      await screen.findByRole('button', { name: /^Ordre de la tournée de Jean Rivière/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^Ordre de la tournée de Marie Técher/ }),
    ).not.toBeInTheDocument();
  });

  it('US22 : enregistre le nouvel ordre depuis la vue jour et relit le planning', async () => {
    const jeu: JeuDeDemonstration = creerJeuDeDemonstration(LUNDI);
    const debouchage = jeu.interventionsAPlanifier.shift() as Intervention;
    jeu.techniciens[1].tournees[0].interventions.push(planifier(debouchage, MARDI, '14:00', 2));
    serveurApi.use(...creerHandlersPlanning(jeu, { urlApi, aujourdhui: () => MARDI }));
    const utilisateur = userEvent.setup();
    render(<PagePlanning aujourdhui={MARDI} />);
    await screen.findByRole('rowheader', { name: /Marie Técher/ });
    await utilisateur.click(screen.getByRole('button', { name: 'jour' }));

    await utilisateur.click(
      await screen.findByRole('button', { name: /^Ordre de la tournée de Marie Técher/ }),
    );
    const fenetre = screen.getByRole('dialog', { name: 'Ordre de la tournée' });
    await utilisateur.click(
      within(fenetre).getByRole('button', { name: 'Monter Rosemay Nativel' }),
    );
    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Enregistrer l’ordre' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => {
      const tournee = screen.getByRole('list', { name: 'Tournée de Marie Técher' });
      const etapes = within(tournee).getAllByRole('listitem');
      expect(etapes[0]).toHaveTextContent('Étape 1 : 14:00');
      expect(etapes[1]).toHaveTextContent('Étape 2 : 09:00');
    });
  });

  it('US25 : insère une urgence depuis la vue jour, avec le décalage, et relit le planning', async () => {
    const jeu = creerJeuDeDemonstration(LUNDI);
    serveurApi.use(...creerHandlersPlanning(jeu, { urlApi, aujourdhui: () => MARDI }));
    const utilisateur = userEvent.setup();
    render(<PagePlanning aujourdhui={MARDI} />);
    await screen.findByRole('rowheader', { name: /Marie Técher/ });
    await utilisateur.click(screen.getByRole('button', { name: 'jour' }));

    await utilisateur.click(
      await screen.findByRole('button', { name: /^Urgence : insérer dans la tournée de Marie/ }),
    );
    const fenetre = screen.getByRole('dialog', { name: 'Insérer une urgence' });
    const liste = within(fenetre).getByLabelText('Intervention à insérer');
    await waitFor(() => expect(liste).toBeEnabled());
    await utilisateur.selectOptions(liste, '4');
    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Calculer le décalage' }));
    await within(fenetre).findByRole('region', { name: 'Décalage proposé' });
    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Valider l’insertion' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => {
      const tournee = screen.getByRole('list', { name: 'Tournée de Marie Técher' });
      const etapes = within(tournee).getAllByRole('listitem');
      expect(etapes[0]).toHaveTextContent('Étape 1 : 09:00');
      expect(etapes[1]).toHaveTextContent('Étape 2 : 10:00');
    });
  });
});
