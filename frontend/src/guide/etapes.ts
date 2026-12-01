import type { Role } from '../api/auth.api';

/**
 * Version courante du guide. L'augmenter d'une unité relance le guide chez tous les utilisateurs
 * (RG36), par exemple pour présenter une nouvelle fonctionnalité. Maximum accepté par l'API : 1 000.
 */
export const VERSION_GUIDE = 1;

export interface EtapeGuide {
  /**
   * Valeur de l'attribut data-guide de l'élément à mettre en évidence ; sans cible, la bulle est
   * centrée. Une cible absente de la page (technicien sans intervention) fait ignorer l'étape.
   */
  cible?: string;
  /*
   * Driver.js insère le titre et le texte avec innerHTML : uniquement du texte fixe écrit ici,
   * jamais une donnée saisie par un utilisateur.
   */
  titre: string;
  texte: string;
}

const BIENVENUE: EtapeGuide = {
  titre: 'Bienvenue',
  texte:
    'Bienvenue sur Plumbly. En quelques bulles, voici où trouver l’essentiel. Vous pouvez passer le guide à tout moment.',
};

const AIDE: EtapeGuide = {
  cible: 'aide',
  titre: 'Besoin d’aide ?',
  texte: 'Revoyez ce guide quand vous voulez.',
};

const ETAPES_BUREAU: readonly EtapeGuide[] = [
  BIENVENUE,
  {
    cible: 'navigation',
    titre: 'Les rubriques',
    texte: 'Planning, Interventions, Clients et Techniciens : les quatre rubriques du bureau.',
  },
  {
    cible: 'periode',
    titre: 'La période affichée',
    texte: 'Passez du jour à la semaine et changez de date.',
  },
  {
    cible: 'planning',
    titre: 'Le planning',
    texte:
      'Chaque ligne est un technicien. Cliquez sur une intervention pour la voir, ou sur « + Affecter » pour en placer une.',
  },
  {
    cible: 'mot-de-passe',
    titre: 'Votre compte',
    texte: 'Corrigez votre nom ou changez votre mot de passe ici.',
  },
  AIDE,
];

const ETAPES_TERRAIN: readonly EtapeGuide[] = [
  BIENVENUE,
  {
    cible: 'tournee',
    titre: 'Votre journée',
    texte: 'Vos interventions du jour, dans l’ordre de passage.',
  },
  {
    cible: 'demarrer',
    titre: 'Démarrer',
    texte: 'Démarrez l’intervention en arrivant chez le client.',
  },
  {
    cible: 'contact',
    titre: 'Le client',
    texte: 'Appelez le client ou ouvrez le trajet en un geste.',
  },
  AIDE,
];

/** Étapes du guide sur la page d'accueil de chaque rôle (session/accueil.ts). */
export const ETAPES: Record<Role, readonly EtapeGuide[]> = {
  // L'administrateur partage les écrans du gestionnaire tant qu'il n'en a pas à lui.
  ADMIN: ETAPES_BUREAU,
  GESTIONNAIRE: ETAPES_BUREAU,
  TECHNICIEN: ETAPES_TERRAIN,
};
