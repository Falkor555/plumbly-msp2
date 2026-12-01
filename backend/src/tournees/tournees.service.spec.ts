import { BadRequestException, ConflictException, Logger, NotFoundException } from '@nestjs/common';
import type { Horloge } from '../commun/horloge.js';
import type { JournalDesActions } from '../journal/journal-des-actions.js';
import type {
  OperationsSurTournee,
  TourneeDetaillee,
  TourneesRepository,
} from './tournees.repository.js';
import { TourneesService } from './tournees.service.js';
import type { Auteur } from './tournees.types.js';

// Lundi 7 décembre 2026, 9 h à La Réunion.
const MAINTENANT = new Date('2026-12-07T09:00:00+04:00');
const GESTIONNAIRE: Auteur = { id: 2, role: 'GESTIONNAIRE' };
const ID_TOURNEE = 1;

const TOURNEE_VIDE = {
  id: ID_TOURNEE,
  dateTournee: new Date('2026-12-08T00:00:00Z'),
  technicien: {
    id: 4,
    telephone: '0692000001',
    couleurPlanning: '#0F766E',
    utilisateur: { nom: 'Hoarau', prenom: 'Kévin' },
  },
  interventions: [],
} as unknown as TourneeDetaillee;

function creerOperations(): OperationsSurTournee {
  return {
    verrouillerTechnicienDeLaTournee: vi.fn().mockResolvedValue(4),
    verrouillerTournee: vi.fn().mockResolvedValue({
      id: ID_TOURNEE,
      dateTournee: new Date('2026-12-08T00:00:00Z'),
      idTechnicien: 4,
    }),
    verrouillerIntervention: vi.fn().mockResolvedValue({
      id: 30,
      statut: 'A_PLANIFIER',
      dureeEstimeeMin: 60,
      idTournee: null,
    }),
    listerRangs: vi.fn().mockResolvedValue([]),
    listerInterventionsDuTechnicien: vi.fn().mockResolvedValue([]),
    listerIndisponibilites: vi.fn().mockResolvedValue([]),
    planifier: vi.fn().mockResolvedValue(undefined),
    remettreAPlanifier: vi.fn().mockResolvedValue(undefined),
    decalerRangs: vi.fn().mockResolvedValue(undefined),
    enregistrerRangs: vi.fn().mockResolvedValue(undefined),
    listerEtapes: vi.fn().mockResolvedValue([]),
    deplacer: vi.fn().mockResolvedValue(undefined),
    lireTournee: vi.fn().mockResolvedValue(TOURNEE_VIDE),
  };
}

function creerService() {
  const operations = creerOperations();
  const depot = {
    trouverTechnicien: vi.fn().mockResolvedValue({ id: 4, archive: false, actif: true }),
    trouverIdTechnicienDuCompte: vi.fn().mockResolvedValue(4),
    creerTournee: vi.fn().mockResolvedValue(ID_TOURNEE),
    trouverTournee: vi.fn().mockResolvedValue(TOURNEE_VIDE),
    trouverTourneeDuJour: vi.fn().mockResolvedValue(null),
    listerPlanning: vi.fn().mockResolvedValue([]),
    modifierTournee: vi.fn((travail: (o: OperationsSurTournee) => Promise<unknown>) =>
      travail(operations),
    ),
  };
  const journal = { enregistrer: vi.fn().mockResolvedValue(undefined) };
  const horloge = { maintenant: () => MAINTENANT } as Horloge;
  const service = new TourneesService(
    depot as unknown as TourneesRepository,
    horloge,
    journal as unknown as JournalDesActions,
  );
  return { service, depot, operations, journal };
}

const AFFECTATION_A_9H = {
  interventionId: 30,
  debutPrevu: new Date('2026-12-08T09:00:00+04:00'),
};

describe('TourneesService', () => {
  describe('création d’une tournée (US20)', () => {
    it('crée la tournée au nom du gestionnaire connecté et la renvoie', async () => {
      const { service, depot } = creerService();

      const tournee = await service.creerTournee(
        { technicienId: 4, dateTournee: '2026-12-08' },
        GESTIONNAIRE,
      );

      expect(depot.creerTournee).toHaveBeenCalledWith({
        idTechnicien: 4,
        dateTournee: '2026-12-08',
        idCreateur: GESTIONNAIRE.id,
      });
      expect(tournee).toMatchObject({ id: ID_TOURNEE, dateTournee: '2026-12-08' });
    });

    it('refuse un technicien inexistant', async () => {
      const { service, depot } = creerService();
      depot.trouverTechnicien.mockResolvedValue(null);

      const creation = service.creerTournee(
        { technicienId: 99, dateTournee: '2026-12-08' },
        GESTIONNAIRE,
      );

      await expect(creation).rejects.toThrow(BadRequestException);
    });

    it.each([
      ['archivé', { archive: true, actif: true }],
      ['dont le compte est désactivé', { archive: false, actif: false }],
    ])('refuse un technicien %s', async (_cas, etat) => {
      const { service, depot } = creerService();
      depot.trouverTechnicien.mockResolvedValue({ id: 4, ...etat });

      const creation = service.creerTournee(
        { technicienId: 4, dateTournee: '2026-12-08' },
        GESTIONNAIRE,
      );

      await expect(creation).rejects.toThrow(/archivé ou son compte est désactivé/);
      expect(depot.creerTournee).not.toHaveBeenCalled();
    });

    it('répond 409 quand le technicien a déjà une tournée ce jour-là (RG08)', async () => {
      const { service, depot } = creerService();
      depot.creerTournee.mockResolvedValue(null);

      const creation = service.creerTournee(
        { technicienId: 4, dateTournee: '2026-12-08' },
        GESTIONNAIRE,
      );

      await expect(creation).rejects.toThrow(ConflictException);
    });

    it('refuse une date passée sans interroger la base (RG12)', async () => {
      const { service, depot } = creerService();

      const creation = service.creerTournee(
        { technicienId: 4, dateTournee: '2026-12-04' },
        GESTIONNAIRE,
      );

      await expect(creation).rejects.toThrow(/date passée/);
      expect(depot.trouverTechnicien).not.toHaveBeenCalled();
    });
  });

  describe('affectation (US21)', () => {
    it('planifie l’intervention en dernier et journalise le changement de statut', async () => {
      const { service, operations, journal } = creerService();
      vi.mocked(operations.listerRangs).mockResolvedValue([
        { id: 20, statut: 'PLANIFIEE', ordreTournee: 1 },
      ]);

      await service.affecterIntervention(ID_TOURNEE, AFFECTATION_A_9H, GESTIONNAIRE);

      expect(operations.decalerRangs).toHaveBeenCalledWith(ID_TOURNEE, 2, 1);
      expect(operations.planifier).toHaveBeenCalledWith(30, {
        idTournee: ID_TOURNEE,
        debutPrevu: AFFECTATION_A_9H.debutPrevu,
        ordreTournee: 2,
      });
      expect(journal.enregistrer).toHaveBeenCalledWith({
        type: 'STATUT_MODIFIE',
        interventionId: 30,
        ancienStatut: 'A_PLANIFIER',
        nouveauStatut: 'PLANIFIEE',
        auteur: { id: GESTIONNAIRE.id, role: 'GESTIONNAIRE' },
      });
    });

    it('cherche les conflits sur le créneau calculé avec la durée estimée', async () => {
      const { service, operations } = creerService();

      await service.affecterIntervention(ID_TOURNEE, AFFECTATION_A_9H, GESTIONNAIRE);

      expect(operations.listerInterventionsDuTechnicien).toHaveBeenCalledWith(
        4,
        { debut: AFFECTATION_A_9H.debutPrevu, fin: new Date('2026-12-08T10:00:00+04:00') },
        30,
      );
    });

    it('n’écrit rien et ne journalise rien en cas de chevauchement (RG09)', async () => {
      const { service, operations, journal } = creerService();
      vi.mocked(operations.listerInterventionsDuTechnicien).mockResolvedValue([
        {
          id: 21,
          debut: new Date('2026-12-08T09:30:00+04:00'),
          fin: new Date('2026-12-08T10:30:00+04:00'),
        },
      ]);

      const affectation = service.affecterIntervention(ID_TOURNEE, AFFECTATION_A_9H, GESTIONNAIRE);

      await expect(affectation).rejects.toThrow(ConflictException);
      expect(operations.planifier).not.toHaveBeenCalled();
      expect(journal.enregistrer).not.toHaveBeenCalled();
    });

    it('répond 409 pendant une indisponibilité (RG10)', async () => {
      const { service, operations } = creerService();
      vi.mocked(operations.listerIndisponibilites).mockResolvedValue([
        {
          debut: new Date('2026-12-08T07:00:00+04:00'),
          fin: new Date('2026-12-08T19:00:00+04:00'),
          motif: 'Formation',
        },
      ]);

      const affectation = service.affecterIntervention(ID_TOURNEE, AFFECTATION_A_9H, GESTIONNAIRE);

      await expect(affectation).rejects.toThrow(/indisponible.*Formation/);
    });

    it('répond 404 pour une tournée inexistante', async () => {
      const { service, operations } = creerService();
      vi.mocked(operations.verrouillerTournee).mockResolvedValue(null);

      const affectation = service.affecterIntervention(99, AFFECTATION_A_9H, GESTIONNAIRE);

      await expect(affectation).rejects.toThrow(NotFoundException);
    });

    it('verrouille le technicien avant la tournée, dans l’ordre de l’ajout d’une indisponibilité', async () => {
      const { service, operations } = creerService();

      await service.affecterIntervention(ID_TOURNEE, AFFECTATION_A_9H, GESTIONNAIRE);

      const technicien = vi.mocked(operations.verrouillerTechnicienDeLaTournee).mock
        .invocationCallOrder[0];
      const tournee = vi.mocked(operations.verrouillerTournee).mock.invocationCallOrder[0];
      expect(technicien).toBeLessThan(tournee);
    });

    it('répond 404 sans verrouiller la tournée quand elle n’existe pas', async () => {
      const { service, operations } = creerService();
      vi.mocked(operations.verrouillerTechnicienDeLaTournee).mockResolvedValue(null);

      await expect(
        service.affecterIntervention(99, AFFECTATION_A_9H, GESTIONNAIRE),
      ).rejects.toThrow('Tournée introuvable.');
      expect(operations.verrouillerTournee).not.toHaveBeenCalled();
    });

    it('refuse une intervention inexistante', async () => {
      const { service, operations } = creerService();
      vi.mocked(operations.verrouillerIntervention).mockResolvedValue(null);

      const affectation = service.affecterIntervention(ID_TOURNEE, AFFECTATION_A_9H, GESTIONNAIRE);

      await expect(affectation).rejects.toThrow('Intervention inexistante.');
    });

    it('refuse de planifier sur une tournée passée', async () => {
      const { service, operations } = creerService();
      vi.mocked(operations.verrouillerTournee).mockResolvedValue({
        id: ID_TOURNEE,
        dateTournee: new Date('2026-12-05T00:00:00Z'),
        idTechnicien: 4,
      });

      const affectation = service.affecterIntervention(ID_TOURNEE, AFFECTATION_A_9H, GESTIONNAIRE);

      await expect(affectation).rejects.toThrow(/tournée passée/);
    });

    it('garde la planification et trace l’échec si le journal des actions est indisponible', async () => {
      const { service, journal } = creerService();
      journal.enregistrer.mockRejectedValue(new Error('MongoDB injoignable'));
      const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

      const tournee = await service.affecterIntervention(
        ID_TOURNEE,
        AFFECTATION_A_9H,
        GESTIONNAIRE,
      );

      expect(tournee.id).toBe(ID_TOURNEE);
      expect(log).toHaveBeenCalledWith(
        expect.stringContaining('STATUT_MODIFIE non enregistré pour l’intervention 30'),
        expect.stringContaining('MongoDB injoignable'),
      );
      log.mockRestore();
    });
  });

  describe('retrait (RG04)', () => {
    it('remet l’intervention à planifier et fait remonter les suivantes', async () => {
      const { service, operations, journal } = creerService();
      vi.mocked(operations.verrouillerIntervention).mockResolvedValue({
        id: 30,
        statut: 'PLANIFIEE',
        dureeEstimeeMin: 60,
        idTournee: ID_TOURNEE,
      });
      vi.mocked(operations.listerRangs).mockResolvedValue([
        { id: 20, statut: 'PLANIFIEE', ordreTournee: 1 },
        { id: 30, statut: 'PLANIFIEE', ordreTournee: 2 },
        { id: 40, statut: 'PLANIFIEE', ordreTournee: 3 },
      ]);

      await service.retirerIntervention(ID_TOURNEE, 30, GESTIONNAIRE);

      expect(operations.remettreAPlanifier).toHaveBeenCalledWith(30);
      expect(operations.decalerRangs).toHaveBeenCalledWith(ID_TOURNEE, 3, -1);
      expect(journal.enregistrer).toHaveBeenCalledWith(
        expect.objectContaining({ ancienStatut: 'PLANIFIEE', nouveauStatut: 'A_PLANIFIER' }),
      );
    });

    it('répond 404 pour une intervention d’une autre tournée', async () => {
      const { service, operations } = creerService();
      vi.mocked(operations.verrouillerIntervention).mockResolvedValue({
        id: 30,
        statut: 'PLANIFIEE',
        dureeEstimeeMin: 60,
        idTournee: 2,
      });

      const retrait = service.retirerIntervention(ID_TOURNEE, 30, GESTIONNAIRE);

      await expect(retrait).rejects.toThrow(NotFoundException);
      expect(operations.remettreAPlanifier).not.toHaveBeenCalled();
    });
    it('RG04 : ne décale aucun rang quand l’intervention retirée n’en avait pas', async () => {
      const { service, operations } = creerService();
      vi.mocked(operations.verrouillerIntervention).mockResolvedValue({
        id: 30,
        statut: 'PLANIFIEE',
        dureeEstimeeMin: 60,
        idTournee: ID_TOURNEE,
      });
      vi.mocked(operations.listerRangs).mockResolvedValue([
        { id: 20, statut: 'PLANIFIEE', ordreTournee: 1 },
      ]);

      await service.retirerIntervention(ID_TOURNEE, 30, GESTIONNAIRE);

      expect(operations.remettreAPlanifier).toHaveBeenCalledWith(30);
      expect(operations.decalerRangs).not.toHaveBeenCalled();
    });

    it('RG04 : refuse de retirer une intervention démarrée, sans rien écrire ni journaliser', async () => {
      const { service, operations, journal } = creerService();
      vi.mocked(operations.verrouillerIntervention).mockResolvedValue({
        id: 30,
        statut: 'EN_COURS',
        dureeEstimeeMin: 60,
        idTournee: ID_TOURNEE,
      });

      const retrait = service.retirerIntervention(ID_TOURNEE, 30, GESTIONNAIRE);

      await expect(retrait).rejects.toThrow(BadRequestException);
      expect(operations.remettreAPlanifier).not.toHaveBeenCalled();
      expect(operations.decalerRangs).not.toHaveBeenCalled();
      expect(journal.enregistrer).not.toHaveBeenCalled();
    });

    it('RG04 : répond 404 pour une intervention inexistante', async () => {
      const { service, operations } = creerService();
      vi.mocked(operations.verrouillerIntervention).mockResolvedValue(null);

      await expect(service.retirerIntervention(ID_TOURNEE, 99, GESTIONNAIRE)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('RG04 : répond 404 pour une tournée inexistante, sans lire l’intervention', async () => {
      const { service, operations } = creerService();
      vi.mocked(operations.verrouillerTournee).mockResolvedValue(null);

      await expect(service.retirerIntervention(99, 30, GESTIONNAIRE)).rejects.toThrow(
        'Tournée introuvable.',
      );
      expect(operations.verrouillerIntervention).not.toHaveBeenCalled();
    });

    it('RG07 : trace l’échec du journal même quand l’erreur reçue n’est pas une Error', async () => {
      const { service, operations, journal } = creerService();
      vi.mocked(operations.verrouillerIntervention).mockResolvedValue({
        id: 30,
        statut: 'PLANIFIEE',
        dureeEstimeeMin: 60,
        idTournee: ID_TOURNEE,
      });
      journal.enregistrer.mockRejectedValue('délai dépassé');
      const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

      const tournee = await service.retirerIntervention(ID_TOURNEE, 30, GESTIONNAIRE);

      expect(tournee.id).toBe(ID_TOURNEE);
      expect(log).toHaveBeenCalledWith(
        expect.stringContaining('STATUT_MODIFIE non enregistré pour l’intervention 30'),
        'délai dépassé',
      );
      log.mockRestore();
    });
  });

  describe('réordonnancement (US22)', () => {
    const RANGS = [
      { id: 20, statut: 'TERMINEE' as const, ordreTournee: 1 },
      { id: 30, statut: 'PLANIFIEE' as const, ordreTournee: 2 },
      { id: 40, statut: 'PLANIFIEE' as const, ordreTournee: 3 },
    ];

    it('US22 : enregistre le nouvel ordre en une seule transaction, sans journaliser', async () => {
      const { service, depot, operations, journal } = creerService();
      vi.mocked(operations.listerRangs).mockResolvedValue(RANGS);

      const tournee = await service.reordonner(ID_TOURNEE, { interventionIds: [20, 40, 30] });

      expect(depot.modifierTournee).toHaveBeenCalledTimes(1);
      expect(operations.enregistrerRangs).toHaveBeenCalledWith(
        new Map([
          [20, 1],
          [40, 2],
          [30, 3],
        ]),
      );
      expect(journal.enregistrer).not.toHaveBeenCalled();
      expect(tournee.id).toBe(ID_TOURNEE);
    });

    it('RG14 : refuse un ordre incomplet sans rien écrire', async () => {
      const { service, operations } = creerService();
      vi.mocked(operations.listerRangs).mockResolvedValue(RANGS);

      const reordonnancement = service.reordonner(ID_TOURNEE, { interventionIds: [20, 30] });

      await expect(reordonnancement).rejects.toThrow(BadRequestException);
      expect(operations.enregistrerRangs).not.toHaveBeenCalled();
    });

    it('RG16 : refuse de déplacer une intervention terminée sans rien écrire', async () => {
      const { service, operations } = creerService();
      vi.mocked(operations.listerRangs).mockResolvedValue(RANGS);

      const reordonnancement = service.reordonner(ID_TOURNEE, { interventionIds: [30, 20, 40] });

      await expect(reordonnancement).rejects.toThrow(/n° 20 \(TERMINEE\)/);
      expect(operations.enregistrerRangs).not.toHaveBeenCalled();
    });

    it('US22 : répond 404 pour une tournée inexistante', async () => {
      const { service, operations } = creerService();
      vi.mocked(operations.verrouillerTournee).mockResolvedValue(null);

      await expect(service.reordonner(99, { interventionIds: [] })).rejects.toThrow(
        NotFoundException,
      );
      expect(operations.listerRangs).not.toHaveBeenCalled();
    });
  });

  describe('consultation', () => {
    it('US21 : répond 404 pour une tournée introuvable', async () => {
      const { service, depot } = creerService();
      depot.trouverTournee.mockResolvedValue(null);

      await expect(service.consulterTournee(99)).rejects.toThrow('Tournée introuvable.');
    });

    it('US23 : transmet la période et le technicien filtré, puis met le planning en forme', async () => {
      const { service, depot } = creerService();
      depot.listerPlanning.mockResolvedValue([
        {
          id: 4,
          telephone: '0692000001',
          couleurPlanning: '#0F766E',
          archive: false,
          utilisateur: { nom: 'Hoarau', prenom: 'Kévin' },
          indisponibilites: [],
          tournees: [],
        },
      ]);

      const planning = await service.consulterPlanning({
        du: '2026-12-07',
        au: '2026-12-12',
        technicienId: 4,
      });

      expect(depot.listerPlanning).toHaveBeenCalledWith('2026-12-07', '2026-12-12', 4);
      expect(planning).toEqual({
        du: '2026-12-07',
        au: '2026-12-12',
        techniciens: [
          {
            id: 4,
            nom: 'Hoarau',
            prenom: 'Kévin',
            telephone: '0692000001',
            couleurPlanning: '#0F766E',
            indisponibilites: [],
            tournees: [],
          },
        ],
      });
    });
  });

  describe('tournée du jour (US24)', () => {
    it('cherche la tournée du jour à La Réunion du technicien connecté', async () => {
      const { service, depot } = creerService();

      const tournee = await service.consulterTourneeDuJour({ id: 9, role: 'TECHNICIEN' });

      expect(depot.trouverIdTechnicienDuCompte).toHaveBeenCalledWith(9);
      expect(depot.trouverTourneeDuJour).toHaveBeenCalledWith(4, '2026-12-07');
      expect(tournee).toBeNull();
    });

    it('US24 : renvoie la tournée du jour mise en forme quand le technicien en a une', async () => {
      const { service, depot } = creerService();
      depot.trouverTourneeDuJour.mockResolvedValue(TOURNEE_VIDE);

      const tournee = await service.consulterTourneeDuJour({ id: 9, role: 'TECHNICIEN' });

      expect(tournee).toEqual({
        id: ID_TOURNEE,
        dateTournee: '2026-12-08',
        technicien: {
          id: 4,
          nom: 'Hoarau',
          prenom: 'Kévin',
          telephone: '0692000001',
          couleurPlanning: '#0F766E',
        },
        interventions: [],
      });
    });

    it('répond 404 pour un compte sans fiche technicien', async () => {
      const { service, depot } = creerService();
      depot.trouverIdTechnicienDuCompte.mockResolvedValue(null);

      await expect(service.consulterTourneeDuJour({ id: 9, role: 'TECHNICIEN' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  it('donne la semaine en cours à La Réunion, du lundi au samedi', () => {
    const { service } = creerService();

    expect(service.semaineEnCours()).toEqual({ du: '2026-12-07', au: '2026-12-12' });
  });

  describe('insertion d’une urgence (US25)', () => {
    /** Mardi 8 décembre 2026, heure de La Réunion. */
    const mardi = (heure: string) => new Date(`2026-12-08T${heure}:00+04:00`);
    const etape = (id: number, ordreTournee: number, heure: string, statut = 'PLANIFIEE') => ({
      id,
      statut,
      ordreTournee,
      debutPrevu: mardi(heure),
      dureeEstimeeMin: 60,
    });
    // L'urgence n° 30 (60 min) va au rang 2, à 10:00 : la n° 12 (10:00) et la n° 13 (11:00) suivent.
    const INSERTION = { interventionId: 30, ordreTournee: 2, debutPrevu: mardi('10:00') };

    function serviceAvecTroisEtapes() {
      const contexte = creerService();
      vi.mocked(contexte.operations.listerEtapes).mockResolvedValue([
        etape(11, 1, '08:00'),
        etape(12, 2, '10:00'),
        etape(13, 3, '11:00'),
      ] as never);
      return contexte;
    }

    it('US25 : décale en cascade les étapes suivantes, enregistre puis journalise l’urgence', async () => {
      const { service, operations, journal } = serviceAvecTroisEtapes();

      const reponse = await service.insererUrgence(ID_TOURNEE, INSERTION, false, GESTIONNAIRE);

      expect(operations.decalerRangs).toHaveBeenCalledWith(ID_TOURNEE, 2, 1);
      expect(vi.mocked(operations.deplacer).mock.calls).toEqual([
        [12, mardi('11:00')],
        [13, mardi('12:00')],
      ]);
      expect(operations.planifier).toHaveBeenCalledWith(30, {
        idTournee: ID_TOURNEE,
        debutPrevu: mardi('10:00'),
        ordreTournee: 2,
      });
      expect(reponse).toMatchObject({
        simulation: false,
        decalees: [
          { interventionId: 12, ancienDebut: mardi('10:00'), nouveauDebut: mardi('11:00') },
          { interventionId: 13, ancienDebut: mardi('11:00'), nouveauDebut: mardi('12:00') },
        ],
        apresFermeture: [],
      });
      expect(journal.enregistrer).toHaveBeenCalledExactlyOnceWith({
        type: 'STATUT_MODIFIE',
        interventionId: 30,
        ancienStatut: 'A_PLANIFIER',
        nouveauStatut: 'PLANIFIEE',
        auteur: GESTIONNAIRE,
      });
    });

    it('US25 : en simulation, annule la transaction et ne journalise rien', async () => {
      const { service, depot, journal } = serviceAvecTroisEtapes();

      const reponse = await service.insererUrgence(ID_TOURNEE, INSERTION, true, GESTIONNAIRE);

      // Le travail lève pour que Prisma annule la transaction : le dépôt ne la valide jamais.
      await expect(depot.modifierTournee.mock.results[0].value).rejects.toThrow(
        'Simulation terminée',
      );
      expect(reponse.simulation).toBe(true);
      expect(reponse.decalees.map(({ interventionId }) => interventionId)).toEqual([12, 13]);
      expect(journal.enregistrer).not.toHaveBeenCalled();
    });

    it('US25 : signale les étapes décalées qui finiraient après 19 h', async () => {
      const { service, operations } = creerService();
      vi.mocked(operations.listerEtapes).mockResolvedValue([etape(12, 1, '17:30')] as never);

      const reponse = await service.insererUrgence(
        ID_TOURNEE,
        // L'urgence occupe 17:30–18:30 : la n° 12 passe à 18:30–19:30.
        { interventionId: 30, ordreTournee: 1, debutPrevu: mardi('17:30') },
        true,
        GESTIONNAIRE,
      );

      expect(reponse.apresFermeture).toEqual([12]);
    });

    it('RG15 : refuse d’insérer avant une étape en cours, sans rien écrire', async () => {
      const { service, operations } = creerService();
      vi.mocked(operations.listerEtapes).mockResolvedValue([
        etape(11, 1, '08:00', 'EN_COURS'),
      ] as never);

      await expect(
        service.insererUrgence(
          ID_TOURNEE,
          { interventionId: 30, ordreTournee: 1, debutPrevu: mardi('10:00') },
          false,
          GESTIONNAIRE,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(operations.planifier).not.toHaveBeenCalled();
    });

    it('RG09 : répond 409 si l’urgence chevauche une étape d’avant, mais pas une suivante', async () => {
      const { service, operations } = serviceAvecTroisEtapes();
      vi.mocked(operations.listerInterventionsDuTechnicien).mockResolvedValue([
        { id: 12, debut: mardi('10:00'), fin: mardi('11:00') },
      ]);

      await expect(
        service.insererUrgence(ID_TOURNEE, INSERTION, true, GESTIONNAIRE),
      ).resolves.toMatchObject({ simulation: true });

      vi.mocked(operations.listerInterventionsDuTechnicien).mockResolvedValue([
        { id: 11, debut: mardi('09:30'), fin: mardi('10:30') },
      ]);
      await expect(
        service.insererUrgence(ID_TOURNEE, INSERTION, true, GESTIONNAIRE),
      ).rejects.toThrow(ConflictException);
    });

    it('RG10 : répond 409 si une étape décalée tombe sur une indisponibilité, sans rien déplacer', async () => {
      const { service, operations, journal } = serviceAvecTroisEtapes();
      vi.mocked(operations.listerIndisponibilites).mockImplementation(
        async (_technicien, creneau) =>
          creneau.debut >= mardi('11:00')
            ? [{ debut: mardi('11:00'), fin: mardi('19:00'), motif: 'Formation' }]
            : [],
      );

      await expect(
        service.insererUrgence(ID_TOURNEE, INSERTION, false, GESTIONNAIRE),
      ).rejects.toThrow(ConflictException);
      expect(operations.deplacer).not.toHaveBeenCalled();
      expect(journal.enregistrer).not.toHaveBeenCalled();
    });

    it('US25 : répond 404 pour une tournée inexistante', async () => {
      const { service, operations } = creerService();
      vi.mocked(operations.verrouillerTechnicienDeLaTournee).mockResolvedValue(null);

      await expect(service.insererUrgence(99, INSERTION, true, GESTIONNAIRE)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
