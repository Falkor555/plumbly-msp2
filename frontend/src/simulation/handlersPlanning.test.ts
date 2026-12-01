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
