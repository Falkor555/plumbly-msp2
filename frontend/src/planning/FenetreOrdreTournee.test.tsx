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
import { creerHandlersPlanning } from '../simulation/handlersPlanning';
import { serveurApi, urlApi } from '../test/msw/serveur';
import { FenetreOrdreTournee } from './FenetreOrdreTournee';
import type { TourneeDuPlanning } from './modele';

const LUNDI = '2026-11-23';
const MARDI = '2026-11-24';

let jeu: JeuDeDemonstration;

beforeEach(() => {
  jeu = creerJeuDeDemonstration(LUNDI);
  serveurApi.use(...creerHandlersPlanning(jeu, { urlApi, aujourdhui: () => LUNDI }));
});

/** Jean, le lundi : la fuite chez Marie-Claude Hoarau (planifiée), puis le chauffe-eau (en cours). */
function tourneeDeJean(): TourneeDuPlanning {
  return jeu.techniciens[0].tournees[0];
}

/** Marie, le mardi : le robinet chez Jean-Yves Fontaine (9 h), puis le débouchage (14 h). */
function tourneeDeMarie(): TourneeDuPlanning {
  const tournee = jeu.techniciens[1].tournees[0];
  const debouchage = jeu.interventionsAPlanifier.shift() as Intervention;
  tournee.interventions.push(planifier(debouchage, MARDI, '14:00', 2));
  return tournee;
}

function ouvrir(tournee: TourneeDuPlanning, jour = MARDI) {
  const onFermer = vi.fn();
  const utilisateur = userEvent.setup();
  const technicien = jeu.techniciens.find(({ tournees }) => tournees.includes(tournee));
  render(
    <FenetreOrdreTournee
      technicien={technicien!}
      jour={jour}
      tournee={tournee}
      onFermer={onFermer}
    />,
  );
  const fenetre = screen.getByRole('dialog', { name: 'Ordre de la tournée' });
  return { utilisateur, fenetre, onFermer };
}

function ordreAffiche(fenetre: HTMLElement): string[] {
  const liste = within(fenetre).getByRole('list', { name: 'Ordre de passage' });
  return within(liste)
    .getAllByRole('listitem')
    .map((ligne) => (ligne.textContent ?? '').replace(/Monter|Descendre/g, ''));
}

describe('ordre d’une tournée (US22)', () => {
  it('US22 : monte une intervention, enregistre l’ordre complet et signale un planning modifié', async () => {
    const tournee = tourneeDeMarie();
    const { utilisateur, fenetre, onFermer } = ouvrir(tournee);

    await utilisateur.click(
      within(fenetre).getByRole('button', { name: 'Monter Rosemay Nativel' }),
    );
    expect(ordreAffiche(fenetre)[0]).toContain('Rosemay Nativel');
    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Enregistrer l’ordre' }));

    await waitFor(() => expect(onFermer).toHaveBeenCalledWith(true));
    expect(jeu.techniciens[1].tournees[0].interventions.map(({ id }) => id)).toEqual([4, 3]);
  });

  it('US22 : le focus suit l’intervention déplacée et le déplacement est annoncé', async () => {
    const { utilisateur, fenetre } = ouvrir(tourneeDeMarie());

    await utilisateur.click(
      within(fenetre).getByRole('button', { name: 'Monter Rosemay Nativel' }),
    );

    // Arrivée en tête, elle ne peut plus monter : le focus passe sur « Descendre ».
    expect(
      within(fenetre).getByRole('button', { name: 'Descendre Rosemay Nativel' }),
    ).toHaveFocus();
    expect(
      within(fenetre).getByText('Rosemay Nativel passe en position 1 sur 2.'),
    ).toBeInTheDocument();
  });

  it('RG15 : l’intervention en cours garde sa place et la planifiée ne peut pas passer après elle', () => {
    const { fenetre } = ouvrir(tourneeDeJean(), LUNDI);

    for (const sens of ['Monter', 'Descendre']) {
      const nom = `${sens} Boulangerie Chez Mémé Grondin`;
      expect(within(fenetre).getByRole('button', { name: nom })).toBeDisabled();
    }
    expect(
      within(fenetre).getByRole('button', { name: 'Descendre Marie-Claude Hoarau' }),
    ).toBeDisabled();
    expect(ordreAffiche(fenetre)[1]).toContain('En cours');
    expect(ordreAffiche(fenetre)[0]).toContain('Planifiée');
    expect(
      within(fenetre).getByRole('button', { name: 'Monter Boulangerie Chez Mémé Grondin' }),
    ).toHaveAccessibleDescription(
      'Cette intervention est en cours : sa position ne peut pas être modifiée.',
    );
    expect(within(fenetre).getByRole('button', { name: 'Enregistrer l’ordre' })).toBeDisabled();
  });

  it('US22 : présente le technicien, le jour et le nombre d’interventions, sans identifiant', () => {
    const { fenetre } = ouvrir(tourneeDeMarie());

    expect(fenetre).toHaveTextContent('Marie Técher · mardi 24 novembre 2026 · 2 interventions');
    expect(fenetre).toHaveTextContent(
      'Le technicien verra le nouvel ordre à la prochaine ouverture de sa tournée.',
    );
    expect(fenetre).toHaveTextContent(
      'Seuls les rangs changent : les heures prévues restent les mêmes.',
    );
    expect(fenetre).not.toHaveTextContent(/n° ?\d|IT-\d/);
  });

  it('affiche le refus de l’API et garde la fenêtre ouverte avec l’ordre choisi', async () => {
    serveurApi.use(
      http.put(urlApi('/tours/:id/order'), () =>
        HttpResponse.json(
          { statusCode: 400, message: 'L’intervention n° 3 ne peut plus changer de place.' },
          { status: 400 },
        ),
      ),
    );
    const { utilisateur, fenetre, onFermer } = ouvrir(tourneeDeMarie());

    await utilisateur.click(
      within(fenetre).getByRole('button', { name: 'Monter Rosemay Nativel' }),
    );
    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Enregistrer l’ordre' }));

    expect(await within(fenetre).findByRole('alert')).toHaveTextContent(
      'L’intervention n° 3 ne peut plus changer de place.',
    );
    expect(onFermer).not.toHaveBeenCalled();
    expect(ordreAffiche(fenetre)[0]).toContain('Rosemay Nativel');
  });

  it('ferme sans rien envoyer avec « Annuler », et Échap ne ferme plus une fois l’ordre modifié', async () => {
    const { utilisateur, fenetre, onFermer } = ouvrir(tourneeDeMarie());

    await utilisateur.click(
      within(fenetre).getByRole('button', { name: 'Monter Rosemay Nativel' }),
    );
    await utilisateur.keyboard('{Escape}');
    expect(onFermer).not.toHaveBeenCalled();

    await utilisateur.click(within(fenetre).getByRole('button', { name: 'Annuler' }));
    expect(onFermer).toHaveBeenCalledWith(false);
    expect(jeu.techniciens[1].tournees[0].interventions.map(({ id }) => id)).toEqual([3, 4]);
  });
});
