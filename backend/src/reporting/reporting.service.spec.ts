import { BadRequestException } from '@nestjs/common';
import type { Horloge } from '../commun/horloge.js';
import type { InterventionDetaillee } from '../interventions/intervention-detaillee.js';
import type { ReportingRepository } from './reporting.repository.js';
import { moisDuJour, ReportingService, seuilsDAlerte } from './reporting.service.js';

// Lundi 30 novembre 2026, 10 h à La Réunion.
const MAINTENANT = new Date('2026-11-30T10:00:00+04:00');

function creerService(maintenant = MAINTENANT): {
  service: ReportingService;
  depot: ReportingRepository;
} {
  const depot = {
    compterInterventionsParTechnicienEtStatut: vi.fn().mockResolvedValue([]),
    compterInterventionsHorsTournee: vi.fn().mockResolvedValue({ aPlanifier: 0, annulees: 0 }),
    detaillerTournee: vi.fn().mockResolvedValue(null),
    calculerTempsMoyenDeTraitement: vi.fn().mockResolvedValue({ parType: [], ensemble: {} }),
    listerAlertes: vi
      .fn()
      .mockResolvedValue({ urgencesNonPlanifiees: [], enAttente: [], enRetard: [] }),
  } as unknown as ReportingRepository;
  const horloge = { maintenant: () => maintenant } as Horloge;
  return { service: new ReportingService(depot, horloge), depot };
}

/** Intervention lue en base, réduite aux champs que la mise en forme lit. */
function interventionLue(
  id: number,
  champs: Partial<InterventionDetaillee> = {},
): InterventionDetaillee {
  return {
    id,
    description: 'Fuite',
    urgence: 'URGENTE',
    statut: 'A_PLANIFIER',
    dureeEstimeeMin: 60,
    debutPrevu: null,
    finPrevue: null,
    ordreTournee: null,
    compteRendu: null,
    motifAnnulation: null,
    demarreeLe: null,
    termineeLe: null,
    annuleeLe: null,
    creeLe: new Date('2026-11-30T01:00:00Z'),
    majLe: new Date('2026-11-30T01:00:00Z'),
    idAdresse: 1,
    idTypeIntervention: 1,
    idCreateur: 1,
    idTournee: null,
    typeIntervention: { id: 1, libelle: 'Fuite' },
    adresse: {
      id: 1,
      rue: '12 rue des Lilas',
      complement: null,
      codePostal: '97400',
      ville: 'Saint-Denis',
      infosAcces: null,
      client: {
        id: 1,
        typeClient: 'PARTICULIER',
        nomClient: 'Grondin',
        prenomClient: 'Hélène',
        raisonSociale: null,
        telephone: '0262000001',
      },
    },
    createur: { id: 1, nom: 'Payet', prenom: 'Céline' },
    tournee: null,
    signature: null,
    ...champs,
  } as InterventionDetaillee;
}

describe('ReportingService', () => {
  describe('activité (US26)', () => {
    it('US26 : renvoie la période, les compteurs par technicien et ceux hors tournée', async () => {
      const { service, depot } = creerService();
      const ligne = {
        idTechnicien: 2,
        nom: 'Benali',
        prenom: 'Karim',
        total: 3,
        planifiees: 1,
        enCours: 1,
        terminees: 1,
      };
      vi.mocked(depot.compterInterventionsParTechnicienEtStatut).mockResolvedValue([ligne]);
      vi.mocked(depot.compterInterventionsHorsTournee).mockResolvedValue({
        aPlanifier: 4,
        annulees: 2,
      });

      const activite = await service.consulterActivite({ du: '2026-11-01', au: '2026-11-30' });

      expect(activite).toEqual({
        du: '2026-11-01',
        au: '2026-11-30',
        techniciens: [ligne],
        horsTournee: { aPlanifier: 4, annulees: 2 },
      });
      expect(depot.compterInterventionsHorsTournee).toHaveBeenCalledWith({
        du: '2026-11-01',
        au: '2026-11-30',
      });
    });

    it('US26 : refuse une période dont le début suit la fin, sans interroger la base', async () => {
      const { service, depot } = creerService();

      const appel = service.consulterActivite({ du: '2026-11-30', au: '2026-11-01' });

      await expect(appel).rejects.toThrow(/Période invalide/);
      expect(depot.compterInterventionsParTechnicienEtStatut).not.toHaveBeenCalled();
      expect(depot.compterInterventionsHorsTournee).not.toHaveBeenCalled();
    });
  });

  describe('temps de traitement (US27)', () => {
    it("US27 : accepte une période d'un seul jour et la recopie dans la réponse", async () => {
      const { service, depot } = creerService();

      const temps = await service.consulterTempsDeTraitement({
        du: '2026-11-24',
        au: '2026-11-24',
      });

      expect(depot.calculerTempsMoyenDeTraitement).toHaveBeenCalledTimes(1);
      expect(temps).toMatchObject({ du: '2026-11-24', au: '2026-11-24', parType: [] });
    });
  });

  describe('tournée détaillée', () => {
    it.each([
      ['vide', ''],
      ['au format français', '24/11/2026'],
      ['inexistante (30 février)', '2026-02-30'],
      ['suivie de SQL', "2026-11-24'; DROP TABLE intervention; --"],
      ['précédée de SQL', "' OR '1'='1"],
    ])('refuse une date %s sans interroger la base', async (_cas, date) => {
      const { service, depot } = creerService();

      const appel = service.detaillerTournee(1, date);

      await expect(appel).rejects.toThrow(BadRequestException);
      expect(depot.detaillerTournee).not.toHaveBeenCalled();
    });

    it.each([
      ['nul', 0],
      ['négatif', -1],
      ['décimal', 1.5],
      ['hors des entiers PostgreSQL', 2_147_483_648],
      ['NaN', Number.NaN],
    ])('refuse un identifiant de technicien %s', async (_cas, identifiant) => {
      const { service, depot } = creerService();

      const appel = service.detaillerTournee(identifiant, '2026-11-24');

      await expect(appel).rejects.toThrow(/Identifiant invalide/);
      expect(depot.detaillerTournee).not.toHaveBeenCalled();
    });
  });

  describe('alertes (US28)', () => {
    it('RG19 RG20 US28 : interroge la base avec les seuils de 4 h, 48 h et 15 minutes', async () => {
      const { service, depot } = creerService();

      await service.consulterAlertes();

      expect(depot.listerAlertes).toHaveBeenCalledWith({
        urgenceCreeeAvant: new Date('2026-11-30T06:00:00+04:00'),
        demandeCreeeAvant: new Date('2026-11-28T10:00:00+04:00'),
        debutPrevuAvant: new Date('2026-11-30T09:45:00+04:00'),
      });
    });

    it('US28 : met chaque intervention en forme selon le contrat, dans l’ordre reçu', async () => {
      const { service, depot } = creerService();
      const enRetard = interventionLue(7, {
        statut: 'PLANIFIEE',
        urgence: 'NORMALE',
        debutPrevu: new Date('2026-11-30T08:00:00+04:00'),
      });
      vi.mocked(depot.listerAlertes).mockResolvedValue({
        urgencesNonPlanifiees: [interventionLue(3), interventionLue(5)],
        enAttente: [],
        enRetard: [enRetard],
      });

      const alertes = await service.consulterAlertes();

      expect(alertes.urgencesNonPlanifiees.map(({ id }) => id)).toEqual([3, 5]);
      expect(alertes.urgencesNonPlanifiees[0]).toMatchObject({
        client: { nomAffiche: 'Hélène Grondin' },
        type: { libelle: 'Fuite' },
      });
      expect(alertes.enAttente).toEqual([]);
      // Le drapeau enRetard de l'objet Intervention suit la même règle que la liste (RG20).
      expect(alertes.enRetard).toEqual([expect.objectContaining({ id: 7, enRetard: true })]);
    });
  });

  describe('période par défaut', () => {
    it('prend le mois en cours à La Réunion, même quand il est encore la veille en UTC', () => {
      // 1er décembre à 2 h à La Réunion = 30 novembre à 22 h UTC.
      const { service } = creerService(new Date('2026-11-30T22:00:00Z'));

      expect(service.moisEnCours()).toEqual({ du: '2026-12-01', au: '2026-12-31' });
    });

    it.each([
      ['février d’une année commune', '2026-02-14', '2026-02-28'],
      ['février d’une année bissextile', '2028-02-03', '2028-02-29'],
      ['un mois de 30 jours', '2026-11-30', '2026-11-30'],
      ['décembre', '2026-12-01', '2026-12-31'],
    ])('trouve le dernier jour du mois pour %s', (_cas, jour, dernierJour) => {
      expect(moisDuJour(jour)).toEqual({ du: `${jour.slice(0, 7)}-01`, au: dernierJour });
    });
  });

  it('RG20 : le seuil de retard est 15 minutes avant maintenant, au milliseconde près', () => {
    expect(seuilsDAlerte(MAINTENANT).debutPrevuAvant.getTime()).toBe(
      MAINTENANT.getTime() - 15 * 60_000,
    );
  });
});
