import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { tourneesApi } from '../api/tournees.api';
import type { DateIso, Intervention } from '../api/types';
import { BADGE } from '../commun/classes';
import { libelleJourLong } from '../commun/dates';
import { Fenetre } from '../commun/Fenetre';
import { messageErreur } from '../commun/messageErreur';
import type { TourneeDuPlanning } from './modele';
import { deplacer, peutChangerDePlace, peutDeplacer } from './ordreTournee';
import {
  CLASSES_STATUT,
  creneau,
  LIBELLES_STATUT,
  nombreDInterventions,
  nomComplet,
} from './presentation';

type Sens = -1 | 1;

const LIBELLES_SENS: Record<Sens, string> = { [-1]: 'Monter', 1: 'Descendre' };

interface Props {
  technicien: { prenom: string; nom: string };
  jour: DateIso;
  tournee: TourneeDuPlanning;
  /** `planningModifie` : le nouvel ordre est enregistré, le planning doit être relu. */
  onFermer: (planningModifie: boolean) => void;
}

/**
 * US22 : change l'ordre de passage d'une tournée. Seules les interventions « planifiées »
 * changent de place (RG15, RG16). L'ordre complet part en une fois à l'API, qui l'applique dans
 * une transaction (RG14). Seuls les rangs changent : les heures prévues restent les mêmes.
 * Rien n'est poussé vers le téléphone : le technicien voit l'ordre au prochain chargement de
 * « Ma tournée ».
 */
export function FenetreOrdreTournee({ technicien, jour, tournee, onFermer }: Props) {
  const idTitre = useId();
  const idDescription = useId();
  const boutonAnnuler = useRef<HTMLButtonElement>(null);
  const liste = useRef<HTMLOListElement>(null);
  const [ordre, setOrdre] = useState<Intervention[]>(tournee.interventions);
  const [aFocaliser, setAFocaliser] = useState<{ id: number; sens: Sens } | null>(null);
  const [annonce, setAnnonce] = useState('');
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const modifie = ordre.some(
    (intervention, position) => intervention.id !== tournee.interventions[position]?.id,
  );
  const annuler = useCallback(() => onFermer(false), [onFermer]);

  // Le focus suit l'intervention déplacée : sur le même bouton s'il reste actif, sinon sur
  // l'autre (arrivée en tête, elle ne peut plus monter). Sans cela, il se perdrait.
  useEffect(() => {
    if (aFocaliser === null || liste.current === null) return;
    const boutons = [
      ...liste.current.querySelectorAll<HTMLButtonElement>(
        `[data-intervention="${aFocaliser.id}"]:not(:disabled)`,
      ),
    ];
    const memeSens = boutons.find(({ dataset }) => dataset.sens === String(aFocaliser.sens));
    (memeSens ?? boutons[0])?.focus();
  }, [aFocaliser]);

  function deplacerIntervention(position: number, sens: Sens) {
    const intervention = ordre[position];
    setOrdre(deplacer(ordre, position, sens));
    setAFocaliser({ id: intervention.id, sens });
    setAnnonce(
      `${intervention.client.nomAffiche} passe en position ${position + sens + 1} sur ${ordre.length}.`,
    );
    setErreur(null);
  }

  async function enregistrer() {
    setErreur(null);
    setEnvoiEnCours(true);
    try {
      await tourneesApi.reordonner(
        tournee.id,
        ordre.map(({ id }) => id),
      );
      onFermer(true);
    } catch (cause) {
      setErreur(messageErreur(cause, 'Réordonnancement impossible'));
      setEnvoiEnCours(false);
    }
  }

  return (
    <Fenetre
      idTitre={idTitre}
      idDescription={idDescription}
      onFermer={annuler}
      focusInitial={boutonAnnuler}
      fermableParEchap={!modifie}
    >
      <header className="border-b border-bordure px-6 py-4">
        <h2 id={idTitre} className="text-lg font-semibold">
          Ordre de la tournée
        </h2>
        <p className="text-sm text-gris-texte">
          {nomComplet(technicien)} · {libelleJourLong(jour)} · {nombreDInterventions(ordre.length)}
        </p>
      </header>

      <div className="space-y-4 px-6 py-4">
        <p id={idDescription} className="text-sm text-gris-texte">
          Seuls les rangs changent : les heures prévues restent les mêmes. Une intervention en
          cours, terminée ou annulée garde sa place.
        </p>

        <ol ref={liste} aria-label="Ordre de passage" className="space-y-2">
          {ordre.map((intervention, position) => {
            const verrouillee = !peutChangerDePlace(intervention);
            const idVerrou = `${idDescription}-verrou-${intervention.id}`;
            return (
              <li
                key={intervention.id}
                className="flex items-center gap-3 rounded border border-bordure px-3 py-2 text-sm"
              >
                <span className="w-6 shrink-0 text-center font-semibold tabular-nums">
                  {position + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{intervention.client.nomAffiche}</span>
                    <span className={`${BADGE} ${CLASSES_STATUT[intervention.statut]}`}>
                      {LIBELLES_STATUT[intervention.statut]}
                    </span>
                  </p>
                  <p className="text-xs text-gris-texte tabular-nums">
                    {intervention.type.libelle} ·{' '}
                    <span className="whitespace-nowrap">{creneau(intervention)}</span>
                  </p>
                  {verrouillee && (
                    <p id={idVerrou} className="mt-1 text-xs text-gris-texte">
                      Cette intervention est {LIBELLES_STATUT[intervention.statut].toLowerCase()} :
                      sa position ne peut pas être modifiée.
                    </p>
                  )}
                </div>
                {([-1, 1] as const).map((sens) => (
                  <button
                    key={sens}
                    type="button"
                    data-intervention={intervention.id}
                    data-sens={sens}
                    onClick={() => deplacerIntervention(position, sens)}
                    disabled={envoiEnCours || !peutDeplacer(ordre, position, sens)}
                    aria-label={`${LIBELLES_SENS[sens]} ${intervention.client.nomAffiche}`}
                    aria-describedby={verrouillee ? idVerrou : undefined}
                    className="h-9 rounded border border-gray-300 bg-white px-3 text-xs font-semibold hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {LIBELLES_SENS[sens]}
                  </button>
                ))}
              </li>
            );
          })}
        </ol>

        <p className="text-sm text-gris-texte">
          Le technicien verra le nouvel ordre à la prochaine ouverture de sa tournée.
        </p>

        <p aria-live="polite" className="sr-only">
          {annonce}
        </p>

        {erreur && (
          <p
            role="alert"
            className="rounded border border-erreur/30 bg-erreur-fond px-3 py-2 text-sm text-erreur-texte"
          >
            {erreur}
          </p>
        )}
      </div>

      <div className="flex justify-end gap-2 border-t border-bordure px-6 py-4">
        <button
          ref={boutonAnnuler}
          type="button"
          onClick={annuler}
          className="h-9 rounded border border-gray-300 bg-white px-4 text-sm font-semibold hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle"
        >
          Annuler
        </button>
        <button
          type="button"
          onClick={enregistrer}
          disabled={!modifie || envoiEnCours}
          className="h-9 rounded bg-sarcelle px-4 text-sm font-semibold text-white hover:bg-sarcelle-profonde focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle disabled:cursor-not-allowed disabled:opacity-50"
        >
          {envoiEnCours ? 'Enregistrement…' : 'Enregistrer l’ordre'}
        </button>
      </div>
    </Fenetre>
  );
}
