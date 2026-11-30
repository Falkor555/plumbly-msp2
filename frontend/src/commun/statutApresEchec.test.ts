import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { fabriquerIntervention } from '../simulation/donneesDemonstration';
import { serveurApi, urlApi } from '../test/msw/serveur';
import { statutAtteintMalgreLEchec } from './statutApresEchec';

const FUITE = fabriquerIntervention({
  id: 4,
  client: 'Mme Hoarau',
  type: 'Recherche de fuite',
  ville: 'Saint-Denis',
  dureeEstimeeMin: 60,
});

function relectureRenvoie(statut: (typeof FUITE)['statut']) {
  serveurApi.use(
    http.get(urlApi('/interventions/4'), () => HttpResponse.json({ ...FUITE, statut })),
  );
}

describe('relecture après l’échec d’un changement de statut (US17)', () => {
  it('US17 : vrai quand la requête a abouti malgré la réponse perdue', async () => {
    relectureRenvoie('TERMINEE');

    await expect(statutAtteintMalgreLEchec(4, 'TERMINEE')).resolves.toBe(true);
  });

  it('US17 : faux quand l’intervention n’a pas le statut visé', async () => {
    relectureRenvoie('EN_COURS');

    await expect(statutAtteintMalgreLEchec(4, 'TERMINEE')).resolves.toBe(false);
  });

  it('US17 : faux, sans lever, quand la relecture échoue aussi, et la cause est tracée', async () => {
    serveurApi.use(
      http.get(urlApi('/interventions/4'), () =>
        HttpResponse.json({ statusCode: 500, message: 'Erreur interne' }, { status: 500 }),
      ),
    );
    const trace = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(statutAtteintMalgreLEchec(4, 'TERMINEE')).resolves.toBe(false);
    expect(trace).toHaveBeenCalledWith(
      "Relecture de l'intervention 4 impossible",
      expect.anything(),
    );
  });
});
