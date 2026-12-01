import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ErreurApi } from '../api/erreurs';
import { useChargement } from './useChargement';

/*
 * Hook partagé par les écrans de lecture (planning, fiches, listes) : ces tests en vérifient les
 * états sans passer par un écran.
 */

describe('chargement d’une donnée de l’API', () => {
  it('US23 : passe de « chargement » à « prêt » et garde les dernières données', async () => {
    const charger = vi.fn((_signal: AbortSignal) => Promise.resolve(['Jean Rivière']));

    const { result } = renderHook(() => useChargement(charger));

    expect(result.current.etat).toEqual({ statut: 'chargement' });
    await waitFor(() =>
      expect(result.current.etat).toEqual({ statut: 'pret', donnees: ['Jean Rivière'] }),
    );
    expect(result.current.dernieresDonnees).toEqual(['Jean Rivière']);
  });

  it('US23 : montre le message d’une erreur de l’API, sans trace en console', async () => {
    const trace = vi.spyOn(console, 'error');
    const charger = () => Promise.reject(new ErreurApi(404, ['Introuvable']));

    const { result } = renderHook(() => useChargement(charger));

    await waitFor(() =>
      expect(result.current.etat).toEqual({
        statut: 'erreur',
        message: "L'élément demandé est introuvable.",
      }),
    );
    expect(trace).not.toHaveBeenCalled();
  });

  it('US23 : montre un message générique pour une erreur imprévue, et trace la cause', async () => {
    const trace = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const panne = new TypeError('réponse illisible');
    const charger = () => Promise.reject(panne);

    const { result } = renderHook(() => useChargement(charger));

    await waitFor(() =>
      expect(result.current.etat).toEqual({
        statut: 'erreur',
        message: 'Une erreur est survenue. Réessayez plus tard.',
      }),
    );
    expect(trace).toHaveBeenCalledWith('Chargement impossible', panne);
    expect(result.current.dernieresDonnees).toBeUndefined();
  });

  it('US23 : recharger relance la lecture, en repassant par « chargement »', async () => {
    let numero = 0;
    const charger = vi.fn(() => Promise.resolve((numero += 1)));
    const { result } = renderHook(() => useChargement(charger));
    await waitFor(() => expect(result.current.etat).toEqual({ statut: 'pret', donnees: 1 }));

    act(() => result.current.recharger());

    expect(result.current.etat).toEqual({ statut: 'chargement' });
    expect(result.current.dernieresDonnees).toBe(1);
    await waitFor(() => expect(result.current.etat).toEqual({ statut: 'pret', donnees: 2 }));
    expect(charger).toHaveBeenCalledTimes(2);
  });

  it('US23 : ignore une lecture annulée par le démontage, sans erreur ni trace', async () => {
    const trace = vi.spyOn(console, 'error');
    let signalRecu: AbortSignal | undefined;
    const charger = (signal: AbortSignal) =>
      new Promise<never>((_resoudre, rejeter) => {
        signalRecu = signal;
        signal.addEventListener('abort', () => rejeter(new DOMException('Annulée', 'AbortError')));
      });

    const { unmount } = renderHook(() => useChargement(charger));
    unmount();

    expect(signalRecu?.aborted).toBe(true);
    await Promise.resolve();
    expect(trace).not.toHaveBeenCalled();
  });
});
