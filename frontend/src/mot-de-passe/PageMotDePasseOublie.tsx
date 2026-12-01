import { type FormEvent, useId, useState } from 'react';
import { Link } from 'react-router';
import { authApi } from '../api/auth.api';
import { ErreurApi } from '../api/erreurs';
import { LIEN } from '../commun/classes';
import { messageErreur } from '../commun/messageErreur';
import { ZoneAnnonce } from '../commun/ZoneAnnonce';
import { CadrePublic } from './CadrePublic';
import { BOUTON_PRINCIPAL, CHAMP } from './classesFormulaire';

/** Le même texte que le compte existe ou non : il ne doit pas révéler les e-mails connus. */
const MESSAGE_NEUTRE =
  "Si un compte correspond à cette adresse, un e-mail vient d'être envoyé. Le lien est valable 30 minutes.";

/** Le message générique des 429 parle de « tentatives » ; celui de l'API dit combien attendre. */
function messageDeLaDemande(erreur: unknown): string {
  if (erreur instanceof ErreurApi && erreur.statut === 429 && erreur.messagesServeur.length > 0) {
    return erreur.messagesServeur[0];
  }
  return messageErreur(erreur, 'Mot de passe oublié');
}

/** US04 : demande d'un lien de réinitialisation par e-mail. */
export function PageMotDePasseOublie() {
  const id = useId();
  const [email, setEmail] = useState('');
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [envoyee, setEnvoyee] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function soumettre(evenement: FormEvent<HTMLFormElement>): Promise<void> {
    evenement.preventDefault();
    setErreur(null);
    setEnvoyee(false);
    setEnvoiEnCours(true);
    try {
      await authApi.demanderReinitialisation(email.trim());
      setEnvoyee(true);
    } catch (echec) {
      setErreur(messageDeLaDemande(echec));
    } finally {
      setEnvoiEnCours(false);
    }
  }

  return (
    <CadrePublic titre="Mot de passe oublié">
      <ZoneAnnonce>{envoyee && MESSAGE_NEUTRE}</ZoneAnnonce>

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

        {erreur !== null && (
          <p role="alert" className="text-sm whitespace-pre-line text-erreur-texte">
            {erreur}
          </p>
        )}

        <button type="submit" disabled={envoiEnCours} className={BOUTON_PRINCIPAL}>
          {envoiEnCours ? 'Envoi…' : 'Envoyer le lien'}
        </button>
      </form>

      <p className="text-center text-sm">
        <Link to="/connexion" className={LIEN}>
          Retour à la connexion
        </Link>
      </p>
    </CadrePublic>
  );
}
