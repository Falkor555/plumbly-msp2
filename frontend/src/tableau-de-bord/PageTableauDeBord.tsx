import { type ReactNode, useCallback, useId, useRef, useState } from 'react';
import { tableauDeBordApi } from '../api/tableauDeBord.api';
import type { Activite, Alertes, PeriodeEnJours, TempsDeTraitement } from '../api/types';
import { AlerteChargement } from '../commun/AlerteChargement';
import { libelleJourLong } from '../commun/dates';
import { useArriveeSurLaPage } from '../commun/useArriveeSurLaPage';
import { type EtatChargement, useChargement } from '../commun/useChargement';
import { useReessai } from '../commun/useReessai';
import { useSession } from '../session/session';
import { BarrePeriode } from './BarrePeriode';
import { SectionAlertes } from './SectionAlertes';
import { TableauActivite } from './TableauActivite';
import { TableauTempsDeTraitement } from './TableauTempsDeTraitement';

/**
 * Tableau de bord du bureau (US26 à US28). Les alertes viennent en tête : c'est ce que le
 * gestionnaire doit traiter d'abord. Le délai de traitement (US27) n'est lu que par un
 * administrateur : l'API le refuse au gestionnaire (403), la page ne le demande donc pas.
 */
export function PageTableauDeBord() {
  const zonePrincipale = useRef<HTMLElement>(null);
  useArriveeSurLaPage(zonePrincipale);
  const { etat: session } = useSession();
  const estAdministrateur = session.statut === 'connecte' && session.profil.role === 'ADMIN';
  // undefined : la période par défaut de l'API, le mois en cours à La Réunion.
  const [periodeDemandee, setPeriodeDemandee] = useState<PeriodeEnJours | undefined>();

  const chargerActivite = useCallback(
    (signal: AbortSignal) => tableauDeBordApi.consulterActivite(periodeDemandee, signal),
    [periodeDemandee],
  );
  const activite = useChargement<Activite>(chargerActivite);
  // La barre garde la dernière période lue pendant une relecture, pour ne pas sauter.
  const periodeAffichee = activite.dernieresDonnees;

  return (
    // Cible du focus à l'arrivée sur la page ; hors de l'ordre de tabulation.
    <main
      ref={zonePrincipale}
      tabIndex={-1}
      className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 focus:outline-none md:px-8"
    >
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Tableau de bord</h1>
        <p className="text-sm text-gris-texte">
          Interventions à traiter en priorité, puis activité de l’équipe sur une période.
        </p>
      </header>

      <SectionDuTableau titre="À traiter en priorité">
        <BlocAlertes />
      </SectionDuTableau>

      <SectionDuTableau
        titre="Activité par technicien"
        sousTitre={periodeAffichee && libellePeriode(periodeAffichee)}
      >
        {periodeAffichee && (
          <BarrePeriode
            key={`${periodeAffichee.du}/${periodeAffichee.au}`}
            periode={periodeAffichee}
            onAppliquer={setPeriodeDemandee}
          />
        )}
        <BlocCharge
          chargement={activite}
          messageChargement="Chargement de l’activité…"
          rendu={(donnees) => <TableauActivite activite={donnees} />}
        />
      </SectionDuTableau>

      {estAdministrateur && (
        <SectionDuTableau
          titre="Délai moyen de traitement"
          sousTitre="Interventions terminées sur la même période, par type."
        >
          <BlocTempsDeTraitement periode={periodeDemandee} />
        </SectionDuTableau>
      )}
    </main>
  );
}

function BlocAlertes() {
  const charger = useCallback(
    (signal: AbortSignal) => tableauDeBordApi.consulterAlertes(signal),
    [],
  );
  const alertes = useChargement<Alertes>(charger);
  return (
    <BlocCharge
      chargement={alertes}
      messageChargement="Chargement des alertes…"
      rendu={(donnees) => <SectionAlertes alertes={donnees} />}
    />
  );
}

function BlocTempsDeTraitement({ periode }: { periode: PeriodeEnJours | undefined }) {
  const charger = useCallback(
    (signal: AbortSignal) => tableauDeBordApi.consulterTempsDeTraitement(periode, signal),
    [periode],
  );
  const temps = useChargement<TempsDeTraitement>(charger);
  return (
    <BlocCharge
      chargement={temps}
      messageChargement="Chargement des délais…"
      rendu={(donnees) => <TableauTempsDeTraitement temps={donnees} />}
    />
  );
}

function SectionDuTableau({
  titre,
  sousTitre,
  children,
}: {
  titre: string;
  sousTitre?: string;
  children: ReactNode;
}) {
  const idTitre = useId();
  return (
    <section aria-labelledby={idTitre} className="space-y-3">
      <div>
        <h2 id={idTitre} className="text-lg font-semibold">
          {titre}
        </h2>
        {sousTitre && <p className="text-sm text-gris-texte">{sousTitre}</p>}
      </div>
      {children}
    </section>
  );
}

/** Chargement, erreur avec « Réessayer », puis contenu : même parcours pour chaque bloc. */
function BlocCharge<T>({
  chargement,
  messageChargement,
  rendu,
}: {
  chargement: { etat: EtatChargement<T>; recharger: () => void; dernieresDonnees: T | undefined };
  messageChargement: string;
  rendu: (donnees: T) => ReactNode;
}) {
  const { etat, recharger, dernieresDonnees } = chargement;
  const { zoneDeRepli, reessayer } = useReessai<HTMLDivElement>(recharger);
  // Pendant une relecture (nouvelle période), les données précédentes restent affichées.
  const donnees = etat.statut === 'pret' ? etat.donnees : dernieresDonnees;
  return (
    // Repli du focus après « Réessayer » ; ce bloc n'est pas dans l'ordre de tabulation.
    <div
      ref={zoneDeRepli}
      tabIndex={-1}
      aria-busy={etat.statut === 'chargement'}
      className="focus:outline-none"
    >
      {etat.statut === 'erreur' ? (
        <AlerteChargement message={etat.message} onReessayer={reessayer} />
      ) : donnees === undefined ? (
        <p role="status" className="text-sm text-gris-texte">
          {messageChargement}
        </p>
      ) : (
        rendu(donnees)
      )}
    </div>
  );
}

function libellePeriode({ du, au }: PeriodeEnJours): string {
  return du === au
    ? `Tournées du ${libelleJourLong(du)}.`
    : `Tournées du ${libelleJourLong(du)} au ${libelleJourLong(au)}.`;
}
