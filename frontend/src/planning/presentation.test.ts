import { describe, expect, it } from 'vitest';
import { couleurTechnicien, creneau, nombreDInterventions, nomComplet } from './presentation';

describe("nombre d'interventions", () => {
  it('reste au singulier pour zéro ou une intervention', () => {
    expect(nombreDInterventions(0)).toBe('0 intervention');
    expect(nombreDInterventions(1)).toBe('1 intervention');
  });

  it('passe au pluriel à partir de deux interventions', () => {
    expect(nombreDInterventions(2)).toBe('2 interventions');
  });
});

describe('créneau d’une intervention (US23)', () => {
  it('US23 : donne l’horaire à l’heure de La Réunion', () => {
    expect(
      creneau({ debutPrevu: '2026-12-08T04:30:00.000Z', finPrevue: '2026-12-08T05:30:00.000Z' }),
    ).toBe('08:30–09:30');
  });

  it('US23 : affiche « Horaire à définir » sans début ou sans fin prévus', () => {
    expect(creneau({ debutPrevu: null, finPrevue: null })).toBe('Horaire à définir');
    expect(creneau({ debutPrevu: '2026-12-08T04:30:00.000Z', finPrevue: null })).toBe(
      'Horaire à définir',
    );
  });
});

describe('couleur du technicien (US11)', () => {
  it('US11 : applique une couleur hexadécimale sur six chiffres, majuscules ou minuscules', () => {
    expect(couleurTechnicien('#1e88e5')).toBe('#1e88e5');
    expect(couleurTechnicien('#AF4C00')).toBe('#AF4C00');
  });

  it('US11 : reprend la sarcelle de la charte pour toute autre valeur, sans l’injecter dans le style', () => {
    for (const valeur of ['red', '#FFF', 'url(javascript:alert(1))', '']) {
      expect(couleurTechnicien(valeur)).toBe('#0F766E');
    }
  });
});

describe('nom complet', () => {
  it('US23 : met le prénom avant le nom', () => {
    expect(nomComplet({ prenom: 'Kévin', nom: 'Hoarau' })).toBe('Kévin Hoarau');
  });
});
