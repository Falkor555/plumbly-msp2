import { fabriquerInterventionDetaillee } from '../../test/support/intervention-detaillee.js';
import { versInterventionApi } from '../interventions/interventions.presentation.js';
import type { TechnicienDuPlanning, TourneeDetaillee } from './tournees.repository.js';
import { versPlanningApi, versTourneeApi } from './tournees.presentation.js';

// Mardi 8 décembre 2026, 8 h à La Réunion.
const MAINTENANT = new Date('2026-12-08T04:00:00Z');
const CREE_LE = new Date('2026-12-01T06:00:00Z');

const TECHNICIEN = {
  id: 4,
  telephone: '0692000001',
  couleurPlanning: '#0F766E',
  archive: false,
  archiveLe: null,
  idUtilisateur: 9,
  utilisateur: { nom: 'Hoarau', prenom: 'Kévin' },
};

const RESUME_DU_TECHNICIEN = {
  id: 4,
  nom: 'Hoarau',
  prenom: 'Kévin',
  telephone: '0692000001',
  couleurPlanning: '#0F766E',
};

describe('mise en forme des tournées (contrat 6.7)', () => {
  it('US21 : renvoie la tournée, son technicien résumé et ses interventions mises en forme', () => {
    const intervention = fabriquerInterventionDetaillee();
    const tournee: TourneeDetaillee = {
      id: 1,
      dateTournee: new Date('2026-12-08T00:00:00Z'),
      creeLe: CREE_LE,
      idTechnicien: 4,
      idCreateur: 3,
      technicien: TECHNICIEN,
      interventions: [intervention],
    };

    expect(versTourneeApi(tournee, MAINTENANT)).toEqual({
      id: 1,
      dateTournee: '2026-12-08',
      technicien: RESUME_DU_TECHNICIEN,
      interventions: [versInterventionApi(intervention, MAINTENANT)],
    });
  });

  it('US23 : ne laisse sortir du planning ni l’identifiant du compte, ni l’archivage, ni le créateur', () => {
    const intervention = fabriquerInterventionDetaillee();
    const technicien: TechnicienDuPlanning = {
      ...TECHNICIEN,
      indisponibilites: [
        {
          id: 7,
          debut: new Date('2026-12-09T03:00:00Z'),
          fin: new Date('2026-12-09T15:00:00Z'),
          motif: 'Formation',
          idTechnicien: 4,
        },
      ],
      tournees: [
        {
          id: 1,
          dateTournee: new Date('2026-12-08T00:00:00Z'),
          creeLe: CREE_LE,
          idTechnicien: 4,
          idCreateur: 3,
          interventions: [intervention],
        },
      ],
    };

    const planning = versPlanningApi(
      { du: '2026-12-07', au: '2026-12-12' },
      [technicien],
      MAINTENANT,
    );

    expect(planning).toEqual({
      du: '2026-12-07',
      au: '2026-12-12',
      techniciens: [
        {
          ...RESUME_DU_TECHNICIEN,
          indisponibilites: [
            {
              id: 7,
              debut: new Date('2026-12-09T03:00:00Z'),
              fin: new Date('2026-12-09T15:00:00Z'),
              motif: 'Formation',
            },
          ],
          tournees: [
            {
              id: 1,
              dateTournee: '2026-12-08',
              interventions: [versInterventionApi(intervention, MAINTENANT)],
            },
          ],
        },
      ],
    });
  });

  it('US23 : garde dans le planning un technicien sans tournée ni indisponibilité (créneaux libres)', () => {
    const technicien: TechnicienDuPlanning = { ...TECHNICIEN, indisponibilites: [], tournees: [] };

    const planning = versPlanningApi(
      { du: '2026-12-07', au: '2026-12-12' },
      [technicien],
      MAINTENANT,
    );

    expect(planning.techniciens).toEqual([
      { ...RESUME_DU_TECHNICIEN, indisponibilites: [], tournees: [] },
    ]);
  });
});
