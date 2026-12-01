import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { fabriquerIntervention } from '../simulation/donneesDemonstration';
import { serveurApi, urlApi } from '../test/msw/serveur';
import { FenetreCompteRendu } from './FenetreCompteRendu';

const TERMINEE = {
  ...fabriquerIntervention({
    id: 7,
    client: 'Mme Hoarau',
    type: 'Recherche de fuite',
    ville: 'Saint-Denis',
    dureeEstimeeMin: 60,
  }),
  statut: 'TERMINEE' as const,
  compteRendu: 'Joint changé.',
};

let corpsRecus: unknown[];

function repondreAvec(reponse: () => Response) {
  corpsRecus = [];
  serveurApi.use(
    http.patch(urlApi('/interventions/7/report'), async ({ request }) => {
      corpsRecus.push(await request.json());
      return reponse();
    }),
  );
}

function afficher() {
  const onFermer = vi.fn();
  render(<FenetreCompteRendu intervention={TERMINEE} onFermer={onFermer} />);
  return { onFermer, utilisateur: userEvent.setup() };
}

describe('compte rendu d’une intervention terminée (US18)', () => {
  it('US18 : préremplit le texte actuel, qui sera remplacé', () => {
    afficher();

    expect(screen.getByLabelText('Compte rendu')).toHaveValue('Joint changé.');
    expect(screen.getByText(/13 \/ 2\s?000 caractères/)).toBeInTheDocument();
  });

  it('US18 : envoie le texte sans espaces autour et signale l’enregistrement', async () => {
    repondreAvec(() => HttpResponse.json(TERMINEE));
    const { onFermer, utilisateur } = afficher();
    const champ = screen.getByLabelText('Compte rendu');

    await utilisateur.clear(champ);
    await utilisateur.type(champ, '  Joint et siphon changés.  ');
    await utilisateur.click(screen.getByRole('button', { name: 'Enregistrer le compte rendu' }));

    await vi.waitFor(() => expect(onFermer).toHaveBeenCalledWith(true));
    expect(corpsRecus).toEqual([{ compteRendu: 'Joint et siphon changés.' }]);
  });

  it('US18 : n’autorise pas l’envoi d’un compte rendu vide', async () => {
    const { utilisateur } = afficher();

    await utilisateur.clear(screen.getByLabelText('Compte rendu'));
    await utilisateur.type(screen.getByLabelText('Compte rendu'), '   ');

    expect(screen.getByRole('button', { name: 'Enregistrer le compte rendu' })).toBeDisabled();
  });

  it('RG33 : affiche le refus de l’API pour une intervention déjà signée, et garde la saisie', async () => {
    repondreAvec(() =>
      HttpResponse.json(
        { statusCode: 400, message: 'Le compte rendu d’une intervention signée ne change plus.' },
        { status: 400 },
      ),
    );
    const { onFermer, utilisateur } = afficher();

    await utilisateur.type(screen.getByLabelText('Compte rendu'), ' Ajout.');
    await utilisateur.click(screen.getByRole('button', { name: 'Enregistrer le compte rendu' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Le compte rendu d’une intervention signée ne change plus.',
    );
    expect(screen.getByLabelText('Compte rendu')).toHaveValue('Joint changé. Ajout.');
    expect(screen.getByLabelText('Compte rendu')).toBeEnabled();
    expect(onFermer).not.toHaveBeenCalled();
  });

  it('US18 : le bouton Annuler ferme sans rien enregistrer', async () => {
    repondreAvec(() => HttpResponse.json(TERMINEE));
    const { onFermer, utilisateur } = afficher();

    await utilisateur.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(onFermer).toHaveBeenCalledWith(false);
    expect(corpsRecus).toEqual([]);
  });
});
