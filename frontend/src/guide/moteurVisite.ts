import { type DestroyReason, type DriveStep, driver, type PopoverDOM } from 'driver.js';
import 'driver.js/dist/driver.css';
import type { EtapeGuide } from './etapes';

/*
 * Seul fichier qui connaît Driver.js (ADR 0015) : le reste du guide ne dépend que de lancerVisite.
 * Le style de la bulle est dans index.css, sous .guide-plumbly.
 */

/** Façon dont l'utilisateur a quitté le guide (RG37) : seules les deux premières s'enregistrent. */
export type RaisonFin = 'terminee' | 'passee' | 'reportee';

export interface OptionsVisite {
  /** Appelée une seule fois, et jamais quand c'est l'application qui arrête la visite. */
  surFin: (raison: RaisonFin) => void;
}

/*
 * Une raison absente (api : arrêt demandé par React ; replaced : autre visite lancée) n'est pas un
 * choix de l'utilisateur : surFin n'est pas appelée.
 */
const RAISONS: Partial<Record<DestroyReason, RaisonFin>> = {
  done: 'terminee',
  close: 'reportee',
  escape: 'reportee',
};

// Même borne que la carte fixée en bas de l'écran (index.css).
const PETIT_ECRAN = '(max-width: 639px)';
const MOUVEMENT_REDUIT = '(prefers-reduced-motion: reduce)';

/** Lance la visite sur les étapes présentes dans la page et renvoie la fonction qui l'arrête. */
export function lancerVisite(etapes: readonly EtapeGuide[], { surFin }: OptionsVisite): () => void {
  const origineDuFocus = document.activeElement;
  const petitEcran = window.matchMedia(PETIT_ECRAN).matches;
  const animer = !window.matchMedia(MOUVEMENT_REDUIT).matches;
  let passee = false;

  const visite = driver({
    steps: etapes.filter(estDansLaPage).map(versEtapeDriver),
    popoverClass: 'guide-plumbly',
    nextBtnText: 'Suivant',
    prevBtnText: 'Précédent',
    doneBtnText: 'Terminer',
    closeBtnLabel: 'Fermer, me le rappeler plus tard',
    showProgress: true,
    progressText: '{{current}} sur {{total}}',
    overlayColor: 'var(--color-anthracite)',
    // Un clic à côté de la bulle ne ferme rien par accident.
    overlayClickBehavior: 'none',
    // L'élément reste lisible et atteignable avec Tab, mais l'activer pendant le guide ouvrirait
    // une fenêtre sous le voile, ou démarrerait pour de bon l'intervention du technicien.
    disableActiveInteraction: 'clicks',
    // Filet pour une cible qui disparaît pendant la visite : l'étape est sautée.
    skipMissingElement: true,
    focus: 'popover',
    animate: animer,
    smoothScroll: animer,
    scrollIntoView: petitEcran ? { block: 'start', inline: 'nearest' } : true,
    onHighlightStarted: (element) => {
      // Driver.js ne fait défiler qu'un élément qui sort de l'écran ; sur un téléphone, il peut y
      // être en entier et se trouver sous la carte fixée en bas.
      if (petitEcran) {
        element?.scrollIntoView({
          block: 'start',
          inline: 'nearest',
          behavior: animer ? 'smooth' : 'auto',
        });
      }
    },
    onPopoverRender: (bulle) => {
      ajouterBoutonPasser(bulle, () => {
        passee = true;
        visite.destroy();
      });
    },
    onDestroyed: (_element, _etape, { reason }) => {
      const raison = passee ? 'passee' : reason && RAISONS[reason];
      if (raison === undefined) return;
      rendreLeFocus(origineDuFocus);
      surFin(raison);
    },
  });
  visite.drive();
  return () => visite.destroy();
}

function selecteur(cible: string): string {
  return `[data-guide="${cible}"]`;
}

function estDansLaPage({ cible }: EtapeGuide): boolean {
  return cible === undefined || document.querySelector(selecteur(cible)) !== null;
}

function versEtapeDriver({ cible, titre, texte }: EtapeGuide): DriveStep {
  return {
    element: cible === undefined ? undefined : selecteur(cible),
    popover: { title: titre, description: texte },
  };
}

/** La bulle est reconstruite à chaque étape : le bouton est rajouté à chaque fois. */
function ajouterBoutonPasser({ footer, footerButtons }: PopoverDOM, passer: () => void): void {
  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.className = 'driver-popover-footer-btn guide-plumbly-passer';
  bouton.textContent = 'Passer le guide';
  bouton.addEventListener('click', passer);
  footer.insertBefore(bouton, footerButtons);
}

/**
 * Driver.js retient le focus d'avant l'étape en cours, donc un bouton d'une bulle déjà retirée dès
 * la deuxième étape : le focus retomberait sur le document. Il revient ici à l'élément d'avant le
 * guide ou, s'il n'est plus là (formulaire de connexion), au début du contenu de la page.
 */
function rendreLeFocus(origine: Element | null): void {
  if (origine instanceof HTMLElement && origine !== document.body && origine.isConnected) {
    origine.focus();
    return;
  }
  const contenu = document.querySelector('main');
  if (contenu === null) return;
  if (!contenu.hasAttribute('tabindex')) {
    contenu.tabIndex = -1;
    contenu.addEventListener('blur', () => contenu.removeAttribute('tabindex'), { once: true });
  }
  contenu.focus({ preventScroll: true });
}
