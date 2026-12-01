import { estTropVague, validerProposition } from './regles-assistant.js';

const TYPES = new Set([1, 3]);
const VALIDE = {
  typeInterventionId: 3,
  urgence: 'URGENTE',
  dureeEstimeeMin: 60,
  description: 'Fuite continue sous l’évier.',
};

describe('validation de la proposition du modèle (RG39, ADR 0012, point 5)', () => {
  it('RG39 : garde une proposition valide, description sans espaces autour', () => {
    const suggestion = validerProposition({ ...VALIDE, description: '  Fuite.  ' }, TYPES);

    expect(suggestion).toEqual({ ...VALIDE, description: 'Fuite.' });
  });

  it.each([
    ['inexistant', 99],
    ['en texte', '3'],
    ['absent', undefined],
  ])('RG39 : rejette la proposition entière si le type est %s', (_cas, typeInterventionId) => {
    expect(validerProposition({ ...VALIDE, typeInterventionId }, TYPES)).toBeNull();
  });

  it.each(['CRITIQUE', 'urgente', '', null])('RG39 : rejette l’urgence %s', (urgence) => {
    expect(validerProposition({ ...VALIDE, urgence }, TYPES)).toBeNull();
  });

  it.each([15, 480])('RG39 : accepte la durée limite de %i minutes', (dureeEstimeeMin) => {
    expect(validerProposition({ ...VALIDE, dureeEstimeeMin }, TYPES)).not.toBeNull();
  });

  it.each([14, 481, 0, -60, 45.5, '60', null])(
    'RG39 : rejette la durée %s, hors de 15 à 480 minutes ou non entière',
    (dureeEstimeeMin) => {
      expect(validerProposition({ ...VALIDE, dureeEstimeeMin }, TYPES)).toBeNull();
    },
  );

  it('RG39 : accepte une description de 1 000 caractères et rejette celle de 1 001', () => {
    expect(validerProposition({ ...VALIDE, description: 'a'.repeat(1000) }, TYPES)).not.toBeNull();
    expect(validerProposition({ ...VALIDE, description: 'a'.repeat(1001) }, TYPES)).toBeNull();
  });

  it.each([
    ['vide', '   '],
    ['qui n’est pas un texte', 42],
    ['avec un caractère NUL', 'Fuite\u0000'],
  ])('RG39 : rejette une description %s', (_cas, description) => {
    expect(validerProposition({ ...VALIDE, description }, TYPES)).toBeNull();
  });

  it('RG39 : ne recopie aucun champ en plus de ceux du formulaire', () => {
    const suggestion = validerProposition({ ...VALIDE, adresseId: 4, statut: 'TERMINEE' }, TYPES);

    expect(suggestion).toEqual(VALIDE);
  });
});

describe('texte trop vague pour une analyse (US30)', () => {
  it.each(['fuite', 'urgent svp', '06 92 12 34 56', '!!! ???'])(
    'US30 : « %s » est trop vague',
    (texte) => {
      expect(estTropVague(texte)).toBe(true);
    },
  );

  it.each(['fuite sous évier', 'Le chauffe-eau ne chauffe plus'])(
    'US30 : « %s » suffit pour une analyse',
    (texte) => {
      expect(estTropVague(texte)).toBe(false);
    },
  );
});
