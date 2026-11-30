/** Réponse de GET /onboarding (contrat d'API, section 6.14). */
export interface EtatGuideApi {
  /** Dernière version terminée ou passée ; null : aucune. */
  versionVue: number | null;
}
