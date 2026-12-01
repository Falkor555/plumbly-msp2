import { type FormEvent, useState } from 'react';
import type { PeriodeEnJours } from '../api/types';
import { BOUTON_PRINCIPAL } from '../commun/classes';
import { ChampSaisie } from '../commun/ChampSaisie';
import { erreurDePeriode } from './presentation';

/** Même limite que l'API (backend/src/reporting/reporting.validation.ts). */
export const JOURS_DE_REPORTING_MAXIMUM = 366;

interface Props {
  /** Période affichée, renvoyée par l'API : elle pré-remplit les deux champs. */
  periode: PeriodeEnJours;
  onAppliquer: (periode: PeriodeEnJours) => void;
}

/**
 * Choix de la période de l'activité et des délais (US26, US27). La page la remonte avec une clé
 * par période affichée : les champs repartent alors de la période réellement lue.
 */
export function BarrePeriode({ periode, onAppliquer }: Props) {
  const [saisie, setSaisie] = useState<PeriodeEnJours>(periode);
  const [erreur, setErreur] = useState<string | null>(null);

  function appliquer(evenement: FormEvent) {
    evenement.preventDefault();
    const motif = erreurDePeriode(saisie, JOURS_DE_REPORTING_MAXIMUM);
    setErreur(motif);
    if (motif === null) onAppliquer(saisie);
  }

  return (
    <form
      aria-label="Période"
      onSubmit={appliquer}
      noValidate
      className="flex flex-wrap items-end gap-3 rounded border border-bordure bg-white p-4"
    >
      <ChampSaisie
        type="date"
        libelle="Du"
        valeur={saisie.du}
        onChanger={(du) => setSaisie((courante) => ({ ...courante, du }))}
        max="9999-12-31"
        erreur={erreur ?? undefined}
      />
      <ChampSaisie
        type="date"
        libelle="Au"
        valeur={saisie.au}
        onChanger={(au) => setSaisie((courante) => ({ ...courante, au }))}
        max="9999-12-31"
      />
      <button type="submit" className={BOUTON_PRINCIPAL}>
        Afficher
      </button>
    </form>
  );
}
