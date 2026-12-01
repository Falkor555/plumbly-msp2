import { type Collection, MongoClient } from 'mongodb';
import type { Response } from 'supertest';
import { inject } from 'vitest';
import { AuthentificationRepository } from '../src/authentification/authentification.repository.js';
import { hacherJeton } from '../src/authentification/jetons.js';
import { hacherMotDePasse } from '../src/authentification/mots-de-passe.js';
import { ReinitialisationRepository } from '../src/authentification/reinitialisation.repository.js';
import { type Email, EnvoiDesEmails } from '../src/emails/envoi-des-emails.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import {
  type ApplicationDeTest,
  demarrerApplication,
  requetesEn,
  viderLaBase,
} from './support/application-de-test.js';

/*
 * Tests d'intégration du mot de passe oublié (US04, #94) : PostgreSQL et MongoDB éphémères, vraies
 * routes d'authentification. Seul l'envoi des e-mails est remplacé, par un faux qui les garde.
 */

// Lundi 7 décembre 2026, 9 h à La Réunion : le temps est figé pour toute la campagne.
const MAINTENANT = new Date('2026-12-07T09:00:00+04:00');
const DANS_TRENTE_MINUTES = new Date('2026-12-07T09:30:00+04:00');
const ANCIEN_MOT_DE_PASSE = 'Plombier#2026!';
const NOUVEAU_MOT_DE_PASSE = 'Nouveau#MotDePasse2';
const SOPHIE = 'sophie.martin@test.re';
const LIEN_INVALIDE = {
  statusCode: 400,
  message: 'Lien de réinitialisation invalide ou expiré : faites une nouvelle demande.',
  error: 'Bad Request',
};

class FauxEnvoiDesEmails extends EnvoiDesEmails {
  recus: Email[] = [];
  envoyer(email: Email): Promise<void> {
    this.recus.push(email);
    return Promise.resolve();
  }
}

const emails = new FauxEnvoiDesEmails();
let application: ApplicationDeTest;
let prisma: PrismaService;
let mongo: MongoClient;
let journal: Collection;
let idSophie: number;

const api = () => requetesEn(application.app);
const demander = (email: string) => api().post('/auth/forgot-password').send({ email });
const reinitialiser = (jeton: string, nouveauMotDePasse = NOUVEAU_MOT_DE_PASSE) =>
  api().post('/auth/reset-password').send({ jeton, nouveauMotDePasse });
const connecter = (motDePasse: string, email = SOPHIE) =>
  api().post('/auth/login').send({ email, motDePasse });

async function creerCompte(email: string, actif = true): Promise<number> {
  const { id } = await prisma.utilisateur.create({
    data: {
      email,
      nom: 'Martin',
      prenom: 'Sophie',
      role: 'GESTIONNAIRE',
      actif,
      mdpAChanger: true,
      motDePasseHash: await hacherMotDePasse(ANCIEN_MOT_DE_PASSE),
    },
  });
  return id;
}

/** Attend le n-ième e-mail : il part après la réponse 204, qui ne l'attend pas. */
async function jetonDeLEmail(numero: number): Promise<string> {
  await vi.waitFor(() => expect(emails.recus).toHaveLength(numero));
  return /#jeton=([A-Za-z0-9_-]+)/.exec(emails.recus[numero - 1].texte)?.[1] ?? '';
}

function cookieDe(reponse: Response): string {
  const cookies = ([] as string[]).concat(reponse.headers['set-cookie'] ?? []);
  return cookies[0].split(';')[0];
}

const etatDeLaBase = async () => ({
  utilisateurs: await prisma.utilisateur.findMany({ orderBy: { id: 'asc' } }),
  jetonsReinitialisation: await prisma.jetonReinitialisation.findMany({ orderBy: { id: 'asc' } }),
  jetonsRafraichissement: await prisma.jetonRafraichissement.findMany({ orderBy: { id: 'asc' } }),
});

const actionsJournalisees = () =>
  journal
    .find({}, { projection: { _id: 0 } })
    .sort({ _id: 1 })
    .toArray();

beforeAll(async () => {
  mongo = await MongoClient.connect(inject('urlMongoDbDeTest'));
  journal = mongo.db().collection('journal_actions');
});

// Une application par test : ses compteurs de demandes sont neufs.
beforeEach(async () => {
  emails.recus = [];
  application = await demarrerApplication(MAINTENANT, {
    journalReel: true,
    doubles: [[EnvoiDesEmails, emails]],
  });
  prisma = application.prisma;
  idSophie = await creerCompte(SOPHIE);
  await journal.deleteMany({});
});

afterEach(async () => {
  await viderLaBase(prisma);
  await journal.deleteMany({});
  await application.app.close();
});

afterAll(async () => {
  await mongo.close();
});

describe('POST /auth/forgot-password (US04)', () => {
  it('US04 : répond 204 sans corps et n’enregistre que l’empreinte du jeton, valable 30 minutes', async () => {
    const reponse = await demander('Sophie.Martin@Test.re').expect(204);

    const jeton = await jetonDeLEmail(1);
    expect(reponse.text).toBe('');
    expect(emails.recus[0].a).toBe(SOPHIE);
    const stockes = await prisma.jetonReinitialisation.findMany();
    expect(stockes).toHaveLength(1);
    expect(stockes[0]).toMatchObject({
      idUtilisateur: idSophie,
      hashJeton: hacherJeton(jeton),
      expireLe: DANS_TRENTE_MINUTES,
      utiliseLe: null,
    });
  });

  it.each([
    ['inconnu', 'inconnu@test.re'],
    ['d’un compte désactivé', 'ancien.employe@test.re'],
  ])(
    'TS-07 : même réponse pour un e-mail %s, base et journal inchangés, aucun e-mail',
    async (_cas, email) => {
      await creerCompte('ancien.employe@test.re', false);
      const reponseDuCompteActif = await demander(SOPHIE);
      await jetonDeLEmail(1);
      await vi.waitFor(async () => expect(await actionsJournalisees()).toHaveLength(1));
      const avant = await etatDeLaBase();

      const reponse = await demander(email);

      expect([reponse.status, reponse.text]).toEqual([
        reponseDuCompteActif.status,
        reponseDuCompteActif.text,
      ]);
      expect(reponse.status).toBe(204);
      expect(await etatDeLaBase()).toEqual(avant);
      expect(emails.recus).toHaveLength(1);
      expect(await actionsJournalisees()).toHaveLength(1);
    },
  );

  it.each([
    [{ email: 'pas-un-email' }, ['email doit être une adresse e-mail valide']],
    [{}, ['email est obligatoire']],
  ])('US04 : refuse le corps %j en 400', async (corps, message) => {
    const reponse = await api().post('/auth/forgot-password').send(corps).expect(400);

    expect(reponse.body.message).toEqual(message);
  });

  it('US04 : refuse la 4e demande en 429, pour un compte comme pour un e-mail inconnu', async () => {
    for (const email of [SOPHIE, 'inconnu@test.re']) {
      for (let numero = 1; numero <= 3; numero += 1) {
        await demander(email).expect(204);
      }

      const reponse = await demander(email).expect(429);

      expect(reponse.body.message).toBe(
        'Trop de demandes de réinitialisation : réessayer dans 15 minutes.',
      );
    }
    await jetonDeLEmail(3);
  });

  it('US04 : une nouvelle demande invalide le lien précédent', async () => {
    await demander(SOPHIE).expect(204);
    const premier = await jetonDeLEmail(1);
    await demander(SOPHIE).expect(204);
    const second = await jetonDeLEmail(2);

    expect((await reinitialiser(premier).expect(400)).body).toEqual(LIEN_INVALIDE);
    await reinitialiser(second).expect(204);
  });

  it('US04 : trois demandes simultanées ne laissent qu’un seul lien valable', async () => {
    await Promise.all([1, 2, 3].map(() => demander(SOPHIE).expect(204)));
    await jetonDeLEmail(3);

    expect(await prisma.jetonReinitialisation.count()).toBe(3);
    expect(await prisma.jetonReinitialisation.count({ where: { utiliseLe: null } })).toBe(1);
  });
});

describe('POST /auth/reset-password (US04)', () => {
  it('US04 : parcours complet, ancien mot de passe et ancienne session refusés, nouveau mot de passe accepté', async () => {
    const session = await connecter(ANCIEN_MOT_DE_PASSE).expect(200);
    const autreSession = await connecter(ANCIEN_MOT_DE_PASSE).expect(200);
    await demander(SOPHIE).expect(204);
    const jeton = await jetonDeLEmail(1);

    const reponse = await reinitialiser(jeton).expect(204);

    expect(reponse.text).toBe('');
    await connecter(ANCIEN_MOT_DE_PASSE).expect(401);
    const sessionsActives = { where: { idUtilisateur: idSophie, revoqueLe: null } };
    expect(await prisma.jetonRafraichissement.count(sessionsActives)).toBe(0);
    for (const ancienne of [session, autreSession]) {
      await api().post('/auth/refresh').set('Cookie', cookieDe(ancienne)).expect(401);
    }
    const nouvelle = await connecter(NOUVEAU_MOT_DE_PASSE).expect(200);
    expect(nouvelle.body.utilisateur).toMatchObject({ id: idSophie, mdpAChanger: false });
    const stocke = await prisma.jetonReinitialisation.findFirstOrThrow();
    expect(stocke.utiliseLe).toEqual(MAINTENANT);
  });

  it('US04 : refuse en 400 un lien déjà utilisé, sans rien changer', async () => {
    await demander(SOPHIE).expect(204);
    const jeton = await jetonDeLEmail(1);
    await reinitialiser(jeton).expect(204);
    const avant = await etatDeLaBase();

    const reponse = await reinitialiser(jeton, 'Encore#UnAutre3').expect(400);

    expect(reponse.body).toEqual(LIEN_INVALIDE);
    expect(await etatDeLaBase()).toEqual(avant);
  });

  it.each([
    ['expiré', new Date(MAINTENANT.getTime() - 1), true],
    ['d’un compte désactivé depuis la demande', DANS_TRENTE_MINUTES, false],
  ])('US04 : refuse en 400 un lien %s, sans rien changer', async (_cas, expireLe, actif) => {
    await prisma.jetonReinitialisation.create({
      data: { idUtilisateur: idSophie, hashJeton: hacherJeton('jeton-de-test'), expireLe },
    });
    await prisma.utilisateur.update({ where: { id: idSophie }, data: { actif } });
    const avant = await etatDeLaBase();

    const reponse = await reinitialiser('jeton-de-test').expect(400);

    expect(reponse.body).toEqual(LIEN_INVALIDE);
    expect(await etatDeLaBase()).toEqual(avant);
  });

  it('US04 : refuse en 400 un jeton inconnu, ou l’empreinte lue dans la base', async () => {
    await demander(SOPHIE).expect(204);
    const jeton = await jetonDeLEmail(1);

    for (const faux of ['inconnu', hacherJeton(jeton), `${jeton} `]) {
      expect((await reinitialiser(faux).expect(400)).body).toEqual(LIEN_INVALIDE);
    }
  });

  it('US04 : un jeton présenté deux fois en même temps ne sert qu’une fois', async () => {
    await demander(SOPHIE).expect(204);
    const jeton = await jetonDeLEmail(1);

    const reponses = await Promise.all([
      reinitialiser(jeton, 'Premier#MotDePasse1'),
      reinitialiser(jeton, 'Second#MotDePasse2'),
    ]);

    expect(reponses.map(({ status }) => status).sort()).toEqual([204, 400]);
    const gagnant = reponses[0].status === 204 ? 'Premier#MotDePasse1' : 'Second#MotDePasse2';
    await connecter(gagnant).expect(200);
  });

  it('US04 : ne touche ni au lien, ni à la session, ni au mot de passe d’un autre compte', async () => {
    const PAUL = 'paul.payet@test.re';
    const idPaul = await creerCompte(PAUL);
    const sessionDePaul = await connecter(ANCIEN_MOT_DE_PASSE, PAUL).expect(200);
    await demander(PAUL).expect(204);
    const jetonDePaul = await jetonDeLEmail(1);
    const lirePaul = () => prisma.utilisateur.findUniqueOrThrow({ where: { id: idPaul } });
    const avant = await lirePaul();

    await demander(SOPHIE).expect(204);
    await reinitialiser(await jetonDeLEmail(2)).expect(204);

    expect(await lirePaul()).toEqual(avant);
    await api().post('/auth/refresh').set('Cookie', cookieDe(sessionDePaul)).expect(200);
    await reinitialiser(jetonDePaul).expect(204);
  });

  it('US04 : les deux transactions refusent un compte désactivé entre-temps, sans rien écrire', async () => {
    const depot = application.app.get(ReinitialisationRepository);
    const { id } = await prisma.jetonReinitialisation.create({
      data: {
        idUtilisateur: idSophie,
        hashJeton: hacherJeton('jeton-de-test'),
        expireLe: DANS_TRENTE_MINUTES,
      },
    });
    await prisma.utilisateur.update({ where: { id: idSophie }, data: { actif: false } });
    const avant = await etatDeLaBase();

    const reinitialise = await depot.reinitialiserMotDePasse(
      { id, idUtilisateur: idSophie },
      'empreinte-jamais-ecrite',
      MAINTENANT,
    );
    const remplace = await depot.remplacerLesJetons(
      { idUtilisateur: idSophie, hashJeton: 'autre', expireLe: DANS_TRENTE_MINUTES },
      MAINTENANT,
    );

    expect([reinitialise, remplace]).toEqual([false, false]);
    expect(await etatDeLaBase()).toEqual(avant);
  });

  it('US04 : refuse un mot de passe hors politique en 400, et le lien reste utilisable', async () => {
    await demander(SOPHIE).expect(204);
    const jeton = await jetonDeLEmail(1);

    const reponse = await reinitialiser(jeton, 'court').expect(400);

    expect(reponse.body.message).toContain(
      'nouveauMotDePasse doit contenir au moins 12 caractères',
    );
    await reinitialiser(jeton).expect(204);
  });

  it('TS-02 : la demande et la réinitialisation sont au journal, sans jeton, e-mail ni mot de passe', async () => {
    await demander(SOPHIE).expect(204);
    const jeton = await jetonDeLEmail(1);
    await reinitialiser(jeton).expect(204);

    const actions = await actionsJournalisees();

    expect(actions).toEqual([
      {
        date: MAINTENANT,
        action: 'REINITIALISATION_DEMANDEE',
        entite: { type: 'utilisateur', id: idSophie },
      },
      {
        date: MAINTENANT,
        action: 'MOT_DE_PASSE_REINITIALISE',
        entite: { type: 'utilisateur', id: idSophie },
      },
    ]);
  });
});

describe('liens en attente et sessions après un changement du compte (US04)', () => {
  const ADMIN = { id: 9_000, role: 'ADMIN' as const };
  const enAdmin = () => requetesEn(application.app, ADMIN);
  const enSophie = () => requetesEn(application.app, { id: idSophie, role: 'GESTIONNAIRE' });

  async function lienEnAttente(): Promise<string> {
    await demander(SOPHIE).expect(204);
    return jetonDeLEmail(1);
  }

  it('US04 : un changement de mot de passe depuis « Mon compte » annule le lien en attente', async () => {
    const jeton = await lienEnAttente();

    await enSophie()
      .patch('/users/me/password')
      .send({ ancienMotDePasse: ANCIEN_MOT_DE_PASSE, nouveauMotDePasse: 'Choisi#Moi-Meme4' })
      .expect(204);

    expect((await reinitialiser(jeton).expect(400)).body).toEqual(LIEN_INVALIDE);
    await connecter('Choisi#Moi-Meme4').expect(200);
  });

  it('US04 : un changement d’e-mail par l’administrateur annule le lien envoyé à l’ancienne adresse', async () => {
    const jeton = await lienEnAttente();

    await enAdmin().patch(`/users/${idSophie}`).send({ email: 'sophie.m@test.re' }).expect(200);

    expect((await reinitialiser(jeton).expect(400)).body).toEqual(LIEN_INVALIDE);
    await connecter(ANCIEN_MOT_DE_PASSE, 'sophie.m@test.re').expect(200);
  });

  it('US04 : une modification sans changement d’e-mail laisse le lien utilisable', async () => {
    const jeton = await lienEnAttente();

    await enAdmin().patch(`/users/${idSophie}`).send({ prenom: 'Sophia' }).expect(200);

    await reinitialiser(jeton).expect(204);
  });

  it('US04 : un lien envoyé avant une désactivation ne sert plus après la réactivation', async () => {
    const jeton = await lienEnAttente();

    await enAdmin().post(`/users/${idSophie}/deactivate`).expect(200);
    await enAdmin().post(`/users/${idSophie}/activate`).expect(200);

    expect((await reinitialiser(jeton).expect(400)).body).toEqual(LIEN_INVALIDE);
    await connecter(ANCIEN_MOT_DE_PASSE).expect(200);
  });

  it('US04 : une connexion vérifiée avec l’ancien mot de passe n’ouvre pas de session après la réinitialisation', async () => {
    const depot = application.app.get(AuthentificationRepository);
    // Empreinte lue au début de la connexion, avant la réinitialisation qui la remplace.
    const { motDePasseHash: empreinteLue } = await prisma.utilisateur.findUniqueOrThrow({
      where: { id: idSophie },
    });
    await reinitialiser(await lienEnAttente()).expect(204);
    const avant = await etatDeLaBase();

    const ouverte = await depot.ouvrirSession({
      idUtilisateur: idSophie,
      empreinteLue,
      hashJeton: hacherJeton('session-tardive'),
      expireLe: DANS_TRENTE_MINUTES,
      le: MAINTENANT,
    });

    expect(ouverte).toBe(false);
    expect(await etatDeLaBase()).toEqual(avant);
  });

  it('US04 : la même ouverture de session réussit si le mot de passe n’a pas changé', async () => {
    const depot = application.app.get(AuthentificationRepository);
    const { motDePasseHash: empreinteLue } = await prisma.utilisateur.findUniqueOrThrow({
      where: { id: idSophie },
    });

    const ouverte = await depot.ouvrirSession({
      idUtilisateur: idSophie,
      empreinteLue,
      hashJeton: hacherJeton('session-normale'),
      expireLe: DANS_TRENTE_MINUTES,
      le: MAINTENANT,
    });

    expect(ouverte).toBe(true);
    expect(await prisma.jetonRafraichissement.count({ where: { idUtilisateur: idSophie } })).toBe(
      1,
    );
    expect(
      (await prisma.utilisateur.findUniqueOrThrow({ where: { id: idSophie } })).derniereConnexion,
    ).toEqual(MAINTENANT);
  });
});
