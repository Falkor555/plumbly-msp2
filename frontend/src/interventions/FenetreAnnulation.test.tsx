import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { fabriquerIntervention, planifier } from '../simulation/donneesDemonstration';
import { serveurApi, urlApi } from '../test/msw/serveur';
import { FenetreAnnulation } from './FenetreAnnulation';

const A_PLANIFIER = fabriquerIntervention({
  id: 4,
  client: 'Mme Hoarau',
  type: 'Recherche de fuite',
  ville: 'Saint-Denis',
  dureeEstimeeMin: 60,
});

let corpsRecus: unknown[];

function repondreAvec(reponse: () => Response) {
  corpsRecus = [];
  serveurApi.use(
    http.post(urlApi('/interventions/4/cancel'), async ({ request }) => {
      corpsRecus.push(await request.json());
      return reponse();
    }),
  );
}

function afficher(intervention = A_PLANIFIER) {
  const onAnnulee = vi.fn();
  const onFermer = vi.fn();
  render(
    <FenetreAnnulation intervention={intervention} onAnnulee={onAnnulee} onFermer={onFermer} />,
  );
  return { onAnnulee, onFermer, utilisateur: userEvent.setup() };
}

describe('annulation d’une intervention (US16, RG05)', () => {
  it('RG05 : refuse un motif vide sans appeler l’API', async () => {
    repondreAvec(() => HttpResponse.json({ ...A_PLANIFIER, statut: 'ANNULEE' }));
    const { onAnnulee, utilisateur } = afficher();

    await utilisateur.type(screen.getByLabelText('Motif de l’annulation'), '   ');
    await utilisateur.click(screen.getByRole('button', { name: 'Confirmer l’annulation' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Indiquez le motif de l’annulation.');
    expect(corpsRecus).toEqual([]);
    expect(onAnnulee).not.toHaveBeenCalled();
  });

  it('US16 : envoie le motif sans espaces autour et rend l’intervention annulée', async () => {
    const annulee = {
      ...A_PLANIFIER,
      statut: 'ANNULEE' as const,
      motifAnnulation: 'Client absent',
    };
    repondreAvec(() => HttpResponse.json(annulee));
    const { onAnnulee, utilisateur } = afficher();

    await utilisateur.type(screen.getByLabelText('Motif de l’annulation'), '  Client absent ');
    await utilisateur.click(screen.getByRole('button', { name: 'Confirmer l’annulation' }));

    await vi.waitFor(() => expect(onAnnulee).toHaveBeenCalledWith(annulee));
    expect(corpsRecus).toEqual([{ motif: 'Client absent' }]);
  });

  it('US16 : affiche le refus de l’API et permet de réessayer', async () => {
    repondreAvec(() =>
      HttpResponse.json(
        { statusCode: 400, message: 'Une intervention terminée ne peut plus être annulée.' },
        { status: 400 },
      ),
    );
    const { onAnnulee, utilisateur } = afficher();

    await utilisateur.type(screen.getByLabelText('Motif de l’annulation'), 'Doublon');
    await utilisateur.click(screen.getByRole('button', { name: 'Confirmer l’annulation' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Une intervention terminée ne peut plus être annulée.',
    );
    expect(screen.getByRole('button', { name: 'Confirmer l’annulation' })).toBeEnabled();
    expect(onAnnulee).not.toHaveBeenCalled();
  });

  it('US16 : prévient que l’intervention sera retirée de la tournée où elle est planifiée', () => {
    const planifiee = planifier(A_PLANIFIER, '2026-11-24', '09:00', 1);
    afficher({
      ...planifiee,
      tournee: {
        id: 20,
        dateTournee: '2026-11-24',
        technicien: { id: 2, nom: 'Técher', prenom: 'Marie' },
      },
    });

    expect(
      screen.getByText(/retirée de la tournée de Marie Técher du mardi 24 novembre 2026/),
    ).toBeInTheDocument();
  });

  it('US16 : indique qu’une intervention à planifier n’est dans aucune tournée', () => {
    afficher();

    expect(screen.getByText(/Elle n’est dans aucune tournée\./)).toBeInTheDocument();
  });

  it('US16 : le bouton Retour ferme sans rien envoyer', async () => {
    repondreAvec(() => HttpResponse.json(A_PLANIFIER));
    const { onFermer, utilisateur } = afficher();

    await utilisateur.click(screen.getByRole('button', { name: 'Retour' }));

    expect(onFermer).toHaveBeenCalledTimes(1);
    expect(corpsRecus).toEqual([]);
  });
});
