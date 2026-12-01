import { beforeEach, describe, expect, it } from 'vitest';
import type { TypeIntervention } from '../api/types';
import { appeler, statutEtCorps } from '../test/appelerLaSimulation';
import { serveurApi, urlApi } from '../test/msw/serveur';
import { ADMIN_DEMONSTRATION, GESTIONNAIRE_DEMONSTRATION } from './comptesDemonstration';
import { creerJeuDeDemonstration } from './donneesDemonstration';
import { creerHandlersDeSimulation } from './handlersDeSimulation';

/* Mode simulé : types d'intervention (docs/api.md 6.4), mêmes codes et messages que le back. */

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

function envoyer(methode: 'GET' | 'POST' | 'PATCH', chemin: string, corps?: unknown) {
  return appeler(methode, chemin, corps, { jeton: JETON });
}

async function lister(): Promise<TypeIntervention[]> {
  return (await (await envoyer('GET', '/intervention-types')).json()) as TypeIntervention[];
}

describe('types d’intervention simulés (US14)', () => {
  it('US14 : liste les types du seed, triés par libellé, pour tout rôle connecté', async () => {
    await seConnecter(GESTIONNAIRE_DEMONSTRATION.email);

    const types = await lister();

    expect(types).toHaveLength(6);
    expect(types[0]).toEqual({ id: 2, libelle: 'Débouchage de canalisation', dureeDefautMin: 45 });
  });

  it('US14 : crée un type puis change sa durée, visibles ensuite dans la liste', async () => {
    await seConnecter(ADMIN_DEMONSTRATION.email);

    const creation = await envoyer('POST', '/intervention-types', {
      libelle: '  Détartrage  ',
      dureeDefautMin: 30,
    });
    expect(creation.status).toBe(201);
    const cree = (await creation.json()) as TypeIntervention;
    expect(cree).toEqual({ id: 7, libelle: 'Détartrage', dureeDefautMin: 30 });

    const modification = await envoyer('PATCH', `/intervention-types/${cree.id}`, {
      dureeDefautMin: 45,
    });
    expect(modification.status).toBe(200);
    expect((await lister()).find(({ id }) => id === cree.id)?.dureeDefautMin).toBe(45);
  });

  it('US14 : refuse en 409 un libellé déjà pris, en tenant compte de la casse comme la base', async () => {
    await seConnecter(ADMIN_DEMONSTRATION.email);

    const doublon = await envoyer('POST', '/intervention-types', {
      libelle: 'Recherche de fuite',
      dureeDefautMin: 60,
    });
    const autreCasse = await envoyer('POST', '/intervention-types', {
      libelle: 'recherche de fuite',
      dureeDefautMin: 60,
    });

    expect(await statutEtCorps(doublon)).toEqual({
      statut: 409,
      corps: {
        statusCode: 409,
        message: 'Le type d’intervention « Recherche de fuite » existe déjà.',
      },
    });
    expect(autreCasse.status).toBe(201);
  });

  it('US14 : refuse en 400 une durée hors de 15 à 720 minutes et une modification vide', async () => {
    await seConnecter(ADMIN_DEMONSTRATION.email);

    const dureeTropCourte = await envoyer('POST', '/intervention-types', {
      libelle: 'Diagnostic',
      dureeDefautMin: 10,
    });
    const vide = await envoyer('PATCH', '/intervention-types/1', {});

    expect(await statutEtCorps(dureeTropCourte)).toEqual({
      statut: 400,
      corps: {
        statusCode: 400,
        message: ['dureeDefautMin doit être un nombre entier de minutes entre 15 et 720'],
      },
    });
    expect(await statutEtCorps(vide)).toEqual({
      statut: 400,
      corps: { statusCode: 400, message: ['Aucun champ à modifier'] },
    });
  });

  it('US14 : répond 404 pour un type inexistant et 403 au gestionnaire, sans rien changer', async () => {
    await seConnecter(ADMIN_DEMONSTRATION.email);
    const inexistant = await envoyer('PATCH', '/intervention-types/99', { dureeDefautMin: 30 });
    expect(inexistant.status).toBe(404);

    await seConnecter(GESTIONNAIRE_DEMONSTRATION.email);
    const refus = await envoyer('POST', '/intervention-types', {
      libelle: 'Diagnostic',
      dureeDefautMin: 30,
    });

    expect(refus.status).toBe(403);
    expect(await lister()).toHaveLength(6);
  });
});
