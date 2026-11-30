import { BadRequestException } from '@nestjs/common';
import { lireDemandeAAnalyser } from './assistant.validation.js';

function erreursDe(corps: unknown): string[] {
  try {
    lireDemandeAAnalyser(corps);
  } catch (erreur) {
    if (erreur instanceof BadRequestException) {
      return (erreur.getResponse() as { message: string[] }).message;
    }
    throw erreur;
  }
  throw new Error('La lecture aurait dû être refusée.');
}

describe('validation de POST /assistant/analyse-demande (US30)', () => {
  it('US30 : lit le texte sans espaces autour, sans clientId', () => {
    expect(lireDemandeAAnalyser({ texte: '  Fuite sous l’évier  ' })).toEqual({
      texte: 'Fuite sous l’évier',
    });
  });

  it('US30 : lit le clientId facultatif', () => {
    expect(lireDemandeAAnalyser({ texte: 'Fuite', clientId: 12 })).toEqual({
      texte: 'Fuite',
      clientId: 12,
    });
  });

  it('US30 : accepte 2 000 caractères et refuse 2 001', () => {
    expect(lireDemandeAAnalyser({ texte: 'a'.repeat(2000) }).texte).toHaveLength(2000);
    expect(erreursDe({ texte: 'a'.repeat(2001) })).toEqual([
      'texte ne doit pas dépasser 2000 caractères',
    ]);
  });

  it.each([
    ['absent', {}, 'texte est obligatoire'],
    ['vide', { texte: '   ' }, 'texte ne peut pas être vide'],
    ['qui n’est pas un texte', { texte: 12 }, 'texte doit être un texte'],
    ['avec un caractère NUL', { texte: 'fuite\u0000' }, 'texte contient un caractère non autorisé'],
  ])('US30 : refuse un texte %s', (_cas, corps, message) => {
    expect(erreursDe(corps)).toEqual([message]);
  });

  it.each([0, -1, '12', 1.5, null])('US30 : refuse le clientId %s', (clientId) => {
    expect(erreursDe({ texte: 'Fuite', clientId })).toEqual([
      'clientId doit être un entier positif',
    ]);
  });

  it('US30 : refuse un champ inconnu, par exemple une suggestion imposée', () => {
    expect(erreursDe({ texte: 'Fuite', urgence: 'URGENTE' })).toEqual([
      'Le champ urgence n’est pas autorisé',
    ]);
  });

  it.each([null, 'Fuite', ['Fuite']])(
    'US30 : refuse un corps qui n’est pas un objet (%s)',
    (corps) => {
      expect(erreursDe(corps)).toEqual(['Le corps de la requête doit être un objet JSON']);
    },
  );
});
