import { describe, expect, it } from 'vitest';
import type { StatutIntervention } from '../api/types';
import { deplacer, peutChangerDePlace, peutDeplacer, premierRangInsertion } from './ordreTournee';

function tournee(...statuts: StatutIntervention[]) {
  return statuts.map((statut, index) => ({ id: index + 1, statut }));
}

const ids = (liste: { id: number }[]) => liste.map(({ id }) => id);

describe('ordre d’une tournée', () => {
  it('RG15, RG16 : seule une intervention planifiée peut changer de place', () => {
    expect(peutChangerDePlace({ statut: 'PLANIFIEE' })).toBe(true);
    expect(peutChangerDePlace({ statut: 'EN_COURS' })).toBe(false);
    expect(peutChangerDePlace({ statut: 'TERMINEE' })).toBe(false);
    expect(peutChangerDePlace({ statut: 'ANNULEE' })).toBe(false);
  });

  it.each<[string, StatutIntervention[], number]>([
    ['au rang 1 d’une tournée vide', [], 1],
    ['au rang 1 si toutes sont planifiées', ['PLANIFIEE', 'PLANIFIEE'], 1],
    ['après la dernière en cours', ['PLANIFIEE', 'EN_COURS', 'PLANIFIEE'], 3],
    ['après la dernière terminée', ['TERMINEE', 'TERMINEE', 'PLANIFIEE'], 3],
    ['en dernier si la dernière est annulée', ['PLANIFIEE', 'ANNULEE'], 3],
  ])('RG15, RG16 : l’insertion est possible %s', (_cas, statuts, rang) => {
    expect(premierRangInsertion(tournee(...statuts))).toBe(rang);
  });

  it('US22 : monte une intervention d’un rang en échangeant sa place avec la précédente', () => {
    const liste = tournee('PLANIFIEE', 'PLANIFIEE', 'PLANIFIEE');

    expect(ids(deplacer(liste, 2, -1))).toEqual([1, 3, 2]);
  });

  it('US22 : descend une intervention d’un rang en échangeant sa place avec la suivante', () => {
    const liste = tournee('PLANIFIEE', 'PLANIFIEE', 'PLANIFIEE');

    expect(ids(deplacer(liste, 0, 1))).toEqual([2, 1, 3]);
  });

  it('US22 : ne monte pas la première ni ne descend la dernière', () => {
    const liste = tournee('PLANIFIEE', 'PLANIFIEE');

    expect(peutDeplacer(liste, 0, -1)).toBe(false);
    expect(peutDeplacer(liste, 1, 1)).toBe(false);
    expect(ids(deplacer(liste, 0, -1))).toEqual([1, 2]);
  });

  it('RG15 : ne déplace pas une intervention en cours', () => {
    const liste = tournee('PLANIFIEE', 'EN_COURS', 'PLANIFIEE');

    expect(peutDeplacer(liste, 1, -1)).toBe(false);
    expect(peutDeplacer(liste, 1, 1)).toBe(false);
  });

  it('RG16 : ne fait pas passer une planifiée avant une terminée, qui changerait de rang', () => {
    const liste = tournee('TERMINEE', 'PLANIFIEE', 'PLANIFIEE');

    expect(peutDeplacer(liste, 1, -1)).toBe(false);
    expect(ids(deplacer(liste, 1, -1))).toEqual([1, 2, 3]);
    expect(peutDeplacer(liste, 1, 1)).toBe(true);
  });

  it('renvoie une nouvelle liste sans modifier celle reçue', () => {
    const liste = tournee('PLANIFIEE', 'PLANIFIEE');

    const resultat = deplacer(liste, 0, 1);

    expect(resultat).not.toBe(liste);
    expect(ids(liste)).toEqual([1, 2]);
  });
});
