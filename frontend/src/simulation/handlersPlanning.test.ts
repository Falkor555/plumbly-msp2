import { beforeEach, describe, expect, it } from 'vitest';
import type { Tournee } from '../api/types';
import { appeler, statutEtCorps } from '../test/appelerLaSimulation';
import { serveurApi, urlApi } from '../test/msw/serveur';
import { creerJeuDeDemonstration } from './donneesDemonstration';
import { creerHandlersPlanning } from './handlersPlanning';

const LUNDI = '2026-11-23';
/** Jean, le lundi : la fuite n° 1 (planifiée, 8 h), puis le chauffe-eau n° 2 (en cours, 10 h). */
const TOURNEE_DE_JEAN = 10;
/** Marie, le mardi : le robinet n° 3 (planifié, 9 h). */
const TOURNEE_DE_MARIE = 20;
/** Intervention à planifier du jeu, ajoutée aux tournées par les tests. */
const DEBOUCHAGE = 4;

beforeEach(() => {
  const jeu = creerJeuDeDemonstration(LUNDI);
  serveurApi.use(...creerHandlersPlanning(jeu, { urlApi, aujourdhui: () => LUNDI }));
});

async function affecter(tourneeId: number, debutPrevu: string): Promise<void> {
  const reponse = await appeler('POST', `/tours/${tourneeId}/interventions`, {
    interventionId: DEBOUCHAGE,
    debutPrevu,
  });
  expect(reponse.status).toBe(200);
}

async function rangs(reponse: Response): Promise<[number, number | null][]> {
  expect(reponse.status).toBe(200);
  const tournee = (await reponse.json()) as Tournee;
  return tournee.interventions.map(({ id, ordreTournee }) => [id, ordreTournee]);
}

describe('POST /tours/:id/interventions simulé', () => {
  /** Robinet de Marie : le mardi à 9 h, heure de La Réunion. */
  const ROBINET = 3;
  const MARDI_11_H = '2026-11-24T07:00:00.000Z';

  function affecterAuRang(
    tourneeId: number,
    debutPrevu: string,
    ordreTournee: unknown,
  ): Promise<Response> {
    return appeler('POST', `/tours/${tourneeId}/interventions`, {
      interventionId: DEBOUCHAGE,
      debutPrevu,
      ordreTournee,
    });
  }

  async function interventionsAPlanifier(): Promise<number[]> {
    const reponse = await appeler('GET', '/interventions');
    const liste = (await reponse.json()) as { data: { id: number }[] };
    return liste.data.map(({ id }) => id);
  }

  it('US21 : insère au rang 1 et décale les suivantes, sans changer les heures prévues', async () => {
    const reponse = await affecterAuRang(TOURNEE_DE_MARIE, MARDI_11_H, 1);

    expect(reponse.status).toBe(200);
    const { interventions } = (await reponse.json()) as Tournee;
    expect(
      interventions.map(({ id, ordreTournee, debutPrevu }) => [id, ordreTournee, debutPrevu]),
    ).toEqual([
      [DEBOUCHAGE, 1, MARDI_11_H],
      [ROBINET, 2, '2026-11-24T05:00:00.000Z'],
    ]);
    expect(await interventionsAPlanifier()).not.toContain(DEBOUCHAGE);
  });

  it('US21 : insère au milieu de la tournée en ne décalant que les suivantes', async () => {
    await affecter(TOURNEE_DE_MARIE, MARDI_11_H);

    const reponse = await appeler('POST', `/tours/${TOURNEE_DE_MARIE}/interventions`, {
      interventionId: 5,
      debutPrevu: '2026-11-24T09:00:00.000Z',
      ordreTournee: 2,
    });

    expect(await rangs(reponse)).toEqual([
      [ROBINET, 1],
      [5, 2],
      [DEBOUCHAGE, 3],
    ]);
  });

  it('US21 : sans ordreTournee, l’intervention passe en dernier même si elle commence plus tôt', async () => {
    const reponse = await appeler('POST', `/tours/${TOURNEE_DE_MARIE}/interventions`, {
      interventionId: DEBOUCHAGE,
      debutPrevu: '2026-11-24T03:00:00.000Z',
    });

    expect(await rangs(reponse)).toEqual([
      [ROBINET, 1],
      [DEBOUCHAGE, 2],
    ]);
  });

  it('US21 : accepte le rang qui suit la dernière, même après une intervention en cours', async () => {
    const reponse = await affecterAuRang(TOURNEE_DE_JEAN, '2026-11-23T10:00:00.000Z', 3);

    expect(await rangs(reponse)).toEqual([
      [1, 1],
      [2, 2],
      [DEBOUCHAGE, 3],
    ]);
  });

  it('US21 : refuse en 400 un rang hors limites, sans rien affecter', async () => {
    const reponse = await affecterAuRang(TOURNEE_DE_MARIE, MARDI_11_H, 3);

    expect(await statutEtCorps(reponse)).toEqual({
      statut: 400,
      corps: { statusCode: 400, message: 'ordreTournee doit être compris entre 1 et 2.' },
    });
    expect(await interventionsAPlanifier()).toContain(DEBOUCHAGE);
  });

  it.each([0, -1, 1.5, '1'])('US21 : refuse en 400 le rang %j, comme l’API', async (rang) => {
    const reponse = await affecterAuRang(TOURNEE_DE_MARIE, MARDI_11_H, rang);

    expect(await statutEtCorps(reponse)).toEqual({
      statut: 400,
      corps: { statusCode: 400, message: ['ordreTournee doit être un entier positif'] },
    });
  });

  it.each([1, 2])(
    'RG15 : refuse en 400 une insertion au rang %i, avant une intervention en cours, sans rien affecter',
    async (rang) => {
      const reponse = await affecterAuRang(TOURNEE_DE_JEAN, '2026-11-23T10:00:00.000Z', rang);

      expect(await statutEtCorps(reponse)).toEqual({
        statut: 400,
        corps: {
          statusCode: 400,
          message:
            'Impossible d’insérer avant l’intervention n° 2 (EN_COURS) : sa place ne peut plus changer.',
        },
      });
      expect(await rangs(await appeler('GET', '/tours/me/today'))).toEqual([
        [1, 1],
        [2, 2],
      ]);
      expect(await interventionsAPlanifier()).toContain(DEBOUCHAGE);
    },
  );

  it('RG09 : refuse en 409 un chevauchement même avec un rang permis', async () => {
    const reponse = await affecterAuRang(TOURNEE_DE_MARIE, '2026-11-24T05:15:00.000Z', 1);

    expect(reponse.status).toBe(409);
    expect(await interventionsAPlanifier()).toContain(DEBOUCHAGE);
  });
});

describe('PUT /tours/:id/order simulé', () => {
  it('US22 : enregistre le nouvel ordre et renvoie la tournée avec ses nouveaux rangs', async () => {
    await affecter(TOURNEE_DE_MARIE, '2026-11-24T10:00:00.000Z');

    const reponse = await appeler('PUT', `/tours/${TOURNEE_DE_MARIE}/order`, {
      interventionIds: [DEBOUCHAGE, 3],
    });

    expect(await rangs(reponse)).toEqual([
      [DEBOUCHAGE, 1],
      [3, 2],
    ]);
  });

  it('US24 : le technicien voit le nouvel ordre dans sa tournée du jour', async () => {
    await affecter(TOURNEE_DE_JEAN, '2026-11-23T10:00:00.000Z');

    await appeler('PUT', `/tours/${TOURNEE_DE_JEAN}/order`, {
      interventionIds: [DEBOUCHAGE, 2, 1],
    });

    expect(await rangs(await appeler('GET', '/tours/me/today'))).toEqual([
      [DEBOUCHAGE, 1],
      [2, 2],
      [1, 3],
    ]);
  });

  it('RG15 : refuse en 400 de déplacer une intervention en cours, sans rien changer', async () => {
    const reponse = await appeler('PUT', `/tours/${TOURNEE_DE_JEAN}/order`, {
      interventionIds: [2, 1],
    });

    expect(await statutEtCorps(reponse)).toEqual({
      statut: 400,
      corps: { statusCode: 400, message: 'L’intervention n° 2 ne peut plus changer de place.' },
    });
    expect(await rangs(await appeler('GET', '/tours/me/today'))).toEqual([
      [1, 1],
      [2, 2],
    ]);
  });

  it.each([
    ['un doublon', [1, 1]],
    ['une intervention en moins', [1]],
    ['une intervention d’une autre tournée', [1, 2, 3]],
  ])('TI14 : refuse en 400 une liste avec %s', async (_cas, interventionIds) => {
    const reponse = await appeler('PUT', `/tours/${TOURNEE_DE_JEAN}/order`, { interventionIds });

    expect(reponse.status).toBe(400);
  });

  it('répond 404 pour une tournée inexistante', async () => {
    const reponse = await appeler('PUT', '/tours/999/order', { interventionIds: [1] });

    expect(reponse.status).toBe(404);
  });
});
