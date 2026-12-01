import type { StatutIntervention, Urgence } from '../api/types';

/*
 * Données de démonstration de la vitrine (#78, docs/design/README.md) : le jeudi 24 octobre 2024,
 * vu à 09:42, interventions IT-897 à IT-910. Écarts corrigés par rapport à l'export Stitch, pour
 * que l'heure affichée et les statuts concordent : IT-901 se termine à 09:15 (et non 11:30),
 * IT-905 commence à 10:30 (une intervention planifiée à 08:30 serait en retard à 09:42), et le
 * compte rendu d'IT-904 est montré en cours de saisie (elle est « En cours »).
 */

export const JOUR_DEMO = 'jeudi 24 octobre 2024';
export const HEURE_DEMO = '09:42';

/** Bornes de l'échelle du planning de démonstration, en minutes depuis minuit. */
export const DEBUT_ECHELLE = 8 * 60;
export const FIN_ECHELLE = 14 * 60;

export interface InterventionDemo {
  reference: string;
  titre: string;
  statut: StatutIntervention;
  urgence: Urgence;
  debut?: string;
  fin?: string;
  client?: string;
}

export interface LigneDemo {
  technicien: string;
  interventions: InterventionDemo[];
}

export const PLANNING_DEMO: LigneDemo[] = [
  {
    technicien: 'Marc L.',
    interventions: [
      {
        reference: 'IT-905',
        titre: 'Remplacement robinetterie',
        statut: 'PLANIFIEE',
        urgence: 'NORMALE',
        debut: '10:30',
        fin: '12:00',
      },
    ],
  },
  {
    technicien: 'Alexandre V.',
    interventions: [
      {
        reference: 'IT-904',
        titre: 'Fuite d’eau colonne montante',
        statut: 'EN_COURS',
        urgence: 'NORMALE',
        debut: '08:30',
        fin: '10:30',
        client: 'Syndic Les Alizés',
      },
      {
        reference: 'IT-907',
        titre: 'Débouchage canalisation',
        statut: 'PLANIFIEE',
        urgence: 'NORMALE',
        debut: '11:30',
        fin: '13:00',
        client: 'M. Payet',
      },
    ],
  },
  {
    technicien: 'Thomas D.',
    interventions: [
      {
        reference: 'IT-901',
        titre: 'Réparation chauffe-eau',
        statut: 'TERMINEE',
        urgence: 'NORMALE',
        debut: '08:00',
        fin: '09:15',
      },
    ],
  },
  {
    technicien: 'Julien B.',
    interventions: [
      {
        reference: 'IT-897',
        titre: 'Contrôle réducteur de pression',
        statut: 'TERMINEE',
        urgence: 'NORMALE',
        debut: '08:00',
        fin: '09:30',
      },
    ],
  },
];

export const A_PLANIFIER_DEMO: InterventionDemo[] = [
  {
    reference: 'IT-908',
    titre: 'Fuite ballon eau chaude',
    statut: 'A_PLANIFIER',
    urgence: 'URGENTE',
    client: 'Syndic Les Alizés',
  },
  {
    reference: 'IT-909',
    titre: 'Remplacement mitigeur cuisine',
    statut: 'A_PLANIFIER',
    urgence: 'NORMALE',
    client: 'M. Payet',
  },
  {
    reference: 'IT-910',
    titre: 'Engorgement évacuation',
    statut: 'A_PLANIFIER',
    urgence: 'NORMALE',
    client: 'Clinique Ste-Marie',
  },
];

/** Compteurs de la vue jour, calculés pour rester d'accord avec les listes ci-dessus. */
export function compteursDemo(): Record<
  'A_PLANIFIER' | 'PLANIFIEE' | 'EN_COURS' | 'TERMINEE',
  number
> {
  const toutes = [...PLANNING_DEMO.flatMap((ligne) => ligne.interventions), ...A_PLANIFIER_DEMO];
  const compter = (statut: StatutIntervention) =>
    toutes.filter((intervention) => intervention.statut === statut).length;
  return {
    A_PLANIFIER: compter('A_PLANIFIER'),
    PLANIFIEE: compter('PLANIFIEE'),
    EN_COURS: compter('EN_COURS'),
    TERMINEE: compter('TERMINEE'),
  };
}

/** Position d'un créneau sur l'échelle, en pourcentage de la largeur. */
export function positionSurLEchelle(
  debut: string,
  fin: string,
): { gauche: number; largeur: number } {
  const minutes = (heure: string) => {
    const [h, m] = heure.split(':').map(Number);
    return h * 60 + m;
  };
  const etendue = FIN_ECHELLE - DEBUT_ECHELLE;
  return {
    gauche: ((minutes(debut) - DEBUT_ECHELLE) / etendue) * 100,
    largeur: ((minutes(fin) - minutes(debut)) / etendue) * 100,
  };
}
