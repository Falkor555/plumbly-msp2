import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../App';
import type { Profil, Role } from '../api/auth.api';
import { effacerJetonAcces } from '../api/jetonAcces';
import { accueilDe } from '../session/accueil';
import { creerJeuDeDemonstration } from '../simulation/donneesDemonstration';
import { creerHandlersPlanning } from '../simulation/handlersPlanning';
import { creerJeuDeTerrain, JOUR_DE_TERRAIN } from '../test/jeuDeTerrain';
import { serveurApi, urlApi } from '../test/msw/serveur';
import { ETAPES, VERSION_GUIDE } from './etapes';

/*
 * Les étapes ne tiennent que par les attributs data-guide des écrans : ce test échoue quand un
 * écran change et perd une cible.
 */

const LUNDI = '2026-11-23';
const ROLES: Role[] = ['ADMIN', 'GESTIONNAIRE', 'TECHNICIEN'];

function ouvrirLAccueil(role: Role) {
  const profil: Profil = {
    id: 1,
    email: 'role@plumbly.test',
    nom: 'Payet',
    prenom: 'Sophie',
    role,
    mdpAChanger: false,
  };
  serveurApi.use(
    http.post(urlApi('/auth/refresh'), () =>
      HttpResponse.json({ accessToken: 'jeton', expiresIn: 900 }),
    ),
    http.get(urlApi('/users/me'), () => HttpResponse.json(profil)),
  );
  window.history.replaceState(null, '', accueilDe(role));
  render(<App />);
}

async function attendreLesDonnees(role: Role) {
  if (role === 'TECHNICIEN') await screen.findByRole('button', { name: 'Démarrer' });
  else await screen.findByRole('rowheader', { name: /Jean Rivière/ });
}

beforeEach(() => {
  const jeu = creerJeuDeDemonstration(LUNDI);
  jeu.techniciens[0] = creerJeuDeTerrain(JOUR_DE_TERRAIN).techniciens[0];
  serveurApi.use(...creerHandlersPlanning(jeu, { urlApi, aujourdhui: () => JOUR_DE_TERRAIN }));
});

afterEach(() => {
  window.history.replaceState(null, '', '/');
  effacerJetonAcces();
});

describe('étapes du guide (US34)', () => {
  it.each(ROLES)('US34 : chaque cible du guide %s existe sur sa page d’accueil', async (role) => {
    ouvrirLAccueil(role);
    await attendreLesDonnees(role);

    const absentes = ETAPES[role].filter(
      ({ cible }) =>
        cible !== undefined && document.querySelector(`[data-guide="${cible}"]`) === null,
    );

    expect(absentes).toEqual([]);
  });

  it('US34 : la page du jour du planning garde la cible de la grille', async () => {
    ouvrirLAccueil('GESTIONNAIRE');
    await attendreLesDonnees('GESTIONNAIRE');

    await userEvent.click(screen.getByRole('button', { name: 'jour' }));

    const grille = await screen.findByRole('region', { name: /Planning du/ });
    expect(grille).toHaveAttribute('data-guide', 'planning');
  });

  it.each(ROLES)(
    'US34 : la page d’accueil %s fait attendre le guide pendant son chargement et après un échec',
    async (role) => {
      const chemin = role === 'TECHNICIEN' ? '/tours/me/today' : '/tours';
      let repondre: () => void = () => undefined;
      const retenue = new Promise<void>((resolve) => (repondre = resolve));
      serveurApi.use(
        http.get(urlApi(chemin), async () => {
          await retenue;
          return HttpResponse.json({ statusCode: 500, message: 'Erreur' }, { status: 500 });
        }),
      );

      ouvrirLAccueil(role);

      expect(
        await screen.findByText(/^Chargement d(u planning|e votre tournée)…$/),
      ).toHaveAttribute('data-guide-attente');
      repondre();
      expect(await screen.findByRole('alert')).toHaveAttribute('data-guide-attente');
    },
  );

  it('US34 : sans intervention, le technicien garde au moins la bienvenue et l’aide', async () => {
    serveurApi.use(
      http.get(urlApi('/tours/me/today'), () => new HttpResponse(null, { status: 204 })),
    );
    ouvrirLAccueil('TECHNICIEN');
    await screen.findByText("Vous n'avez pas de tournée aujourd'hui.");

    const presentes = ETAPES.TECHNICIEN.filter(
      ({ cible }) =>
        cible === undefined || document.querySelector(`[data-guide="${cible}"]`) !== null,
    );

    expect(presentes.map(({ titre }) => titre)).toEqual(['Bienvenue', 'Besoin d’aide ?']);
  });

  it.each(ROLES)('US34 : le guide %s a des textes non vides, sans balise HTML', (role) => {
    for (const { titre, texte } of ETAPES[role]) {
      expect(titre).toMatch(/^[^<>]+$/);
      expect(texte).toMatch(/^[^<>]+$/);
    }
  });

  it('RG36 : l’administrateur reçoit le parcours du bureau, et la version est un entier positif', () => {
    expect(ETAPES.ADMIN).toBe(ETAPES.GESTIONNAIRE);
    expect(Number.isInteger(VERSION_GUIDE) && VERSION_GUIDE >= 1).toBe(true);
  });
});
