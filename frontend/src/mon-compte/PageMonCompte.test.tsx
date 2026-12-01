import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import App from '../App';
import type { Profil } from '../api/auth.api';
import { effacerJetonAcces } from '../api/jetonAcces';
import { enregistrerLesRequetes } from '../test/msw/requetesRecues';
import { serveurApi, urlApi } from '../test/msw/serveur';

/* US05 : page « Mon compte », dans l'application complète (route, session, barre du haut). */

const JEAN: Profil = {
  id: 1,
  email: 'jean.r@plumbly.test',
  nom: 'Rivière',
  prenom: 'Jean',
  role: 'ADMIN',
  mdpAChanger: false,
};
const KARIM: Profil = {
  id: 7,
  email: 'karim.benali@plumbly.test',
  nom: 'Benali',
  prenom: 'Karim',
  role: 'TECHNICIEN',
  mdpAChanger: false,
};
const NOUVEAU = 'Nouveau#MotDePasse2';

function sessionDe(profil: Profil) {
  return [
    http.post(urlApi('/auth/refresh'), () =>
      HttpResponse.json({ accessToken: 'jeton', expiresIn: 900 }),
    ),
    http.get(urlApi('/users/me'), () => HttpResponse.json(profil)),
  ];
}

function refus(message: string[]) {
  return () =>
    HttpResponse.json({ statusCode: 400, message, error: 'Bad Request' }, { status: 400 });
}

async function ouvrirMonCompte(profil: Profil = JEAN) {
  serveurApi.use(...sessionDe(profil));
  window.history.replaceState(null, '', '/mon-compte');
  render(<App />);
  await screen.findByRole('heading', { level: 1, name: 'Mon compte' });
}

function informations(): HTMLElement {
  return screen.getByRole('region', { name: 'Informations personnelles' });
}

afterEach(() => {
  window.history.replaceState(null, '', '/');
  effacerJetonAcces();
});

describe('mon compte (US05)', () => {
  it('US05 : affiche le nom, le rôle et l’e-mail, ce dernier en lecture seule', async () => {
    await ouvrirMonCompte();

    const identite = screen.getByRole('region', { name: 'Identité' });
    expect(within(identite).getByText('Jean Rivière')).toBeInTheDocument();
    expect(within(identite).getByText('Administrateur')).toBeInTheDocument();
    expect(within(identite).getByText('jean.r@plumbly.test')).toBeInTheDocument();
    expect(within(informations()).getByLabelText('Prénom')).toHaveValue('Jean');
    expect(within(informations()).getByLabelText('Nom')).toHaveValue('Rivière');
    expect(
      within(informations()).getByLabelText('Adresse e-mail (non modifiable)'),
    ).toHaveAttribute('readonly');
    expect(screen.queryByLabelText(/téléphone/i)).not.toBeInTheDocument();
  });

  it('US05 : enregistre le prénom et le nom sans espaces autour, et met à jour la barre du haut', async () => {
    const envois = enregistrerLesRequetes('patch', '/users/me', () =>
      HttpResponse.json({ ...JEAN, prenom: 'Jean-Marc', nom: 'Rivière', actif: true }),
    );
    await ouvrirMonCompte();
    const prenom = within(informations()).getByLabelText('Prénom');
    await userEvent.clear(prenom);
    await userEvent.type(prenom, '  Jean-Marc ');

    await userEvent.click(within(informations()).getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByText('Informations personnelles enregistrées.')).toBeInTheDocument();
    expect(envois.map(({ corps }) => JSON.parse(corps) as unknown)).toEqual([
      { prenom: 'Jean-Marc', nom: 'Rivière' },
    ]);
    // La barre du haut est le premier en-tête de la page.
    expect(screen.getAllByRole('banner')[0]).toHaveTextContent('Jean-Marc Rivière');
    expect(within(informations()).getByLabelText('Prénom')).toHaveValue('Jean-Marc');
  });

  it('US05 : refuse un nom vide sans appeler l’API', async () => {
    const envois = enregistrerLesRequetes('patch', '/users/me', () => HttpResponse.json(JEAN));
    await ouvrirMonCompte();
    await userEvent.clear(within(informations()).getByLabelText('Nom'));

    await userEvent.click(within(informations()).getByRole('button', { name: 'Enregistrer' }));

    expect(within(informations()).getByRole('alert')).toHaveTextContent('Le nom est obligatoire.');
    expect(envois).toHaveLength(0);
  });

  it('US05 : affiche le refus de l’API et garde la saisie', async () => {
    enregistrerLesRequetes(
      'patch',
      '/users/me',
      refus(['nom ne doit pas dépasser 100 caractères']),
    );
    await ouvrirMonCompte();
    const nom = within(informations()).getByLabelText('Nom');
    await userEvent.type(nom, 'x');

    await userEvent.click(within(informations()).getByRole('button', { name: 'Enregistrer' }));

    expect(await within(informations()).findByRole('alert')).toHaveTextContent(
      'nom ne doit pas dépasser 100 caractères',
    );
    expect(nom).toHaveValue('Rivièrex');
    expect(screen.queryByText('Informations personnelles enregistrées.')).not.toBeInTheDocument();
  });

  it('US05 : change le mot de passe depuis la page, puis demande de se reconnecter', async () => {
    const envois = enregistrerLesRequetes(
      'patch',
      '/users/me/password',
      () => new HttpResponse(null, { status: 204 }),
    );
    await ouvrirMonCompte();
    await userEvent.type(screen.getByLabelText('Mot de passe actuel'), 'Ancien#MotDePasse1');
    await userEvent.type(screen.getByLabelText('Nouveau mot de passe'), NOUVEAU);
    await userEvent.type(screen.getByLabelText('Confirmer le nouveau mot de passe'), NOUVEAU);

    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer le mot de passe' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Bon retour sur Plumbly' }),
    ).toBeInTheDocument();
    const message = screen.getByText(
      'Mot de passe modifié. Connectez-vous avec votre nouveau mot de passe.',
    );
    await waitFor(() => expect(message).toHaveFocus());
    expect(JSON.parse(envois[0].corps)).toEqual({
      ancienMotDePasse: 'Ancien#MotDePasse1',
      nouveauMotDePasse: NOUVEAU,
    });
  });

  it('US05 : un ancien mot de passe incorrect laisse sur la page avec le message de l’API', async () => {
    enregistrerLesRequetes(
      'patch',
      '/users/me/password',
      refus(['ancienMotDePasse est incorrect']),
    );
    await ouvrirMonCompte();
    await userEvent.type(screen.getByLabelText('Mot de passe actuel'), 'Faux#MotDePasse1');
    await userEvent.type(screen.getByLabelText('Nouveau mot de passe'), NOUVEAU);
    await userEvent.type(screen.getByLabelText('Confirmer le nouveau mot de passe'), NOUVEAU);

    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer le mot de passe' }));

    expect(await screen.findByText('ancienMotDePasse est incorrect')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/mon-compte');
  });

  it('US05 : un technicien y accède aussi, par le lien « Mon compte » de la barre', async () => {
    serveurApi.use(
      ...sessionDe(KARIM),
      http.get(urlApi('/tours/me/today'), () => new HttpResponse(null, { status: 204 })),
    );
    window.history.replaceState(null, '', '/ma-tournee');
    render(<App />);

    await userEvent.click(await screen.findByRole('link', { name: 'Mon compte' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Mon compte' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Technicien')).toBeInTheDocument();
  });
});
