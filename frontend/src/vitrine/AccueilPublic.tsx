import { Navigate } from 'react-router';
import { EcranChargement } from '../commun/EcranChargement';
import { accueilDe } from '../session/accueil';
import { useSession } from '../session/session';
import { PageVitrine } from './PageVitrine';

/** Racine du site (US35, #78) : la vitrine sans session, l'accueil du rôle sinon. */
export function AccueilPublic() {
  const { etat } = useSession();
  if (etat.statut === 'verification') {
    return <EcranChargement />;
  }
  if (etat.statut === 'deconnecte') {
    return <PageVitrine />;
  }
  return <Navigate to={accueilDe(etat.profil.role)} replace />;
}
