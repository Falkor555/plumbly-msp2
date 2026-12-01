import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ErreurApi } from '../api/erreurs';
import { LIEN } from '../commun/classes';
import { messageErreur } from '../commun/messageErreur';
import { useSession } from '../session/session';
import { CadrePublic } from './CadrePublic';
import { ChampsNouveauMotDePasse } from './ChampsNouveauMotDePasse';
import { BOUTON_PRINCIPAL } from './classesFormulaire';
import { respecteLaPolitique } from './reglesMotDePasse';
import { useJetonDuLien } from './useJetonDuLien';

interface Echec {
  message: string;
  /** 400 : le lien ne marchera plus, il faut en redemander un. */
  lienRefuse: boolean;
}

function LienNouvelleDemande() {
  return (
    <p className="text-center text-sm">
      <Link to="/mot-de-passe-oublie" className={LIEN}>
        Faire une nouvelle demande
      </Link>
    </p>
  );
}

/** US04 : choix d'un nouveau mot de passe avec le lien reçu par e-mail. */
export function PageReinitialisation() {
  const jeton = useJetonDuLien();

  return (
    <CadrePublic titre="Réinitialiser le mot de passe">
      {jeton === null ? (
        <>
          <p className="text-center text-sm">
            Ce lien est incomplet. Rouvrez celui de votre e-mail, ou demandez-en un nouveau.
          </p>
          <LienNouvelleDemande />
        </>
      ) : (
        // La clé repart d'un formulaire vide si un autre lien est ouvert dans le même onglet.
        <FormulaireReinitialisation key={jeton} jeton={jeton} />
      )}
    </CadrePublic>
  );
}

function FormulaireReinitialisation({ jeton }: { jeton: string }) {
  const { reinitialiserMotDePasse } = useSession();
  const naviguer = useNavigate();
  const [nouveau, setNouveau] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [echec, setEchec] = useState<Echec | null>(null);

  const peutEnvoyer = respecteLaPolitique(nouveau) && nouveau === confirmation && !envoiEnCours;

  async function soumettre(evenement: FormEvent<HTMLFormElement>): Promise<void> {
    evenement.preventDefault();
    if (!peutEnvoyer) {
      return;
    }
    setEchec(null);
    setEnvoiEnCours(true);
    try {
      await reinitialiserMotDePasse(jeton, nouveau);
      // La page de connexion affiche le message de succès, porté par la session.
      await naviguer('/connexion', { replace: true });
    } catch (cause) {
      setEchec({
        message: messageErreur(cause, 'Réinitialisation du mot de passe'),
        lienRefuse: cause instanceof ErreurApi && cause.statut === 400,
      });
      setEnvoiEnCours(false);
    }
  }

  return (
    <form onSubmit={(evenement) => void soumettre(evenement)} className="space-y-4">
      <ChampsNouveauMotDePasse
        nouveau={nouveau}
        confirmation={confirmation}
        onNouveau={setNouveau}
        onConfirmation={setConfirmation}
      />

      {echec !== null && (
        <p role="alert" className="text-sm whitespace-pre-line text-erreur-texte">
          {echec.message}
        </p>
      )}
      {echec?.lienRefuse && <LienNouvelleDemande />}

      <button type="submit" disabled={!peutEnvoyer} className={BOUTON_PRINCIPAL}>
        {envoiEnCours ? 'Enregistrement…' : 'Enregistrer le mot de passe'}
      </button>
    </form>
  );
}
