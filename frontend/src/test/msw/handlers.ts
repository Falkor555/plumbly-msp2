import { type AnyHandler, http, HttpResponse } from 'msw';
import type { EntreeHistorique, EtatGuide } from '../../api/types';
import { VERSION_GUIDE } from '../../guide/etapes';

// Origine libre : urlApi (serveur.ts) ne peut pas servir ici, serveur.ts importe ce fichier.
const ROUTE_DU_GUIDE = '*/api/v1/onboarding';
const ROUTE_DE_L_HISTORIQUE = '*/api/v1/interventions/:id/history';

// Handlers actifs dans tous les tests. Ceux des ressources (clients, techniciens, tournées)
// seront ajoutés avec la couche API front, sur le contrat validé avec le back-end.
// Un test qui a besoin d'une réponse particulière l'ajoute avec serveurApi.use(...).
export const handlersParDefaut: AnyHandler[] = [
  // Guide déjà vu : son voile ne couvre pas les pages des tests qui ne portent pas sur lui.
  http.get(ROUTE_DU_GUIDE, () => HttpResponse.json<EtatGuide>({ versionVue: VERSION_GUIDE })),
  http.put(ROUTE_DU_GUIDE, () => new HttpResponse(null, { status: 204 })),
  // Historique vide (US19) : chaque fiche d'intervention le lit, même dans les tests qui ne
  // portent pas sur lui.
  http.get(ROUTE_DE_L_HISTORIQUE, () => HttpResponse.json<EntreeHistorique[]>([])),
];
