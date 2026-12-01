import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Intervention, ListePaginee } from '../api/types';
import { fabriquerIntervention } from '../simulation/donneesDemonstration';
import { enregistrerLesRequetes, parametresRecus } from '../test/msw/requetesRecues';
import { serveurApi, urlApi } from '../test/msw/serveur';
import { servirLesTechniciens, techniciensDeTest } from '../test/techniciensDeTest';
import { PageInterventions } from './PageInterventions';

/* US29 : export de la liste filtrée des interventions depuis la page de la liste. */

const NOM_DU_FICHIER = 'interventions-2026-11-26.csv';
const REFUS = 'L’export dépasse 5 000 lignes : affinez les filtres.';

const LISTE: ListePaginee<Intervention> = {
  data: [
    fabriquerIntervention({
      id: 1,
      client: 'Mme Hoarau',
      type: 'Recherche de fuite',
      ville: 'Saint-Denis',
      dureeEstimeeMin: 60,
    }),
  ],
  meta: { page: 2, limit: 20, total: 25, totalPages: 2 },
};

function reponseCsv(): Response {
  return HttpResponse.text('﻿id;cree_le;client\r\n1;2026-11-20;Mme Hoarau\r\n', {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${NOM_DU_FICHIER}"`,
    },
  });
}

function refus(): Response {
  return HttpResponse.json(
    { statusCode: 400, message: REFUS, error: 'Bad Request' },
    { status: 400 },
  );
}

interface LienClique {
  href: string;
  download: string;
}

// jsdom ne sait pas naviguer : le clic est remplacé par un relevé du lien au moment du clic.
function espionnerLesClics(): LienClique[] {
  const liens: LienClique[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    liens.push({ href: this.href, download: this.download });
  });
  return liens;
}

function afficher(adresse = '/interventions') {
  render(
    <MemoryRouter initialEntries={[adresse]}>
      <Routes>
        <Route path="/interventions" element={<PageInterventions aujourdhui="2026-11-26" />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function exporter(): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: 'Exporter en CSV' }));
}

describe('export des interventions en CSV (US29)', () => {
  beforeEach(() => {
    servirLesTechniciens(techniciensDeTest());
    serveurApi.use(http.get(urlApi('/interventions'), () => HttpResponse.json(LISTE)));
  });

  it('US29 : exporte avec les filtres de l’adresse, sans la page affichée, puis propose le fichier', async () => {
    const liens = espionnerLesClics();
    const exports = enregistrerLesRequetes('get', '/interventions/export', reponseCsv);
    afficher(
      '/interventions?recherche=hoarau&statut=PLANIFIEE&urgence=URGENTE&technicienId=2&du=2026-11-23&au=2026-11-29&page=2',
    );
    await screen.findByRole('table');

    await exporter();

    expect(
      await screen.findByText(
        `Export prêt : le téléchargement de « ${NOM_DU_FICHIER} » a commencé.`,
      ),
    ).toBeInTheDocument();
    expect(exports).toHaveLength(1);
    expect(parametresRecus(exports[0])).toEqual({
      recherche: 'hoarau',
      statut: 'PLANIFIEE',
      urgence: 'URGENTE',
      technicienId: '2',
      du: '2026-11-23',
      au: '2026-11-29',
    });
    expect(liens).toEqual([{ href: expect.stringMatching(/^blob:/), download: NOM_DU_FICHIER }]);
    expect(screen.getByRole('button', { name: 'Exporter en CSV' })).not.toHaveAttribute(
      'aria-disabled',
    );
  });

  it('US29 : sans filtre, n’envoie aucun paramètre', async () => {
    espionnerLesClics();
    const exports = enregistrerLesRequetes('get', '/interventions/export', reponseCsv);
    afficher();
    await screen.findByRole('table');

    await exporter();

    await screen.findByText(/^Export prêt/);
    expect(parametresRecus(exports[0])).toEqual({});
  });

  it('US29 : pendant le téléchargement, le bouton est inactif et un second clic ne relance rien', async () => {
    espionnerLesClics();
    let liberer: () => void = () => undefined;
    const reponseRetenue = new Promise<void>((resolve) => (liberer = resolve));
    const demandes = vi.fn();
    serveurApi.use(
      http.get(urlApi('/interventions/export'), async () => {
        demandes();
        await reponseRetenue;
        return reponseCsv();
      }),
    );
    afficher();
    await screen.findByRole('table');

    await exporter();
    const bouton = screen.getByRole('button', { name: 'Export en cours…' });
    expect(bouton).toHaveAttribute('aria-disabled', 'true');
    expect(bouton).toHaveFocus();
    await userEvent.click(bouton);
    liberer();

    await screen.findByText(/^Export prêt/);
    expect(demandes).toHaveBeenCalledTimes(1);
  });

  it('US29 : le refus d’un export de plus de 5 000 lignes s’affiche tel quel, sans fichier', async () => {
    const liens = espionnerLesClics();
    enregistrerLesRequetes('get', '/interventions/export', refus);
    afficher();
    await screen.findByRole('table');

    await exporter();

    expect((await screen.findByRole('alert')).textContent).toBe(REFUS);
    expect(liens).toHaveLength(0);
    expect(screen.queryByText(/^Export prêt/)).not.toBeInTheDocument();
  });

  it('US29 : le refus disparaît dès que l’utilisateur change les filtres', async () => {
    espionnerLesClics();
    const exports = enregistrerLesRequetes('get', '/interventions/export', refus);
    afficher();
    await screen.findByRole('table');
    await exporter();
    expect(await screen.findByRole('alert')).toHaveTextContent(REFUS);

    await userEvent.selectOptions(screen.getByLabelText('Statut'), 'TERMINEE');
    await userEvent.click(screen.getByRole('button', { name: 'Filtrer' }));

    await screen.findByRole('table');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(exports).toHaveLength(1);
  });

  it('US29 : une erreur du serveur affiche un message générique, effacé au nouvel essai réussi', async () => {
    espionnerLesClics();
    enregistrerLesRequetes('get', '/interventions/export', reponseCsv);
    serveurApi.use(
      http.get(
        urlApi('/interventions/export'),
        () => HttpResponse.json({ statusCode: 500, message: 'stack trace' }, { status: 500 }),
        { once: true },
      ),
    );
    afficher();
    await screen.findByRole('table');
    await exporter();
    const alerte = await screen.findByRole('alert');
    expect(alerte).toHaveTextContent('Une erreur est survenue. Réessayez plus tard.');
    expect(alerte).not.toHaveTextContent('stack trace');

    await exporter();

    await screen.findByText(/^Export prêt/);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
