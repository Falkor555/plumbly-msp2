const NOM_APPLICATION = 'Plumbly';

/** Titre de chaque route, dans l'ordre de `App.tsx`. Les fiches (`/clients/12`) ont un titre commun. */
const TITRES: ReadonlyArray<readonly [RegExp, string]> = [
  [/^\/$/, 'Accueil'],
  [/^\/connexion$/, 'Connexion'],
  [/^\/mot-de-passe$/, 'Mot de passe provisoire'],
  [/^\/mot-de-passe-oublie$/, 'Mot de passe oublié'],
  [/^\/reinitialiser-mot-de-passe$/, 'Nouveau mot de passe'],
  [/^\/tableau-de-bord$/, 'Tableau de bord'],
  [/^\/planning$/, 'Planning'],
  [/^\/interventions$/, 'Interventions'],
  [/^\/interventions\/nouvelle$/, 'Nouvelle intervention'],
  [/^\/interventions\/[^/]+$/, 'Fiche intervention'],
  [/^\/clients$/, 'Clients'],
  [/^\/clients\/[^/]+$/, 'Fiche client'],
  [/^\/techniciens$/, 'Techniciens'],
  [/^\/techniciens\/[^/]+$/, 'Fiche technicien'],
  [/^\/ma-tournee$/, 'Ma tournée'],
  [/^\/mon-compte$/, 'Mon compte'],
  [/^\/comptes$/, 'Comptes'],
  [/^\/types-intervention$/, 'Types d’intervention'],
];

/**
 * Titre de l'onglet pour un chemin (RGAA 8.6 : chaque page a un titre pertinent).
 * Un chemin inconnu garde le seul nom de l'application.
 */
export function titreDeLaPage(chemin: string): string {
  const cheminSansBarreFinale = chemin.length > 1 ? chemin.replace(/\/+$/, '') : chemin;
  const titre = TITRES.find(([motif]) => motif.test(cheminSansBarreFinale))?.[1];
  return titre === undefined ? NOM_APPLICATION : `${titre} – ${NOM_APPLICATION}`;
}
