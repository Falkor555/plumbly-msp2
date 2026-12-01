import { Link, Navigate } from 'react-router';
import { EcranChargement } from '../commun/EcranChargement';
import { accueilDe } from '../session/accueil';
import { useSession } from '../session/session';
import { FormulaireMotDePasse } from './FormulaireMotDePasse';

const BOUTON_SECONDAIRE =
  'flex h-11 w-full items-center justify-center rounded border border-gray-300 bg-white px-4 font-semibold text-sarcelle-profonde hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle';

/**
 * US03 : choix d'un mot de passe personnel à la place du mot de passe provisoire, obligatoire
 * avant d'utiliser l'application. US05 : changement volontaire, depuis la barre du haut.
 * L'API coupe ensuite toutes les sessions : l'utilisateur se reconnecte avec son nouveau mot de passe.
 */
export function PageMotDePasse() {
  const { etat } = useSession();

  if (etat.statut === 'verification') {
    return <EcranChargement />;
  }
  if (etat.statut === 'deconnecte') {
    // Après l'enregistrement, la session est fermée : la page de connexion affiche le message.
    return <Navigate to="/connexion" replace />;
  }

  const { profil } = etat;
  const obligatoire = profil.mdpAChanger;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-fond px-4 py-8">
      <div className="w-full max-w-sm space-y-6 rounded-lg border border-bordure bg-white p-6 shadow-sm">
        <header className="space-y-2 text-center">
          <p className="font-titre text-2xl font-bold text-sarcelle-profonde">Plumbly</p>
          <h1 className="text-xl font-semibold">
            {obligatoire ? 'Choisissez votre mot de passe' : 'Changer mon mot de passe'}
          </h1>
          {obligatoire && (
            <p className="text-sm text-gris-texte">
              Votre compte a été créé avec un mot de passe provisoire. Choisissez un mot de passe
              personnel pour continuer.
            </p>
          )}
        </header>

        <FormulaireMotDePasse
          obligatoire={obligatoire}
          annulation={
            !obligatoire && (
              <Link to={accueilDe(profil.role)} className={BOUTON_SECONDAIRE}>
                Annuler
              </Link>
            )
          }
        />
      </div>
    </main>
  );
}
