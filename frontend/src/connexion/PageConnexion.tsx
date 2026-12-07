import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { ErreurApi } from '../api/erreurs';
import { LIEN } from '../commun/classes';
import { EcranChargement } from '../commun/EcranChargement';
import { Logo } from '../commun/Logo';
import { messageErreur } from '../commun/messageErreur';
import { accueilDe } from '../session/accueil';
import { useSession } from '../session/session';
import { PanneauDeMarque } from './PanneauDeMarque';

const IDENTIFIANTS_INCORRECTS = 'E-mail ou mot de passe incorrect.';

/** Raison de l'arrivée sur la connexion, quand la session vient d'être fermée. */
const MESSAGES_DE_MOTIF = {
  motDePasseChange: 'Mot de passe modifié. Connectez-vous avec votre nouveau mot de passe.',
  motDePasseReinitialise:
    'Mot de passe réinitialisé. Connectez-vous avec votre nouveau mot de passe.',
  expiree: 'Votre session a expiré. Reconnectez-vous pour continuer.',
} as const;

const CHAMP =
  'mt-1 block h-11 w-full rounded border border-gray-300 bg-white px-3 text-base text-anthracite focus-visible:border-sarcelle focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sarcelle';
const BOUTON_PRINCIPAL =
  'flex h-11 w-full items-center justify-center rounded bg-sarcelle px-4 font-semibold text-white hover:bg-sarcelle-profonde focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle disabled:cursor-not-allowed disabled:opacity-50';

/**
 * Sur cette page, un 401 signifie « mauvais identifiants », pas « session expirée » :
 * le message générique des 401 serait trompeur ici.
 */
function messageDeConnexion(erreur: unknown): string {
  if (erreur instanceof ErreurApi && erreur.statut === 401) {
    return IDENTIFIANTS_INCORRECTS;
  }
  return messageErreur(erreur, 'Connexion');
}

/** US01 : connexion par e-mail et mot de passe, puis retour à la page demandée. */
export function PageConnexion() {
  const { etat, connecter } = useSession();
  const location = useLocation();
  const id = useId();
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [motDePasseVisible, setMotDePasseVisible] = useState(false);
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const motif = etat.statut === 'deconnecte' ? etat.motif : undefined;
  const refMotif = useRef<HTMLParagraphElement>(null);

  // Le message arrive avec la page : une région « status » déjà présente au chargement n'est pas
  // toujours annoncée. Le focus le fait lire, et le formulaire suit dans l'ordre de tabulation.
  useEffect(() => {
    refMotif.current?.focus();
  }, [motif]);

  if (etat.statut === 'verification') {
    return <EcranChargement />;
  }
  if (etat.statut === 'connecte') {
    // Après la connexion, ou si l'utilisateur est déjà connecté : la page demandée, sinon son accueil.
    const depuis = (location.state as { depuis?: string } | null)?.depuis;
    return <Navigate to={depuis ?? accueilDe(etat.profil.role)} replace />;
  }

  async function soumettre(evenement: FormEvent<HTMLFormElement>): Promise<void> {
    evenement.preventDefault();
    setErreur(null);
    setEnvoiEnCours(true);
    try {
      // En cas de succès, la session passe à « connecté » et la page redirige d'elle-même.
      await connecter(email.trim(), motDePasse);
    } catch (echec) {
      setErreur(messageDeConnexion(echec));
      setEnvoiEnCours(false);
    }
  }

  return (
    <main className="grid min-h-dvh bg-fond lg:grid-cols-2">
      <div className="flex flex-col gap-10 px-4 py-8 sm:px-12">
        <Link
          to="/"
          className="self-start rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle"
        >
          <Logo className="h-10 w-auto" libelle="Plumbly, retour à l'accueil" />
        </Link>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6">
          <header className="space-y-1">
            <h1 className="text-2xl font-bold">Bon retour sur Plumbly</h1>
            <p className="text-gris-texte">Accédez à votre planning ou à votre tournée.</p>
          </header>

          {motif !== undefined && (
            <p
              ref={refMotif}
              tabIndex={-1}
              role="status"
              className="rounded bg-sarcelle-claire px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-sarcelle"
            >
              {MESSAGES_DE_MOTIF[motif]}
            </p>
          )}

          <form onSubmit={(evenement) => void soumettre(evenement)} className="space-y-4">
            <div>
              <label htmlFor={`${id}-email`} className="text-sm font-semibold">
                Adresse e-mail
              </label>
              <input
                id={`${id}-email`}
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(evenement) => setEmail(evenement.target.value)}
                className={CHAMP}
              />
            </div>
            <div>
              <label htmlFor={`${id}-mot-de-passe`} className="text-sm font-semibold">
                Mot de passe
              </label>
              <div className="relative">
                <input
                  id={`${id}-mot-de-passe`}
                  type={motDePasseVisible ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={motDePasse}
                  onChange={(evenement) => setMotDePasse(evenement.target.value)}
                  className={`${CHAMP} pr-24`}
                />
                <button
                  type="button"
                  aria-controls={`${id}-mot-de-passe`}
                  aria-label={
                    motDePasseVisible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                  }
                  onClick={() => setMotDePasseVisible((visible) => !visible)}
                  className="absolute top-1 right-1 h-9 rounded px-3 text-sm font-semibold text-sarcelle-profonde hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-sarcelle"
                >
                  {motDePasseVisible ? 'Masquer' : 'Afficher'}
                </button>
              </div>
              <p className="mt-2 text-sm">
                <Link to="/mot-de-passe-oublie" className={LIEN}>
                  Mot de passe oublié ?
                </Link>
              </p>
            </div>

            {erreur !== null && (
              <p role="alert" className="text-sm whitespace-pre-line text-erreur-texte">
                {erreur}
              </p>
            )}

            <button type="submit" disabled={envoiEnCours} className={BOUTON_PRINCIPAL}>
              {envoiEnCours ? 'Connexion…' : 'Se connecter'}
            </button>
          </form>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 text-sm text-gris-texte">
          <Link to="/" className={LIEN}>
            Découvrir Plumbly
          </Link>
          <Link to="/confidentialite" className={LIEN}>
            Mentions légales et confidentialité
          </Link>
        </footer>
      </div>

      <PanneauDeMarque />
    </main>
  );
}
