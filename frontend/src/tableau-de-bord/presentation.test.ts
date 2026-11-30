import { describe, expect, it } from 'vitest';
import {
  erreurDePeriode,
  heures,
  minutes,
  phraseHorsTournee,
  totalDeLEquipe,
} from './presentation';

describe('présentation du tableau de bord', () => {
  it('US27 : écrit les heures avec une virgule décimale, et un tiret sans mesure', () => {
    expect(heures(24.8)).toBe('24,8 h');
    expect(heures(3)).toBe('3 h');
    expect(heures(null)).toBe('–');
    expect(minutes(45)).toBe('45 min');
    expect(minutes(null)).toBe('–');
  });

  it('US26 : accorde la phrase hors tournée avec chaque nombre', () => {
    expect(phraseHorsTournee({ aPlanifier: 0, annulees: 1 })).toBe(
      'Hors tournée sur la période : 0 intervention reçue et encore à planifier, 1 intervention annulée.',
    );
    expect(phraseHorsTournee({ aPlanifier: 2, annulees: 3 })).toBe(
      'Hors tournée sur la période : 2 interventions reçues et encore à planifier, 3 interventions annulées.',
    );
  });

  it('US26 : additionne chaque colonne pour la ligne de l’équipe, zéro sans technicien', () => {
    const ligne = {
      idTechnicien: 1,
      nom: 'A',
      prenom: 'B',
      total: 3,
      planifiees: 1,
      enCours: 1,
      terminees: 1,
    };

    expect(
      totalDeLEquipe([ligne, { ...ligne, idTechnicien: 2, total: 1, enCours: 0, terminees: 0 }]),
    ).toEqual({
      total: 4,
      planifiees: 2,
      enCours: 1,
      terminees: 1,
    });
    expect(totalDeLEquipe([])).toEqual({ total: 0, planifiees: 0, enCours: 0, terminees: 0 });
  });

  it.each([
    ['vide', { du: '', au: '2026-11-30' }, 'Indiquez le premier et le dernier jour de la période.'],
    ['inversée', { du: '2026-11-30', au: '2026-11-01' }, 'Le dernier jour doit suivre le premier.'],
    [
      'trop longue',
      { du: '2026-01-01', au: '2027-01-02' },
      'La période ne peut pas dépasser 366 jours.',
    ],
  ])('refuse une période %s', (_cas, periode, message) => {
    expect(erreurDePeriode(periode, 366)).toBe(message);
  });

  it('accepte un seul jour et 366 jours', () => {
    expect(erreurDePeriode({ du: '2026-11-30', au: '2026-11-30' }, 366)).toBeNull();
    expect(erreurDePeriode({ du: '2028-01-01', au: '2028-12-31' }, 366)).toBeNull();
  });
});
