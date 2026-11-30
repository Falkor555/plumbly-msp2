import { useId, useState } from 'react';
import { assistantApi } from '../api/assistant.api';
import type { MotifSansSuggestion, SuggestionIntervention } from '../api/types';
import { messageErreur } from '../commun/messageErreur';

/** Limite du contrat (docs/api.md, 6.15). */
const LONGUEUR_DEMANDE_MAX = 2000;

const BOUTON =
  'inline-flex h-11 items-center rounded border border-sarcelle bg-white px-4 text-sm font-semibold text-sarcelle-profonde hover:bg-sarcelle-claire focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle disabled:cursor-not-allowed disabled:opacity-50';
const CHAMP =
  'mt-1 block w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm text-anthracite focus-visible:border-sarcelle focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sarcelle';

const MESSAGE_PREREMPLI =
  'Champs pré-remplis à partir de la demande : relisez-les et corrigez-les avant de créer l’intervention.';

/** Sans suggestion, ce n'est pas une erreur : le formulaire reste à remplir à la main. */
const MESSAGES_SANS_SUGGESTION: Record<MotifSansSuggestion, string> = {
  IA_DESACTIVEE: 'Le pré-remplissage n’est pas activé : remplissez les champs à la main.',
  INSUFFISANT:
    'La demande est trop vague pour un pré-remplissage : précisez-la, ou remplissez les champs à la main.',
  INDISPONIBLE: 'Pré-remplissage indisponible pour le moment : remplissez les champs à la main.',
};

interface Props {
  /** Client choisi : l'API retire ses données connues du texte avant l'analyse. */
  clientId: number | undefined;
  onSuggestion: (suggestion: SuggestionIntervention) => void;
}

/**
 * US30 (ADR 0012) : la gestionnaire colle le texte d'une demande et demande un pré-remplissage.
 * La suggestion remplit les champs, que la gestionnaire relit ; rien n'est créé sans son clic sur
 * « Créer l’intervention ».
 */
export function AssistantSaisie({ clientId, onSuggestion }: Props) {
  const id = useId();
  const [texte, setTexte] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState('');

  async function preremplir(): Promise<void> {
    if (enCours) return;
    if (texte.trim() === '') {
      setMessage('Collez d’abord le texte de la demande du client.');
      return;
    }
    setEnCours(true);
    setMessage('');
    try {
      const reponse = await assistantApi.analyserDemande({ texte: texte.trim(), clientId });
      if (reponse.suggestion === null) {
        setMessage(MESSAGES_SANS_SUGGESTION[reponse.motif]);
      } else {
        onSuggestion(reponse.suggestion);
        setMessage(MESSAGE_PREREMPLI);
      }
    } catch (erreur) {
      setMessage(messageErreur(erreur, 'Pré-remplissage d’une intervention'));
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="space-y-2 rounded border border-bordure bg-fond p-3">
      <label htmlFor={`${id}-demande`} className="text-sm font-semibold">
        Texte de la demande (facultatif)
      </label>
      <p id={`${id}-aide`} className="text-xs text-gris-texte">
        Collez l’e-mail ou vos notes d’appel : « Pré-remplir » propose le type, l’urgence, la durée
        et la description. Les coordonnées du client sont retirées avant l’analyse.
      </p>
      <textarea
        id={`${id}-demande`}
        rows={3}
        maxLength={LONGUEUR_DEMANDE_MAX}
        value={texte}
        onChange={(evenement) => setTexte(evenement.target.value)}
        aria-describedby={`${id}-aide`}
        className={CHAMP}
      />
      <button type="button" onClick={preremplir} disabled={enCours} className={BOUTON}>
        {enCours ? 'Analyse…' : 'Pré-remplir'}
      </button>
      {/* Région toujours présente : son changement de contenu est annoncé (RGAA 7.5). */}
      <p role="status" aria-label="Pré-remplissage" className="text-sm text-anthracite">
        {message}
      </p>
    </div>
  );
}
