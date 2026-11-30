import { createContext, useContext } from 'react';

export interface ValeurGuide {
  /** Relance le guide à la demande, sur la page d'accueil du rôle, même s'il a déjà été vu (RG37). */
  revoir(): void;
}

/*
 * Séparé de FournisseurGuide.tsx pour le Fast Refresh de Vite, comme session.ts.
 */
export const ContexteGuide = createContext<ValeurGuide | null>(null);

/** Le guide, depuis n'importe quel composant placé sous FournisseurGuide. */
export function useGuide(): ValeurGuide {
  const valeur = useContext(ContexteGuide);
  if (valeur === null) {
    throw new Error('useGuide doit être utilisé sous <FournisseurGuide>.');
  }
  return valeur;
}
