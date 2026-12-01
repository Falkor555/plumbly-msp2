import { beforeEach, describe, expect, it } from 'vitest';
import type { EntreeHistorique } from '../api/types';
import { appeler, statutEtCorps } from '../test/appelerLaSimulation';
import { serveurApi, urlApi } from '../test/msw/serveur';
import { creerJeuDeDemonstration, type JeuDeDemonstration } from './donneesDemonstration';
import { creerHandlersDeSimulation } from './handlersDeSimulation';

/*
 * Mode simulé (npm run dev:simule) : historique des statuts (US19) et export CSV de la liste
 * (US29), pour que les deux écrans se démontrent sans back-end.
 */

/** Lundi 23 novembre 2026 ; « maintenant » est le lundi 23 à 10 h, heure de La Réunion. */
const LUNDI = '2026-11-23';
const MAINTENANT = new Date('2026-11-23T06:00:00.000Z');

let jeu: JeuDeDemonstration;

beforeEach(() => {
  jeu = creerJeuDeDemonstration(LUNDI);
  sessionStorage.clear();
  serveurApi.use(
    ...creerHandlersDeSimulation(jeu, {
      urlApi,
      aujourdhui: () => LUNDI,
      maintenant: () => MAINTENANT,
    }),
  );
});

async function historique(id: number): Promise<EntreeHistorique[]> {
  const reponse = await appeler('GET', `/interventions/${id}/history`);
  expect(reponse.status).toBe(200);
  return (await reponse.json()) as EntreeHistorique[];
}

function transitions(entrees: EntreeHistorique[]): string[] {
  return entrees.map(({ action, avant, apres }) =>
    action === 'SIGNATURE_ENREGISTREE' ? 'signature' : `${avant?.statut} → ${apres?.statut}`,
  );
}

describe('historique simulé (US19)', () => {
  it('US19 : une intervention planifiée n’a que sa planification, par son créateur', async () => {
    const entrees = await historique(1);

    expect(transitions(entrees)).toEqual(['A_PLANIFIER → PLANIFIEE']);
    expect(entrees[0].auteur?.role).toBe('GESTIONNAIRE');
  });

  it('US19 : une intervention en cours a aussi son démarrage, par le technicien de la tournée', async () => {
    const entrees = await historique(2);

    expect(transitions(entrees)).toEqual(['PLANIFIEE → EN_COURS', 'A_PLANIFIER → PLANIFIEE']);
    expect(entrees[0].auteur?.role).toBe('TECHNICIEN');
  });

  it('US19 : démarrer puis terminer avec signature allonge l’historique, le plus récent en tête', async () => {
    await appeler('POST', '/interventions/1/start');
    await appeler('POST', '/interventions/1/complete', {
      compteRendu: 'Joint remplacé',
      signature: { nomSignataire: 'Mme Hoarau', image: 'data:image/png;base64,iVBORw0KGgo=' },
    });

    const entrees = await historique(1);

    expect(transitions(entrees)).toEqual([
      'signature',
      'EN_COURS → TERMINEE',
      'PLANIFIEE → EN_COURS',
      'A_PLANIFIER → PLANIFIEE',
    ]);
    expect(entrees[0].date).toBe(MAINTENANT.toISOString());
  });

  it('US19 : répond 404 pour une intervention inconnue', async () => {
    expect(await statutEtCorps(await appeler('GET', '/interventions/999/history'))).toEqual({
      statut: 404,
      corps: { statusCode: 404, message: 'Intervention introuvable.' },
    });
  });
});

describe('export simulé (US29)', () => {
  it('US29 : propose un CSV daté du jour à La Réunion, BOM compris, avec les colonnes du contrat', async () => {
    const reponse = await appeler('GET', '/interventions/export?statut=PLANIFIEE');

    expect(reponse.status).toBe(200);
    expect(reponse.headers.get('Content-Disposition')).toBe(
      'attachment; filename="interventions-2026-11-23.csv"',
    );
    const octets = new Uint8Array(await reponse.arrayBuffer());
    expect([...octets.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const lignes = new TextDecoder().decode(octets).split('\r\n').slice(0, -1);
    expect(lignes[0]).toBe(
      'id;cree_le;client;code_postal;ville;type_intervention;description;urgence;statut;duree_estimee_min;debut_prevu;technicien;ordre_tournee;terminee_le;signee',
    );
    const interventions =
      jeu.interventionsAPlanifier.length +
      jeu.techniciens.flatMap(({ tournees }) => tournees.flatMap((t) => t.interventions)).length;
    expect(lignes).toHaveLength(1 + interventions);
    const [technicien] = jeu.techniciens.filter(({ tournees }) =>
      tournees.some((t) => t.interventions.some(({ id }) => id === 1)),
    );
    const colonnes = lignes.find((ligne) => ligne.startsWith('1;'))?.split(';');
    expect(colonnes?.[11]).toBe(`${technicien.prenom} ${technicien.nom}`);
    expect(colonnes?.[14]).toBe('non');
  });
});
