import { api } from './clientHttp';
import type { EtatGuide } from './types';

/** Guide de première connexion (docs/api.md, 6.14). */
export const guideApi = {
  /** RG36 : version du guide déjà vue par l'utilisateur connecté. */
  lireEtat: (signal?: AbortSignal): Promise<EtatGuide> =>
    api.get<EtatGuide>('/onboarding', { signal }),

  /** RG37 : l'API garde la plus grande version reçue. */
  enregistrerVersion: (version: number): Promise<void> => api.put<void>('/onboarding', { version }),
};
