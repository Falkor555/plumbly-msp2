import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { matchPath, useLocation, useNavigate } from 'react-router';
import type { Profil } from '../api/auth.api';
import { guideApi } from '../api/guide.api';
import { accueilDe } from '../session/accueil';
import { useSession } from '../session/session';
import { ETAPES, VERSION_GUIDE } from './etapes';
import { ContexteGuide } from './guide';
import type { RaisonFin } from './moteurVisite';
import { quandLaPageEstPrete } from './pagePrete';

/*
 * Chaque connexion donne un nouvel objet Profil : un état qui en porte un autre appartient à une
 * session fermée et ne compte plus.
 */

/**
 * Ce que l'utilisateur a choisi pendant sa session. « revoir » : relance demandée. « close » :
 * guide terminé, passé ou reporté, il ne se relance plus seul.
 */
interface Choix {
  profil: Profil;
  type: 'revoir' | 'close';
}

/** Lance le guide de première connexion (US34, RG36) et le relance à la demande (RG37). */
export function FournisseurGuide({ children }: { children: ReactNode }) {
  const { etat } = useSession();
  const { pathname } = useLocation();
  const naviguer = useNavigate();
  /** Utilisateur à qui l'API dit que le guide est dû. */
  const [profilSansGuide, setProfilSansGuide] = useState<Profil | null>(null);
  const [dernierChoix, setDernierChoix] = useState<Choix | null>(null);

  // RG36 : rien avant le remplacement du mot de passe provisoire, qui coupe de toute façon la session.
  const profil = etat.statut === 'connecte' && !etat.profil.mdpAChanger ? etat.profil : null;
  const surAccueil = profil !== null && matchPath(accueilDe(profil.role), pathname) !== null;

  // Une relance interrompue par un changement de page est oubliée : elle ne doit pas surprendre
  // l'utilisateur à son retour. Ajusté pendant le rendu, comme le recommande React.
  const [etaitSurAccueil, setEtaitSurAccueil] = useState(surAccueil);
  if (surAccueil !== etaitSurAccueil) {
    setEtaitSurAccueil(surAccueil);
    if (!surAccueil && dernierChoix?.type === 'revoir') setDernierChoix(null);
  }

  useEffect(() => {
    if (profil === null) return;
    const controleur = new AbortController();
    guideApi.lireEtat(controleur.signal).then(
      ({ versionVue }) => {
        if (versionVue === null || versionVue < VERSION_GUIDE) setProfilSansGuide(profil);
      },
      () => {
        // Lecture annulée ou en échec : le guide est facultatif, il se proposera au prochain
        // chargement. Une session expirée est déjà traitée par le client HTTP.
      },
    );
    return () => controleur.abort();
  }, [profil]);

  const choix = dernierChoix?.profil === profil ? dernierChoix?.type : undefined;
  const guideDu = profilSansGuide === profil && choix !== 'close';
  const aLancer = surAccueil && (choix === 'revoir' || guideDu);

  useEffect(() => {
    if (!aLancer || profil === null) return;
    const visiteur = profil;
    let arreterVisite: (() => void) | undefined;
    let abandonne = false;

    function surFin(raison: RaisonFin) {
      setDernierChoix({ profil: visiteur, type: 'close' });
      if (raison === 'reportee') return;
      guideApi.enregistrerVersion(VERSION_GUIDE).catch(() => {
        // RG37 : sans enregistrement, le guide reviendra simplement au prochain chargement.
        // L'utilisateur n'a rien à faire, donc aucun message.
      });
    }

    const abandonnerAttente = quandLaPageEstPrete(() => {
      // Driver.js n'est téléchargé qu'au lancement d'une visite, pas avec la page de connexion
      // (#126). La visite est abandonnée si la page a changé pendant le téléchargement.
      import('./moteurVisite').then(
        ({ lancerVisite }) => {
          if (abandonne) return;
          arreterVisite = lancerVisite(ETAPES[visiteur.role], { surFin });
        },
        () => {
          // Téléchargement en échec (réseau coupé) : le guide est facultatif, il se proposera au
          // prochain chargement de l'application.
        },
      );
    });
    // Driver.js vit hors de React : sans cet arrêt (démontage, déconnexion, changement de page),
    // le voile et les écouteurs clavier resteraient dans la page.
    return () => {
      abandonne = true;
      abandonnerAttente();
      arreterVisite?.();
    };
  }, [aLancer, profil]);

  const revoir = useCallback(() => {
    if (profil === null) return;
    setDernierChoix({ profil, type: 'revoir' });
    if (!surAccueil) void naviguer(accueilDe(profil.role));
  }, [profil, surAccueil, naviguer]);

  const valeur = useMemo(() => ({ revoir }), [revoir]);
  return <ContexteGuide.Provider value={valeur}>{children}</ContexteGuide.Provider>;
}
