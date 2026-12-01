import { useId } from 'react';
import { CHAMP } from './classesFormulaire';
import { REGLES_MOT_DE_PASSE } from './reglesMotDePasse';

interface Props {
  nouveau: string;
  confirmation: string;
  onNouveau: (valeur: string) => void;
  onConfirmation: (valeur: string) => void;
}

/**
 * Nouveau mot de passe, ses règles et sa confirmation : communs au changement (US03, US05) et à la
 * réinitialisation (US04).
 */
export function ChampsNouveauMotDePasse({
  nouveau,
  confirmation,
  onNouveau,
  onConfirmation,
}: Props) {
  const id = useId();
  const confirmationDifferente = confirmation !== '' && confirmation !== nouveau;

  return (
    <>
      <div>
        <label htmlFor={`${id}-nouveau`} className="text-sm font-semibold">
          Nouveau mot de passe
        </label>
        <input
          id={`${id}-nouveau`}
          type="password"
          autoComplete="new-password"
          required
          aria-describedby={`${id}-regles`}
          value={nouveau}
          onChange={(evenement) => onNouveau(evenement.target.value)}
          className={CHAMP}
        />
        <ul id={`${id}-regles`} className="mt-2 space-y-1 text-sm">
          {REGLES_MOT_DE_PASSE.map((regle) => {
            const respectee = regle.estRespectee(nouveau);
            return (
              <li
                key={regle.libelle}
                className={respectee ? 'text-succes-texte' : 'text-gris-texte'}
              >
                <span aria-hidden="true">{respectee ? '✓' : '○'}</span> {regle.libelle}
                <span className="sr-only">{respectee ? ' : respectée' : ' : à respecter'}</span>
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <label htmlFor={`${id}-confirmation`} className="text-sm font-semibold">
          Confirmer le nouveau mot de passe
        </label>
        <input
          id={`${id}-confirmation`}
          type="password"
          autoComplete="new-password"
          required
          aria-invalid={confirmationDifferente}
          aria-describedby={confirmationDifferente ? `${id}-difference` : undefined}
          value={confirmation}
          onChange={(evenement) => onConfirmation(evenement.target.value)}
          className={CHAMP}
        />
        {confirmationDifferente && (
          <p id={`${id}-difference`} className="mt-1 text-sm text-erreur-texte">
            Les deux mots de passe ne sont pas identiques.
          </p>
        )}
      </div>
    </>
  );
}
