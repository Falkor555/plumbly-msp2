import { type FormEvent, type ReactNode, useId, useState } from 'react';
import { messageErreur } from '../commun/messageErreur';
import { useSession } from '../session/session';
import { ChampsNouveauMotDePasse } from './ChampsNouveauMotDePasse';
import { BOUTON_PRINCIPAL, CHAMP } from './classesFormulaire';
import { respecteLaPolitique } from './reglesMotDePasse';

interface Props {
  /** Mot de passe provisoire à remplacer (US03) plutôt que changement volontaire (US05). */
  obligatoire: boolean;
  /** Placé sous le bouton d'enregistrement, par exemple un lien « Annuler ». */
  annulation?: ReactNode;
}

/**
 * Formulaire commun à la page du mot de passe (US03, US05) et à « Mon compte » (US05). L'API
 * coupe ensuite toutes les sessions : la session passe à « déconnectée » et la page de connexion
 * annonce le changement.
 */
export function FormulaireMotDePasse({ obligatoire, annulation }: Props) {
  const { changerMotDePasse } = useSession();
  const id = useId();
  const [actuel, setActuel] = useState('');
  const [nouveau, setNouveau] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const peutEnvoyer =
    actuel !== '' && respecteLaPolitique(nouveau) && nouveau === confirmation && !envoiEnCours;

  async function soumettre(evenement: FormEvent<HTMLFormElement>): Promise<void> {
    evenement.preventDefault();
    if (!peutEnvoyer) {
      return;
    }
    setErreur(null);
    setEnvoiEnCours(true);
    try {
      await changerMotDePasse(actuel, nouveau);
    } catch (echec) {
      // 400 : ancien mot de passe faux ou règle non respectée, message de l'API affiché tel quel.
      setErreur(messageErreur(echec, 'Changement de mot de passe'));
      setEnvoiEnCours(false);
    }
  }

  return (
    <form onSubmit={(evenement) => void soumettre(evenement)} className="space-y-4">
      <div>
        <label htmlFor={`${id}-actuel`} className="text-sm font-semibold">
          {obligatoire ? 'Mot de passe provisoire' : 'Mot de passe actuel'}
        </label>
        <input
          id={`${id}-actuel`}
          type="password"
          autoComplete="current-password"
          required
          value={actuel}
          onChange={(evenement) => setActuel(evenement.target.value)}
          className={CHAMP}
        />
      </div>

      <ChampsNouveauMotDePasse
        nouveau={nouveau}
        confirmation={confirmation}
        onNouveau={setNouveau}
        onConfirmation={setConfirmation}
      />

      {erreur !== null && (
        <p role="alert" className="text-sm whitespace-pre-line text-erreur-texte">
          {erreur}
        </p>
      )}

      <p className="text-sm text-gris-texte">
        Vous devrez ensuite vous reconnecter avec votre nouveau mot de passe.
      </p>

      <button type="submit" disabled={!peutEnvoyer} className={BOUTON_PRINCIPAL}>
        {envoiEnCours ? 'Enregistrement…' : 'Enregistrer le mot de passe'}
      </button>
      {annulation}
    </form>
  );
}
