import { useState } from 'react';
import { type CriteresExportInterventions, interventionsApi } from '../api/interventions.api';
import { messageErreur } from '../commun/messageErreur';

export interface ExportInterventions {
  enCours: boolean;
  /** Refus de l'API (400 au-delà de 5 000 lignes) affiché tel quel, ou texte générique. */
  erreur: string | null;
  exporter: (criteres: CriteresExportInterventions) => void;
  /** Le refus porte sur les filtres de l'export : il ne vaut plus quand ils changent. */
  effacerErreur: () => void;
}

/**
 * US29 : téléchargement de la liste en CSV avec les filtres affichés. Un seul export à la fois :
 * un second clic pendant le téléchargement est sans effet.
 */
export function useExportInterventions(
  onExporte: (nomFichier: string) => void,
): ExportInterventions {
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function exporter(criteres: CriteresExportInterventions): Promise<void> {
    if (enCours) return;
    setEnCours(true);
    setErreur(null);
    try {
      onExporte(await interventionsApi.exporter(criteres));
    } catch (cause) {
      setErreur(messageErreur(cause, 'Export des interventions impossible'));
    } finally {
      setEnCours(false);
    }
  }

  return {
    enCours,
    erreur,
    exporter: (criteres) => void exporter(criteres),
    effacerErreur: () => setErreur(null),
  };
}
