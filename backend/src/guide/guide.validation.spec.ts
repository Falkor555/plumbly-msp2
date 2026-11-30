import { BadRequestException } from '@nestjs/common';
import { lireVersionVue } from './guide.validation.js';

const PAS_UN_ENTIER_POSITIF = ['version doit être un entier positif'];

function erreursDe(corps: unknown): string[] {
  try {
    lireVersionVue(corps);
  } catch (erreur) {
    if (erreur instanceof BadRequestException) {
      return (erreur.getResponse() as { message: string[] }).message;
    }
    throw erreur;
  }
  throw new Error('La lecture aurait dû être refusée.');
}

describe('validation de PUT /onboarding (RG37)', () => {
  it.each([1, 2, 1000])('RG37 : lit la version %i', (version) => {
    expect(lireVersionVue({ version })).toBe(version);
  });

  it.each([
    ['nulle (0)', 0],
    ['négative', -1],
    ['en texte', '1'],
    ['décimale', 1.5],
    ['null', null],
    ['booléenne', true],
    ['dans un tableau', [1]],
    ['plus grande qu’un integer de PostgreSQL', 2_147_483_648],
  ])('RG37 : refuse une version %s', (_cas, version) => {
    expect(erreursDe({ version })).toEqual(PAS_UN_ENTIER_POSITIF);
  });

  it('RG37 : refuse la version 1 001, au-delà du maximum', () => {
    expect(erreursDe({ version: 1001 })).toEqual(['version ne doit pas dépasser 1000']);
  });

  it('RG37 : exige la version', () => {
    expect(erreursDe({})).toEqual(PAS_UN_ENTIER_POSITIF);
  });

  it('RG37 : refuse un champ inconnu, par exemple l’identifiant d’un autre utilisateur', () => {
    expect(erreursDe({ version: 1, idUtilisateur: 2 })).toEqual([
      'Le champ idUtilisateur n’est pas autorisé',
    ]);
  });

  it.each([
    ['absent', undefined],
    ['null', null],
    ['un nombre', 1],
    ['un texte', '{"version":1}'],
    ['un tableau', [{ version: 1 }]],
  ])('RG37 : refuse un corps qui n’est pas un objet (%s)', (_cas, corps) => {
    expect(erreursDe(corps)).toEqual(['Le corps de la requête doit être un objet JSON']);
  });
});
