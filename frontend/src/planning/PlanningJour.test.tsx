import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Indisponibilite, Intervention } from '../api/types';
import { versInstant } from '../commun/dates';
import {
  fabriquerIntervention,
  fabriquerTechnicienDeDemonstration,
  planifier,
} from '../simulation/donneesDemonstration';
import { PlanningJour } from './PlanningJour';

const MARDI = '2026-11-24';

const FUITE = planifier(
  fabriquerIntervention({
    id: 1,
    client: 'Marie-Claude Hoarau',
    type: 'Recherche de fuite',
    ville: 'Saint-Denis',
    dureeEstimeeMin: 60,
  }),
  MARDI,
  '09:00',
  1,
);

function technicien({
  interventions = [FUITE],
  indisponibilites = [],
}: { interventions?: Intervention[]; indisponibilites?: Indisponibilite[] } = {}) {
  return fabriquerTechnicienDeDemonstration({
    id: 2,
    utilisateurId: 20,
    nom: 'Técher',
    prenom: 'Marie',
    email: 'marie.techer@plumbly.demo',
    telephone: '0692222222',
    couleurPlanning: '#AF4C00',
    indisponibilites,
    tournees: [{ id: 20, dateTournee: MARDI, interventions }],
  });
}

function afficher(marie = technicien()) {
  const onAffecter = vi.fn();
  const onOrdonner = vi.fn();
  const onInsererUrgence = vi.fn();
  const onOuvrirIntervention = vi.fn();
  render(
    <PlanningJour
      jour={MARDI}
      techniciens={[marie]}
      onAffecter={onAffecter}
      onOrdonner={onOrdonner}
      onInsererUrgence={onInsererUrgence}
      onOuvrirIntervention={onOuvrirIntervention}
    />,
  );
  return { onAffecter, onOrdonner, onOuvrirIntervention, utilisateur: userEvent.setup() };
}

/** Bloc positionné sur la frise qui contient l'indisponibilité affichée. */
function placementDeLIndisponibilite(): HTMLElement {
  return screen.getByText('Indisponible').closest('p')?.parentElement as HTMLElement;
}

describe('vue jour du planning (US23)', () => {
  it('US23 : place une indisponibilité de la journée sur la frise de 7 h à 19 h', () => {
    afficher(
      technicien({
        indisponibilites: [
          {
            id: 7,
            debut: versInstant(MARDI, '10:00'),
            fin: versInstant(MARDI, '13:00'),
            motif: 'Formation',
          },
        ],
      }),
    );

    // 10 h est à 3 h du début de la frise (sur 12 h), et l'absence dure 3 h.
    expect(placementDeLIndisponibilite()).toHaveStyle({ left: '25%', width: '25%' });
    expect(screen.getByText(/Formation/)).toBeInTheDocument();
  });

  it('US23 : couvre toute la frise pour une indisponibilité commencée la veille et finie le lendemain', () => {
    afficher(
      technicien({
        indisponibilites: [
          {
            id: 8,
            debut: versInstant('2026-11-23', '18:00'),
            fin: versInstant('2026-11-25', '08:00'),
            motif: 'Congé',
          },
        ],
      }),
    );

    expect(placementDeLIndisponibilite()).toHaveStyle({ left: '0%', width: '100%' });
  });

  it('US21 : le bouton d’affectation de la ligne transmet le technicien, le jour et sa tournée', async () => {
    const marie = technicien();
    const { onAffecter, utilisateur } = afficher(marie);

    await utilisateur.click(
      screen.getByRole('button', {
        name: 'Affecter une intervention à Marie Técher le mardi 24 novembre 2026',
      }),
    );

    expect(onAffecter).toHaveBeenCalledWith({
      technicien: marie,
      jour: MARDI,
      tournee: marie.tournees[0],
    });
  });

  it('US23 : ouvre le détail de l’intervention cliquée sur la frise', async () => {
    const { onOuvrirIntervention, utilisateur } = afficher();
    const tournee = screen.getByRole('list', { name: 'Tournée de Marie Técher' });

    await utilisateur.click(within(tournee).getByRole('button'));

    expect(onOuvrirIntervention).toHaveBeenCalledWith(FUITE);
  });

  it('US23 : compte à part les interventions de la tournée qui n’ont pas encore d’horaire', () => {
    const sansHoraire = { ...FUITE, id: 2, debutPrevu: null, finPrevue: null, ordreTournee: 2 };

    afficher(technicien({ interventions: [FUITE, sansHoraire] }));

    expect(screen.getByText('1 intervention sans horaire')).toBeInTheDocument();
    const tournee = screen.getByRole('list', { name: 'Tournée de Marie Técher' });
    expect(within(tournee).getAllByRole('listitem')).toHaveLength(1);
  });

  it('RG20 : annonce le retard d’une intervention aux lecteurs d’écran', () => {
    afficher(technicien({ interventions: [{ ...FUITE, enRetard: true }] }));

    const tournee = screen.getByRole('list', { name: 'Tournée de Marie Técher' });
    expect(within(tournee).getByRole('button')).toHaveAccessibleName(/Planifiée, En retard$/);
  });

  it('US23 : n’annonce ni retard ni horaire manquant pour une tournée à l’heure', () => {
    afficher();

    const tournee = screen.getByRole('list', { name: 'Tournée de Marie Técher' });
    expect(within(tournee).getByRole('button')).not.toHaveAccessibleName(/En retard/);
    expect(screen.queryByText(/sans horaire/)).not.toBeInTheDocument();
  });
});
