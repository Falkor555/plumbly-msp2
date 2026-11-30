import { http, HttpResponse, type HttpHandler } from 'msw';
import type { Profil } from '../api/auth.api';
import type { EtatGuide } from '../api/types';
import { compteAuthentifie } from './handlersAuthentification';
import { erreur, lireCorps, lireObjet, refuser, repondre } from './validationSimulee';

/*
 * Simulation des routes du guide (docs/api.md, 6.14 ; back : backend/src/guide/). La version vue
 * est gardée en mémoire, par compte : le guide se relance donc à chaque rechargement de la page,
 * ce qui permet de le revoir sans back-end.
 */

const VERSION_MAXIMUM = 1_000;

/** lireVersionVue du back : mêmes bornes, mêmes messages. */
function lireVersion(corps: unknown): number {
  const { version } = lireObjet(corps, ['version']);
  if (!Number.isInteger(version) || (version as number) < 1) {
    throw refuser(['version doit être un entier positif']);
  }
  if ((version as number) > VERSION_MAXIMUM) {
    throw refuser([`version ne doit pas dépasser ${VERSION_MAXIMUM}`]);
  }
  return version as number;
}

export function creerHandlersGuide({
  urlApi,
}: {
  urlApi: (chemin: string) => string;
}): HttpHandler[] {
  const versionsVues = new Map<Profil['id'], number>();

  return [
    http.get(urlApi('/onboarding'), ({ request }) => {
      const compte = compteAuthentifie(request);
      if (!compte) return erreur(401, 'Authentification requise.');
      const etat: EtatGuide = { versionVue: versionsVues.get(compte.id) ?? null };
      return HttpResponse.json(etat);
    }),

    http.put(urlApi('/onboarding'), ({ request }) =>
      repondre(async () => {
        const compte = compteAuthentifie(request);
        if (!compte) throw refuser('Authentification requise.', 401);
        const version = lireVersion(await lireCorps(request));
        versionsVues.set(compte.id, Math.max(versionsVues.get(compte.id) ?? 0, version));
        return new HttpResponse(null, { status: 204 });
      }),
    ),
  ];
}
