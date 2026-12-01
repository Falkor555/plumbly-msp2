import { useLayoutEffect, useState } from 'react';

function lireJeton(): string | null {
  return new URLSearchParams(window.location.hash.slice(1)).get('jeton') || null;
}

/** Retire le fragment sans ajouter d'entrée à l'historique, en gardant l'état du routeur. */
function effacerLeFragment(): void {
  const { pathname, search } = window.location;
  window.history.replaceState(window.history.state, '', `${pathname}${search}`);
}

/**
 * Jeton de réinitialisation lu dans le fragment du lien reçu (US04), effacé de l'adresse avant le
 * premier affichage : il ne reste ni dans la barre d'adresse, ni dans l'historique, ni sur une
 * capture d'écran. Il n'est gardé qu'en mémoire ; recharger la page le perd, et le lien de l'e-mail
 * peut être rouvert. null sans jeton.
 */
export function useJetonDuLien(): string | null {
  // Lecture sans effet de bord : StrictMode peut appeler cette fonction deux fois.
  const [jeton, setJeton] = useState(lireJeton);

  useLayoutEffect(() => {
    effacerLeFragment();
    // Un second lien collé dans le même onglet ne change que le fragment : la page n'est pas rechargée.
    const lireLeNouveauLien = (): void => {
      const lu = lireJeton();
      if (lu === null) return;
      setJeton(lu);
      effacerLeFragment();
    };
    window.addEventListener('hashchange', lireLeNouveauLien);
    return () => window.removeEventListener('hashchange', lireLeNouveauLien);
  }, []);

  return jeton;
}
