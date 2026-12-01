import { beforeEach, describe, expect, it } from 'vitest';
import { serveurApi, urlApi } from '../test/msw/serveur';
import {
  COMPTES_DEMONSTRATION,
  GESTIONNAIRE_DEMONSTRATION,
  TECHNICIEN_DEMONSTRATION,
} from './comptesDemonstration';
import { compteConnecte, creerHandlersAuthentification } from './handlersAuthentification';

const JETON = 'jeton-de-demonstration';

function installerLesHandlers(): void {
  serveurApi.use(...creerHandlersAuthentification(COMPTES_DEMONSTRATION, { urlApi }));
}

function appeler(
  methode: 'GET' | 'POST' | 'PATCH',
  chemin: string,
  options: { corps?: unknown; jeton?: string } = {},
): Promise<Response> {
  const headers = new Headers({ Accept: 'application/json' });
  if (options.corps !== undefined) headers.set('Content-Type', 'application/json');
  if (options.jeton) headers.set('Authorization', `Bearer ${options.jeton}`);
  return fetch(urlApi(chemin), {
    method: methode,
    headers,
    body: options.corps === undefined ? undefined : JSON.stringify(options.corps),
  });
}

function seConnecter(email: string, motDePasse = 'nimporte-quoi'): Promise<Response> {
  return appeler('POST', '/auth/login', { corps: { email, motDePasse } });
}

beforeEach(() => {
  // La session simulée survit à un rechargement via sessionStorage : chaque test repart de zéro.
  sessionStorage.clear();
  installerLesHandlers();
});

describe('POST /auth/login simulé', () => {
  it('US01 : connecte un e-mail connu avec un mot de passe quelconque non vide et renvoie le profil exact', async () => {
    const reponse = await seConnecter(GESTIONNAIRE_DEMONSTRATION.email, 'x');

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual({
      accessToken: JETON,
      expiresIn: 900,
      utilisateur: GESTIONNAIRE_DEMONSTRATION,
    });
    expect(compteConnecte()).toEqual(GESTIONNAIRE_DEMONSTRATION);
  });

  it('US01 : accepte l’e-mail quelle que soit sa casse, comme le back qui le met en minuscules', async () => {
    const reponse = await seConnecter(' Technicien@Plumbly.demo ');

    expect(reponse.status).toBe(200);
    expect((await reponse.json()).utilisateur).toEqual(TECHNICIEN_DEMONSTRATION);
  });

  it('US01 : répond 401 avec le message du back à un e-mail inconnu, sans ouvrir de session', async () => {
    const reponse = await seConnecter('inconnu@plumbly.demo');

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({
      statusCode: 401,
      message: 'E-mail ou mot de passe incorrect.',
    });
    expect(compteConnecte()).toBeNull();
  });

  it('US01 : répond 400 avec le message du back à un mot de passe vide', async () => {
    const reponse = await seConnecter(GESTIONNAIRE_DEMONSTRATION.email, '');

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({
      statusCode: 400,
      message: ['motDePasse est obligatoire'],
    });
    expect(compteConnecte()).toBeNull();
  });

  it('US01 : répond 400 avec le message du back à un e-mail vide ou fait d’espaces', async () => {
    const reponse = await seConnecter('   ');

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({
      statusCode: 400,
      message: ['email ne peut pas être vide'],
    });
  });

  it('US01 : répond 400 avec le message du back à un e-mail mal formé, sans ouvrir de session', async () => {
    const reponse = await seConnecter('abc');

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({
      statusCode: 400,
      message: ['email doit être une adresse e-mail valide'],
    });
    expect(compteConnecte()).toBeNull();
  });

  it('US01 : répond 400 à un corps sans e-mail ni mot de passe, une erreur par champ', async () => {
    const reponse = await appeler('POST', '/auth/login', { corps: {} });

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({
      statusCode: 400,
      message: ['email est obligatoire', 'motDePasse est obligatoire'],
    });
  });

  it('US01 : refuse en 400 un champ inconnu dans le corps, comme lireObjet du back', async () => {
    const reponse = await appeler('POST', '/auth/login', {
      corps: { email: GESTIONNAIRE_DEMONSTRATION.email, motDePasse: 'x', souvenir: true },
    });

    expect(reponse.status).toBe(400);
    expect((await reponse.json()).message).toEqual(['Le champ souvenir n’est pas autorisé']);
    expect(compteConnecte()).toBeNull();
  });

  it('US01 : répond 400 à un corps qui n’est pas un objet JSON', async () => {
    const reponse = await appeler('POST', '/auth/login', { corps: ['gestion@plumbly.demo'] });

    expect(reponse.status).toBe(400);
    expect((await reponse.json()).message).toEqual([
      'Le corps de la requête doit être un objet JSON',
    ]);
  });
});

describe('session simulée', () => {
  it('US01 : GET /users/me sans session répond 401 avec le message du guard', async () => {
    const reponse = await appeler('GET', '/users/me', { jeton: JETON });

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ statusCode: 401, message: 'Authentification requise.' });
  });

  it('US01 : POST /auth/refresh sans session répond 401 avec le message du back', async () => {
    const reponse = await appeler('POST', '/auth/refresh');

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({
      statusCode: 401,
      message: 'Session expirée : se reconnecter.',
    });
  });

  it('US01 : après la connexion, refresh renvoie un jeton puis /users/me l’objet Utilisateur du compte', async () => {
    await seConnecter(TECHNICIEN_DEMONSTRATION.email);

    const rafraichissement = await appeler('POST', '/auth/refresh');
    const profil = await appeler('GET', '/users/me', { jeton: JETON });

    expect(rafraichissement.status).toBe(200);
    expect(await rafraichissement.json()).toEqual({ accessToken: JETON, expiresIn: 900 });
    expect(profil.status).toBe(200);
    // Objet Utilisateur complet du contrat (6.2), pas seulement le Profil.
    expect(await profil.json()).toEqual({
      ...TECHNICIEN_DEMONSTRATION,
      actif: true,
      derniereConnexion: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      creeLe: '2026-01-05T04:00:00.000Z',
    });
  });

  it('US01 : GET /users/me avec une session mais sans jeton répond 401, comme le guard du back', async () => {
    await seConnecter(GESTIONNAIRE_DEMONSTRATION.email);

    const reponse = await appeler('GET', '/users/me');

    expect(reponse.status).toBe(401);
  });

  it('US01 : une nouvelle instance des handlers avec le même sessionStorage retrouve la session (rechargement)', async () => {
    await seConnecter(GESTIONNAIRE_DEMONSTRATION.email);

    installerLesHandlers();
    const reponse = await appeler('POST', '/auth/refresh');

    expect(reponse.status).toBe(200);
    expect(compteConnecte()).toEqual(GESTIONNAIRE_DEMONSTRATION);
  });

  it('US02 : POST /auth/logout répond 204, ferme la session et /users/me répond ensuite 401', async () => {
    await seConnecter(GESTIONNAIRE_DEMONSTRATION.email);

    const deconnexion = await appeler('POST', '/auth/logout', { jeton: JETON });
    const profil = await appeler('GET', '/users/me', { jeton: JETON });

    expect(deconnexion.status).toBe(204);
    expect(profil.status).toBe(401);
    expect(compteConnecte()).toBeNull();
    expect(sessionStorage.getItem('plumbly-simulation.compte')).toBeNull();
  });

  it('US02 : POST /auth/logout sans jeton répond 401 et laisse la session ouverte', async () => {
    await seConnecter(GESTIONNAIRE_DEMONSTRATION.email);

    const reponse = await appeler('POST', '/auth/logout');

    expect(reponse.status).toBe(401);
    expect(compteConnecte()).toEqual(GESTIONNAIRE_DEMONSTRATION);
  });
});

describe('mon compte simulé (US05)', () => {
  const NOUVEAU = 'Nouveau#MotDePasse2';

  it('US05 : PATCH /users/me change le prénom et le nom, gardés après une reconnexion', async () => {
    await seConnecter(GESTIONNAIRE_DEMONSTRATION.email);

    const reponse = await appeler('PATCH', '/users/me', {
      corps: { prenom: ' Lucie ', nom: 'Grondin' },
      jeton: JETON,
    });

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toMatchObject({ prenom: 'Lucie', nom: 'Grondin', actif: true });
    await appeler('POST', '/auth/logout', { jeton: JETON });
    const reconnexion = await seConnecter(GESTIONNAIRE_DEMONSTRATION.email);
    expect((await reconnexion.json()).utilisateur).toMatchObject({
      prenom: 'Lucie',
      nom: 'Grondin',
    });
  });

  it('US05 : PATCH /users/me refuse l’e-mail, un nom vide et un corps sans champ, comme le back', async () => {
    await seConnecter(GESTIONNAIRE_DEMONSTRATION.email);

    const email = await appeler('PATCH', '/users/me', { corps: { email: 'x@y.fr' }, jeton: JETON });
    const vide = await appeler('PATCH', '/users/me', { corps: { nom: '  ' }, jeton: JETON });
    const rien = await appeler('PATCH', '/users/me', { corps: {}, jeton: JETON });

    expect(await email.json()).toEqual({
      statusCode: 400,
      message: ['Le champ email n’est pas autorisé'],
    });
    expect((await vide.json()).message).toEqual(['nom ne peut pas être vide']);
    expect((await rien.json()).message).toEqual([
      'Aucun champ à modifier : préciser nom ou prenom',
    ]);
  });

  it('US05 : PATCH /users/me sans session répond 401', async () => {
    const reponse = await appeler('PATCH', '/users/me', { corps: { nom: 'X' }, jeton: JETON });

    expect(reponse.status).toBe(401);
  });

  it('US05 : PATCH /users/me/password répond 204 et ferme la session', async () => {
    await seConnecter(TECHNICIEN_DEMONSTRATION.email);

    const reponse = await appeler('PATCH', '/users/me/password', {
      corps: { ancienMotDePasse: 'Ancien#MotDePasse1', nouveauMotDePasse: NOUVEAU },
      jeton: JETON,
    });

    expect(reponse.status).toBe(204);
    expect(compteConnecte()).toBeNull();
  });

  it('US05 : PATCH /users/me/password refuse un mot de passe hors politique, session gardée', async () => {
    await seConnecter(TECHNICIEN_DEMONSTRATION.email);

    const reponse = await appeler('PATCH', '/users/me/password', {
      corps: { ancienMotDePasse: 'Ancien#MotDePasse1', nouveauMotDePasse: 'court' },
      jeton: JETON,
    });

    expect(reponse.status).toBe(400);
    expect((await reponse.json()).message).toEqual([
      'nouveauMotDePasse doit contenir au moins 12 caractères',
      'nouveauMotDePasse doit contenir au moins une majuscule',
      'nouveauMotDePasse doit contenir au moins un chiffre',
      'nouveauMotDePasse doit contenir au moins un caractère spécial',
    ]);
    expect(compteConnecte()).toEqual(TECHNICIEN_DEMONSTRATION);
  });
});

describe('mot de passe oublié simulé (US04)', () => {
  const NOUVEAU = 'Nouveau#MotDePasse2';

  it.each([GESTIONNAIRE_DEMONSTRATION.email, 'inconnu@plumbly.demo'])(
    'US04 : POST /auth/forgot-password répond 204 sans corps pour %s',
    async (email) => {
      const reponse = await appeler('POST', '/auth/forgot-password', { corps: { email } });

      expect(reponse.status).toBe(204);
      expect(await reponse.text()).toBe('');
    },
  );

  it.each([
    [{}, ['email est obligatoire']],
    [{ email: 'abc' }, ['email doit être une adresse e-mail valide']],
    [{ email: 'a@b.fr', jeton: 'x' }, ['Le champ jeton n’est pas autorisé']],
  ])('US04 : POST /auth/forgot-password refuse %j comme le back', async (corps, message) => {
    const reponse = await appeler('POST', '/auth/forgot-password', { corps });

    expect(reponse.status).toBe(400);
    expect((await reponse.json()).message).toEqual(message);
  });

  it('US04 : POST /auth/reset-password accepte le jeton de démonstration et ferme la session', async () => {
    await seConnecter(GESTIONNAIRE_DEMONSTRATION.email);

    const reponse = await appeler('POST', '/auth/reset-password', {
      corps: { jeton: 'demonstration', nouveauMotDePasse: NOUVEAU },
    });

    expect(reponse.status).toBe(204);
    expect(compteConnecte()).toBeNull();
  });

  it('US04 : POST /auth/reset-password refuse un autre jeton avec le message du back, session gardée', async () => {
    await seConnecter(GESTIONNAIRE_DEMONSTRATION.email);

    const reponse = await appeler('POST', '/auth/reset-password', {
      corps: { jeton: 'autre', nouveauMotDePasse: NOUVEAU },
    });

    expect(reponse.status).toBe(400);
    expect((await reponse.json()).message).toBe(
      'Lien de réinitialisation invalide ou expiré : faites une nouvelle demande.',
    );
    expect(compteConnecte()).toEqual(GESTIONNAIRE_DEMONSTRATION);
  });

  it.each([
    [{}, ['jeton est obligatoire', 'nouveauMotDePasse est obligatoire']],
    [
      { jeton: 'demonstration', nouveauMotDePasse: 'Court#1' },
      ['nouveauMotDePasse doit contenir au moins 12 caractères'],
    ],
    [
      { jeton: 'demonstration', nouveauMotDePasse: NOUVEAU, email: 'a@b.fr' },
      ['Le champ email n’est pas autorisé'],
    ],
  ])('US04 : POST /auth/reset-password refuse %j comme le back', async (corps, message) => {
    const reponse = await appeler('POST', '/auth/reset-password', { corps });

    expect(reponse.status).toBe(400);
    expect((await reponse.json()).message).toEqual(message);
  });
});
