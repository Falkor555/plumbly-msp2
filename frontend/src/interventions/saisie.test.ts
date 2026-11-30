import { describe, expect, it } from 'vitest';
import { fabriquerIntervention } from '../simulation/donneesDemonstration';
import {
  avecSuggestion,
  avecType,
  depuisIntervention,
  erreursDeLaSaisie,
  erreursDuMotif,
  SAISIE_VIDE,
  versModification,
  versNouvelleIntervention,
} from './saisie';

const DEBOUCHAGE = { id: 3, libelle: 'Débouchage', dureeDefautMin: 45 };

describe('saisie d’une intervention (US14)', () => {
  it('US14 : choisir un type préremplit la durée avec sa durée par défaut', () => {
    expect(avecType({ ...SAISIE_VIDE, dureeEstimeeMin: '90' }, DEBOUCHAGE)).toMatchObject({
      typeInterventionId: '3',
      dureeEstimeeMin: '45',
    });
  });

  it('US14 : retirer le type vide le champ et garde la durée déjà saisie', () => {
    const saisie = avecType({ ...SAISIE_VIDE, dureeEstimeeMin: '90' }, DEBOUCHAGE);

    expect(avecType(saisie, undefined)).toMatchObject({
      typeInterventionId: '',
      dureeEstimeeMin: '45',
    });
  });

  it('US14 : refuse une durée décimale ou faite d’espaces', () => {
    const saisie = avecType({ ...SAISIE_VIDE, adresseId: 15, description: 'Fuite' }, DEBOUCHAGE);

    expect(erreursDeLaSaisie({ ...saisie, dureeEstimeeMin: '45.5' })).toEqual([
      'La durée estimée doit être un nombre entier de minutes, entre 15 et 720.',
    ]);
    expect(erreursDeLaSaisie({ ...saisie, dureeEstimeeMin: '   ' })).toHaveLength(1);
  });

  it('US14 : accepte les bornes exactes de 15 et 720 minutes et 1 000 caractères', () => {
    const saisie = avecType({ ...SAISIE_VIDE, adresseId: 15 }, DEBOUCHAGE);

    expect(
      erreursDeLaSaisie({ ...saisie, dureeEstimeeMin: '15', description: 'x'.repeat(1000) }),
    ).toEqual([]);
    expect(erreursDeLaSaisie({ ...saisie, dureeEstimeeMin: '720', description: 'Fuite' })).toEqual(
      [],
    );
  });

  it('US30 : la suggestion remplace les champs de la demande et garde l’adresse choisie', () => {
    const saisie = { ...SAISIE_VIDE, adresseId: 15, description: 'Texte tapé' };

    const preremplie = avecSuggestion(saisie, {
      typeInterventionId: 3,
      urgence: 'URGENTE',
      dureeEstimeeMin: 60,
      description: 'Fuite continue sous l’évier.',
    });

    expect(preremplie).toEqual({
      adresseId: 15,
      typeInterventionId: '3',
      dureeEstimeeMin: '60',
      urgence: 'URGENTE',
      description: 'Fuite continue sous l’évier.',
    });
  });

  it('US14 : signale en une fois tout ce qui manque avant l’envoi', () => {
    expect(erreursDeLaSaisie({ ...SAISIE_VIDE, description: '   ' })).toEqual([
      'Choisissez le client, puis l’adresse de l’intervention.',
      'Choisissez le type d’intervention.',
      'La durée estimée doit être un nombre entier de minutes, entre 15 et 720.',
      'Décrivez la demande du client.',
    ]);
  });

  it('US14 : refuse une durée hors de 15 à 720 minutes et une description trop longue', () => {
    const saisie = { ...avecType({ ...SAISIE_VIDE, adresseId: 15 }, DEBOUCHAGE) };
    expect(erreursDeLaSaisie({ ...saisie, dureeEstimeeMin: '10', description: 'Fuite' })).toEqual([
      'La durée estimée doit être un nombre entier de minutes, entre 15 et 720.',
    ]);
    expect(
      erreursDeLaSaisie({ ...saisie, dureeEstimeeMin: '721', description: 'x'.repeat(1001) }),
    ).toHaveLength(2);
  });

  it('US14 : envoie des nombres et une description sans espaces autour', () => {
    const saisie = avecType(
      { ...SAISIE_VIDE, adresseId: 15, description: ' Évier bouché ' },
      DEBOUCHAGE,
    );
    expect(versNouvelleIntervention({ ...saisie, urgence: 'URGENTE' })).toEqual({
      adresseId: 15,
      typeInterventionId: 3,
      description: 'Évier bouché',
      urgence: 'URGENTE',
      dureeEstimeeMin: 45,
    });
  });
});

describe('modification et annulation d’une intervention (US16)', () => {
  const FUITE = fabriquerIntervention({
    id: 4,
    client: 'Mme Hoarau',
    type: 'Recherche de fuite',
    ville: 'Saint-Denis',
    dureeEstimeeMin: 60,
  });

  it('US16 : sans changement, il n’y a rien à envoyer', () => {
    expect(versModification(depuisIntervention(FUITE), FUITE)).toEqual({});
  });

  it('US16 : n’envoie que les champs changés', () => {
    const saisie = {
      ...depuisIntervention(FUITE),
      urgence: 'URGENTE' as const,
      description: ' Fuite au plafond ',
    };
    expect(versModification(saisie, FUITE)).toEqual({
      urgence: 'URGENTE',
      description: 'Fuite au plafond',
    });
  });

  it('US16 : envoie le nouveau type et la nouvelle durée, en nombres', () => {
    const saisie = { ...depuisIntervention(FUITE), typeInterventionId: '3', dureeEstimeeMin: '90' };

    expect(versModification(saisie, FUITE)).toEqual({ typeInterventionId: 3, dureeEstimeeMin: 90 });
  });

  it('US16 : le formulaire part des valeurs actuelles de l’intervention', () => {
    expect(depuisIntervention(FUITE)).toEqual({
      adresseId: FUITE.adresse.id,
      typeInterventionId: String(FUITE.type.id),
      dureeEstimeeMin: '60',
      urgence: 'NORMALE',
      description: FUITE.description,
    });
  });

  it('RG05 : refuse un motif d’annulation vide ou trop long', () => {
    expect(erreursDuMotif('  ')).toEqual(['Indiquez le motif de l’annulation.']);
    expect(erreursDuMotif('x'.repeat(501))).toEqual([
      'Le motif ne doit pas dépasser 500 caractères.',
    ]);
    expect(erreursDuMotif('Client injoignable')).toEqual([]);
  });
});
