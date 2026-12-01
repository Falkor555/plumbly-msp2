import { http, HttpResponse, type HttpHandler } from 'msw';
import type { TypeIntervention } from '../api/types';
import { compteAuthentifie } from './handlersAuthentification';
import {
  compteurApres,
  type Champs,
  lireCorps,
  lireIdentifiant,
  lireObjet,
  lireTexte,
  refuser,
  repondre,
  signalerErreurs,
} from './validationSimulee';

/*
 * Simulation des types d'intervention (docs/api.md 6.4) : la liste, lue par tous les rôles
 * connectés (formulaire d'intervention, US14), et sa gestion par l'administrateur. Mêmes codes et
 * mêmes messages que le back (types-intervention.service.ts, types-intervention.validation.ts et
 * interventions/duree.ts). Les types sont ceux du seed (backend/prisma/seed.ts).
 */

export const TYPES_DEMONSTRATION: readonly TypeIntervention[] = [
  { id: 1, libelle: 'Recherche de fuite', dureeDefautMin: 60 },
  { id: 2, libelle: 'Débouchage de canalisation', dureeDefautMin: 45 },
  { id: 3, libelle: 'Remplacement de chauffe-eau', dureeDefautMin: 180 },
  { id: 4, libelle: 'Entretien de chauffe-eau solaire', dureeDefautMin: 90 },
  { id: 5, libelle: 'Réparation de robinetterie', dureeDefautMin: 45 },
  { id: 6, libelle: 'Installation sanitaire', dureeDefautMin: 240 },
];

const CHAMPS = ['libelle', 'dureeDefautMin'];
const LONGUEUR_LIBELLE = 100;
const DUREE_MINIMUM_MIN = 15;
const DUREE_MAXIMUM_MIN = 720;

interface Options {
  urlApi: (chemin: string) => string;
}

function verifierConnecte(request: Request): void {
  if (compteAuthentifie(request) === null) throw refuser('Authentification requise.', 401);
}

function verifierAdministrateur(request: Request): void {
  const compte = compteAuthentifie(request);
  if (compte === null) throw refuser('Authentification requise.', 401);
  if (compte.role !== 'ADMIN') throw refuser('Accès refusé.', 403);
}

function lireChamps(corps: unknown, obligatoire: boolean): Partial<Omit<TypeIntervention, 'id'>> {
  const champs: Champs = lireObjet(corps, CHAMPS);
  const erreurs: string[] = [];
  const libelle = lireTexte(champs, 'libelle', erreurs, { obligatoire, maximum: LONGUEUR_LIBELLE });
  const duree = champs.dureeDefautMin;
  const dureeAbsente = duree === undefined && !obligatoire;
  if (
    !dureeAbsente &&
    (!Number.isInteger(duree) ||
      (duree as number) < DUREE_MINIMUM_MIN ||
      (duree as number) > DUREE_MAXIMUM_MIN)
  ) {
    erreurs.push(
      `dureeDefautMin doit être un nombre entier de minutes entre ${DUREE_MINIMUM_MIN} et ${DUREE_MAXIMUM_MIN}`,
    );
  }
  signalerErreurs(erreurs);
  return {
    ...(typeof libelle === 'string' ? { libelle } : {}),
    ...(dureeAbsente ? {} : { dureeDefautMin: duree as number }),
  };
}

function trier(types: TypeIntervention[]): TypeIntervention[] {
  return [...types].sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr'));
}

export function creerHandlersTypesIntervention({ urlApi }: Options): HttpHandler[] {
  // Une copie par faux serveur : un test ou un rechargement repart des types du seed.
  let types: TypeIntervention[] = TYPES_DEMONSTRATION.map((type) => ({ ...type }));
  const prochainId = compteurApres(types.map(({ id }) => id));

  // Unicité sensible à la casse, comme la contrainte en base (docs/api.md 6.11).
  function verifierLibelleLibre(libelle: string | undefined, sauf?: number): void {
    if (
      libelle !== undefined &&
      types.some((type) => type.libelle === libelle && type.id !== sauf)
    ) {
      throw refuser(`Le type d’intervention « ${libelle} » existe déjà.`, 409);
    }
  }

  return [
    http.get(urlApi('/intervention-types'), ({ request }) =>
      repondre(() => {
        verifierConnecte(request);
        return HttpResponse.json(trier(types));
      }),
    ),

    http.post(urlApi('/intervention-types'), ({ request }) =>
      repondre(async () => {
        verifierAdministrateur(request);
        const nouveau = lireChamps(await lireCorps(request), true) as Omit<TypeIntervention, 'id'>;
        verifierLibelleLibre(nouveau.libelle);
        const type = { id: prochainId(), ...nouveau };
        types = [...types, type];
        return HttpResponse.json(type, { status: 201 });
      }),
    ),

    http.patch(urlApi('/intervention-types/:id'), ({ params, request }) =>
      repondre(async () => {
        verifierAdministrateur(request);
        const id = lireIdentifiant(params.id);
        const modification = lireChamps(await lireCorps(request), false);
        if (Object.keys(modification).length === 0) throw refuser(['Aucun champ à modifier']);
        const actuel = types.find((type) => type.id === id);
        if (!actuel) throw refuser('Type d’intervention introuvable.', 404);
        verifierLibelleLibre(modification.libelle, id);
        const modifie = { ...actuel, ...modification };
        types = types.map((type) => (type.id === id ? modifie : type));
        return HttpResponse.json(modifie);
      }),
    ),
  ];
}
