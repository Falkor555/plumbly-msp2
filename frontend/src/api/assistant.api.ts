import { api } from './clientHttp';
import type { DemandeAAnalyser, ReponseAnalyseDemande } from './types';

/** Assistant de saisie (US30, docs/api.md 6.15) : il propose, il ne crée rien. */
export const assistantApi = {
  analyserDemande: (demande: DemandeAAnalyser): Promise<ReponseAnalyseDemande> =>
    api.post<ReponseAnalyseDemande>('/assistant/analyse-demande', demande),
};
