import type { InterventionDetaillee } from '../../src/interventions/intervention-detaillee.js';

/*
 * Intervention lue avec ses éléments liés, telle que le dépôt la renvoie (INTERVENTION_DETAILLEE),
 * pour les tests unitaires de mise en forme. Par défaut : planifiée le 8 décembre 2026 à 9 h à
 * La Réunion chez un particulier, dans la tournée de Kévin Hoarau, sans signature.
 */

const CREE_LE = new Date('2026-12-01T06:00:00Z');

export function fabriquerInterventionDetaillee(
  champs: Partial<InterventionDetaillee> = {},
): InterventionDetaillee {
  return {
    id: 30,
    description: 'Fuite sous l’évier',
    urgence: 'NORMALE',
    statut: 'PLANIFIEE',
    dureeEstimeeMin: 60,
    debutPrevu: new Date('2026-12-08T05:00:00Z'),
    finPrevue: new Date('2026-12-08T06:00:00Z'),
    ordreTournee: 1,
    compteRendu: null,
    motifAnnulation: null,
    demarreeLe: null,
    termineeLe: null,
    annuleeLe: null,
    creeLe: CREE_LE,
    majLe: CREE_LE,
    idAdresse: 15,
    idTypeIntervention: 1,
    idCreateur: 3,
    idTournee: 1,
    typeIntervention: { id: 1, libelle: 'Fuite', dureeDefautMin: 60 },
    adresse: {
      id: 15,
      rue: '12 rue des Manguiers',
      complement: null,
      codePostal: '97400',
      ville: 'Saint-Denis',
      infosAcces: 'Code 4521',
      archive: false,
      archiveLe: null,
      idClient: 8,
      client: {
        id: 8,
        typeClient: 'PARTICULIER',
        nomClient: 'Dupont',
        prenomClient: 'Marie',
        raisonSociale: null,
        telephone: '0692123456',
        emailClient: 'marie.dupont@exemple.re',
        archive: false,
        archiveLe: null,
        creeLe: CREE_LE,
        majLe: CREE_LE,
      },
    },
    createur: { id: 3, nom: 'Martin', prenom: 'Sophie' },
    tournee: {
      id: 1,
      dateTournee: new Date('2026-12-08T00:00:00Z'),
      creeLe: CREE_LE,
      idTechnicien: 4,
      idCreateur: 3,
      technicien: {
        id: 4,
        telephone: '0692000001',
        couleurPlanning: '#0F766E',
        archive: false,
        archiveLe: null,
        idUtilisateur: 9,
        utilisateur: { nom: 'Hoarau', prenom: 'Kévin' },
      },
    },
    signature: null,
    ...champs,
  };
}
