import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { EcranChargement } from './commun/EcranChargement';
import { TitreDeLaPage } from './commun/TitreDeLaPage';
import { PageConnexion } from './connexion/PageConnexion';
import { FournisseurGuide } from './guide/FournisseurGuide';
import { MiseEnPage } from './mise-en-page/MiseEnPage';
import { PageMotDePasse } from './mot-de-passe/PageMotDePasse';
import { PageMotDePasseOublie } from './mot-de-passe/PageMotDePasseOublie';
import { PageReinitialisation } from './mot-de-passe/PageReinitialisation';
import { FournisseurSession } from './session/FournisseurSession';
import { RedirectionAccueil } from './session/RedirectionAccueil';
import { RouteProtegee } from './session/RouteProtegee';
import { AccueilPublic } from './vitrine/AccueilPublic';

// Écrans chargés à la demande : la page de connexion ne télécharge pas le code du planning,
// et un technicien ne télécharge pas les écrans du bureau (et inversement).
const PageClients = lazy(() =>
  import('./clients/PageClients').then((m) => ({ default: m.PageClients })),
);
const PageFicheClient = lazy(() =>
  import('./clients/PageFicheClient').then((m) => ({ default: m.PageFicheClient })),
);
const PageFicheIntervention = lazy(() =>
  import('./interventions/PageFicheIntervention').then((m) => ({
    default: m.PageFicheIntervention,
  })),
);
const PageInterventions = lazy(() =>
  import('./interventions/PageInterventions').then((m) => ({ default: m.PageInterventions })),
);
const PageNouvelleIntervention = lazy(() =>
  import('./interventions/PageNouvelleIntervention').then((m) => ({
    default: m.PageNouvelleIntervention,
  })),
);
const PageComptes = lazy(() =>
  import('./comptes/PageComptes').then((m) => ({ default: m.PageComptes })),
);
const PageTypesIntervention = lazy(() =>
  import('./types-intervention/PageTypesIntervention').then((m) => ({
    default: m.PageTypesIntervention,
  })),
);
const PageMonCompte = lazy(() =>
  import('./mon-compte/PageMonCompte').then((m) => ({ default: m.PageMonCompte })),
);
const PageMaTournee = lazy(() =>
  import('./ma-tournee/PageMaTournee').then((m) => ({ default: m.PageMaTournee })),
);
const PagePlanning = lazy(() =>
  import('./planning/PagePlanning').then((m) => ({ default: m.PagePlanning })),
);
const PageTableauDeBord = lazy(() =>
  import('./tableau-de-bord/PageTableauDeBord').then((m) => ({ default: m.PageTableauDeBord })),
);
const PageFicheTechnicien = lazy(() =>
  import('./techniciens/PageFicheTechnicien').then((m) => ({ default: m.PageFicheTechnicien })),
);
const PageTechniciens = lazy(() =>
  import('./techniciens/PageTechniciens').then((m) => ({ default: m.PageTechniciens })),
);
const PageConfidentialite = lazy(() =>
  import('./vitrine/PageConfidentialite').then((m) => ({ default: m.PageConfidentialite })),
);

const ROLES_BUREAU = ['ADMIN', 'GESTIONNAIRE'] as const;
const ROLES_TERRAIN = ['TECHNICIEN'] as const;
const TOUS_LES_ROLES = [...ROLES_BUREAU, ...ROLES_TERRAIN] as const;

/**
 * Routes de l'application (#9, #14). La protection des pages est un confort d'affichage :
 * la sécurité est assurée par l'API (401 sans jeton, 403 pour un rôle non autorisé).
 */
export default function App() {
  return (
    <BrowserRouter>
      <TitreDeLaPage />
      <FournisseurSession>
        <FournisseurGuide>
          <Suspense fallback={<EcranChargement />}>
            <Routes>
              <Route path="/" element={<AccueilPublic />} />
              <Route path="/connexion" element={<PageConnexion />} />
              <Route path="/confidentialite" element={<PageConfidentialite />} />
              <Route path="/mot-de-passe" element={<PageMotDePasse />} />
              <Route path="/mot-de-passe-oublie" element={<PageMotDePasseOublie />} />
              <Route path="/reinitialiser-mot-de-passe" element={<PageReinitialisation />} />
              <Route element={<RouteProtegee roles={ROLES_BUREAU} />}>
                <Route element={<MiseEnPage />}>
                  <Route path="/tableau-de-bord" element={<PageTableauDeBord />} />
                  <Route path="/planning" element={<PagePlanning />} />
                  <Route path="/interventions" element={<PageInterventions />} />
                  <Route path="/interventions/nouvelle" element={<PageNouvelleIntervention />} />
                  <Route path="/interventions/:id" element={<PageFicheIntervention />} />
                  <Route path="/clients" element={<PageClients />} />
                  <Route path="/clients/:id" element={<PageFicheClient />} />
                  <Route path="/techniciens" element={<PageTechniciens />} />
                  <Route path="/techniciens/:id" element={<PageFicheTechnicien />} />
                </Route>
              </Route>
              <Route element={<RouteProtegee roles={ROLES_TERRAIN} />}>
                <Route element={<MiseEnPage />}>
                  <Route path="/ma-tournee" element={<PageMaTournee />} />
                </Route>
              </Route>
              <Route element={<RouteProtegee roles={TOUS_LES_ROLES} />}>
                <Route element={<MiseEnPage />}>
                  <Route path="/mon-compte" element={<PageMonCompte />} />
                  {/* Ouvertes à tous : chaque page dit elle-même qu'elle est réservée aux administrateurs. */}
                  <Route path="/comptes" element={<PageComptes />} />
                  <Route path="/types-intervention" element={<PageTypesIntervention />} />
                </Route>
              </Route>
              <Route path="*" element={<RedirectionAccueil />} />
            </Routes>
          </Suspense>
        </FournisseurGuide>
      </FournisseurSession>
    </BrowserRouter>
  );
}
