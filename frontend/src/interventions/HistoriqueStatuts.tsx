import { useCallback, useId } from 'react';
import { interventionsApi } from '../api/interventions.api';
import type { EntreeHistorique } from '../api/types';
import { AlerteChargement } from '../commun/AlerteChargement';
import { dateHeureMetier } from '../commun/dates';
import { useChargement } from '../commun/useChargement';
import { useReessai } from '../commun/useReessai';
import { LIBELLES_STATUT } from '../planning/presentation';

const LIBELLES_ROLE: Record<NonNullable<EntreeHistorique['auteur']>['role'], string> = {
  ADMIN: 'administrateur',
  GESTIONNAIRE: 'gestionnaire',
  TECHNICIEN: 'technicien',
};

interface Props {
  idIntervention: number;
}

/**
 * US19 : qui a changé le statut de l'intervention, quand, et de quel statut vers lequel (RG07),
 * lu dans le journal des actions (MongoDB), du plus récent au plus ancien. Chargé à part de la
 * fiche : un journal indisponible (503) ne doit pas empêcher de consulter ni de modifier
 * l'intervention.
 */
export function HistoriqueStatuts({ idIntervention }: Props) {
  const titre = useId();
  const charger = useCallback(
    (signal: AbortSignal) => interventionsApi.historique(idIntervention, signal),
    [idIntervention],
  );
  const { etat, recharger } = useChargement(charger);
  const { zoneDeRepli, reessayer } = useReessai<HTMLElement>(recharger);

  return (
    <section
      ref={zoneDeRepli}
      tabIndex={-1}
      aria-labelledby={titre}
      className="space-y-3 rounded-lg border border-bordure bg-white p-4 focus:outline-none"
    >
      <h2 id={titre} className="text-lg font-semibold">
        Historique des statuts
      </h2>
      {etat.statut === 'chargement' && (
        <p className="text-sm text-gris-texte">Chargement de l’historique…</p>
      )}
      {etat.statut === 'erreur' && (
        <AlerteChargement message={etat.message} onReessayer={reessayer} />
      )}
      {etat.statut === 'pret' && <ListeHistorique entrees={etat.donnees} />}
    </section>
  );
}

function ListeHistorique({ entrees }: { entrees: EntreeHistorique[] }) {
  if (entrees.length === 0) {
    return <p className="text-sm text-gris-texte">Aucun changement de statut enregistré.</p>;
  }
  return (
    <ol className="space-y-2 text-sm">
      {entrees.map((entree, index) => (
        // Deux entrées peuvent partager la même date à la seconde près : l'index les départage.
        <li key={`${entree.date}-${index}`} className="border-l-2 border-sarcelle pl-3">
          <p className="font-semibold">{evenement(entree)}</p>
          <p className="text-gris-texte">
            <time dateTime={entree.date}>{dateHeureMetier(entree.date)}</time> ·{' '}
            {auteur(entree.auteur)}
          </p>
          {entree.contexte?.motif && <p>Motif : {entree.contexte.motif}</p>}
        </li>
      ))}
    </ol>
  );
}

/** Le changement en toutes lettres : statut d'avant → statut d'après, ou la signature (US33). */
function evenement(entree: EntreeHistorique): string {
  if (entree.action === 'SIGNATURE_ENREGISTREE') return 'Signature du client enregistrée';
  const avant = entree.avant?.statut;
  const apres = entree.apres?.statut;
  if (avant && apres) return `${LIBELLES_STATUT[avant]} → ${LIBELLES_STATUT[apres]}`;
  if (apres) return LIBELLES_STATUT[apres];
  return 'Changement de statut';
}

/** Le nom est lu au moment de la consultation : un compte supprimé n'en a plus. */
function auteur(personne: EntreeHistorique['auteur']): string {
  if (!personne) return 'Auteur inconnu';
  const role = LIBELLES_ROLE[personne.role];
  if (personne.nom === null || personne.prenom === null) return `Compte supprimé (${role})`;
  return `${personne.prenom} ${personne.nom} (${role})`;
}
