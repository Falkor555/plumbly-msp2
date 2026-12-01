import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { driver } from 'driver.js';
import { simulerMatchMedia } from '../test/matchMedia';
import type { EtapeGuide } from './etapes';
import { lancerVisite } from './moteurVisite';

/*
 * Vrai Driver.js dans jsdom : boutons, clavier, focus et nettoyage. jsdom ne calcule ni mise en
 * page ni styles : la position de la bulle, la carte du téléphone et le blocage des clics sur
 * l'élément mis en évidence (Driver.js n'y agit que sur de vrais événements) se vérifient dans un
 * navigateur.
 */

// Espion autour du vrai Driver.js, pour lire une option que jsdom ne sait pas mettre à l'épreuve.
vi.mock('driver.js', async (importOriginal) => {
  const original = await importOriginal<typeof import('driver.js')>();
  return { ...original, driver: vi.fn(original.driver) };
});

const ETAPES: EtapeGuide[] = [
  { titre: 'Bienvenue', texte: 'Texte de bienvenue.' },
  { cible: 'un', titre: 'Étape un', texte: 'Texte un.' },
  { cible: 'deux', titre: 'Étape deux', texte: 'Texte deux.' },
];

const defiler = vi.fn();
let arreter: (() => void) | undefined;

beforeEach(() => {
  simulerMatchMedia();
  // jsdom n'a pas scrollIntoView.
  Element.prototype.scrollIntoView = defiler;
  defiler.mockClear();
  document.body.innerHTML = `
    <button id="origine" type="button">Revoir</button>
    <main><p data-guide="un">Un</p><button type="button" data-guide="deux">Deux</button></main>`;
});

afterEach(() => {
  arreter?.();
  arreter = undefined;
  document.body.innerHTML = '';
  // Retiré ici et non par restoreMocks : jsdom n'a pas d'origine à rétablir.
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
});

function lancer(etapes: readonly EtapeGuide[] = ETAPES) {
  const surFin = vi.fn();
  arreter = lancerVisite(etapes, { surFin });
  return surFin;
}

const bulle = () => screen.getByRole('dialog');
const bouton = (nom: string) => within(bulle()).getByRole('button', { name: nom });

async function attendreLEtape(titre: string) {
  await waitFor(() => expect(screen.getByRole('dialog', { name: titre })).toBeVisible());
}

/** Aucune trace de la visite dans la page : voile, bulle, région d'annonce, classes de body. */
function attendreUnePagePropre() {
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(document.querySelector('[class*="driver-"]')).toBeNull();
  expect(document.body.className).not.toContain('driver');
}

describe('fin de la visite (RG37)', () => {
  it('RG37 : « Terminer » sur la dernière étape donne terminee', async () => {
    const utilisateur = userEvent.setup();
    const surFin = lancer();

    await utilisateur.click(bouton('Suivant'));
    await attendreLEtape('Étape un');
    await utilisateur.click(bouton('Suivant'));
    await attendreLEtape('Étape deux');
    expect(surFin).not.toHaveBeenCalled();
    await utilisateur.click(bouton('Terminer'));

    expect(surFin).toHaveBeenCalledExactlyOnceWith('terminee');
    attendreUnePagePropre();
  });

  it('RG37 : « Passer le guide » donne passee dès la première étape', async () => {
    const surFin = lancer();

    await userEvent.click(bouton('Passer le guide'));

    expect(surFin).toHaveBeenCalledExactlyOnceWith('passee');
    attendreUnePagePropre();
  });

  it('RG37 : « Passer le guide » donne passee sur une étape suivante', async () => {
    const utilisateur = userEvent.setup();
    const surFin = lancer();
    await utilisateur.click(bouton('Suivant'));
    await attendreLEtape('Étape un');

    await utilisateur.click(bouton('Passer le guide'));

    expect(surFin).toHaveBeenCalledExactlyOnceWith('passee');
  });

  it('RG37 : Échap donne reportee', async () => {
    const surFin = lancer();

    await userEvent.keyboard('{Escape}');

    expect(surFin).toHaveBeenCalledExactlyOnceWith('reportee');
    attendreUnePagePropre();
  });

  it('RG37 : la croix donne reportee', async () => {
    const surFin = lancer();

    await userEvent.click(bouton('Fermer, me le rappeler plus tard'));

    expect(surFin).toHaveBeenCalledExactlyOnceWith('reportee');
  });

  it('RG37 : un clic sur le voile ne ferme rien', async () => {
    const surFin = lancer();

    // Le voile est dessiné à l'image suivante, après la bulle.
    const voile = await waitFor(() => {
      const trace = document.querySelector('.driver-overlay path');
      expect(trace).not.toBeNull();
      return trace as Element;
    });

    voile.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(surFin).not.toHaveBeenCalled();
    expect(bulle()).toBeVisible();
  });

  it('US34 : l’élément mis en évidence ne peut pas être activé (démarrer une intervention)', () => {
    lancer();

    expect(vi.mocked(driver).mock.lastCall?.[0]).toMatchObject({
      disableActiveInteraction: 'clicks',
    });
  });

  it('US34 : l’arrêt par l’application nettoie la page sans rien signaler, même répété', () => {
    const surFin = lancer();

    arreter?.();
    arreter?.();

    expect(surFin).not.toHaveBeenCalled();
    attendreUnePagePropre();
  });

  it('US34 : après l’arrêt, Échap ne fait plus rien (écouteurs retirés)', async () => {
    const surFin = lancer();
    arreter?.();

    await userEvent.keyboard('{Escape}');

    expect(surFin).not.toHaveBeenCalled();
  });

  it('US34 : lancée, arrêtée puis relancée (mode strict de React), une seule bulle est affichée', async () => {
    const premiereFin = lancer();
    arreter?.();

    const secondeFin = lancer();

    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    await userEvent.click(bouton('Passer le guide'));
    expect(premiereFin).not.toHaveBeenCalled();
    expect(secondeFin).toHaveBeenCalledExactlyOnceWith('passee');
  });

  it('US34 : une seconde visite remplace la première sans la dire reportée', () => {
    const premiereFin = lancer();

    lancer();

    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(premiereFin).not.toHaveBeenCalled();
  });
});

describe('étapes affichées (US34)', () => {
  it('US34 : ignore une étape dont la cible est absente et compte les autres', async () => {
    const utilisateur = userEvent.setup();
    const surFin = lancer([
      ETAPES[0],
      { cible: 'absente', titre: 'Jamais affichée', texte: '' },
      ETAPES[2],
    ]);

    expect(within(bulle()).getByText('1 sur 2')).toBeVisible();
    await utilisateur.click(bouton('Suivant'));
    await attendreLEtape('Étape deux');
    await utilisateur.click(bouton('Terminer'));

    expect(surFin).toHaveBeenCalledExactlyOnceWith('terminee');
  });

  it('US34 : saute une cible qui disparaît pendant la visite', async () => {
    const utilisateur = userEvent.setup();
    lancer();
    document.querySelector('[data-guide="un"]')?.remove();

    await utilisateur.click(bouton('Suivant'));

    await attendreLEtape('Étape deux');
  });

  it('US34 : termine normalement si la dernière cible disparaît pendant la visite', async () => {
    const utilisateur = userEvent.setup();
    const surFin = lancer([ETAPES[0], ETAPES[2]]);
    document.querySelector('[data-guide="deux"]')?.remove();

    await utilisateur.click(within(bulle()).getByRole('button', { name: /Suivant|Terminer/ }));

    expect(surFin).toHaveBeenCalledExactlyOnceWith('terminee');
  });

  it('US34 : « Précédent » revient à l’étape d’avant', async () => {
    const utilisateur = userEvent.setup();
    lancer();
    await utilisateur.click(bouton('Suivant'));
    await attendreLEtape('Étape un');

    await utilisateur.click(bouton('Précédent'));

    await attendreLEtape('Bienvenue');
  });
});

describe('accessibilité de la bulle (US34)', () => {
  it('US34 : la bulle est un dialogue nommé et décrit, non modal, avec une région d’annonce', () => {
    lancer();

    expect(bulle()).toHaveAccessibleName('Bienvenue');
    expect(bulle()).toHaveAccessibleDescription('Texte de bienvenue.');
    // L'élément mis en évidence est hors de la bulle : il doit rester lisible.
    expect(bulle()).not.toHaveAttribute('aria-modal');
    expect(document.querySelector('[aria-live="polite"]')).toBeInTheDocument();
    expect(bulle()).toHaveClass('guide-plumbly');
  });

  it('US34 : le focus est dans la bulle à chaque étape', async () => {
    const utilisateur = userEvent.setup();
    lancer();
    expect(bouton('Suivant')).toHaveFocus();

    await utilisateur.click(bouton('Suivant'));
    await attendreLEtape('Étape un');

    expect(bouton('Suivant')).toHaveFocus();
  });

  it('US34 : Échap après plusieurs étapes rend le focus à l’élément d’origine', async () => {
    const utilisateur = userEvent.setup();
    screen.getByRole('button', { name: 'Revoir' }).focus();
    lancer();
    await utilisateur.click(bouton('Suivant'));
    await attendreLEtape('Étape un');

    await utilisateur.keyboard('{Escape}');

    expect(screen.getByRole('button', { name: 'Revoir' })).toHaveFocus();
  });

  it('US34 : sans élément d’origine, le focus va au contenu principal, remis en état ensuite', async () => {
    lancer();

    await userEvent.keyboard('{Escape}');

    const contenu = screen.getByRole('main');
    expect(contenu).toHaveFocus();
    contenu.blur();
    expect(contenu).not.toHaveAttribute('tabindex');
  });

  it('US34 : si l’élément d’origine a disparu, le focus va au contenu principal', async () => {
    const origine = screen.getByRole('button', { name: 'Revoir' });
    origine.focus();
    lancer();
    origine.remove();

    await userEvent.click(bouton('Passer le guide'));

    expect(screen.getByRole('main')).toHaveFocus();
  });
});

describe('mouvement et téléphone (US34)', () => {
  it('US34 : anime la visite par défaut', () => {
    lancer();

    expect(document.body).toHaveClass('driver-fade');
  });

  it('US34 : n’anime rien si l’utilisateur a demandé un mouvement réduit', () => {
    simulerMatchMedia('(prefers-reduced-motion: reduce)');

    lancer();

    expect(document.body).not.toHaveClass('driver-fade');
  });

  it('US34 : sur un téléphone, fait défiler l’élément en haut, au-dessus de la carte', async () => {
    simulerMatchMedia('(max-width: 639px)');
    lancer();

    await userEvent.click(bouton('Suivant'));
    await attendreLEtape('Étape un');

    expect(defiler).toHaveBeenCalledWith({ block: 'start', inline: 'nearest', behavior: 'smooth' });
    expect(defiler.mock.contexts).toContain(document.querySelector('[data-guide="un"]'));
  });

  it('US34 : sur un téléphone en mouvement réduit, le défilement n’est pas animé', async () => {
    simulerMatchMedia('(max-width: 639px)', '(prefers-reduced-motion: reduce)');
    lancer();

    await userEvent.click(bouton('Suivant'));
    await attendreLEtape('Étape un');

    expect(defiler).toHaveBeenCalledWith({ block: 'start', inline: 'nearest', behavior: 'auto' });
  });

  it('US34 : sur un grand écran, ne déplace pas un élément déjà visible', async () => {
    lancer();

    await userEvent.click(bouton('Suivant'));
    await attendreLEtape('Étape un');

    expect(defiler).not.toHaveBeenCalled();
  });
});
