import { waitFor } from '@testing-library/dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { quandLaPageEstPrete } from './pagePrete';

afterEach(() => {
  document.body.innerHTML = '';
});

/** Laisse passer les mutations déjà signalées à l'observateur et la vérification qui les suit. */
const laisserObserver = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('attente de la page avant le guide (US34)', () => {
  it('US34 : appelle tout de suite si la page est déjà affichée', () => {
    document.body.innerHTML = '<main></main>';
    const rappel = vi.fn();

    quandLaPageEstPrete(rappel);

    expect(rappel).toHaveBeenCalledOnce();
  });

  it('US34 : attend que la page existe puis que son message d’attente disparaisse, et n’appelle qu’une fois', async () => {
    const rappel = vi.fn();
    quandLaPageEstPrete(rappel);
    document.body.innerHTML = '<main><p data-guide-attente>Chargement…</p></main>';
    await laisserObserver();
    expect(rappel).not.toHaveBeenCalled();

    document.querySelector('[data-guide-attente]')?.remove();

    await waitFor(() => expect(rappel).toHaveBeenCalledOnce());
    document.querySelector('main')?.append('suite');
    await laisserObserver();
    expect(rappel).toHaveBeenCalledOnce();
  });

  it('US34 : attend la fermeture d’une fenêtre ouverte par l’utilisateur', async () => {
    document.body.innerHTML = '<main><div role="dialog" aria-modal="true"></div></main>';
    const rappel = vi.fn();
    quandLaPageEstPrete(rappel);
    expect(rappel).not.toHaveBeenCalled();

    document.querySelector('[role="dialog"]')?.remove();

    await waitFor(() => expect(rappel).toHaveBeenCalledOnce());
  });

  it('US34 : lancé par l’Échap qui ferme la fenêtre, attend le relâchement de la touche', async () => {
    document.body.innerHTML = '<main><div role="dialog" aria-modal="true"></div></main>';
    const rappel = vi.fn();
    quandLaPageEstPrete(rappel);
    const pendantLeRelachement = vi.fn(() => expect(rappel).not.toHaveBeenCalled());
    window.addEventListener('keyup', pendantLeRelachement, { once: true });

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    document.querySelector('[role="dialog"]')?.remove();
    await laisserObserver();
    expect(rappel).not.toHaveBeenCalled();
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));

    expect(pendantLeRelachement).toHaveBeenCalledOnce();
    expect(rappel).not.toHaveBeenCalled();
    await waitFor(() => expect(rappel).toHaveBeenCalledOnce());
  });

  it('US34 : une touche relâchée hors de la fenêtre du navigateur ne bloque pas l’attente', async () => {
    document.body.innerHTML = '<main><p data-guide-attente></p></main>';
    const rappel = vi.fn();
    quandLaPageEstPrete(rappel);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt' }));
    document.querySelector('[data-guide-attente]')?.remove();

    window.dispatchEvent(new Event('blur'));

    await waitFor(() => expect(rappel).toHaveBeenCalledOnce());
  });

  it.each([
    ['data-guide-attente', 'une action en cours'],
    ['aria-busy', 'une relecture'],
  ])('US34 : attend que %s soit retiré (%s)', async (attribut) => {
    document.body.innerHTML = `<main><ol ${attribut}="true"></ol></main>`;
    const rappel = vi.fn();
    quandLaPageEstPrete(rappel);
    await laisserObserver();
    expect(rappel).not.toHaveBeenCalled();

    document.querySelector('ol')?.removeAttribute(attribut);

    await waitFor(() => expect(rappel).toHaveBeenCalledOnce());
  });

  it('US34 : une attente abandonnée n’appelle jamais', async () => {
    const rappel = vi.fn();
    const abandonner = quandLaPageEstPrete(rappel);

    abandonner();
    document.body.innerHTML = '<main></main>';
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'a' }));
    await laisserObserver();

    expect(rappel).not.toHaveBeenCalled();
  });
});
