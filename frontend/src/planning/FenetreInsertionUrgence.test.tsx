import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  creerJeuDeDemonstration,
  type JeuDeDemonstration,
} from '../simulation/donneesDemonstration';
import { creerHandlersPlanning } from '../simulation/handlersPlanning';
import { serveurApi, urlApi } from '../test/msw/serveur';
import { FenetreInsertionUrgence } from './FenetreInsertionUrgence';
import type { TourneeDuPlanning } from './modele';

/*
 * US25 : insertion d'une urgence depuis la vue jour. Le faux serveur et la fenêtre partagent le
 * même jeu de démonstration : on y lit ce qui a vraiment été enregistré, ou non.
 * Marie, le mardi : le robinet chez Jean-Yves Fontaine (n° 3) à 9 h, pour 45 min.
 * À planifier : le débouchage chez Rosemay Nativel (n° 4, 60 min, prioritaire) et une recherche
 * de fuite à la Résidence Les Lataniers (n° 5, 120 min).
 */

const LUNDI = '2026-11-23';
const MARDI = '2026-11-24';

let jeu: JeuDeDemonstration;

beforeEach(() => {
  jeu = creerJeuDeDemonstration(LUNDI);
  serveurApi.use(...creerHandlersPlanning(jeu, { urlApi, aujourdhui: () => LUNDI }));
});

function tourneeDeMarie(): TourneeDuPlanning {
  return jeu.techniciens[1].tournees[0];
}

function ouvrir(tournee: TourneeDuPlanning, jour = MARDI) {
  const onFermer = vi.fn();
  const utilisateur = userEvent.setup();
  const technicien = jeu.techniciens.find(({ tournees }) => tournees.includes(tournee));
  render(
    <FenetreInsertionUrgence
      technicien={technicien!}
      jour={jour}
      tournee={tournee}
      onFermer={onFermer}
    />,
  );
  const fenetre = screen.getByRole('dialog', { name: 'Insérer une urgence' });
  return { utilisateur, fenetre, onFermer };
}

async function choisirLIntervention(
  utilisateur: ReturnType<typeof userEvent.setup>,
  fenetre: HTMLElement,
  debut: RegExp,
) {
  const liste = within(fenetre).getByLabelText('Intervention à insérer');
  await waitFor(() => expect(liste).toBeEnabled());
  const option = within(liste)
    .getAllByRole('option')
    .find((candidate) => debut.test(candidate.textContent ?? '')) as HTMLOptionElement;
  await utilisateur.selectOptions(liste, option);
}

describe('insertion d’une urgence (US25)', () => {
  it('US25 : propose le décalage sans rien enregistrer, puis l’enregistre une fois validé', async () => {
    const { utilisateur, fenetre, onFermer } = ouvrir(tourneeDeMarie());
    await choisirLIntervention(utilisateur, fenetre, /^Rosemay Nativel/);
    expect(within(fenetre).getByLabelText('Position dans la tournée')).toHaveDisplayValue(
      'Avant l’étape 1 : Jean-Yves Fontaine (09:00)',
    );
    expect(within(fenetre).getByLabelText('Heure de début')).toHaveValue('09:00');
    const valider = within(fenetre).getByRole('button', { name: 'Valider l’insertion' });
    expect(valider).toBeDisabled();

    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Calculer le décalage' }));

    const apercu = await within(fenetre).findByRole('region', { name: 'Décalage proposé' });
    expect(apercu).toHaveTextContent('Jean-Yves Fontaine : 09:00 → 10:00');
    expect(tourneeDeMarie().interventions.map(({ id }) => id)).toEqual([3]);
    expect(jeu.interventionsAPlanifier.map(({ id }) => id)).toEqual([4, 5]);

    await utilisateur.click(valider);

    await waitFor(() => expect(onFermer).toHaveBeenCalledWith(true));
    expect(tourneeDeMarie().interventions.map(({ id }) => id)).toEqual([4, 3]);
    expect(tourneeDeMarie().interventions[1].debutPrevu).toBe('2026-11-24T06:00:00.000Z');
  });

  it('US25 : avertit des étapes qui finiraient après 19 h, et laisse valider', async () => {
    const { utilisateur, fenetre } = ouvrir(tourneeDeMarie());
    await choisirLIntervention(utilisateur, fenetre, /^Résidence Les Lataniers/);
    const heure = within(fenetre).getByLabelText('Heure de début');
    await utilisateur.clear(heure);
    await utilisateur.type(heure, '17:00');

    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Calculer le décalage' }));

    const apercu = await within(fenetre).findByRole('region', { name: 'Décalage proposé' });
    expect(apercu).toHaveTextContent('Jean-Yves Fontaine : 09:00 → 19:00');
    expect(apercu).toHaveTextContent(
      'Attention : Jean-Yves Fontaine finirait après 19 h. Vous pouvez valider quand même',
    );
    expect(within(fenetre).getByRole('button', { name: 'Valider l’insertion' })).toBeEnabled();
  });

  it('US25 : un changement de saisie efface l’aperçu, qu’il faut recalculer avant de valider', async () => {
    const { utilisateur, fenetre } = ouvrir(tourneeDeMarie());
    await choisirLIntervention(utilisateur, fenetre, /^Rosemay Nativel/);
    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Calculer le décalage' }));
    await within(fenetre).findByRole('region', { name: 'Décalage proposé' });

    await utilisateur.selectOptions(
      within(fenetre).getByLabelText('Position dans la tournée'),
      'En fin de tournée',
    );

    expect(within(fenetre).queryByRole('region', { name: 'Décalage proposé' })).toBeNull();
    expect(within(fenetre).getByLabelText('Heure de début')).toHaveValue('09:45');
    expect(within(fenetre).getByRole('button', { name: 'Valider l’insertion' })).toBeDisabled();
  });

  it('RG15 : ne propose pas d’insérer avant une étape en cours', async () => {
    // Jean, le lundi : la fuite (planifiée) puis la Boulangerie (en cours).
    const { fenetre } = ouvrir(jeu.techniciens[0].tournees[0], LUNDI);

    const positions = within(within(fenetre).getByLabelText('Position dans la tournée'))
      .getAllByRole('option')
      .map((option) => option.textContent);

    expect(positions).toEqual(['En fin de tournée']);
  });

  it('affiche le refus de l’API et garde la fenêtre ouverte', async () => {
    serveurApi.use(
      http.post(urlApi('/tours/:id/urgent-insertions'), () =>
        HttpResponse.json(
          { statusCode: 409, message: 'Le technicien est indisponible du 24/11/2026 10:00.' },
          { status: 409 },
        ),
      ),
    );
    const { utilisateur, fenetre, onFermer } = ouvrir(tourneeDeMarie());
    await choisirLIntervention(utilisateur, fenetre, /^Rosemay Nativel/);

    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Calculer le décalage' }));

    expect(await within(fenetre).findByRole('alert')).toHaveTextContent(
      'Le technicien est indisponible du 24/11/2026 10:00.',
    );
    expect(onFermer).not.toHaveBeenCalled();
    expect(within(fenetre).getByRole('button', { name: 'Valider l’insertion' })).toBeDisabled();
  });
});
