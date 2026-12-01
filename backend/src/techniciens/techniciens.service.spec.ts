import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { Horloge } from '../commun/horloge.js';
import type {
  CompteARattacher,
  OperationsSurTechnicien,
  TechnicienAvecCompte,
  TechniciensRepository,
} from './techniciens.repository.js';
import { TechniciensService } from './techniciens.service.js';

// Mardi 8 décembre 2026, 1 h 30 à La Réunion, soit encore lundi 7 décembre en UTC : le jour
// métier est le 8.
const MAINTENANT = new Date('2026-12-08T01:30:00+04:00');

const TECHNICIEN: TechnicienAvecCompte = {
  id: 2,
  idUtilisateur: 7,
  telephone: '0692123456',
  couleurPlanning: '#1E88E5',
  archive: false,
  archiveLe: null,
  utilisateur: {
    nom: 'Benali',
    prenom: 'Karim',
    email: 'karim.benali@plomberie-durand.fr',
    actif: true,
  },
  competences: [{ competence: { id: 3, libelle: 'Débouchage' } }],
};

const INDISPONIBILITE = {
  id: 4,
  debut: new Date('2026-12-09T04:00:00Z'),
  fin: new Date('2026-12-10T15:00:00Z'),
  motif: 'Congés',
};

const COMPTE: CompteARattacher = { id: 7, role: 'TECHNICIEN', actif: true, aDejaUneFiche: false };

function creerService(
  verrouille: { id: number; archive: boolean } | null = { id: 2, archive: false },
) {
  const operations: OperationsSurTechnicien = {
    verrouillerTechnicien: vi.fn().mockResolvedValue(verrouille),
    compterInterventionsAVenir: vi.fn().mockResolvedValue(0),
    modifierTechnicien: vi.fn().mockResolvedValue(undefined),
    archiverTechnicien: vi.fn().mockResolvedValue(undefined),
    listerInterventionsQuiRecouvrent: vi.fn().mockResolvedValue([]),
    listerIndisponibilitesQuiRecouvrent: vi.fn().mockResolvedValue([]),
    creerIndisponibilite: vi.fn().mockResolvedValue(INDISPONIBILITE),
    trouverIndisponibilite: vi
      .fn()
      .mockResolvedValue({ id: 4, idTechnicien: 2, fin: new Date('2026-12-10T15:00:00Z') }),
    supprimerIndisponibilite: vi.fn().mockResolvedValue(undefined),
    remplacerCompetences: vi.fn().mockResolvedValue(undefined),
  };
  const depot = {
    rechercher: vi.fn().mockResolvedValue({ techniciens: [TECHNICIEN], total: 1 }),
    trouver: vi.fn().mockResolvedValue(TECHNICIEN),
    trouverCompte: vi.fn().mockResolvedValue(COMPTE),
    couleursEnService: vi.fn().mockResolvedValue(['#0F766E']),
    creer: vi.fn().mockResolvedValue(TECHNICIEN),
    existe: vi.fn().mockResolvedValue(true),
    listerIndisponibilites: vi.fn().mockResolvedValue([]),
    competencesInconnues: vi.fn().mockResolvedValue([]),
    modifierTechnicien: vi.fn((travail: (ops: OperationsSurTechnicien) => Promise<unknown>) =>
      travail(operations),
    ),
  };
  const horloge = { maintenant: () => MAINTENANT } as Horloge;
  const service = new TechniciensService(depot as unknown as TechniciensRepository, horloge);
  return { service, depot, operations };
}

describe('TechniciensService', () => {
  it('met en forme la fiche avec les données du compte, sans le hash du mot de passe', async () => {
    const { service } = creerService();

    const page = await service.lister({ page: 1, limit: 20, archives: false, tri: 'nom' });

    expect(page.data[0]).toEqual({
      id: 2,
      utilisateurId: 7,
      nom: 'Benali',
      prenom: 'Karim',
      email: 'karim.benali@plomberie-durand.fr',
      compteActif: true,
      telephone: '0692123456',
      couleurPlanning: '#1E88E5',
      archive: false,
      archiveLe: null,
      competences: [{ id: 3, libelle: 'Débouchage' }],
    });
  });

  it('répond 404 pour un technicien inexistant', async () => {
    const { service, depot } = creerService();
    depot.trouver.mockResolvedValue(null);

    await expect(service.consulter(99)).rejects.toThrow(NotFoundException);
  });

  describe('création', () => {
    it('prend une couleur libre de la palette quand aucune n’est fournie', async () => {
      const { service, depot } = creerService();

      await service.creer({ utilisateurId: 7, telephone: '0692123456' });

      expect(depot.creer).toHaveBeenCalledExactlyOnceWith({
        idUtilisateur: 7,
        telephone: '0692123456',
        couleurPlanning: '#1E88E5',
      });
    });

    it('garde la couleur choisie, sans lire celles des autres', async () => {
      const { service, depot } = creerService();

      await service.creer({
        utilisateurId: 7,
        telephone: '0692123456',
        couleurPlanning: '#123456',
      });

      expect(depot.couleursEnService).not.toHaveBeenCalled();
      expect(depot.creer).toHaveBeenCalledWith(
        expect.objectContaining({ couleurPlanning: '#123456' }),
      );
    });

    it.each([
      ['inexistant', null, 'Le compte utilisateur indiqué n’existe pas.'],
      ['désactivé', { ...COMPTE, actif: false }, 'Ce compte utilisateur est désactivé'],
      ['gestionnaire', { ...COMPTE, role: 'GESTIONNAIRE' }, 'Ce compte a le rôle GESTIONNAIRE'],
    ])('refuse 400 un compte %s, sans rien créer', async (_cas, compte, message) => {
      const { service, depot } = creerService();
      depot.trouverCompte.mockResolvedValue(compte);

      const creation = service.creer({ utilisateurId: 7, telephone: '0692123456' });

      await expect(creation).rejects.toThrow(BadRequestException);
      await expect(creation).rejects.toThrow(message);
      expect(depot.creer).not.toHaveBeenCalled();
    });

    it('refuse 409 une deuxième fiche pour le même compte (D02)', async () => {
      const { service, depot } = creerService();
      depot.trouverCompte.mockResolvedValue({ ...COMPTE, aDejaUneFiche: true });

      await expect(service.creer({ utilisateurId: 7, telephone: '0692123456' })).rejects.toThrow(
        ConflictException,
      );
      expect(depot.creer).not.toHaveBeenCalled();
    });

    it('refuse 409 quand la base tranche une création simultanée', async () => {
      const { service, depot } = creerService();
      depot.creer.mockResolvedValue(null);

      await expect(service.creer({ utilisateurId: 7, telephone: '0692123456' })).rejects.toThrow(
        'Ce compte a déjà une fiche technicien.',
      );
    });
  });

  describe('modification', () => {
    it('enregistre les champs envoyés', async () => {
      const { service, operations } = creerService();

      await service.modifier(2, { couleurPlanning: '#C62828' });

      expect(operations.modifierTechnicien).toHaveBeenCalledExactlyOnceWith(2, {
        couleurPlanning: '#C62828',
      });
    });

    it('refuse de modifier un technicien archivé', async () => {
      const { service, operations } = creerService({ id: 2, archive: true });

      await expect(service.modifier(2, { telephone: '0692000001' })).rejects.toThrow(
        BadRequestException,
      );
      expect(operations.modifierTechnicien).not.toHaveBeenCalled();
    });
  });

  describe('archivage', () => {
    it('cherche les interventions à partir du jour de La Réunion, pas du jour UTC, puis archive', async () => {
      const { service, operations } = creerService();

      await service.archiver(2);

      expect(operations.compterInterventionsAVenir).toHaveBeenCalledExactlyOnceWith(
        2,
        '2026-12-08',
      );
      expect(operations.archiverTechnicien).toHaveBeenCalledExactlyOnceWith(2, MAINTENANT);
    });

    it('refuse 409 tant que des interventions sont en cours ou à venir', async () => {
      const { service, operations } = creerService();
      vi.mocked(operations.compterInterventionsAVenir).mockResolvedValue(3);

      const archivage = service.archiver(2);

      await expect(archivage).rejects.toThrow(ConflictException);
      await expect(archivage).rejects.toThrow('(3 actuellement)');
      expect(operations.archiverTechnicien).not.toHaveBeenCalled();
    });

    it('refuse d’archiver deux fois, et répond 404 pour un technicien inexistant', async () => {
      await expect(creerService({ id: 2, archive: true }).service.archiver(2)).rejects.toThrow(
        'Ce technicien est déjà archivé.',
      );
      await expect(creerService(null).service.archiver(99)).rejects.toThrow(NotFoundException);
    });
  });

  describe('indisponibilités (US12)', () => {
    const NOUVELLE = {
      debut: new Date('2026-12-09T04:00:00Z'),
      fin: new Date('2026-12-10T15:00:00Z'),
      motif: 'Congés',
    };

    it('liste par défaut les indisponibilités qui ne sont pas terminées', async () => {
      const { service, depot } = creerService();

      await service.listerIndisponibilites(2, {});

      expect(depot.listerIndisponibilites).toHaveBeenCalledExactlyOnceWith(2, {
        finApres: MAINTENANT,
        debutAvant: undefined,
      });
    });

    it('traduit du et au en journées entières de La Réunion', async () => {
      const { service, depot } = creerService();

      await service.listerIndisponibilites(2, { du: '2026-12-01', au: '2026-12-31' });

      expect(depot.listerIndisponibilites).toHaveBeenCalledExactlyOnceWith(2, {
        finApres: new Date('2026-11-30T20:00:00Z'),
        debutAvant: new Date('2026-12-31T20:00:00Z'),
      });
    });

    it('n’applique pas la borne « maintenant » quand seul au est fourni', async () => {
      const { service, depot } = creerService();

      await service.listerIndisponibilites(2, { au: '2026-12-31' });

      expect(depot.listerIndisponibilites).toHaveBeenCalledWith(2, {
        finApres: undefined,
        debutAvant: new Date('2026-12-31T20:00:00Z'),
      });
    });

    it('répond 404 pour la liste d’un technicien inexistant', async () => {
      const { service, depot } = creerService();
      depot.existe.mockResolvedValue(false);

      await expect(service.listerIndisponibilites(99, {})).rejects.toThrow(NotFoundException);
    });

    it('verrouille le technicien avant de vérifier les recouvrements, puis crée', async () => {
      const { service, operations } = creerService();

      const indisponibilite = await service.ajouterIndisponibilite(2, NOUVELLE);

      const verrou = vi.mocked(operations.verrouillerTechnicien).mock.invocationCallOrder[0];
      const lecture = vi.mocked(operations.listerInterventionsQuiRecouvrent).mock
        .invocationCallOrder[0];
      expect(verrou).toBeLessThan(lecture);
      expect(operations.creerIndisponibilite).toHaveBeenCalledExactlyOnceWith(2, NOUVELLE);
      expect(indisponibilite).toEqual(INDISPONIBILITE);
    });

    it('refuse 409 une période qui recouvre une intervention planifiée, sans rien créer', async () => {
      const { service, operations } = creerService();
      vi.mocked(operations.listerInterventionsQuiRecouvrent).mockResolvedValue([
        { id: 12, debut: new Date('2026-12-09T04:00:00Z'), fin: new Date('2026-12-09T05:00:00Z') },
      ]);

      await expect(service.ajouterIndisponibilite(2, NOUVELLE)).rejects.toThrow('n° 12');
      expect(operations.creerIndisponibilite).not.toHaveBeenCalled();
    });

    it('refuse 409 une période qui recouvre une autre indisponibilité', async () => {
      const { service, operations } = creerService();
      vi.mocked(operations.listerIndisponibilitesQuiRecouvrent).mockResolvedValue([NOUVELLE]);

      await expect(service.ajouterIndisponibilite(2, NOUVELLE)).rejects.toThrow(ConflictException);
      expect(operations.creerIndisponibilite).not.toHaveBeenCalled();
    });

    it('refuse une indisponibilité pour un technicien archivé', async () => {
      const { service } = creerService({ id: 2, archive: true });

      await expect(service.ajouterIndisponibilite(2, NOUVELLE)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('supprime une indisponibilité à venir', async () => {
      const { service, operations } = creerService();

      await service.supprimerIndisponibilite(2, 4);

      expect(operations.supprimerIndisponibilite).toHaveBeenCalledExactlyOnceWith(4);
    });

    it('refuse 400 de supprimer une indisponibilité terminée, conservée pour l’historique', async () => {
      const { service, operations } = creerService();
      vi.mocked(operations.trouverIndisponibilite).mockResolvedValue({
        id: 4,
        idTechnicien: 2,
        fin: MAINTENANT,
      });

      await expect(service.supprimerIndisponibilite(2, 4)).rejects.toThrow(BadRequestException);
      expect(operations.supprimerIndisponibilite).not.toHaveBeenCalled();
    });

    it('répond 404 pour l’indisponibilité d’un autre technicien', async () => {
      const { service, operations } = creerService();
      vi.mocked(operations.trouverIndisponibilite).mockResolvedValue({
        id: 4,
        idTechnicien: 3,
        fin: new Date('2026-12-10T15:00:00Z'),
      });

      await expect(service.supprimerIndisponibilite(2, 4)).rejects.toThrow(
        'Indisponibilité introuvable pour ce technicien.',
      );
      expect(operations.supprimerIndisponibilite).not.toHaveBeenCalled();
    });
  });
});

describe('compétences des techniciens (US13)', () => {
  it('US13 : remplace les compétences sur la ligne verrouillée, puis renvoie la fiche', async () => {
    const { service, operations } = creerService();

    const fiche = await service.modifierCompetences(2, [3, 1]);

    expect(operations.verrouillerTechnicien).toHaveBeenCalledWith(2);
    expect(operations.remplacerCompetences).toHaveBeenCalledExactlyOnceWith(2, [3, 1]);
    expect(fiche.competences).toEqual([{ id: 3, libelle: 'Débouchage' }]);
  });

  it('US13 : refuse en 400 une compétence inconnue, sans rien écrire', async () => {
    const { service, depot, operations } = creerService();
    depot.competencesInconnues.mockResolvedValue([99]);

    await expect(service.modifierCompetences(2, [1, 99])).rejects.toThrow(
      new BadRequestException(['La compétence 99 n’existe pas.']),
    );
    expect(operations.remplacerCompetences).not.toHaveBeenCalled();
  });

  it('US13 : refuse en 400 de modifier un technicien archivé', async () => {
    const { service, operations } = creerService({ id: 2, archive: true });

    await expect(service.modifierCompetences(2, [1])).rejects.toThrow(BadRequestException);
    expect(operations.remplacerCompetences).not.toHaveBeenCalled();
  });

  it('US13 : répond 404 pour un technicien inexistant', async () => {
    const { service } = creerService(null);

    await expect(service.modifierCompetences(99, [])).rejects.toThrow(NotFoundException);
  });
});
