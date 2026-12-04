import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../App';
import type { Profil } from '../api/auth.api';
import { effacerJetonAcces, lireJetonAcces } from '../api/jetonAcces';
import { enregistrerLesRequetes } from '../test/msw/requetesRecues';
import { serveurApi, urlApi } from '../test/msw/serveur';

/* US04 : mot de passe oublié, dans l'application complète (routes, session, page de connexion). */

const MESSAGE_NEUTRE =
  "Si un compte correspond à cette adresse, un e-mail vient d'être envoyé. Le lien est valable 30 minutes.";
const LIEN_INVALIDE = 'Lien de réinitialisation invalide ou expiré : faites une nouvelle demande.';
const NOUVEAU = 'Nouveau#MotDePasse2';

const SOPHIE: Profil = {
  id: 3,
  email: 'gestion@plumbly.test',
  nom: 'Martin',
  prenom: 'Sophie',
  role: 'GESTIONNAIRE',
  mdpAChanger: false,
};

const vide = () => new HttpResponse(null, { status: 204 });
const refus = (statusCode: number, message: string | string[]) => () =>
  HttpResponse.json({ statusCode, message }, { status: statusCode });

function ouvrir(adresse: string) {
  window.history.replaceState(null, '', adresse);
  return render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

beforeEach(() => {
  serveurApi.use(
    http.post(urlApi('/auth/refresh'), refus(401, 'Session expirée : se reconnecter.')),
  );
});

afterEach(() => {
  window.history.replaceState(null, '', '/');
  effacerJetonAcces();
});

describe('demande d’un lien (US04)', () => {
  async function demander(email: string) {
    await userEvent.type(await screen.findByLabelText('Adresse e-mail'), email);
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer le lien' }));
  }

  it('US04 : la page de connexion mène à « Mot de passe oublié », qui ramène à la connexion', async () => {
    ouvrir('/connexion');

    await userEvent.click(await screen.findByRole('link', { name: 'Mot de passe oublié ?' }));

    // Page chargée à la demande (#126) : elle s'affiche après le téléchargement de son code.
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Mot de passe oublié' }),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe('/mot-de-passe-oublie');
    expect(screen.getByRole('main')).toHaveFocus();

    await userEvent.click(screen.getByRole('link', { name: 'Retour à la connexion' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Bon retour sur Plumbly' }),
    ).toBeInTheDocument();
  });

  it('US04 : envoie l’e-mail saisi, sans jeton d’accès, et affiche le message neutre', async () => {
    const recues = enregistrerLesRequetes('post', '/auth/forgot-password', vide);
    ouvrir('/mot-de-passe-oublie');

    await demander('quelqu.un@plumbly.test');

    await waitFor(() =>
      expect(screen.getByRole('status', { name: 'Confirmation' })).toHaveTextContent(
        MESSAGE_NEUTRE,
      ),
    );
    expect(recues).toHaveLength(1);
    expect(JSON.parse(recues[0].corps)).toEqual({ email: 'quelqu.un@plumbly.test' });
    expect(recues[0].enTetes.get('Authorization')).toBeNull();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('US04 : affiche le message de l’API après trop de demandes (429), sans le message neutre', async () => {
    const message = 'Trop de demandes de réinitialisation : réessayer dans 15 minutes.';
    serveurApi.use(http.post(urlApi('/auth/forgot-password'), refus(429, message)));
    ouvrir('/mot-de-passe-oublie');

    await demander('quelqu.un@plumbly.test');

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.queryByText(MESSAGE_NEUTRE)).not.toBeInTheDocument();
  });

  it('US04 : affiche le message de l’API pour un e-mail refusé (400)', async () => {
    const message = 'email doit être une adresse e-mail valide';
    serveurApi.use(http.post(urlApi('/auth/forgot-password'), refus(400, [message])));
    ouvrir('/mot-de-passe-oublie');

    await demander('sans-domaine@plumbly');

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it('US04 : affiche un message générique si le serveur ne répond pas, et permet de réessayer', async () => {
    serveurApi.use(http.post(urlApi('/auth/forgot-password'), () => HttpResponse.error()));
    ouvrir('/mot-de-passe-oublie');

    await demander('quelqu.un@plumbly.test');

    expect(await screen.findByRole('alert')).toHaveTextContent('Connexion au serveur impossible.');
    expect(screen.getByRole('button', { name: 'Envoyer le lien' })).toBeEnabled();
  });
});

describe('choix du nouveau mot de passe (US04)', () => {
  const LIEN = '/reinitialiser-mot-de-passe#jeton=jeton-du-lien';
  const bouton = () => screen.getByRole('button', { name: 'Enregistrer le mot de passe' });

  async function saisir(nouveau: string, confirmation = nouveau) {
    await userEvent.type(await screen.findByLabelText('Nouveau mot de passe'), nouveau);
    await userEvent.type(screen.getByLabelText('Confirmer le nouveau mot de passe'), confirmation);
  }

  it('TS-07 : lit le jeton du lien puis l’efface de l’adresse, sans le garder dans le navigateur', async () => {
    const entrees = window.history.length;
    ouvrir(LIEN);

    // Page chargée à la demande (#126) : le jeton est lu dès qu'elle s'affiche.
    expect(await screen.findByLabelText('Nouveau mot de passe')).toBeInTheDocument();
    expect(window.location.hash).toBe('');
    expect(window.location.href).not.toContain('jeton-du-lien');
    expect(window.history.length).toBe(entrees);
    expect(JSON.stringify(window.history.state)).not.toContain('jeton-du-lien');
    expect(localStorage.length + sessionStorage.length).toBe(0);
  });

  it('US04 : envoie le jeton et le mot de passe, sans jeton d’accès, puis revient à la connexion avec le message', async () => {
    const recues = enregistrerLesRequetes('post', '/auth/reset-password', vide);
    ouvrir(LIEN);

    await saisir(NOUVEAU);
    await userEvent.click(bouton());

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Bon retour sur Plumbly' }),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe('/connexion');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Mot de passe réinitialisé. Connectez-vous avec votre nouveau mot de passe.',
    );
    // Le focus fait lire le message aux lecteurs d'écran dès l'arrivée sur la page.
    await waitFor(() => expect(screen.getByRole('status')).toHaveFocus());
    expect(recues).toHaveLength(1);
    expect(JSON.parse(recues[0].corps)).toEqual({
      jeton: 'jeton-du-lien',
      nouveauMotDePasse: NOUVEAU,
    });
    expect(recues[0].enTetes.get('Authorization')).toBeNull();
  });

  it('US04 : oublie la session ouverte dans cet onglet, coupée par l’API', async () => {
    serveurApi.use(
      http.post(urlApi('/auth/refresh'), () =>
        HttpResponse.json({ accessToken: 'jeton', expiresIn: 900 }),
      ),
      http.get(urlApi('/users/me'), () => HttpResponse.json(SOPHIE)),
      http.post(urlApi('/auth/reset-password'), vide),
    );
    ouvrir(LIEN);
    await waitFor(() => expect(lireJetonAcces()).toBe('jeton'));

    await saisir(NOUVEAU);
    await userEvent.click(bouton());

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Bon retour sur Plumbly' }),
    ).toBeInTheDocument();
    expect(lireJetonAcces()).toBeNull();
  });

  it('US04 : affiche les règles et n’envoie pas un mot de passe hors politique', async () => {
    ouvrir(LIEN);

    await saisir('court');

    expect(screen.getByText('Au moins 12 caractères').textContent).toContain('à respecter');
    expect(screen.getByText('Une minuscule').textContent).toContain('respectée');
    expect(bouton()).toBeDisabled();
  });

  it('US04 : signale une confirmation différente et n’envoie rien', async () => {
    ouvrir(LIEN);

    await saisir(NOUVEAU, 'Autre#MotDePasse3');

    expect(screen.getByLabelText('Confirmer le nouveau mot de passe')).toBeInvalid();
    expect(screen.getByText('Les deux mots de passe ne sont pas identiques.')).toBeInTheDocument();
    expect(bouton()).toBeDisabled();
  });

  it('US04 : affiche le refus du lien par l’API, avec un lien vers une nouvelle demande', async () => {
    serveurApi.use(http.post(urlApi('/auth/reset-password'), refus(400, LIEN_INVALIDE)));
    ouvrir(LIEN);

    await saisir(NOUVEAU);
    await userEvent.click(bouton());

    expect(await screen.findByRole('alert')).toHaveTextContent(LIEN_INVALIDE);
    await userEvent.click(screen.getByRole('link', { name: 'Faire une nouvelle demande' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Mot de passe oublié' }),
    ).toBeInTheDocument();
  });

  it('US04 : après une panne du serveur, garde la saisie et permet de réessayer sans nouvelle demande', async () => {
    serveurApi.use(http.post(urlApi('/auth/reset-password'), () => HttpResponse.error()));
    ouvrir(LIEN);

    await saisir(NOUVEAU);
    await userEvent.click(bouton());

    expect(await screen.findByRole('alert')).toHaveTextContent('Connexion au serveur impossible.');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(bouton()).toBeEnabled();
  });

  it.each(['/reinitialiser-mot-de-passe', '/reinitialiser-mot-de-passe#jeton='])(
    'US04 : sans jeton (%s), propose directement une nouvelle demande',
    (adresse) => {
      ouvrir(adresse);

      expect(screen.getByRole('link', { name: 'Faire une nouvelle demande' })).toHaveAttribute(
        'href',
        '/mot-de-passe-oublie',
      );
      expect(screen.queryByLabelText('Nouveau mot de passe')).not.toBeInTheDocument();
    },
  );

  it('US04 : prend le jeton d’un second lien ouvert dans le même onglet, et l’efface aussi', async () => {
    const recues = enregistrerLesRequetes('post', '/auth/reset-password', vide);
    ouvrir(LIEN);

    window.location.hash = '#jeton=second-jeton';
    await waitFor(() => expect(window.location.hash).toBe(''));
    await saisir(NOUVEAU);
    await userEvent.click(bouton());

    await screen.findByRole('heading', { level: 1, name: 'Bon retour sur Plumbly' });
    expect(JSON.parse(recues[0].corps)).toMatchObject({ jeton: 'second-jeton' });
  });
});
