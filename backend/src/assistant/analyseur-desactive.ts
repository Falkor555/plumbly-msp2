import { AnalyseurDeDemande, type ResultatAnalyseur } from './analyseur-de-demande.js';

/** Implémentation par défaut (IA_ACTIVEE absente ou false) : aucune donnée ne sort de l'API. */
export class AnalyseurDesactive extends AnalyseurDeDemande {
  readonly actif = false;

  // Le service ne l'appelle pas quand actif vaut false ; INDISPONIBLE garde le contrat sûr si
  // un appelant l'oublie : jamais de suggestion inventée.
  analyser(): Promise<ResultatAnalyseur> {
    return Promise.resolve({ statut: 'INDISPONIBLE' });
  }
}
