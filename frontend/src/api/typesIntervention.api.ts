import { api } from './clientHttp';
import type { TypeIntervention } from './types';

/** Corps de POST /intervention-types (docs/api.md 6.4). */
export type NouveauTypeIntervention = Omit<TypeIntervention, 'id'>;
/** Corps de PATCH /intervention-types/:id : les seuls champs changés. */
export type ModificationTypeIntervention = Partial<NouveauTypeIntervention>;

export const typesInterventionApi = {
  /** US14 : tous les types, triés par libellé, avec leur durée par défaut. */
  lister: (signal?: AbortSignal): Promise<TypeIntervention[]> =>
    api.get<TypeIntervention[]>('/intervention-types', { signal }),

  /** Réservé à l'administrateur ; 409 si le libellé existe déjà. */
  creer: (type: NouveauTypeIntervention): Promise<TypeIntervention> =>
    api.post<TypeIntervention>('/intervention-types', type),

  /** Réservé à l'administrateur ; les interventions déjà créées gardent leur durée. */
  modifier: (id: number, modification: ModificationTypeIntervention): Promise<TypeIntervention> =>
    api.patch<TypeIntervention>(`/intervention-types/${id}`, modification),
};
