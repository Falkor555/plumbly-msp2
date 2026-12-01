import type { UtilisateurConnecte } from '../src/commun/autorisation/utilisateur-connecte.js';
import { JournalDesActions } from '../src/journal/journal-des-actions.js';
import {
  type ApplicationDeTest,
  creerCompte,
  demarrerApplication,
  requetesEn,
  viderLaBase,
} from './support/application-de-test.js';

/*
 * Tests d'intégration du guide de première connexion (US34, contrat d'API, 6.14) : routes HTTP et
 * colonne guide_vu_version, sur la base éphémère de Testcontainers.
 */

const MAINTENANT = new Date('2026-12-07T09:00:00+04:00');

describe('guide de première connexion (e2e)', () => {
  const enregistrerAuJournal = vi.fn(() => Promise.resolve());
  let application: ApplicationDeTest;
  let admin: UtilisateurConnecte;
  let gestionnaire: UtilisateurConnecte;
  let technicien: UtilisateurConnecte;

  beforeAll(async () => {
    application = await demarrerApplication(MAINTENANT, {
      doubles: [[JournalDesActions, { enregistrer: enregistrerAuJournal }]],
    });
  });

  beforeEach(async () => {
    const { prisma } = application;
    await viderLaBase(prisma);
    enregistrerAuJournal.mockClear();
    admin = await creerCompte(prisma, {
      email: 'admin@test.re',
      nom: 'Bidel',
      prenom: 'Arnaud',
      role: 'ADMIN',
    });
    gestionnaire = await creerCompte(prisma, {
      email: 'gestion@test.re',
      nom: 'Payet',
      prenom: 'Céline',
      role: 'GESTIONNAIRE',
    });
    technicien = await creerCompte(prisma, {
      email: 'kevin@test.re',
      nom: 'Hoarau',
      prenom: 'Kévin',
      role: 'TECHNICIEN',
    });
  });

  afterAll(async () => {
    await viderLaBase(application.prisma);
    await application.app.close();
  });

  const en = (utilisateur?: UtilisateurConnecte) => requetesEn(application.app, utilisateur);

  const ligneDe = ({ id }: UtilisateurConnecte) =>
    application.prisma.utilisateur.findUniqueOrThrow({ where: { id } });

  const versionEnBase = async (utilisateur: UtilisateurConnecte) =>
    (await ligneDe(utilisateur)).guideVuVersion;

  it('TI15 : GET /onboarding renvoie null pour un compte neuf', async () => {
    const reponse = await en(gestionnaire).get('/onboarding').expect(200);

    expect(reponse.body).toEqual({ versionVue: null });
  });

  it('TI16 : PUT /onboarding répond 204 et enregistre la version, relue par GET', async () => {
    const avant = await ligneDe(gestionnaire);

    const reponse = await en(gestionnaire).put('/onboarding').send({ version: 1 }).expect(204);

    expect(reponse.text).toBe('');
    expect((await en(gestionnaire).get('/onboarding').expect(200)).body).toEqual({ versionVue: 1 });
    // Rien d'autre ne change sur le compte, maj_le compris.
    expect(await ligneDe(gestionnaire)).toEqual({ ...avant, guideVuVersion: 1 });
  });

  it('TI16 : PUT /onboarding n’écrit rien dans le journal des actions', async () => {
    await en(gestionnaire).put('/onboarding').send({ version: 1 }).expect(204);

    expect(enregistrerAuJournal).not.toHaveBeenCalled();
  });

  it('TI17 : une version plus petite répond 204 et la base garde la plus grande (RG37)', async () => {
    await en(gestionnaire).put('/onboarding').send({ version: 2 }).expect(204);

    await en(gestionnaire).put('/onboarding').send({ version: 1 }).expect(204);

    expect(await versionEnBase(gestionnaire)).toBe(2);
  });

  it('TI17 : une version plus grande remplace l’ancienne, et la même deux fois ne change rien', async () => {
    await en(gestionnaire).put('/onboarding').send({ version: 1 }).expect(204);

    await en(gestionnaire).put('/onboarding').send({ version: 2 }).expect(204);
    await en(gestionnaire).put('/onboarding').send({ version: 2 }).expect(204);

    expect(await versionEnBase(gestionnaire)).toBe(2);
  });

  it('TI17 : des enregistrements simultanés gardent la plus grande version (RG37)', async () => {
    await Promise.all(
      [3, 1, 5, 2, 4].map((version) =>
        en(gestionnaire).put('/onboarding').send({ version }).expect(204),
      ),
    );

    expect(await versionEnBase(gestionnaire)).toBe(5);
  });

  it.each([
    ['nulle (0)', { version: 0 }],
    ['négative', { version: -1 }],
    ['en texte', { version: '1' }],
    ['décimale', { version: 1.5 }],
    ['null', { version: null }],
    ['trop grande', { version: 1001 }],
    ['absente', {}],
    ['accompagnée d’un champ inconnu', { version: 1, idUtilisateur: 1 }],
    ['dans un tableau', [{ version: 1 }]],
  ])('TI18 : une version %s répond 400 sans rien écrire', async (_cas, corps) => {
    const reponse = await en(gestionnaire).put('/onboarding').send(corps).expect(400);

    expect(reponse.body).toMatchObject({ statusCode: 400, error: 'Bad Request' });
    expect(await versionEnBase(gestionnaire)).toBeNull();
  });

  it('TI18 : la base refuse elle-même une version nulle (0), hors de l’API', async () => {
    await expect(
      application.prisma.$executeRaw`
        UPDATE utilisateur SET guide_vu_version = 0 WHERE id_utilisateur = ${gestionnaire.id}`,
    ).rejects.toThrow('utilisateur_guide_vu_version_check');
  });

  it('TI19 : sans jeton, GET et PUT /onboarding répondent 401 sans rien écrire', async () => {
    await en().get('/onboarding').expect(401);
    await en().put('/onboarding').send({ version: 1 }).expect(401);

    expect(await versionEnBase(gestionnaire)).toBeNull();
  });

  it('TI20 : le PUT du technicien ne change pas la ligne de la gestionnaire', async () => {
    const avant = await ligneDe(gestionnaire);

    await en(technicien).put('/onboarding').send({ version: 1 }).expect(204);

    expect(await versionEnBase(technicien)).toBe(1);
    expect(await ligneDe(gestionnaire)).toEqual(avant);
    expect((await en(gestionnaire).get('/onboarding')).body).toEqual({ versionVue: null });
  });

  it('TI21 : les trois rôles lisent et enregistrent leur version', async () => {
    for (const utilisateur of [admin, gestionnaire, technicien]) {
      await en(utilisateur).put('/onboarding').send({ version: 1 }).expect(204);
      const reponse = await en(utilisateur).get('/onboarding').expect(200);

      expect(reponse.body).toEqual({ versionVue: 1 });
    }
  });
});
