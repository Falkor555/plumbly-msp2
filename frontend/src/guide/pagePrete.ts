/**
 * Ce qui fait attendre le guide :
 * - data-guide-attente, posé par une page sur son message de chargement ou d'échec et sur une
 *   action en cours : les cibles ne sont pas encore rendues, ou vont l'être à nouveau ;
 * - aria-busy : relecture après une action, qui prendrait ensuite le focus au guide ;
 * - une fenêtre ouverte par l'utilisateur : le voile la couvrirait.
 */
const RAISONS_D_ATTENDRE = '[data-guide-attente], main [aria-busy="true"], [aria-modal="true"]';

function estPrete(): boolean {
  return (
    document.querySelector('main') !== null && document.querySelector(RAISONS_D_ATTENDRE) === null
  );
}

/**
 * Appelle une fois la fonction reçue dès que la page est affichée avec ses données, tout de suite
 * si elle l'est déjà. Renvoie la fonction qui abandonne l'attente.
 */
export function quandLaPageEstPrete(rappel: () => void): () => void {
  if (estPrete()) {
    rappel();
    return () => undefined;
  }

  const ecouteurs = new AbortController();
  let toucheEnfoncee = false;
  let verification: ReturnType<typeof setTimeout> | undefined;

  function verifier() {
    if (toucheEnfoncee || !estPrete()) return;
    abandonner();
    rappel();
  }
  // Au tour suivant, et non tout de suite : les effets de la page (focus après une action) sont
  // alors passés, et le relâchement de touche en cours n'atteint plus le guide.
  function verifierAuTourSuivant() {
    clearTimeout(verification);
    verification = setTimeout(verifier);
  }
  // Échap ferme une fenêtre à l'enfoncement, mais le guide au relâchement : lancé entre les deux,
  // il se refermerait aussitôt et passerait pour reporté.
  function suivreLaTouche(enfoncee: boolean) {
    toucheEnfoncee = enfoncee;
    if (!enfoncee) verifierAuTourSuivant();
  }

  const observateur = new MutationObserver(verifierAuTourSuivant);
  observateur.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-guide-attente', 'aria-busy'],
  });
  const options = { capture: true, signal: ecouteurs.signal };
  window.addEventListener('keydown', () => suivreLaTouche(true), options);
  window.addEventListener('keyup', () => suivreLaTouche(false), options);
  // Une touche relâchée dans une autre fenêtre du poste n'envoie pas de keyup ici.
  window.addEventListener('blur', () => suivreLaTouche(false), options);

  function abandonner() {
    observateur.disconnect();
    ecouteurs.abort();
    clearTimeout(verification);
  }
  return abandonner;
}
