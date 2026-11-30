import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import type { UtilisateurConnecte } from '../src/commun/autorisation/utilisateur-connecte.js';
import { ajouterJours, jourMetier } from '../src/commun/fuseau-metier.js';
import { Horloge } from '../src/commun/horloge.js';
import { type Prisma, StatutIntervention, Urgence } from '../src/generated/prisma/client.ts';
import {
  type ApplicationDeTest,
  creerCompte,
  demarrerApplication,
  requetesEn,
  viderLaBase,
} from './support/application-de-test.js';

/*
 * Tests d'intégration du tableau de bord (issue #57, US26 à US28) : routes HTTP, requêtes SQL
 * écrites à la main et règles RG19, RG20, sur la base éphémère de Testcontainers.
 */

// Lundi 7 décembre 2026, 9 h à La Réunion : le temps est figé pour les alertes.
const MAINTENANT = new Date('2026-12-07T09:00:00+04:00');
const AUJOURDHUI = '2026-12-07';
const MINUTE_MS = 60_000;
const HEURE_MS = 60 * MINUTE_MS;

/** Instant situé tant de millisecondes avant MAINTENANT. */
function avant(duree: number): Date {
  return new Date(MAINTENANT.getTime() - duree);
}

/** Remplit la base de test avec le seed de l'application (prisma/seed.ts), tel qu'en développement. */
function lancerLeSeed(): void {
  execFileSync(process.execPath, ['prisma/seed.ts'], {
    env: {
      ...process.env,
      // Mot de passe tiré au hasard : aucun secret n'est écrit dans le dépôt.
      SEED_MOT_DE_PASSE: randomBytes(16).toString('hex'),
    },
    stdio: 'pipe',
  });
}

let application: ApplicationDeTest;
// Heure lue par l'application ; seul le test des alertes sur le seed la remet à l'heure réelle.
let instantCourant = MAINTENANT;

beforeAll(async () => {
  application = await demarrerApplication(MAINTENANT, {
    doubles: [[Horloge, { maintenant: () => instantCourant }]],
  });
});

afterAll(async () => {
  await viderLaBase(application.prisma);
  await application.app.close();
});

describe('TI09 : tableau de bord sur les données du seed', () => {
  let admin: UtilisateurConnecte;
  let gestionnaire: UtilisateurConnecte;
  let periodeDuSeed: { du: string; au: string };

  beforeAll(async () => {
    lancerLeSeed();
    const compte = (email: string) =>
      application.prisma.utilisateur.findUniqueOrThrow({ where: { email } });
    const [compteAdmin, compteGestionnaire] = await Promise.all([
      compte('admin@plumbly.test'),
      compte('gestion@plumbly.test'),
    ]);
    admin = { id: compteAdmin.id, role: compteAdmin.role };
    gestionnaire = { id: compteGestionnaire.id, role: compteGestionnaire.role };
    // Le seed date ses données par rapport à l'heure réelle (demandes d'il y a 72 h, tournées des
    // prochains jours ouvrés) : la période l'encadre largement, sans dépasser 366 jours.
    const aujourdhuiReel = jourMetier(new Date());
    periodeDuSeed = { du: ajouterJours(aujourdhuiReel, -5), au: ajouterJours(aujourdhuiReel, 30) };
  });

  it('TI09 : GET /dashboard/activity répond 200 avec des totaux cohérents avec le seed', async () => {
    const reponse = await requetesEn(application.app, gestionnaire)
      .get('/dashboard/activity')
      .query(periodeDuSeed)
      .expect(200);

    expect(reponse.body).toEqual({
      ...periodeDuSeed,
      techniciens: [
        {
          idTechnicien: expect.any(Number),
          nom: 'Grondin',
          prenom: 'Mathieu',
          total: 6,
          planifiees: 2,
          enCours: 0,
          terminees: 4,
        },
        {
          idTechnicien: expect.any(Number),
          nom: 'Hoarau',
          prenom: 'Kévin',
          total: 3,
          planifiees: 1,
          enCours: 1,
          terminees: 1,
        },
        // Sans tournée : présente avec des compteurs à zéro ; Jean Robert, archivé, n'y est pas.
        {
          idTechnicien: expect.any(Number),
          nom: 'Técher',
          prenom: 'Sarah',
          total: 0,
          planifiees: 0,
          enCours: 0,
          terminees: 0,
        },
      ],
      horsTournee: { aPlanifier: 3, annulees: 1 },
    });
  });

  it('TI09 : le seed ne date aucune demande après le début, la fin ou l’annulation de l’intervention', async () => {
    const incoherentes = await application.prisma.$queryRaw<{ id: number }[]>`
      SELECT id_intervention AS id
      FROM intervention
      WHERE cree_le > debut_prevu OR cree_le > demarree_le
         OR cree_le > terminee_le OR cree_le > annulee_le`;

    expect(incoherentes).toEqual([]);
  });

  it('TI09 : les totaux de l’API égalent le nombre d’interventions du seed', async () => {
    const reponse = await requetesEn(application.app, admin)
      .get('/dashboard/activity')
      .query(periodeDuSeed)
      .expect(200);
    const { techniciens, horsTournee } = reponse.body as {
      techniciens: { total: number }[];
      horsTournee: { aPlanifier: number; annulees: number };
    };

    const totalAffiche =
      techniciens.reduce((somme, { total }) => somme + total, 0) +
      horsTournee.aPlanifier +
      horsTournee.annulees;

    expect(totalAffiche).toBe(await application.prisma.intervention.count());
  });

  it('TI09 : GET /dashboard/processing-time mesure le délai et la durée des interventions terminées', async () => {
    const reponse = await requetesEn(application.app, admin)
      .get('/dashboard/processing-time')
      .query(periodeDuSeed)
      .expect(200);

    // La fuite du jour et les quatre interventions de l'historique (deux derniers jours ouvrés).
    expect(reponse.body).toEqual({
      ...periodeDuSeed,
      parType: [
        {
          typeIntervention: 'Débouchage de canalisation',
          nombreInterventions: 1,
          delaiMoyenHeures: 6,
          dureeMoyenneMin: 50,
          dureeEstimeeMoyenneMin: 45,
        },
        {
          typeIntervention: 'Installation sanitaire',
          nombreInterventions: 1,
          delaiMoyenHeures: 120,
          dureeMoyenneMin: 260,
          dureeEstimeeMoyenneMin: 240,
        },
        // Deux fuites : 24,8 h et 48 h de délai, 45 et 75 min sur place.
        {
          typeIntervention: 'Recherche de fuite',
          nombreInterventions: 2,
          delaiMoyenHeures: 36.4,
          dureeMoyenneMin: 60,
          dureeEstimeeMoyenneMin: 60,
        },
        {
          typeIntervention: 'Réparation de robinetterie',
          nombreInterventions: 1,
          delaiMoyenHeures: 26,
          dureeMoyenneMin: 35,
          dureeEstimeeMoyenneMin: 45,
        },
      ],
      ensemble: {
        // 224,8 h / 5 = 44,96 h, arrondi à 45 ; 465 min / 5 = 93 ; 450 min / 5 = 90.
        nombreInterventions: 5,
        delaiMoyenHeures: 45,
        dureeMoyenneMin: 93,
        dureeEstimeeMoyenneMin: 90,
      },
    });
  });

  it('TI09 : GET /dashboard/alerts signale l’urgence du seed et la demande de plus de 48 h', async () => {
    // Le seed est daté à l'heure réelle : les alertes sont lues à l'heure réelle, pas à MAINTENANT.
    instantCourant = new Date();
    try {
      const reponse = await requetesEn(application.app, gestionnaire)
        .get('/dashboard/alerts')
        .expect(200);

      const descriptions = (liste: { description: string }[]) =>
        liste.map(({ description }) => description);
      expect(descriptions(reponse.body.urgencesNonPlanifiees)).toEqual([
        'Fuite importante dans la cage d’escalier B, eau coupée en partie.',
      ]);
      expect(descriptions(reponse.body.enAttente)).toEqual([
        'Devis accepté : remplacement du cumulus de 150 L.',
      ]);
    } finally {
      instantCourant = MAINTENANT;
    }
  });
});

interface Fixtures {
  admin: UtilisateurConnecte;
  gestionnaire: UtilisateurConnecte;
  technicien: UtilisateurConnecte;
  creerIntervention: (donnees: Partial<Prisma.InterventionUncheckedCreateInput>) => Promise<number>;
  idTournee: number;
}

async function creerFixtures(): Promise<Fixtures> {
  const { prisma } = application;
  const admin = await creerCompte(prisma, {
    email: 'admin@test.re',
    nom: 'Bidel',
    prenom: 'Arnaud',
    role: 'ADMIN',
  });
  const gestionnaire = await creerCompte(prisma, {
    email: 'gestion@test.re',
    nom: 'Payet',
    prenom: 'Céline',
    role: 'GESTIONNAIRE',
  });
  const technicien = await creerCompte(prisma, {
    email: 'kevin@test.re',
    nom: 'Hoarau',
    prenom: 'Kévin',
    role: 'TECHNICIEN',
  });
  const fiche = await prisma.technicien.create({
    data: { telephone: '0692000001', couleurPlanning: '#0F766E', idUtilisateur: technicien.id },
  });
  const client = await prisma.client.create({
    data: {
      typeClient: 'PARTICULIER',
      nomClient: 'Grondin',
      prenomClient: 'Hélène',
      telephone: '0262000001',
      adresses: {
        create: [{ rue: '12 rue des Lilas', codePostal: '97400', ville: 'Saint-Denis' }],
      },
    },
    include: { adresses: true },
  });
  const type = await prisma.typeIntervention.create({
    data: { libelle: 'Fuite', dureeDefautMin: 60 },
  });
  const tournee = await prisma.tournee.create({
    data: {
      idTechnicien: fiche.id,
      dateTournee: new Date(`${AUJOURDHUI}T00:00:00Z`),
      idCreateur: gestionnaire.id,
    },
  });
  const creerIntervention = async (donnees: Partial<Prisma.InterventionUncheckedCreateInput>) => {
    const { id } = await prisma.intervention.create({
      data: {
        description: 'Intervention de test',
        urgence: Urgence.NORMALE,
        dureeEstimeeMin: 30,
        idAdresse: client.adresses[0].id,
        idTypeIntervention: type.id,
        idCreateur: gestionnaire.id,
        ...donnees,
      },
    });
    return id;
  };
  return { admin, gestionnaire, technicien, creerIntervention, idTournee: tournee.id };
}

describe('TI09 : alertes du tableau de bord (US28, RG19, RG20)', () => {
  let fixtures: Fixtures;

  beforeAll(async () => {
    await viderLaBase(application.prisma);
    fixtures = await creerFixtures();
  });

  async function lireAlertes(): Promise<Record<string, { id: number; enRetard: boolean }[]>> {
    const reponse = await requetesEn(application.app, fixtures.gestionnaire)
      .get('/dashboard/alerts')
      .expect(200);
    return reponse.body as Record<string, { id: number; enRetard: boolean }[]>;
  }

  const identifiants = (liste: { id: number }[]) => liste.map(({ id }) => id);

  describe('urgences et demandes en attente', () => {
    let urgenteDe5h: number;
    let urgenteDe50h: number;
    let normaleDe49h: number;

    beforeAll(async () => {
      const { creerIntervention } = fixtures;
      urgenteDe5h = await creerIntervention({
        urgence: Urgence.URGENTE,
        creeLe: avant(5 * HEURE_MS),
      });
      urgenteDe50h = await creerIntervention({
        urgence: Urgence.URGENTE,
        creeLe: avant(50 * HEURE_MS),
      });
      normaleDe49h = await creerIntervention({ creeLe: avant(49 * HEURE_MS) });
      // Pas encore signalées : sous les seuils, ou déjà annulée.
      await creerIntervention({ urgence: Urgence.URGENTE, creeLe: avant(4 * HEURE_MS) });
      await creerIntervention({ urgence: Urgence.PRIORITAIRE, creeLe: avant(5 * HEURE_MS) });
      await creerIntervention({ creeLe: avant(48 * HEURE_MS) });
      await creerIntervention({
        statut: StatutIntervention.ANNULEE,
        urgence: Urgence.URGENTE,
        creeLe: avant(60 * HEURE_MS),
        annuleeLe: avant(HEURE_MS),
        motifAnnulation: 'Doublon',
      });
    });

    it('TI09 RG19 : signale les urgences à planifier depuis plus de 4 h, la plus ancienne d’abord', async () => {
      const alertes = await lireAlertes();

      expect(identifiants(alertes.urgencesNonPlanifiees)).toEqual([urgenteDe50h, urgenteDe5h]);
    });

    it('TI09 US28 : signale les demandes à planifier depuis plus de 48 h, urgentes comprises', async () => {
      const alertes = await lireAlertes();

      expect(identifiants(alertes.enAttente)).toEqual([urgenteDe50h, normaleDe49h]);
    });

    it('TI09 US28 : renvoie des objets Intervention complets (contrat, section 6.3)', async () => {
      const alertes = await lireAlertes();

      expect(alertes.urgencesNonPlanifiees[0]).toMatchObject({
        id: urgenteDe50h,
        urgence: 'URGENTE',
        statut: 'A_PLANIFIER',
        enRetard: false,
        tournee: null,
        client: { nomAffiche: 'Hélène Grondin' },
        type: { libelle: 'Fuite' },
        createur: { nom: 'Payet', prenom: 'Céline' },
      });
    });
  });

  describe('interventions en retard', () => {
    let retardDe2h: number;
    let retardDe16min: number;

    beforeAll(async () => {
      const { creerIntervention, idTournee } = fixtures;
      const planifiee = (
        ordreTournee: number,
        debutPrevu: Date,
        statut = StatutIntervention.PLANIFIEE,
      ) => creerIntervention({ statut, idTournee, ordreTournee, debutPrevu });
      retardDe16min = await planifiee(2, avant(16 * MINUTE_MS));
      retardDe2h = await planifiee(1, avant(2 * HEURE_MS));
      // Pile 15 minutes après le début prévu : pas encore en retard (RG20 dit « 15 minutes après »).
      await planifiee(3, avant(15 * MINUTE_MS));
      await planifiee(4, avant(-HEURE_MS));
      await creerIntervention({
        statut: StatutIntervention.EN_COURS,
        idTournee,
        ordreTournee: 5,
        debutPrevu: avant(3 * HEURE_MS),
        demarreeLe: avant(3 * HEURE_MS),
      });
    });

    it('TI09 RG20 : signale les planifiées non démarrées 15 minutes après leur début, par début prévu', async () => {
      const alertes = await lireAlertes();

      expect(identifiants(alertes.enRetard)).toEqual([retardDe2h, retardDe16min]);
      expect(alertes.enRetard.every(({ enRetard }) => enRetard)).toBe(true);
    });
  });

  it('TI09 US28 : limite chaque liste à 50 interventions', async () => {
    const { prisma } = application;
    const modele = await prisma.intervention.findFirstOrThrow({ where: { statut: 'A_PLANIFIER' } });
    await prisma.intervention.createMany({
      data: Array.from({ length: 55 }, (_, rang) => ({
        description: `Demande ancienne ${rang}`,
        urgence: Urgence.NORMALE,
        dureeEstimeeMin: 30,
        idAdresse: modele.idAdresse,
        idTypeIntervention: modele.idTypeIntervention,
        idCreateur: modele.idCreateur,
        creeLe: avant((100 + rang) * HEURE_MS),
      })),
    });

    const alertes = await lireAlertes();

    expect(alertes.enAttente).toHaveLength(50);
  });
});

describe('TI09 : droits et paramètres du tableau de bord', () => {
  let fixtures: Fixtures;

  beforeAll(async () => {
    await viderLaBase(application.prisma);
    fixtures = await creerFixtures();
  });

  it.each(['/dashboard/activity', '/dashboard/processing-time', '/dashboard/alerts'])(
    'TI09 : %s répond 403 au technicien',
    async (url) => {
      const reponse = await requetesEn(application.app, fixtures.technicien).get(url);

      expect(reponse.status).toBe(403);
    },
  );

  it('TI09 US27 : GET /dashboard/processing-time répond 403 au gestionnaire (ADMIN seulement)', async () => {
    await requetesEn(application.app, fixtures.gestionnaire)
      .get('/dashboard/processing-time')
      .expect(403);
  });

  it('TI09 US26 : sans période, GET /dashboard/activity porte sur le mois en cours à La Réunion', async () => {
    const reponse = await requetesEn(application.app, fixtures.admin)
      .get('/dashboard/activity')
      .expect(200);

    expect(reponse.body).toMatchObject({ du: '2026-12-01', au: '2026-12-31' });
    expect(reponse.body.techniciens).toEqual([
      expect.objectContaining({ nom: 'Hoarau', total: 0 }),
    ]);
  });

  it.each([
    ['une date invalide', { du: '2026-02-30', au: '2026-03-01' }],
    ['au antérieur à du', { du: '2026-12-31', au: '2026-12-01' }],
    ['une seule borne', { du: '2026-12-01' }],
    ['plus de 366 jours', { du: '2025-01-01', au: '2026-12-31' }],
    ['du SQL', { du: "2026-12-01' OR '1'='1", au: '2026-12-31' }],
  ])('TI09 : GET /dashboard/processing-time refuse %s en 400', async (_cas, periode) => {
    const reponse = await requetesEn(application.app, fixtures.admin)
      .get('/dashboard/processing-time')
      .query(periode);

    expect(reponse.status).toBe(400);
  });
});
