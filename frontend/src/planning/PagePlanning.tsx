import { useCallback, useState } from 'react';
import { techniciensApi } from '../api/techniciens.api';
import { lireToutesLesPages } from '../api/toutesLesPages';
import { tourneesApi } from '../api/tournees.api';
import type { Competence, DateIso, Intervention, Planning } from '../api/types';
import { jourMetier, joursOuvres, libelleJourChiffres, libelleJourLong } from '../commun/dates';
import { useChargement } from '../commun/useChargement';
import { BarrePlanning } from './BarrePlanning';
import { FenetreAffectation } from './FenetreAffectation';
import { FenetreDetailIntervention } from './FenetreDetailIntervention';
import { FenetreInsertionUrgence } from './FenetreInsertionUrgence';
import { FenetreOrdreTournee } from './FenetreOrdreTournee';
import type { CaseAAffecter, TourneeAOrdonner } from './modele';
import { deplacer, periodeAffichee, type Vue } from './navigation';
import { PlanningJour } from './PlanningJour';
import { PlanningSemaine } from './PlanningSemaine';

interface Props {
  /** Jour de La Réunion à afficher au départ ; aujourd'hui par défaut. Fixé dans les tests. */
  aujourdhui?: DateIso;
}

const AUCUNE_COMPETENCE: Competence[] = [];

/** US13 : la liste de référence alimente le sélecteur ; s'il échoue, le filtre est masqué. */
function lireCompetences(signal: AbortSignal): Promise<Competence[]> {
  return techniciensApi.listerCompetences(signal);
}

/**
 * US13 : identifiants des techniciens qui ont la compétence (GET /technicians?competence=). Le
 * planning ne porte pas les compétences : on les lit à part, seulement quand le filtre est choisi.
 */
function lireTitulaires(competenceId: number, signal: AbortSignal): Promise<ReadonlySet<number>> {
  return lireToutesLesPages((page, limit) =>
    techniciensApi.lister({ competence: competenceId, page, limit }, signal),
  ).then((fiches) => new Set(fiches.map(({ id }) => id)));
}

function titre(vue: Vue, du: DateIso, au: DateIso): string {
  if (vue === 'jour') return libelleJourLong(du);
  return `Semaine du ${libelleJourChiffres(du)} au ${libelleJourChiffres(au)}`;
}

/** US23 : planning jour / semaine des techniciens, pour le gestionnaire. */
export function PagePlanning({ aujourdhui = jourMetier(new Date()) }: Props) {
  const [vue, setVue] = useState<Vue>('semaine');
  const [jour, setJour] = useState<DateIso>(aujourdhui);
  const [technicienId, setTechnicienId] = useState<number | null>(null);
  const [competenceId, setCompetenceId] = useState<number | null>(null);
  const [caseAAffecter, setCaseAAffecter] = useState<CaseAAffecter | null>(null);
  const [tourneeAOrdonner, setTourneeAOrdonner] = useState<TourneeAOrdonner | null>(null);
  const [tourneeUrgence, setTourneeUrgence] = useState<TourneeAOrdonner | null>(null);
  const [interventionDetaillee, setInterventionDetaillee] = useState<Intervention | null>(null);
  const fermerDetail = useCallback(() => setInterventionDetaillee(null), []);
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const { du, au } = periodeAffichee(vue, jour);
  const chargerPlanning = useCallback(
    (signal: AbortSignal) => tourneesApi.consulterPlanning({ du, au }, signal),
    [du, au],
  );
  const { etat, recharger } = useChargement<Planning>(chargerPlanning);

  const { etat: etatCompetences } = useChargement<Competence[]>(lireCompetences);
  const chargerTitulaires = useCallback(
    (signal: AbortSignal) =>
      competenceId === null ? Promise.resolve(null) : lireTitulaires(competenceId, signal),
    [competenceId],
  );
  const { etat: etatTitulaires } = useChargement<ReadonlySet<number> | null>(chargerTitulaires);
  const titulaires = etatTitulaires.statut === 'pret' ? etatTitulaires.donnees : null;

  // Les filtres s'appliquent à l'écran : la liste du sélecteur garde ainsi tous les techniciens.
  const techniciens = etat.statut === 'pret' ? etat.donnees.techniciens : [];
  const techniciensAffiches = techniciens.filter(
    ({ id }) =>
      (technicienId === null || id === technicienId) && (titulaires === null || titulaires.has(id)),
  );
  const filtreCompetenceSansResultat =
    competenceId !== null && titulaires !== null && techniciensAffiches.length === 0;

  const tourneeDetaillee =
    interventionDetaillee === null
      ? undefined
      : techniciens
          .flatMap(({ tournees }) => tournees)
          .find(({ interventions }) =>
            interventions.some(({ id }) => id === interventionDetaillee.id),
          )?.id;

  const apresRetrait = useCallback(() => {
    setInterventionDetaillee(null);
    setConfirmation('Intervention retirée de la tournée : elle est de nouveau à planifier.');
    recharger();
  }, [recharger]);

  const fermerAffectation = useCallback(
    (planningModifie: boolean) => {
      setCaseAAffecter(null);
      if (planningModifie) recharger();
    },
    [recharger],
  );

  const fermerOrdre = useCallback(
    (planningModifie: boolean) => {
      setTourneeAOrdonner(null);
      if (planningModifie) recharger();
    },
    [recharger],
  );

  const fermerUrgence = useCallback(
    (planningModifie: boolean) => {
      setTourneeUrgence(null);
      if (planningModifie) recharger();
    },
    [recharger],
  );

  return (
    <main className="mx-auto max-w-[1440px] space-y-4 px-4 py-6 md:px-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Planning</h1>
        <p className="text-sm text-gris-texte">Tournées des techniciens, heure de La Réunion.</p>
      </header>

      <BarrePlanning
        titrePeriode={titre(vue, du, au)}
        vue={vue}
        onChangerVue={setVue}
        onPrecedent={() => setJour(deplacer(vue, jour, -1))}
        onSuivant={() => setJour(deplacer(vue, jour, 1))}
        onAujourdhui={() => setJour(aujourdhui)}
        techniciens={techniciens}
        technicienId={technicienId}
        onFiltrer={setTechnicienId}
        competences={
          etatCompetences.statut === 'pret' ? etatCompetences.donnees : AUCUNE_COMPETENCE
        }
        competenceId={competenceId}
        onFiltrerCompetence={setCompetenceId}
      />

      {competenceId !== null && etatTitulaires.statut === 'erreur' && (
        <p role="alert" className="text-sm text-erreur-texte">
          Filtre par compétence indisponible : {etatTitulaires.message}
        </p>
      )}
      {filtreCompetenceSansResultat && (
        <p role="status" className="text-sm text-gris-texte">
          Aucun technicien affiché n’a cette compétence.
        </p>
      )}

      <p role="status" className="text-sm font-medium text-sarcelle-profonde empty:hidden">
        {confirmation}
      </p>

      {etat.statut === 'chargement' && (
        <p data-guide-attente className="text-sm text-gris-texte">
          Chargement du planning…
        </p>
      )}
      {etat.statut === 'erreur' && (
        <div
          role="alert"
          data-guide-attente
          className="flex items-center gap-3 rounded border border-erreur/30 bg-erreur-fond px-4 py-3 text-sm text-erreur-texte"
        >
          {etat.message}
          <button type="button" onClick={recharger} className="ml-auto font-semibold underline">
            Réessayer
          </button>
        </div>
      )}
      {etat.statut === 'pret' && techniciens.length === 0 && (
        <p className="rounded-lg border border-bordure bg-white px-4 py-6 text-center text-sm text-gris-texte">
          Aucun technicien actif.
        </p>
      )}
      {etat.statut === 'pret' &&
        techniciens.length > 0 &&
        (vue === 'semaine' ? (
          <PlanningSemaine
            jours={joursOuvres(du)}
            techniciens={techniciensAffiches}
            aujourdhui={aujourdhui}
            onAffecter={setCaseAAffecter}
            onOuvrirIntervention={setInterventionDetaillee}
            onOuvrirJour={(jourChoisi) => {
              setJour(jourChoisi);
              setVue('jour');
            }}
          />
        ) : (
          <PlanningJour
            jour={du}
            techniciens={techniciensAffiches}
            onAffecter={setCaseAAffecter}
            onOrdonner={setTourneeAOrdonner}
            onInsererUrgence={setTourneeUrgence}
            onOuvrirIntervention={setInterventionDetaillee}
          />
        ))}

      {interventionDetaillee && (
        <FenetreDetailIntervention
          intervention={interventionDetaillee}
          onFermer={fermerDetail}
          tourneeId={tourneeDetaillee}
          onRetiree={apresRetrait}
        />
      )}

      {caseAAffecter && (
        <FenetreAffectation caseAAffecter={caseAAffecter} onFermer={fermerAffectation} />
      )}
      {tourneeAOrdonner && <FenetreOrdreTournee {...tourneeAOrdonner} onFermer={fermerOrdre} />}
      {tourneeUrgence && <FenetreInsertionUrgence {...tourneeUrgence} onFermer={fermerUrgence} />}
    </main>
  );
}
