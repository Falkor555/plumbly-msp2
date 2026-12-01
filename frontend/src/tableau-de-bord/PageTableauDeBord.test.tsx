import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import type { Activite, Alertes, Intervention, TempsDeTraitement } from '../api/types';
import { fabriquerIntervention } from '../simulation/donneesDemonstration';
import { enregistrerLesRequetes, parametresRecus } from '../test/msw/requetesRecues';
import { serveurApi, urlApi } from '../test/msw/serveur';
import { ADMINISTRATEUR_DE_TEST, afficherAvecSession, GESTIONNAIRE_DE_TEST } from '../test/session';
import { PageTableauDeBord } from './PageTableauDeBord';

const NOVEMBRE = { du: '2026-11-01', au: '2026-11-30' };

const ACTIVITE: Activite = {
  ...NOVEMBRE,
  techniciens: [
    {
      idTechnicien: 2,
      nom: 'Benali',
      prenom: 'Karim',
      total: 5,
      planifiees: 1,
      enCours: 1,
      terminees: 3,
    },
    {
      idTechnicien: 4,
      nom: 'Técher',
      prenom: 'Sarah',
      total: 0,
      planifiees: 0,
      enCours: 0,
      terminees: 0,
    },
  ],
  horsTournee: { aPlanifier: 3, annulees: 1 },
};

const TEMPS: TempsDeTraitement = {
  ...NOVEMBRE,
  parType: [
    {
      typeIntervention: 'Recherche de fuite',
      nombreInterventions: 3,
      delaiMoyenHeures: 24.8,
      dureeMoyenneMin: 45,
      dureeEstimeeMoyenneMin: 60,
    },
  ],
  ensemble: {
    nombreInterventions: 3,
    delaiMoyenHeures: 24.8,
    dureeMoyenneMin: 45,
    dureeEstimeeMoyenneMin: 60,
  },
};

function urgenceDeMadame(): Intervention {
  return {
    ...fabriquerIntervention({
      id: 41,
      client: 'Hélène Grondin',
      type: 'Fuite',
      ville: 'Saint-Paul',
      dureeEstimeeMin: 60,
      urgence: 'URGENTE',
    }),
    creeLe: '2026-11-30T02:00:00.000Z',
  };
}

const AUCUNE_ALERTE: Alertes = { urgencesNonPlanifiees: [], enAttente: [], enRetard: [] };

function servir({
  activite = ACTIVITE,
  temps = TEMPS,
  alertes = AUCUNE_ALERTE,
}: { activite?: Activite; temps?: TempsDeTraitement; alertes?: Alertes } = {}) {
  serveurApi.use(
    http.get(urlApi('/dashboard/activity'), () => HttpResponse.json(activite)),
    http.get(urlApi('/dashboard/processing-time'), () => HttpResponse.json(temps)),
    http.get(urlApi('/dashboard/alerts'), () => HttpResponse.json(alertes)),
  );
}

function ouvrir(profil = GESTIONNAIRE_DE_TEST) {
  return afficherAvecSession(<PageTableauDeBord />, profil, '/tableau-de-bord');
}

function section(nom: string): HTMLElement {
  return screen.getByRole('region', { name: nom });
}

describe('PageTableauDeBord', () => {
  it('RGAA 12.8 : les tableaux défilables sur téléphone se font défiler au clavier', async () => {
    servir();

    await ouvrir();

    const activite = await screen.findByRole('region', {
      name: 'Interventions par technicien et par statut',
    });
    expect(activite).toHaveAttribute('tabindex', '0');
    expect(within(activite).getByRole('table')).toBeInTheDocument();
  });

  describe('alertes (US28)', () => {
    it('RG19 US28 : signale l’urgence non planifiée en tête, avec un lien vers sa fiche', async () => {
      servir({ alertes: { ...AUCUNE_ALERTE, urgencesNonPlanifiees: [urgenceDeMadame()] } });

      await ouvrir();

      const urgences = await screen.findByRole('region', { name: /Urgences non planifiées/ });
      expect(within(urgences).getByRole('heading', { level: 3 })).toHaveTextContent(
        'Urgences non planifiées (1 intervention)',
      );
      expect(
        within(urgences).getByRole('link', { name: 'Hélène Grondin : Fuite' }),
      ).toHaveAttribute('href', '/interventions/41');
      // 2 h UTC = 6 h à La Réunion.
      expect(within(urgences).getByText(/Demandée le 30\/11\/2026 06:00/)).toBeInTheDocument();
      const titres = screen.getAllByRole('heading', { level: 3 }).map((titre) => titre.textContent);
      expect(titres[0]).toMatch(/^Urgences non planifiées/);
    });

    it('US28 : dit clairement qu’il n’y a rien à traiter dans une liste vide', async () => {
      servir();

      await ouvrir();

      expect(
        await screen.findByText('Aucune demande en attente depuis plus de 48 h.'),
      ).toBeInTheDocument();
      expect(screen.getByText('Aucune intervention en retard.')).toBeInTheDocument();
      expect(screen.getByText('Aucune urgence en attente depuis plus de 4 h.')).toBeInTheDocument();
    });

    it('RG20 : affiche le début prévu et le technicien d’une intervention en retard', async () => {
      const enRetard: Intervention = {
        ...urgenceDeMadame(),
        statut: 'PLANIFIEE',
        enRetard: true,
        debutPrevu: '2026-11-30T04:00:00.000Z',
        tournee: {
          id: 5,
          dateTournee: '2026-11-30',
          technicien: { id: 2, nom: 'Benali', prenom: 'Karim' },
        },
      };
      servir({ alertes: { ...AUCUNE_ALERTE, enRetard: [enRetard] } });

      await ouvrir();

      const liste = await screen.findByRole('region', { name: /Interventions en retard/ });
      expect(
        within(liste).getByText(/Début prévu le 30\/11\/2026 08:00, Karim Benali/),
      ).toBeInTheDocument();
    });

    it('US28 : propose de réessayer quand les alertes ne se chargent pas, puis les affiche', async () => {
      const utilisateur = userEvent.setup();
      servir();
      let echecs = 1;
      serveurApi.use(
        http.get(urlApi('/dashboard/alerts'), () =>
          echecs-- > 0
            ? HttpResponse.json({ statusCode: 500, message: 'Erreur' }, { status: 500 })
            : HttpResponse.json(AUCUNE_ALERTE),
        ),
      );
      await ouvrir();

      await utilisateur.click(
        within(await screen.findByRole('alert')).getByRole('button', { name: 'Réessayer' }),
      );

      expect(await screen.findByText('Aucune intervention en retard.')).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  describe('activité (US26)', () => {
    it('US26 : présente les totaux par statut et par technicien, et ceux hors tournée', async () => {
      servir();

      await ouvrir();

      const activite = section('Activité par technicien');
      const tableau = await within(activite).findByRole('table', {
        name: 'Interventions par technicien et par statut',
      });
      const lignes = within(tableau)
        .getAllByRole('row')
        // Cellules d'en-tête et de données, dans l'ordre de la ligne.
        .map((ligne) => [...ligne.querySelectorAll('th, td')].map((c) => c.textContent));
      expect(lignes).toEqual([
        ['Technicien', 'Planifiées', 'En cours', 'Terminées', 'Total'],
        ['Karim Benali', '1', '1', '3', '5'],
        ['Sarah Técher', '0', '0', '0', '0'],
        ['Toute l’équipe', '1', '1', '3', '5'],
      ]);
      expect(
        within(activite).getByText(
          'Hors tournée sur la période : 3 interventions reçues et encore à planifier, 1 intervention annulée.',
        ),
      ).toBeInTheDocument();
    });

    it('US26 : part du mois renvoyé par l’API, puis relit l’activité sur la période choisie', async () => {
      const utilisateur = userEvent.setup();
      servir();
      const lectures = enregistrerLesRequetes('get', '/dashboard/activity', () =>
        HttpResponse.json(ACTIVITE),
      );
      await ouvrir();
      const du = await screen.findByLabelText('Du');
      expect(du).toHaveValue('2026-11-01');
      expect(screen.getByLabelText('Au')).toHaveValue('2026-11-30');
      expect(
        screen.getByText(/Tournées du dimanche 1 novembre 2026 au lundi 30 novembre 2026/),
      ).toBeInTheDocument();

      await utilisateur.clear(du);
      await utilisateur.type(du, '2026-11-15');
      await utilisateur.click(screen.getByRole('button', { name: 'Afficher' }));

      await vi.waitFor(() => expect(lectures).toHaveLength(2));
      expect(parametresRecus(lectures[0])).toEqual({});
      expect(parametresRecus(lectures[1])).toEqual({ du: '2026-11-15', au: '2026-11-30' });
    });

    it('US26 : refuse une période dont le dernier jour précède le premier, sans appeler l’API', async () => {
      const utilisateur = userEvent.setup();
      servir();
      const lectures = enregistrerLesRequetes('get', '/dashboard/activity', () =>
        HttpResponse.json(ACTIVITE),
      );
      await ouvrir();
      const au = await screen.findByLabelText('Au');

      await utilisateur.clear(au);
      await utilisateur.type(au, '2026-10-01');
      await utilisateur.click(screen.getByRole('button', { name: 'Afficher' }));

      expect(
        await screen.findByText('Le dernier jour doit suivre le premier.'),
      ).toBeInTheDocument();
      expect(screen.getByLabelText('Du')).toHaveAttribute('aria-invalid', 'true');
      expect(lectures).toHaveLength(1);
    });
  });

  describe('délai de traitement (US27)', () => {
    it('US27 : montre à l’administrateur le délai moyen en heures, par type d’intervention', async () => {
      servir();

      await ouvrir(ADMINISTRATEUR_DE_TEST);

      const tableau = await screen.findByRole('table', {
        name: 'Délai moyen de traitement par type d’intervention',
      });
      const fuite = within(tableau).getByRole('row', { name: /Recherche de fuite/ });
      expect(
        within(fuite)
          .getAllByRole('cell')
          .map((c) => c.textContent),
      ).toEqual(['3', '24,8 h', '45 min', '60 min']);
      expect(within(tableau).getByRole('row', { name: /Tous types/ })).toBeInTheDocument();
    });

    it('US27 : signale une période sans intervention terminée au lieu d’un tableau vide', async () => {
      servir({
        temps: {
          ...NOVEMBRE,
          parType: [],
          ensemble: {
            nombreInterventions: 0,
            delaiMoyenHeures: null,
            dureeMoyenneMin: null,
            dureeEstimeeMoyenneMin: null,
          },
        },
      });

      await ouvrir(ADMINISTRATEUR_DE_TEST);

      expect(
        await screen.findByText('Aucune intervention terminée sur la période.'),
      ).toBeInTheDocument();
    });

    it('US27 : ne demande pas le délai pour un gestionnaire, à qui l’API le refuse', async () => {
      servir();
      const lectures = enregistrerLesRequetes('get', '/dashboard/processing-time', () =>
        HttpResponse.json(TEMPS),
      );

      await ouvrir(GESTIONNAIRE_DE_TEST);

      await screen.findByRole('table', { name: 'Interventions par technicien et par statut' });
      expect(
        screen.queryByRole('heading', { name: 'Délai moyen de traitement' }),
      ).not.toBeInTheDocument();
      expect(lectures).toHaveLength(0);
    });
  });
});
