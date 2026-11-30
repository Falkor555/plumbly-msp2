import {
  AnalyseurDeDemande,
  type DemandeMinimisee,
  type ResultatAnalyseur,
} from '../src/assistant/analyseur-de-demande.js';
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
 * Tests d'intégration de l'assistant de saisie (US30, ADR 0012, contrat d'API 6.15) : route HTTP,
 * droits, limite de débit et lecture du client en base. L'analyseur est un double : aucun appel
 * réseau, aucun coût.
 */

const MAINTENANT = new Date('2026-12-07T09:00:00+04:00');
const URL = '/assistant/analyse-demande';
const DEMANDE = 'Fuite sous l’évier de la cuisine, l’eau coule en continu depuis ce matin';

/** Double de l'analyseur : le résultat est fixé par chaque test, les demandes reçues gardées. */
class AnalyseurDeTest extends AnalyseurDeDemande {
  readonly actif = true;
  readonly recues: DemandeMinimisee[] = [];
  resultat: ResultatAnalyseur = { statut: 'INDISPONIBLE' };

  analyser(demande: DemandeMinimisee): Promise<ResultatAnalyseur> {
    this.recues.push(demande);
    return Promise.resolve(this.resultat);
  }
}

describe('assistant de saisie (e2e)', () => {
  const analyseur = new AnalyseurDeTest();
  const enregistrerAuJournal = vi.fn(() => Promise.resolve());
  let application: ApplicationDeTest;
  let admin: UtilisateurConnecte;
  let gestionnaire: UtilisateurConnecte;
  let technicien: UtilisateurConnecte;
  let idType: number;
  let idClient: number;

  // Comptes créés une fois : la limite de débit compte par identifiant d'utilisateur, et vider
  // la base entre deux tests redonnerait les mêmes identifiants.
  beforeAll(async () => {
    application = await demarrerApplication(MAINTENANT, {
      doubles: [
        [AnalyseurDeDemande, analyseur],
        [JournalDesActions, { enregistrer: enregistrerAuJournal }],
      ],
    });
    const { prisma } = application;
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
    idType = (
      await prisma.typeIntervention.create({ data: { libelle: 'Fuite', dureeDefautMin: 45 } })
    ).id;
    idClient = (
      await prisma.client.create({
        data: {
          typeClient: 'PARTICULIER',
          nomClient: 'Grondin',
          prenomClient: 'Hélène',
          telephone: '0692123456',
          emailClient: 'helene.grondin@exemple.re',
          adresses: {
            create: [{ rue: '12 rue des Lilas', codePostal: '97400', ville: 'Saint-Denis' }],
          },
        },
      })
    ).id;
  });

  beforeEach(() => {
    analyseur.recues.length = 0;
    analyseur.resultat = { statut: 'INDISPONIBLE' };
    enregistrerAuJournal.mockClear();
  });

  afterAll(async () => {
    await viderLaBase(application.prisma);
    await application.app.close();
  });

  const en = (utilisateur: UtilisateurConnecte) => requetesEn(application.app, utilisateur);

  it('TI22 : répond 200 avec la suggestion validée, journalise SUGGESTION_IA et ne crée rien', async () => {
    const suggestion = {
      typeInterventionId: idType,
      urgence: 'URGENTE',
      dureeEstimeeMin: 60,
      description: 'Fuite continue sous l’évier de la cuisine.',
    };
    analyseur.resultat = { statut: 'PROPOSITION', proposition: suggestion };

    const reponse = await en(gestionnaire).post(URL).send({ texte: DEMANDE }).expect(200);

    expect(reponse.body).toEqual({ suggestion, motif: null });
    expect(enregistrerAuJournal).toHaveBeenCalledExactlyOnceWith({
      type: 'SUGGESTION_IA',
      auteur: { id: gestionnaire.id, role: 'GESTIONNAIRE' },
      resultat: 'SUGGESTION',
    });
    expect(await application.prisma.intervention.count()).toBe(0);
  });

  it('TI23 : répond 403 au technicien, sans appeler l’analyseur ni journaliser de suggestion', async () => {
    const reponse = await en(technicien).post(URL).send({ texte: DEMANDE }).expect(403);

    expect(reponse.body).toEqual({ statusCode: 403, message: 'Accès refusé.', error: 'Forbidden' });
    expect(analyseur.recues).toEqual([]);
    // Seule l'entrée du refus, écrite par FiltreAccesRefuse (TS-03).
    expect(enregistrerAuJournal).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ type: 'ACCES_REFUSE', route: '/api/v1/assistant/analyse-demande' }),
    );
  });

  it('TI24 : retire du texte les données du client lues en base, sans transmettre son identifiant', async () => {
    await en(admin)
      .post(URL)
      .send({
        texte:
          'Mme Grondin (06 92 12 34 56, helene.grondin@exemple.re), 12 rue des Lilas à ' +
          'Saint-Denis : fuite sous l’évier',
        clientId: idClient,
      })
      .expect(200);

    expect(analyseur.recues).toEqual([
      {
        texte: 'Mme [CLIENT] ([TEL], [EMAIL]), [ADRESSE] à [ADRESSE] : fuite sous l’évier',
        types: [{ id: idType, libelle: 'Fuite', dureeDefautMin: 45 }],
      },
    ]);
  });

  it('TI25 : répond 404 pour un client inexistant, sans appeler l’analyseur', async () => {
    const reponse = await en(gestionnaire)
      .post(URL)
      .send({ texte: DEMANDE, clientId: 999 })
      .expect(404);

    expect(reponse.body).toEqual({
      statusCode: 404,
      message: 'Client introuvable.',
      error: 'Not Found',
    });
    expect(analyseur.recues).toEqual([]);
  });

  it.each([
    ['un type inexistant', { typeInterventionId: 999 }],
    ['une urgence invalide', { urgence: 'CRITIQUE' }],
    ['une durée hors bornes', { dureeEstimeeMin: 481 }],
  ])(
    'TI26 : rejette une proposition avec %s : 200, suggestion null, INDISPONIBLE',
    async (_cas, ecart) => {
      analyseur.resultat = {
        statut: 'PROPOSITION',
        proposition: {
          typeInterventionId: idType,
          urgence: 'NORMALE',
          dureeEstimeeMin: 45,
          description: 'Fuite.',
          ...ecart,
        },
      };

      const reponse = await en(admin).post(URL).send({ texte: DEMANDE }).expect(200);

      expect(reponse.body).toEqual({ suggestion: null, motif: 'INDISPONIBLE' });
    },
  );

  it('TI27 : répond 400 à un texte de plus de 2 000 caractères, sans appeler l’analyseur', async () => {
    const reponse = await en(gestionnaire)
      .post(URL)
      .send({ texte: 'a'.repeat(2001) })
      .expect(400);

    expect(reponse.body.message).toEqual(['texte ne doit pas dépasser 2000 caractères']);
    expect(analyseur.recues).toEqual([]);
  });

  it('TI28 : répond 429 à la onzième analyse de la minute, pour cet utilisateur seulement', async () => {
    const pressee = await creerCompte(application.prisma, {
      email: 'pressee@test.re',
      nom: 'Rivière',
      prenom: 'Anne',
      role: 'GESTIONNAIRE',
    });
    for (let analyse = 1; analyse <= 10; analyse += 1) {
      await en(pressee).post(URL).send({ texte: DEMANDE }).expect(200);
    }

    const refusee = await en(pressee).post(URL).send({ texte: DEMANDE }).expect(429);

    expect(refusee.body).toEqual({
      statusCode: 429,
      message: 'Trop d’analyses demandées : réessayer dans une minute.',
    });
    await en(gestionnaire).post(URL).send({ texte: DEMANDE }).expect(200);
  });
});

describe('assistant de saisie désactivé (e2e)', () => {
  let application: ApplicationDeTest;
  let gestionnaire: UtilisateurConnecte;

  // L'analyseur n'est pas remplacé : celui que l'application choisit sans IA_ACTIVEE.
  beforeAll(async () => {
    application = await demarrerApplication(MAINTENANT);
    gestionnaire = await creerCompte(application.prisma, {
      email: 'gestion@test.re',
      nom: 'Payet',
      prenom: 'Céline',
      role: 'GESTIONNAIRE',
    });
  });

  afterAll(async () => {
    await viderLaBase(application.prisma);
    await application.app.close();
  });

  it('TI29 : sans IA_ACTIVEE, répond 200 avec suggestion null et le motif IA_DESACTIVEE', async () => {
    const reponse = await requetesEn(application.app, gestionnaire)
      .post(URL)
      .send({ texte: DEMANDE })
      .expect(200);

    expect(reponse.body).toEqual({ suggestion: null, motif: 'IA_DESACTIVEE' });
  });
});
