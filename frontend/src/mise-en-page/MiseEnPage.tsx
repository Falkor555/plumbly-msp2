import { NavLink, Outlet } from 'react-router';
import { useGuide } from '../guide/guide';
import { useSession } from '../session/session';

const LIEN =
  'rounded px-3 py-2 text-sm font-semibold text-gris-texte hover:bg-gray-100 aria-[current=page]:bg-sarcelle-claire aria-[current=page]:text-sarcelle-profonde';
const BOUTON_SECONDAIRE =
  'h-11 rounded border border-gray-300 bg-white px-3 text-sm font-semibold text-sarcelle-profonde hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle';

/**
 * Barre commune aux pages connectées : nom de l'application, navigation selon le rôle,
 * accès à « Mon compte » (US05), relance du guide
 * (US34), déconnexion (US02). Chaque page garde son propre <main> : une seule
 * zone principale par page.
 */
export function MiseEnPage() {
  const { etat, deconnecter } = useSession();
  const { revoir } = useGuide();
  // RouteProtegee garantit une session ouverte avant d'afficher cette mise en page.
  if (etat.statut !== 'connecte') {
    return null;
  }
  const { profil } = etat;

  return (
    <>
      <header className="border-b border-bordure bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 md:px-8">
          <span className="font-titre text-lg font-bold text-sarcelle-profonde">Plumbly</span>
          {profil.role !== 'TECHNICIEN' && (
            <nav
              aria-label="Navigation principale"
              data-guide="navigation"
              className="flex flex-wrap gap-1"
            >
              <NavLink to="/tableau-de-bord" className={LIEN}>
                Tableau de bord
              </NavLink>
              <NavLink to="/planning" className={LIEN}>
                Planning
              </NavLink>
              <NavLink to="/interventions" className={LIEN}>
                Interventions
              </NavLink>
              {/* Sans « end » : le lien reste actif sur la fiche d'un client (/clients/:id). */}
              <NavLink to="/clients" className={LIEN}>
                Clients
              </NavLink>
              {/* De même sur la fiche d'un technicien (/techniciens/:id). */}
              <NavLink to="/techniciens" className={LIEN}>
                Techniciens
              </NavLink>
              {profil.role === 'ADMIN' && (
                <>
                  <NavLink to="/comptes" className={LIEN}>
                    Comptes
                  </NavLink>
                  <NavLink to="/types-intervention" className={LIEN}>
                    Types d’intervention
                  </NavLink>
                </>
              )}
            </nav>
          )}
          {/* Téléphone : « contents » place ces boutons à la suite du nom, deux lignes au lieu de trois. */}
          <div className="contents sm:ml-auto sm:flex sm:flex-wrap sm:items-center sm:justify-end sm:gap-x-3 sm:gap-y-1">
            <span className="hidden text-sm text-gris-texte sm:inline">
              {profil.prenom} {profil.nom}
            </span>
            {/* US05 : nom, prénom et mot de passe ; la cible du guide garde son nom. */}
            <NavLink to="/mon-compte" data-guide="mot-de-passe" className={LIEN}>
              Mon compte
            </NavLink>
            <button type="button" onClick={revoir} data-guide="aide" className={BOUTON_SECONDAIRE}>
              Revoir le guide
            </button>
            <button type="button" onClick={() => void deconnecter()} className={BOUTON_SECONDAIRE}>
              Se déconnecter
            </button>
          </div>
        </div>
      </header>
      <Outlet />
    </>
  );
}
