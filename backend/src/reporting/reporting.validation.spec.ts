import { BadRequestException } from '@nestjs/common';
import { lirePeriodeDuTableauDeBord } from './reporting.validation.js';

const NOVEMBRE = { du: '2026-11-01', au: '2026-11-30' };

function messageDe(appel: () => unknown): unknown {
  try {
    appel();
  } catch (erreur) {
    if (erreur instanceof BadRequestException) {
      return (erreur.getResponse() as { message: unknown }).message;
    }
    throw erreur;
  }
  throw new Error('Aucune erreur levée');
}

describe('lirePeriodeDuTableauDeBord', () => {
  it('US26 : sans paramètre, prend la période par défaut (le mois en cours)', () => {
    expect(lirePeriodeDuTableauDeBord({}, NOVEMBRE)).toEqual(NOVEMBRE);
  });

  it('US26 : renvoie la période demandée', () => {
    const periode = lirePeriodeDuTableauDeBord({ du: '2026-10-01', au: '2026-10-31' }, NOVEMBRE);

    expect(periode).toEqual({ du: '2026-10-01', au: '2026-10-31' });
  });

  it('accepte un seul jour et une période de 366 jours', () => {
    expect(lirePeriodeDuTableauDeBord({ du: '2026-11-24', au: '2026-11-24' }, NOVEMBRE)).toEqual({
      du: '2026-11-24',
      au: '2026-11-24',
    });
    expect(lirePeriodeDuTableauDeBord({ du: '2028-01-01', au: '2028-12-31' }, NOVEMBRE)).toEqual({
      du: '2028-01-01',
      au: '2028-12-31',
    });
  });

  it('refuse une période de 367 jours', () => {
    expect(
      messageDe(() => lirePeriodeDuTableauDeBord({ du: '2026-01-01', au: '2027-01-02' }, NOVEMBRE)),
    ).toEqual(['La période ne peut pas dépasser 366 jours']);
  });

  it.each([
    ['du seul', { du: '2026-11-01' }],
    ['au seul', { au: '2026-11-30' }],
  ])('refuse %s : les deux bornes vont ensemble', (_cas, requete) => {
    expect(messageDe(() => lirePeriodeDuTableauDeBord(requete, NOVEMBRE))).toEqual([
      'du et au vont ensemble : préciser les deux ou aucun',
    ]);
  });

  it('refuse un paramètre répété, reçu en tableau', () => {
    const requete = { du: ['2026-11-01', '2026-11-02'], au: '2026-11-30' };

    expect(messageDe(() => lirePeriodeDuTableauDeBord(requete, NOVEMBRE))).toEqual([
      'du et au doivent être des dates AAAA-MM-JJ',
    ]);
  });

  it.each([
    ['au format français', '01/11/2026'],
    ['inexistante', '2026-02-30'],
    ['piégée', "2026-11-01' OR '1'='1"],
  ])('refuse une date %s', (_cas, du) => {
    expect(() => lirePeriodeDuTableauDeBord({ du, au: '2026-11-30' }, NOVEMBRE)).toThrow(
      /Date invalide/,
    );
  });

  it('refuse au antérieur à du', () => {
    expect(() =>
      lirePeriodeDuTableauDeBord({ du: '2026-11-30', au: '2026-11-01' }, NOVEMBRE),
    ).toThrow(/Période invalide/);
  });

  it('TS-05 : refuse un paramètre inconnu en le nommant', () => {
    expect(messageDe(() => lirePeriodeDuTableauDeBord({ estAdmin: 'true' }, NOVEMBRE))).toEqual([
      'Le champ estAdmin n’est pas autorisé',
    ]);
  });
});
