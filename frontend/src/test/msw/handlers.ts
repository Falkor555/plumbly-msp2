import { type AnyHandler, http, HttpResponse } from 'msw';
import type { Competence, EntreeHistorique, EtatGuide } from '../../api/types';
import { VERSION_GUIDE } from '../../guide/etapes';

// Origine libre : urlApi (serveur.ts) ne peut pas servir ici, serveur.ts importe ce fichier.
const ROUTE_DU_GUIDE = '*/api/v1/onboarding';
const ROUTE_DE_L_HISTORIQUE = '*/api/v1/interventions/:id/history';
const ROUTE_DES_COMPETENCES = '*/api/v1/competences';

/** US13 : la liste de référence que remplit la migration du back. */
export const COMPETENCES_DE_TEST: Competence[] = [
  { id: 1, libelle: 'Chauffage' },
  { id: 2, libelle: 'Chauffe-eau' },
  { id: 3, libelle: 'Débouchage' },
  { id: 4, libelle: 'Recherche de fuite' },
  { id: 5, libelle: 'Sanitaire' },
];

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
  // Compétences de référence (US13) : le planning les lit pour son filtre, dans tous ses tests.
  http.get(ROUTE_DES_COMPETENCES, () => HttpResponse.json(COMPETENCES_DE_TEST)),
];
