import { beforeEach, describe, expect, it } from 'vitest';
import type { CompteCree, CompteUtilisateur } from '../api/utilisateurs.api';
import { appeler, statutEtCorps } from '../test/appelerLaSimulation';
import { serveurApi, urlApi } from '../test/msw/serveur';
import {
  ADMIN_DEMONSTRATION,
  GESTIONNAIRE_DEMONSTRATION,
  UTILISATEUR_ID_FABRICE_LEBON,
  UTILISATEUR_ID_JULIE_ROCHE,
  UTILISATEUR_ID_MARIE_TECHER,
} from './comptesDemonstration';
import { creerJeuDeDemonstration } from './donneesDemonstration';
import { creerHandlersDeSimulation } from './handlersDeSimulation';

/* Mode simulé : administration des comptes (US03), mêmes codes et messages que le back. */

const JETON = 'jeton-de-demonstration';
const LUNDI = '2026-11-23';

beforeEach(() => {
  sessionStorage.clear();
  serveurApi.use(
    ...creerHandlersDeSimulation(creerJeuDeDemonstration(LUNDI), {
      urlApi,
      aujourdhui: () => LUNDI,
      maintenant: () => new Date('2026-11-23T06:00:00.000Z'),
    }),
  );
});

async function seConnecter(email: string): Promise<void> {
  const reponse = await appeler('POST', '/auth/login', { email, motDePasse: 'x' });
  expect(reponse.status).toBe(200);
}

function commeAdmin(methode: 'POST' | 'PATCH', chemin: string, corps?: unknown) {
  return appeler(methode, chemin, corps, { jeton: JETON });
}

describe('comptes simulés (US03)', () => {
  beforeEach(() => seConnecter(ADMIN_DEMONSTRATION.email));

  it('US03 : crée un compte avec un mot de passe provisoire conforme, visible ensuite dans GET /users', async () => {
    const reponse = await commeAdmin('POST', '/users', {
      prenom: 'Lucas',
      nom: 'Morel',
      email: 'Lucas.Morel@plumbly.demo',
      role: 'TECHNICIEN',
    });

    expect(reponse.status).toBe(201);
    const { utilisateur, motDePasseProvisoire } = (await reponse.json()) as CompteCree;
    expect(utilisateur).toMatchObject({
      email: 'lucas.morel@plumbly.demo',
      actif: true,
      mdpAChanger: true,
    });
    expect(motDePasseProvisoire).toMatch(/^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{14}$/);
    const liste = await appeler('GET', '/users?recherche=morel', undefined, { jeton: JETON });
    expect(((await liste.json()) as { data: CompteUtilisateur[] }).data).toHaveLength(1);
  });

  it('RG23 : refuse en 409 un e-mail déjà utilisé', async () => {
    const reponse = await commeAdmin('POST', '/users', {
      prenom: 'X',
      nom: 'Y',
      email: GESTIONNAIRE_DEMONSTRATION.email,
      role: 'GESTIONNAIRE',
    });

    expect(await statutEtCorps(reponse)).toEqual({
      statut: 409,
      corps: { statusCode: 409, message: 'Cet e-mail est déjà utilisé par un autre compte.' },
    });
  });

  it('US03 : refuse en 400 un corps incomplet, une erreur par champ', async () => {
    const reponse = await commeAdmin('POST', '/users', { prenom: 'X' });

    expect(reponse.status).toBe(400);
    expect(((await reponse.json()) as { message: string[] }).message).toEqual([
      'email est obligatoire',
      'nom est obligatoire',
      'role doit valoir ADMIN ou GESTIONNAIRE ou TECHNICIEN',
    ]);
  });

  it('US03 : modifie un compte ; refuse le rôle d’un technicien qui a une fiche (409) et son propre rôle (400)', async () => {
    const modifie = await commeAdmin('PATCH', `/users/${UTILISATEUR_ID_JULIE_ROCHE}`, {
      role: 'GESTIONNAIRE',
    });
    const avecFiche = await commeAdmin('PATCH', `/users/${UTILISATEUR_ID_MARIE_TECHER}`, {
      role: 'GESTIONNAIRE',
    });
    const lui = await commeAdmin('PATCH', `/users/${ADMIN_DEMONSTRATION.id}`, {
      role: 'TECHNICIEN',
    });

    expect(((await modifie.json()) as CompteUtilisateur).role).toBe('GESTIONNAIRE');
    expect(avecFiche.status).toBe(409);
    expect(await statutEtCorps(lui)).toEqual({
      statut: 400,
      corps: { statusCode: 400, message: 'Un administrateur ne peut pas retirer son propre rôle.' },
    });
  });

  it('US03 : désactive puis réactive un compte ; refuse de désactiver le sien', async () => {
    const desactive = await commeAdmin('POST', `/users/${UTILISATEUR_ID_JULIE_ROCHE}/deactivate`);
    const reactive = await commeAdmin('POST', `/users/${UTILISATEUR_ID_FABRICE_LEBON}/activate`);
    const lui = await commeAdmin('POST', `/users/${ADMIN_DEMONSTRATION.id}/deactivate`);
    const inconnu = await commeAdmin('POST', '/users/999/activate');

    expect(((await desactive.json()) as CompteUtilisateur).actif).toBe(false);
    expect(((await reactive.json()) as CompteUtilisateur).actif).toBe(true);
    expect(lui.status).toBe(400);
    expect(inconnu.status).toBe(404);
  });
});

describe('comptes simulés, autres rôles', () => {
  it('US03 : un gestionnaire reçoit 403, une requête sans session 401', async () => {
    const sansSession = await appeler('POST', '/users/2/activate', undefined, { jeton: JETON });
    await seConnecter(GESTIONNAIRE_DEMONSTRATION.email);
    const gestionnaire = await appeler('POST', '/users/2/activate', undefined, { jeton: JETON });

    expect(sansSession.status).toBe(401);
    expect(gestionnaire.status).toBe(403);
  });
});
