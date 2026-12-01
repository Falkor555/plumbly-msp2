import { beforeEach, describe, expect, it } from 'vitest';
import { appeler, statutEtCorps } from '../test/appelerLaSimulation';
import { serveurApi, urlApi } from '../test/msw/serveur';
import {
  COMPTES_DEMONSTRATION,
  GESTIONNAIRE_DEMONSTRATION,
  TECHNICIEN_DEMONSTRATION,
} from './comptesDemonstration';
import { creerHandlersAuthentification } from './handlersAuthentification';
import { creerHandlersGuide } from './handlersGuide';

const JETON = { jeton: 'jeton-de-demonstration' };

beforeEach(() => {
  // La session simulée survit à un rechargement via sessionStorage : chaque test repart de zéro.
  sessionStorage.clear();
  serveurApi.use(
    ...creerHandlersAuthentification(COMPTES_DEMONSTRATION, { urlApi }),
    ...creerHandlersGuide({ urlApi }),
  );
});

async function seConnecter(email = GESTIONNAIRE_DEMONSTRATION.email) {
  await appeler('POST', '/auth/login', { email, motDePasse: 'x' });
}

const lireVersion = async () =>
  statutEtCorps(await appeler('GET', '/onboarding', undefined, JETON));
const enregistrer = (corps: unknown) => appeler('PUT', '/onboarding', corps, JETON);

describe('routes simulées du guide (US34)', () => {
  it('US34 : la version est nulle au départ, pour que le guide se lance', async () => {
    await seConnecter();

    expect(await lireVersion()).toEqual({ statut: 200, corps: { versionVue: null } });
  });

  it('RG37 : retient la version reçue et ne la fait jamais descendre', async () => {
    await seConnecter();

    expect((await enregistrer({ version: 2 })).status).toBe(204);
    expect((await enregistrer({ version: 1 })).status).toBe(204);

    expect(await lireVersion()).toEqual({ statut: 200, corps: { versionVue: 2 } });
  });

  it('US34 : chaque compte a sa propre version', async () => {
    await seConnecter();
    await enregistrer({ version: 1 });

    await seConnecter(TECHNICIEN_DEMONSTRATION.email);

    expect(await lireVersion()).toEqual({ statut: 200, corps: { versionVue: null } });
  });

  it.each([
    [{ version: 0 }, 'version doit être un entier positif'],
    [{ version: '1' }, 'version doit être un entier positif'],
    [{ version: 1.5 }, 'version doit être un entier positif'],
    [{}, 'version doit être un entier positif'],
    [{ version: 1001 }, 'version ne doit pas dépasser 1000'],
    [{ version: 1, id: 2 }, 'Le champ id n’est pas autorisé'],
    [[], 'Le corps de la requête doit être un objet JSON'],
  ])('RG37 : refuse %j comme l’API', async (corps, message) => {
    await seConnecter();

    expect(await statutEtCorps(await enregistrer(corps))).toEqual({
      statut: 400,
      corps: { statusCode: 400, message: [message] },
    });
    expect(await lireVersion()).toEqual({ statut: 200, corps: { versionVue: null } });
  });

  it('US34 : sans session, répond 401', async () => {
    expect((await lireVersion()).statut).toBe(401);
    expect((await enregistrer({ version: 1 })).status).toBe(401);
  });
});
