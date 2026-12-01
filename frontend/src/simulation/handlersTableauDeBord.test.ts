import { beforeEach, describe, expect, it } from 'vitest';
import type { Profil } from '../api/auth.api';
import type { Activite, Alertes } from '../api/types';
import { appeler, statutEtCorps } from '../test/appelerLaSimulation';
import { serveurApi, urlApi } from '../test/msw/serveur';
import { COMPTES_DEMONSTRATION, GESTIONNAIRE_DEMONSTRATION } from './comptesDemonstration';
import { creerJeuDeDemonstration, type JeuDeDemonstration } from './donneesDemonstration';
import { creerHandlersAuthentification } from './handlersAuthentification';
import { creerHandlersTableauDeBord } from './handlersTableauDeBord';

// Lundi 23 novembre 2026 : jour des tournées du jeu ; 11 h à La Réunion.
const LUNDI = '2026-11-23';
const MAINTENANT = new Date('2026-11-23T11:00:00+04:00');
const JETON = { jeton: 'jeton-de-demonstration' };
// Le mode simulé n'a pas de compte administrateur : ce test en ajoute un pour US27.
const ADMINISTRATEUR: Profil = {
  id: 99,
  email: 'admin@plumbly.demo',
  nom: 'Durand',
  prenom: 'Claire',
  role: 'ADMIN',
  mdpAChanger: false,
};

let jeu: JeuDeDemonstration;

beforeEach(() => {
  sessionStorage.clear();
  jeu = creerJeuDeDemonstration(LUNDI);
  serveurApi.use(
    ...creerHandlersAuthentification([...COMPTES_DEMONSTRATION, ADMINISTRATEUR], { urlApi }),
    ...creerHandlersTableauDeBord(jeu, {
      urlApi,
      aujourdhui: () => LUNDI,
      maintenant: () => MAINTENANT,
    }),
  );
});

async function seConnecter(email: string) {
  await appeler('POST', '/auth/login', { email, motDePasse: 'x' });
}

describe('routes simulées du tableau de bord (US26 à US28)', () => {
  it('US26 : compte les interventions des tournées du mois en cours, par technicien', async () => {
    await seConnecter(GESTIONNAIRE_DEMONSTRATION.email);

    const { statut, corps } = await statutEtCorps(
      await appeler('GET', '/dashboard/activity', undefined, JETON),
    );

    expect(statut).toBe(200);
    const activite = corps as Activite;
    expect(activite).toMatchObject({ du: '2026-11-01', au: '2026-11-30' });
    const total = activite.techniciens.reduce((somme, ligne) => somme + ligne.total, 0);
    expect(total).toBe(3);
  });

  it('US27 : refuse le délai de traitement au gestionnaire (403), l’accorde à l’administrateur', async () => {
    await seConnecter(GESTIONNAIRE_DEMONSTRATION.email);
    const refus = await appeler('GET', '/dashboard/processing-time', undefined, JETON);
    expect(refus.status).toBe(403);

    await seConnecter(ADMINISTRATEUR.email);
    const accord = await appeler('GET', '/dashboard/processing-time', undefined, JETON);
    expect(accord.status).toBe(200);
  });

  it('RG20 : signale en retard l’intervention planifiée à 8 h et non démarrée à 11 h', async () => {
    await seConnecter(GESTIONNAIRE_DEMONSTRATION.email);

    const { corps } = await statutEtCorps(
      await appeler('GET', '/dashboard/alerts', undefined, JETON),
    );

    const { enRetard } = corps as Alertes;
    expect(enRetard.map(({ id, enRetard: drapeau }) => ({ id, drapeau }))).toEqual([
      { id: 1, drapeau: true },
    ]);
  });
});
