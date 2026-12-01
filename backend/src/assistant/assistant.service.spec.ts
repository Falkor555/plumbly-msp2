import { NotFoundException } from '@nestjs/common';
import type { UtilisateurConnecte } from '../commun/autorisation/utilisateur-connecte.js';
import type { JournalDesActions } from '../journal/journal-des-actions.js';
import {
  AnalyseurDeDemande,
  type DemandeMinimisee,
  type ResultatAnalyseur,
} from './analyseur-de-demande.js';
import type { AssistantRepository } from './assistant.repository.js';
import { AssistantService } from './assistant.service.js';
import type { DonneesPersonnellesClient, TypePropose } from './assistant.types.js';

const GESTIONNAIRE: UtilisateurConnecte = { id: 2, role: 'GESTIONNAIRE' };
const TYPES: TypePropose[] = [
  { id: 1, libelle: 'Entretien chaudière', dureeDefautMin: 60 },
  { id: 3, libelle: 'Fuite', dureeDefautMin: 45 },
];
const GRONDIN: DonneesPersonnellesClient = {
  noms: ['Grondin'],
  telephones: ['0692123456'],
  emails: [],
  adresses: ['12 rue des Lilas'],
};
const PROPOSITION = {
  typeInterventionId: 3,
  urgence: 'URGENTE',
  dureeEstimeeMin: 60,
  description: 'Fuite continue sous l’évier.',
};
const DEMANDE = 'Fuite sous l’évier, l’eau coule en continu depuis ce matin';

/** Double de AnalyseurDeDemande : il n'appelle jamais le réseau et retient ce qu'il reçoit. */
class FauxAnalyseur extends AnalyseurDeDemande {
  readonly recues: DemandeMinimisee[] = [];

  constructor(
    readonly actif: boolean,
    private readonly resultat: ResultatAnalyseur = { statut: 'PROPOSITION', proposition: {} },
  ) {
    super();
  }

  analyser(demande: DemandeMinimisee): Promise<ResultatAnalyseur> {
    this.recues.push(demande);
    return Promise.resolve(this.resultat);
  }
}

function creerService(
  analyseur: FauxAnalyseur,
  {
    types = TYPES,
    client = GRONDIN,
  }: { types?: TypePropose[]; client?: DonneesPersonnellesClient | null } = {},
) {
  const depot = {
    listerTypes: vi.fn().mockResolvedValue(types),
    lireDonneesPersonnelles: vi.fn().mockResolvedValue(client),
  };
  const journal = { enregistrer: vi.fn().mockResolvedValue(undefined), historiqueDe: vi.fn() };
  const service = new AssistantService(
    depot as unknown as AssistantRepository,
    analyseur,
    journal as unknown as JournalDesActions,
  );
  return { service, depot, journal };
}

const proposant = (proposition: Record<string, unknown>) =>
  new FauxAnalyseur(true, { statut: 'PROPOSITION', proposition });

describe('AssistantService (US30, ADR 0012)', () => {
  it('US30 : renvoie la suggestion validée, avec motif null', async () => {
    const { service } = creerService(proposant(PROPOSITION));

    const reponse = await service.analyserDemande({ texte: DEMANDE }, GESTIONNAIRE);

    expect(reponse).toEqual({ suggestion: PROPOSITION, motif: null });
  });

  it('US30 : IA désactivée, répond IA_DESACTIVEE sans lire la base ni appeler l’analyseur', async () => {
    const analyseur = new FauxAnalyseur(false);
    const { service, depot } = creerService(analyseur);

    const reponse = await service.analyserDemande({ texte: DEMANDE, clientId: 8 }, GESTIONNAIRE);

    expect(reponse).toEqual({ suggestion: null, motif: 'IA_DESACTIVEE' });
    expect(analyseur.recues).toEqual([]);
    expect(depot.listerTypes).not.toHaveBeenCalled();
    expect(depot.lireDonneesPersonnelles).not.toHaveBeenCalled();
  });

  it('US30 : texte trop vague, répond INSUFFISANT sans appeler l’analyseur', async () => {
    const analyseur = proposant(PROPOSITION);
    const { service } = creerService(analyseur);

    const reponse = await service.analyserDemande({ texte: 'fuite urgent' }, GESTIONNAIRE);

    expect(reponse).toEqual({ suggestion: null, motif: 'INSUFFISANT' });
    expect(analyseur.recues).toEqual([]);
  });

  it('US30 : le modèle juge le texte insuffisant, répond INSUFFISANT', async () => {
    const { service } = creerService(new FauxAnalyseur(true, { statut: 'INSUFFISANT' }));

    const reponse = await service.analyserDemande({ texte: DEMANDE }, GESTIONNAIRE);

    expect(reponse).toEqual({ suggestion: null, motif: 'INSUFFISANT' });
  });

  it('US30 : analyseur indisponible (délai, refus, troncature), répond INDISPONIBLE', async () => {
    const { service } = creerService(new FauxAnalyseur(true, { statut: 'INDISPONIBLE' }));

    const reponse = await service.analyserDemande({ texte: DEMANDE }, GESTIONNAIRE);

    expect(reponse).toEqual({ suggestion: null, motif: 'INDISPONIBLE' });
  });

  it.each([
    ['un type inexistant', { typeInterventionId: 99 }],
    ['une urgence invalide', { urgence: 'CRITIQUE' }],
    ['une durée trop courte', { dureeEstimeeMin: 10 }],
    ['une durée trop longue', { dureeEstimeeMin: 600 }],
    ['une description trop longue', { description: 'a'.repeat(1001) }],
  ])('RG39 : rejette toute la suggestion pour %s (INDISPONIBLE)', async (_cas, ecart) => {
    const { service } = creerService(proposant({ ...PROPOSITION, ...ecart }));

    const reponse = await service.analyserDemande({ texte: DEMANDE }, GESTIONNAIRE);

    expect(reponse).toEqual({ suggestion: null, motif: 'INDISPONIBLE' });
  });

  it('US30 : aucun type d’intervention en base, répond INDISPONIBLE sans appeler l’analyseur', async () => {
    const analyseur = proposant(PROPOSITION);
    const { service } = creerService(analyseur, { types: [] });

    const reponse = await service.analyserDemande({ texte: DEMANDE }, GESTIONNAIRE);

    expect(reponse).toEqual({ suggestion: null, motif: 'INDISPONIBLE' });
    expect(analyseur.recues).toEqual([]);
  });

  it('RG38 : envoie le texte minimisé et les types, jamais le clientId', async () => {
    const analyseur = proposant(PROPOSITION);
    const { service, depot } = creerService(analyseur);

    await service.analyserDemande(
      { texte: 'M. Grondin, 12 rue des Lilas, 0692123456 : fuite sous l’évier', clientId: 8 },
      GESTIONNAIRE,
    );

    expect(depot.lireDonneesPersonnelles).toHaveBeenCalledExactlyOnceWith(8);
    expect(analyseur.recues).toEqual([
      { texte: 'M. [CLIENT], [ADRESSE], [TEL] : fuite sous l’évier', types: TYPES },
    ]);
    expect(JSON.stringify(analyseur.recues)).not.toContain('8');
  });

  it('US30 : répond 404 pour un client inexistant, sans appeler l’analyseur ni journaliser', async () => {
    const analyseur = proposant(PROPOSITION);
    const { service, journal } = creerService(analyseur, { client: null });

    await expect(
      service.analyserDemande({ texte: DEMANDE, clientId: 404 }, GESTIONNAIRE),
    ).rejects.toThrow(NotFoundException);
    expect(analyseur.recues).toEqual([]);
    expect(journal.enregistrer).not.toHaveBeenCalled();
  });

  describe('journal SUGGESTION_IA', () => {
    it.each([
      ['SUGGESTION', proposant(PROPOSITION)],
      ['IA_DESACTIVEE', new FauxAnalyseur(false)],
      ['INSUFFISANT', new FauxAnalyseur(true, { statut: 'INSUFFISANT' })],
      ['INDISPONIBLE', new FauxAnalyseur(true, { statut: 'INDISPONIBLE' })],
    ])(
      'US30 : journalise le résultat %s, sans le texte ni la suggestion',
      async (resultat, analyseur) => {
        const { service, journal } = creerService(analyseur);

        await service.analyserDemande({ texte: DEMANDE, clientId: 8 }, GESTIONNAIRE);

        expect(journal.enregistrer).toHaveBeenCalledExactlyOnceWith({
          type: 'SUGGESTION_IA',
          auteur: { id: 2, role: 'GESTIONNAIRE' },
          resultat,
        });
      },
    );

    it('US30 : ne recopie de l’utilisateur que son identifiant et son rôle', async () => {
      const { service, journal } = creerService(proposant(PROPOSITION));
      const utilisateurComplet = { ...GESTIONNAIRE, email: 'c@exemple.re' } as UtilisateurConnecte;

      await service.analyserDemande({ texte: DEMANDE }, utilisateurComplet);

      expect(journal.enregistrer).toHaveBeenCalledWith(
        expect.objectContaining({ auteur: { id: 2, role: 'GESTIONNAIRE' } }),
      );
    });
  });
});
