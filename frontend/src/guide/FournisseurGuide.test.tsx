import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { StrictMode } from 'react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Profil } from '../api/auth.api';
import { effacerJetonAcces } from '../api/jetonAcces';
import { MiseEnPage } from '../mise-en-page/MiseEnPage';
import { FournisseurSession } from '../session/FournisseurSession';
import { useSession } from '../session/session';
import { enregistrerLesRequetes, type RequeteRecue } from '../test/msw/requetesRecues';
import { serveurApi, urlApi } from '../test/msw/serveur';
import { ADMINISTRATEUR_DE_TEST, GESTIONNAIRE_DE_TEST } from '../test/session';
import { ETAPES, VERSION_GUIDE } from './etapes';
import { FournisseurGuide } from './FournisseurGuide';
import { lancerVisite, type RaisonFin } from './moteurVisite';

vi.mock('./moteurVisite', () => ({ lancerVisite: vi.fn() }));

const TECHNICIEN_DE_TEST: Profil = {
  id: 7,
  email: 'karim.benali@plumbly.test',
  nom: 'Benali',
  prenom: 'Karim',
  role: 'TECHNICIEN',
  mdpAChanger: false,
};

const AUTRE_GESTIONNAIRE: Profil = { ...GESTIONNAIRE_DE_TEST, id: 4, prenom: 'Nadia' };

const visite = vi.mocked(lancerVisite);
const arreter = vi.fn();
/** Versions reçues par PUT /onboarding. */
let enregistrements: RequeteRecue[];

beforeEach(() => {
  visite.mockReset().mockReturnValue(arreter);
  arreter.mockReset();
  enregistrements = enregistrerLesRequetes(
    'put',
    '/onboarding',
    () => new HttpResponse(null, { status: 204 }),
  );
});

afterEach(() => {
  effacerJetonAcces();
  document.querySelectorAll('[data-guide-attente]').forEach((attente) => attente.remove());
});

function ouvrirSession(profil: Profil) {
  serveurApi.use(
    http.post(urlApi('/auth/refresh'), () =>
      HttpResponse.json({ accessToken: 'jeton', expiresIn: 900 }),
    ),
    http.get(urlApi('/users/me'), () => HttpResponse.json(profil)),
    http.post(urlApi('/auth/logout'), () => new HttpResponse(null, { status: 204 })),
    http.post(urlApi('/auth/login'), () =>
      HttpResponse.json({
        accessToken: 'jeton-2',
        expiresIn: 900,
        utilisateur: AUTRE_GESTIONNAIRE,
      }),
    ),
  );
}

function servirLaVersionVue(versionVue: number | null): RequeteRecue[] {
  return enregistrerLesRequetes('get', '/onboarding', () => HttpResponse.json({ versionVue }));
}

/** Pages réduites à ce que le guide attend d'elles : un <main>, sans appel réseau. */
function Page({ titre }: { titre: string }) {
  const naviguer = useNavigate();
  return (
    <main>
      <h1>{titre}</h1>
      <button type="button" onClick={() => void naviguer('/ailleurs')}>
        Aller ailleurs
      </button>
      <button type="button" onClick={() => void naviguer('/planning')}>
        Aller au planning
      </button>
    </main>
  );
}

/** Remplace la page de connexion : une autre personne se connecte dans le même onglet. */
function Reconnexion() {
  const { connecter } = useSession();
  return (
    <button type="button" onClick={() => void connecter(AUTRE_GESTIONNAIRE.email, 'x')}>
      Connecter Nadia
    </button>
  );
}

function application(adresse: string) {
  return (
    <MemoryRouter initialEntries={[adresse]}>
      <FournisseurSession>
        <Reconnexion />
        <FournisseurGuide>
          <Routes>
            <Route element={<MiseEnPage />}>
              <Route path="/planning" element={<Page titre="Planning" />} />
              <Route path="/ma-tournee" element={<Page titre="Ma tournée" />} />
              <Route path="/ailleurs" element={<Page titre="Ailleurs" />} />
              <Route path="/mot-de-passe" element={<Page titre="Mot de passe" />} />
            </Route>
          </Routes>
        </FournisseurGuide>
      </FournisseurSession>
    </MemoryRouter>
  );
}

async function ouvrir(profil: Profil, adresse = '/planning') {
  ouvrirSession(profil);
  const rendu = render(application(adresse));
  await screen.findByRole('button', { name: 'Revoir le guide' });
  return rendu;
}

const attendreLeLancement = (nombre = 1) =>
  waitFor(() => expect(visite).toHaveBeenCalledTimes(nombre));

/** Ouvre l'accueil pendant que sa page charge : un message d'attente est affiché à côté d'elle. */
async function ouvrirEnAttente() {
  const attente = document.createElement('p');
  attente.setAttribute('data-guide-attente', '');
  document.body.append(attente);
  return ouvrir(GESTIONNAIRE_DE_TEST);
}

/** Simule la réponse de l'utilisateur à la dernière visite lancée. */
function finir(raison: RaisonFin) {
  act(() => visite.mock.lastCall?.[1].surFin(raison));
}

async function changerDeSession() {
  await userEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));
  await userEvent.click(screen.getByRole('button', { name: 'Connecter Nadia' }));
  await screen.findByText('Nadia Martin');
}

/** Laisse passer une réponse réseau simulée qui aurait (à tort) provoqué une action. */
const laisserRepondre = () => act(() => delay(50));

describe('lancement automatique du guide (RG36)', () => {
  it.each([null, VERSION_GUIDE - 1])(
    'US34 : lance le guide du bureau quand la version vue est %s',
    async (versionVue) => {
      servirLaVersionVue(versionVue);

      await ouvrir(GESTIONNAIRE_DE_TEST);

      await attendreLeLancement();
      expect(visite.mock.lastCall?.[0]).toBe(ETAPES.GESTIONNAIRE);
    },
  );

  it.each([VERSION_GUIDE, VERSION_GUIDE + 1])(
    'US34 : ne lance rien quand la version vue est %i',
    async (versionVue) => {
      const lectures = servirLaVersionVue(versionVue);

      await ouvrir(GESTIONNAIRE_DE_TEST);
      await waitFor(() => expect(lectures).toHaveLength(1));
      await laisserRepondre();

      expect(visite).not.toHaveBeenCalled();
    },
  );

  it('US34 : ne lit rien et ne lance rien tant que le mot de passe provisoire n’est pas changé', async () => {
    const lectures = servirLaVersionVue(null);

    await ouvrir({ ...GESTIONNAIRE_DE_TEST, mdpAChanger: true });
    await laisserRepondre();

    expect(lectures).toHaveLength(0);
    expect(visite).not.toHaveBeenCalled();
  });

  it('US34 : sans session, ne lit rien', async () => {
    const lectures = servirLaVersionVue(null);
    const refus = enregistrerLesRequetes('post', '/auth/refresh', () =>
      HttpResponse.json({ statusCode: 401, message: 'Session expirée.' }, { status: 401 }),
    );

    render(application('/planning'));
    await waitFor(() => expect(refus).toHaveLength(1));
    await laisserRepondre();

    expect(lectures).toHaveLength(0);
    expect(visite).not.toHaveBeenCalled();
  });

  it('US34 : l’administrateur reçoit le parcours du bureau', async () => {
    servirLaVersionVue(null);

    await ouvrir(ADMINISTRATEUR_DE_TEST);

    await attendreLeLancement();
    expect(visite.mock.lastCall?.[0]).toBe(ETAPES.GESTIONNAIRE);
  });

  it('US34 : le technicien reçoit le parcours de « Ma tournée »', async () => {
    servirLaVersionVue(null);

    await ouvrir(TECHNICIEN_DE_TEST, '/ma-tournee');

    await attendreLeLancement();
    expect(visite.mock.lastCall?.[0]).toBe(ETAPES.TECHNICIEN);
  });

  it('US34 : hors de la page d’accueil, attend que l’utilisateur y arrive', async () => {
    const lectures = servirLaVersionVue(null);
    await ouvrir(GESTIONNAIRE_DE_TEST, '/ailleurs');
    await waitFor(() => expect(lectures).toHaveLength(1));
    await laisserRepondre();
    expect(visite).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Aller au planning' }));

    await attendreLeLancement();
    expect(lectures).toHaveLength(1);
  });

  it('US34 : une lecture en échec ne lance rien et n’affiche aucune erreur', async () => {
    const lectures = enregistrerLesRequetes('get', '/onboarding', () =>
      HttpResponse.json({ statusCode: 500, message: 'Internal server error' }, { status: 500 }),
    );

    await ouvrir(GESTIONNAIRE_DE_TEST);
    await waitFor(() => expect(lectures).toHaveLength(1));
    await laisserRepondre();

    expect(visite).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Planning' })).toBeInTheDocument();
  });
});

describe('fin du guide (RG37)', () => {
  it.each(['terminee', 'passee'] as const)(
    'RG37 : %s enregistre la version courante, une seule fois, et ne relance pas',
    async (raison) => {
      servirLaVersionVue(null);
      await ouvrir(GESTIONNAIRE_DE_TEST);
      await attendreLeLancement();

      finir(raison);

      await waitFor(() => expect(enregistrements).toHaveLength(1));
      expect(JSON.parse(enregistrements[0].corps)).toEqual({ version: VERSION_GUIDE });
      await laisserRepondre();
      expect(enregistrements).toHaveLength(1);
      expect(visite).toHaveBeenCalledOnce();
    },
  );

  it('RG37 : reportee n’enregistre rien et ne relance pas pendant la session, même au retour sur l’accueil', async () => {
    const utilisateur = userEvent.setup();
    const lectures = servirLaVersionVue(null);
    await ouvrir(GESTIONNAIRE_DE_TEST);
    await attendreLeLancement();

    finir('reportee');
    await utilisateur.click(screen.getByRole('button', { name: 'Aller ailleurs' }));
    await utilisateur.click(screen.getByRole('button', { name: 'Aller au planning' }));
    await laisserRepondre();

    expect(enregistrements).toHaveLength(0);
    expect(visite).toHaveBeenCalledOnce();
    expect(lectures).toHaveLength(1);
    expect(localStorage).toHaveLength(0);
  });

  it('RG37 : un nouveau chargement de l’application relance le guide reporté', async () => {
    servirLaVersionVue(null);
    const { unmount } = await ouvrir(GESTIONNAIRE_DE_TEST);
    await attendreLeLancement();
    finir('reportee');
    unmount();

    render(application('/planning'));

    await attendreLeLancement(2);
  });

  it('RG37 : un enregistrement en échec n’affiche aucune erreur et laisse la page utilisable', async () => {
    const refus = enregistrerLesRequetes('put', '/onboarding', () =>
      HttpResponse.json({ statusCode: 500, message: 'Internal server error' }, { status: 500 }),
    );
    servirLaVersionVue(null);
    await ouvrir(GESTIONNAIRE_DE_TEST);
    await attendreLeLancement();

    finir('terminee');

    await waitFor(() => expect(refus).toHaveLength(1));
    await laisserRepondre();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Revoir le guide' })).toBeEnabled();
  });
});

describe('« Revoir le guide » (RG37)', () => {
  const cliquerRevoir = () =>
    userEvent.click(screen.getByRole('button', { name: 'Revoir le guide' }));

  it('RG37 : relance un guide déjà vu, sans rien enregistrer par lui-même', async () => {
    servirLaVersionVue(VERSION_GUIDE);
    await ouvrir(GESTIONNAIRE_DE_TEST);

    await cliquerRevoir();

    await attendreLeLancement();
    expect(visite.mock.lastCall?.[0]).toBe(ETAPES.GESTIONNAIRE);
    await laisserRepondre();
    expect(enregistrements).toHaveLength(0);
  });

  it('RG37 : se relance autant de fois que demandé', async () => {
    servirLaVersionVue(VERSION_GUIDE);
    await ouvrir(GESTIONNAIRE_DE_TEST);
    await cliquerRevoir();
    await attendreLeLancement();
    finir('reportee');

    await cliquerRevoir();

    await attendreLeLancement(2);
  });

  it('RG37 : relance un guide reporté pendant la même session', async () => {
    servirLaVersionVue(null);
    await ouvrir(GESTIONNAIRE_DE_TEST);
    await attendreLeLancement();
    finir('reportee');

    await cliquerRevoir();

    await attendreLeLancement(2);
  });

  it('RG37 : depuis une autre page, ramène à l’accueil du rôle puis lance la visite', async () => {
    servirLaVersionVue(VERSION_GUIDE);
    await ouvrir(GESTIONNAIRE_DE_TEST, '/ailleurs');

    await cliquerRevoir();

    expect(await screen.findByRole('heading', { name: 'Planning' })).toBeInTheDocument();
    await attendreLeLancement();
  });

  it('RG37 : fonctionne même si la lecture de l’état a échoué', async () => {
    enregistrerLesRequetes('get', '/onboarding', () => new HttpResponse(null, { status: 500 }));
    await ouvrir(TECHNICIEN_DE_TEST, '/ma-tournee');

    await cliquerRevoir();

    await attendreLeLancement();
    expect(visite.mock.lastCall?.[0]).toBe(ETAPES.TECHNICIEN);
  });

  it('RG37 : terminé avant la réponse de l’API, le guide ne se relance pas tout seul ensuite', async () => {
    let repondre: () => void = () => undefined;
    const retenue = new Promise<void>((resolve) => (repondre = resolve));
    serveurApi.use(
      http.get(urlApi('/onboarding'), async () => {
        await retenue;
        return HttpResponse.json({ versionVue: null });
      }),
    );
    await ouvrir(GESTIONNAIRE_DE_TEST);
    await cliquerRevoir();
    await attendreLeLancement();
    finir('terminee');

    repondre();
    await laisserRepondre();

    expect(visite).toHaveBeenCalledOnce();
  });
});

describe('arrêt du guide par l’application (US34)', () => {
  it('US34 : arrête la visite au démontage, sans rien enregistrer', async () => {
    servirLaVersionVue(null);
    const { unmount } = await ouvrir(GESTIONNAIRE_DE_TEST);
    await attendreLeLancement();

    unmount();

    expect(arreter).toHaveBeenCalledOnce();
    await laisserRepondre();
    expect(enregistrements).toHaveLength(0);
  });

  it('US34 : arrête la visite en quittant l’accueil sans rien enregistrer, et la relance au retour', async () => {
    const utilisateur = userEvent.setup();
    servirLaVersionVue(null);
    await ouvrir(GESTIONNAIRE_DE_TEST);
    await attendreLeLancement();

    await utilisateur.click(screen.getByRole('button', { name: 'Aller ailleurs' }));

    expect(arreter).toHaveBeenCalledOnce();
    await laisserRepondre();
    expect(enregistrements).toHaveLength(0);
    expect(visite).toHaveBeenCalledOnce();
    await utilisateur.click(screen.getByRole('button', { name: 'Aller au planning' }));
    await attendreLeLancement(2);
  });

  it('US34 : une relance à la demande interrompue par un changement de page est abandonnée', async () => {
    const utilisateur = userEvent.setup();
    servirLaVersionVue(VERSION_GUIDE);
    await ouvrir(GESTIONNAIRE_DE_TEST);
    await utilisateur.click(screen.getByRole('button', { name: 'Revoir le guide' }));
    await attendreLeLancement();

    await utilisateur.click(screen.getByRole('button', { name: 'Aller ailleurs' }));
    await utilisateur.click(screen.getByRole('button', { name: 'Aller au planning' }));
    await laisserRepondre();

    expect(arreter).toHaveBeenCalledOnce();
    expect(visite).toHaveBeenCalledOnce();
  });

  it('RG36 : « Revoir » interrompu ne fait pas perdre le guide jamais vu : il se lance au retour', async () => {
    const utilisateur = userEvent.setup();
    servirLaVersionVue(null);
    await ouvrir(GESTIONNAIRE_DE_TEST);
    await attendreLeLancement();
    await utilisateur.click(screen.getByRole('button', { name: 'Revoir le guide' }));

    await utilisateur.click(screen.getByRole('button', { name: 'Aller ailleurs' }));
    await utilisateur.click(screen.getByRole('button', { name: 'Aller au planning' }));

    await attendreLeLancement(2);
  });

  it('US34 : attend les données de la page avant de lancer la visite', async () => {
    const lectures = servirLaVersionVue(null);
    await ouvrirEnAttente();
    await waitFor(() => expect(lectures).toHaveLength(1));
    await laisserRepondre();
    expect(visite).not.toHaveBeenCalled();

    document.querySelector('[data-guide-attente]')?.remove();

    await attendreLeLancement();
  });

  it('US34 : quitter l’accueil pendant l’attente des données abandonne le lancement', async () => {
    const lectures = servirLaVersionVue(null);
    await ouvrirEnAttente();
    await waitFor(() => expect(lectures).toHaveLength(1));
    await laisserRepondre();

    await userEvent.click(screen.getByRole('button', { name: 'Aller ailleurs' }));
    document.querySelector('[data-guide-attente]')?.remove();
    await laisserRepondre();

    expect(visite).not.toHaveBeenCalled();
  });

  it('US34 : arrête la visite à la déconnexion, sans rien enregistrer', async () => {
    servirLaVersionVue(null);
    await ouvrir(GESTIONNAIRE_DE_TEST);
    await attendreLeLancement();

    await userEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));

    await waitFor(() => expect(arreter).toHaveBeenCalledOnce());
    await laisserRepondre();
    expect(enregistrements).toHaveLength(0);
    expect(visite).toHaveBeenCalledOnce();
  });

  it('US34 : en mode strict, chaque visite lancée en trop est arrêtée et rien n’est enregistré', async () => {
    servirLaVersionVue(null);
    ouvrirSession(GESTIONNAIRE_DE_TEST);

    render(<StrictMode>{application('/planning')}</StrictMode>);
    await waitFor(() => expect(visite).toHaveBeenCalled());
    await laisserRepondre();

    // Une seule visite reste ouverte : toutes les autres ont été arrêtées.
    expect(visite.mock.calls.length - arreter.mock.calls.length).toBe(1);
    expect(enregistrements).toHaveLength(0);
  });
});

describe('sessions successives dans le même onglet (RG36)', () => {
  it('RG36 : le guide reporté par l’un se lance pour l’autre, qui ne l’a pas vu', async () => {
    servirLaVersionVue(null);
    await ouvrir(GESTIONNAIRE_DE_TEST);
    await attendreLeLancement();
    finir('reportee');

    await changerDeSession();

    await attendreLeLancement(2);
  });

  it('RG36 : le guide en cours pour l’un ne se lance pas pour l’autre, qui l’a déjà vu', async () => {
    servirLaVersionVue(null);
    await ouvrir(GESTIONNAIRE_DE_TEST);
    await attendreLeLancement();
    const lectures = servirLaVersionVue(VERSION_GUIDE);

    await changerDeSession();
    await waitFor(() => expect(lectures).toHaveLength(1));
    await laisserRepondre();

    expect(arreter).toHaveBeenCalledOnce();
    expect(visite).toHaveBeenCalledOnce();
  });

  it('RG36 : la réponse tardive d’une session fermée est annulée et n’arrête pas le guide de la suivante', async () => {
    let liberer: () => void = () => undefined;
    const retenue = new Promise<void>((resolve) => (liberer = resolve));
    const signaux: AbortSignal[] = [];
    serveurApi.use(
      http.get(urlApi('/onboarding'), async ({ request }) => {
        signaux.push(request.signal);
        if (signaux.length === 1) await retenue;
        return HttpResponse.json({ versionVue: null });
      }),
    );
    await ouvrir(GESTIONNAIRE_DE_TEST);
    await waitFor(() => expect(signaux).toHaveLength(1));

    await changerDeSession();
    await attendreLeLancement();
    liberer();
    await laisserRepondre();

    expect(signaux[0].aborted).toBe(true);
    expect(visite).toHaveBeenCalledOnce();
    expect(arreter).not.toHaveBeenCalled();
  });
});
