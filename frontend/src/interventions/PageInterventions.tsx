import { type ChangeEvent, type FormEvent, useCallback, useId, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { type FiltresInterventions, interventionsApi } from '../api/interventions.api';
import { techniciensApi } from '../api/techniciens.api';
import { lireToutesLesPages } from '../api/toutesLesPages';
import type { DateIso, FicheTechnicien, Intervention, ListePaginee } from '../api/types';
import { dateMetierCourte, jourMetier } from '../commun/dates';
import { useChargement } from '../commun/useChargement';
import { ZoneAnnonce } from '../commun/ZoneAnnonce';
import { BadgesIntervention } from '../planning/BadgesIntervention';
import {
  creneau,
  LIBELLES_STATUT,
  LIBELLES_URGENCE,
  nombreDInterventions,
  nomComplet,
} from '../planning/presentation';
import {
  type Brouillon,
  depuisBrouillon,
  erreursDuBrouillon,
  type FiltrePret,
  filtresPrets,
  lireFiltres,
  memesFiltres,
  STATUTS,
  URGENCES,
  versBrouillon,
  versParametres,
} from './filtres';
import type { EtatRetourListe } from './PageFicheIntervention';
import type { EtatApresCreation } from './PageNouvelleIntervention';
import { useExportInterventions } from './useExportInterventions';

const CHAMP =
  'mt-1 block h-11 w-full rounded border border-gray-300 bg-white px-3 text-sm text-anthracite focus-visible:border-sarcelle focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sarcelle';
const BOUTON_PRINCIPAL =
  'h-11 rounded bg-sarcelle px-4 text-sm font-semibold text-white hover:bg-sarcelle-profonde focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle';
const BOUTON_SECONDAIRE =
  'h-11 rounded border border-gray-300 bg-white px-4 text-sm font-semibold text-sarcelle-profonde hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle disabled:cursor-not-allowed disabled:opacity-50';
const CELLULE = 'px-3 py-2 align-top';
const PASTILLE =
  'h-11 rounded-full border px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle';
const PASTILLE_INACTIVE = `${PASTILLE} border-gray-300 bg-white text-sarcelle-profonde hover:bg-sarcelle-claire`;
const PASTILLE_ACTIVE = `${PASTILLE} border-sarcelle-profonde bg-sarcelle-profonde text-white`;

interface Props {
  /** Jour de La Réunion, injecté par les tests pour figer « Aujourd'hui » et « Cette semaine ». */
  aujourdhui?: DateIso;
}

/**
 * US15 : liste des interventions pour le bureau, les plus urgentes d'abord (RG18). Les filtres
 * sont gardés dans l'adresse : ils survivent au rechargement et se partagent par lien.
 * US29 : export en CSV de la liste filtrée, dans le même ordre.
 */
export function PageInterventions({ aujourdhui = jourMetier(new Date()) }: Props) {
  const [parametres, setParametres] = useSearchParams();
  const adresse = parametres.toString();
  const filtres = useMemo(() => lireFiltres(new URLSearchParams(adresse)), [adresse]);
  const charger = useCallback(
    (signal: AbortSignal) => interventionsApi.lister(filtres, signal),
    [filtres],
  );
  const { etat, recharger } = useChargement<ListePaginee<Intervention>>(charger);
  const { etat: etatTechniciens } = useChargement(lireTechniciens);
  const techniciens = etatTechniciens.statut === 'pret' ? etatTechniciens.donnees : [];
  const [annonce, setAnnonce] = useState<string | null>(null);
  const exportInterventions = useExportInterventions((nomFichier) =>
    setAnnonce(`Export prêt : le téléchargement de « ${nomFichier} » a commencé.`),
  );
  // Le refus d'un export (au-delà de 5 000 lignes) vaut pour les filtres d'alors : il disparaît
  // dès que l'utilisateur les affine, comme le message l'y invite.
  const appliquer = (nouveaux: FiltresInterventions) => {
    setAnnonce(null);
    exportInterventions.effacerErreur();
    setParametres(versParametres(nouveaux));
  };

  function exporter() {
    if (exportInterventions.enCours) return;
    // Vidée d'abord, pour qu'un second export du même fichier soit annoncé de nouveau.
    setAnnonce(null);
    exportInterventions.exporter(filtres);
  }
  // Présent seulement juste après une création : un changement de filtre le fait disparaître.
  const messageCreation = (useLocation().state as EtatApresCreation | null)?.messageCreation;

  return (
    <main className="mx-auto max-w-[1440px] space-y-4 px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Interventions</h1>
          <p className="text-sm text-gris-texte">
            Demandes des clients, les plus urgentes d’abord.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {/* aria-disabled : le bouton garde le focus pendant le téléchargement (RGAA 12.8). */}
          <button
            type="button"
            aria-disabled={exportInterventions.enCours || undefined}
            onClick={exporter}
            className={BOUTON_SECONDAIRE}
          >
            {exportInterventions.enCours ? 'Export en cours…' : 'Exporter en CSV'}
          </button>
          <Link
            to="/interventions/nouvelle"
            className={`${BOUTON_PRINCIPAL} inline-flex items-center`}
          >
            Nouvelle intervention
          </Link>
        </div>
      </header>

      <ZoneAnnonce>{annonce}</ZoneAnnonce>
      {exportInterventions.erreur && (
        <p
          role="alert"
          className="rounded border border-erreur/30 bg-erreur-fond px-4 py-3 text-sm whitespace-pre-line text-erreur-texte"
        >
          {exportInterventions.erreur}
        </p>
      )}

      {messageCreation && (
        <p
          role="status"
          className="rounded border border-sarcelle/30 bg-sarcelle-claire px-4 py-3 text-sm font-medium text-sarcelle-profonde"
        >
          {messageCreation}
        </p>
      )}

      <FiltresPrets prets={filtresPrets(aujourdhui)} actuels={filtres} onAppliquer={appliquer} />

      {/* La clé recrée le formulaire quand l'adresse change (précédent, lien partagé). */}
      <FormulaireFiltres
        key={adresse}
        initial={filtres}
        techniciens={techniciens}
        onAppliquer={appliquer}
      />

      {etat.statut === 'chargement' && (
        <p className="text-sm text-gris-texte">Chargement des interventions…</p>
      )}
      {etat.statut === 'erreur' && (
        <div
          role="alert"
          className="space-y-2 rounded border border-erreur/30 bg-erreur-fond px-4 py-3 text-sm text-erreur-texte"
        >
          <p>{etat.message}</p>
          <button type="button" onClick={recharger} className="h-11 font-semibold underline">
            Réessayer
          </button>
        </div>
      )}
      {etat.statut === 'pret' && (
        <Resultats liste={etat.donnees} onPage={(page) => appliquer({ ...filtres, page })} />
      )}
    </main>
  );
}

interface PropsFiltresPrets {
  prets: FiltrePret[];
  actuels: FiltresInterventions;
  onAppliquer: (filtres: FiltresInterventions) => void;
}

/** #49 : un clic remplit les filtres ci-dessous, qui restent modifiables (« Effacer » les retire). */
function FiltresPrets({ prets, actuels, onAppliquer }: PropsFiltresPrets) {
  return (
    <div role="group" aria-label="Filtres prêts à l’emploi" className="flex flex-wrap gap-2">
      {prets.map(({ libelle, filtres }) => {
        const actif = memesFiltres(filtres, actuels);
        return (
          <button
            key={libelle}
            type="button"
            aria-pressed={actif}
            onClick={() => onAppliquer(filtres)}
            className={actif ? PASTILLE_ACTIVE : PASTILLE_INACTIVE}
          >
            {libelle}
          </button>
        );
      })}
    </div>
  );
}

/**
 * US15 : techniciens proposés au filtre, archivés compris pour retrouver leurs anciennes
 * interventions. Hors de la portée du composant : la lecture n'est faite qu'une fois.
 */
function lireTechniciens(signal: AbortSignal): Promise<FicheTechnicien[]> {
  return lireToutesLesPages((page, limit) =>
    techniciensApi.lister({ archives: true, tri: 'nom', page, limit }, signal),
  );
}

interface PropsFormulaire {
  initial: FiltresInterventions;
  /** Vide tant que la liste n'est pas lue (ou si sa lecture échoue) : seul « Tous » est proposé. */
  techniciens: FicheTechnicien[];
  onAppliquer: (filtres: FiltresInterventions) => void;
}

function FormulaireFiltres({ initial, techniciens, onAppliquer }: PropsFormulaire) {
  const id = useId();
  const [brouillon, setBrouillon] = useState<Brouillon>(() => versBrouillon(initial));
  const [erreurs, setErreurs] = useState<string[]>([]);

  const modifier =
    (champ: keyof Brouillon) => (evenement: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setBrouillon((courant) => ({ ...courant, [champ]: evenement.target.value }));

  function soumettre(evenement: FormEvent<HTMLFormElement>): void {
    evenement.preventDefault();
    const trouvees = erreursDuBrouillon(brouillon);
    setErreurs(trouvees);
    if (trouvees.length === 0) {
      onAppliquer(depuisBrouillon(brouillon));
    }
  }

  return (
    <form
      onSubmit={soumettre}
      aria-label="Filtres des interventions"
      className="grid gap-3 rounded-lg border border-bordure bg-white p-4 sm:grid-cols-2 lg:grid-cols-7 lg:items-end"
    >
      <div className="lg:col-span-2">
        <label htmlFor={`${id}-recherche`} className="text-sm font-semibold">
          Recherche
        </label>
        <input
          id={`${id}-recherche`}
          type="search"
          placeholder="Client ou description"
          value={brouillon.recherche}
          onChange={modifier('recherche')}
          className={CHAMP}
        />
      </div>
      <div>
        <label htmlFor={`${id}-statut`} className="text-sm font-semibold">
          Statut
        </label>
        <select
          id={`${id}-statut`}
          value={brouillon.statut}
          onChange={modifier('statut')}
          className={CHAMP}
        >
          <option value="">Tous</option>
          {STATUTS.map((statut) => (
            <option key={statut} value={statut}>
              {LIBELLES_STATUT[statut]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-urgence`} className="text-sm font-semibold">
          Urgence
        </label>
        <select
          id={`${id}-urgence`}
          value={brouillon.urgence}
          onChange={modifier('urgence')}
          className={CHAMP}
        >
          <option value="">Toutes</option>
          {URGENCES.map((urgence) => (
            <option key={urgence} value={urgence}>
              {LIBELLES_URGENCE[urgence]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-technicien`} className="text-sm font-semibold">
          Technicien
        </label>
        <select
          id={`${id}-technicien`}
          value={brouillon.technicienId}
          onChange={modifier('technicienId')}
          className={CHAMP}
        >
          <option value="">Tous</option>
          {/* Filtre venu d'un lien vers un technicien que la liste n'a pas (encore) : gardé. */}
          {brouillon.technicienId !== '' &&
            !techniciens.some(
              ({ id: idTechnicien }) => String(idTechnicien) === brouillon.technicienId,
            ) && (
              <option value={brouillon.technicienId}>Technicien n° {brouillon.technicienId}</option>
            )}
          {techniciens.map((technicien) => (
            <option key={technicien.id} value={technicien.id}>
              {nomComplet(technicien)}
              {technicien.archive ? ' (archivé)' : ''}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-du`} className="text-sm font-semibold">
          Du
        </label>
        <input
          id={`${id}-du`}
          type="date"
          value={brouillon.du}
          onChange={modifier('du')}
          className={CHAMP}
        />
      </div>
      <div>
        <label htmlFor={`${id}-au`} className="text-sm font-semibold">
          Au
        </label>
        <input
          id={`${id}-au`}
          type="date"
          value={brouillon.au}
          onChange={modifier('au')}
          className={CHAMP}
        />
      </div>

      {erreurs.length > 0 && (
        <ul role="alert" className="text-sm text-erreur-texte sm:col-span-2 lg:col-span-7">
          {erreurs.map((erreur) => (
            <li key={erreur}>{erreur}</li>
          ))}
        </ul>
      )}

      <div className="flex gap-2 sm:col-span-2 lg:col-span-7">
        <button type="submit" className={BOUTON_PRINCIPAL}>
          Filtrer
        </button>
        <button
          type="button"
          onClick={() => onAppliquer({ page: 1 })}
          className={BOUTON_SECONDAIRE}
        >
          Effacer les filtres
        </button>
      </div>
    </form>
  );
}

interface PropsResultats {
  liste: ListePaginee<Intervention>;
  onPage: (page: number) => void;
}

function Resultats({ liste, onPage }: PropsResultats) {
  const { data, meta } = liste;
  // La fiche reçoit les filtres de la liste, pour que « Retour à la liste » les retrouve.
  const retour: EtatRetourListe = { retourListe: useLocation().search };
  if (meta.total === 0) {
    return (
      <p className="rounded-lg border border-bordure bg-white px-4 py-6 text-center text-sm text-gris-texte">
        Aucune intervention ne correspond à ces filtres.
      </p>
    );
  }

  return (
    <section aria-label="Résultats" className="space-y-3">
      <p className="text-sm font-medium">{nombreDInterventions(meta.total)}</p>
      <div className="overflow-x-auto rounded-lg border border-bordure bg-white">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Interventions, les plus urgentes d’abord</caption>
          <thead className="bg-fond text-xs text-gris-texte uppercase">
            <tr>
              {['État', 'Client', 'Type', 'Description', 'Créneau', 'Technicien'].map((titre) => (
                <th key={titre} scope="col" className="px-3 py-2 font-semibold">
                  {titre}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-bordure">
            {data.map((intervention) => (
              <tr key={intervention.id}>
                <td className={CELLULE}>
                  <BadgesIntervention intervention={intervention} />
                </td>
                <td className={CELLULE}>
                  <Link
                    to={`/interventions/${intervention.id}`}
                    state={retour}
                    className="font-semibold text-sarcelle-profonde underline"
                  >
                    {intervention.client.nomAffiche}
                  </Link>
                  <span className="block text-gris-texte">{intervention.adresse.ville}</span>
                </td>
                <td className={CELLULE}>{intervention.type.libelle}</td>
                <td className={`${CELLULE} max-w-xs truncate`} title={intervention.description}>
                  {intervention.description}
                </td>
                <td className={`${CELLULE} whitespace-nowrap`}>
                  {intervention.debutPrevu
                    ? `${dateMetierCourte(intervention.debutPrevu)} · ${creneau(intervention)}`
                    : 'Non planifiée'}
                </td>
                <td className={CELLULE}>
                  {intervention.tournee
                    ? nomComplet(intervention.tournee.technicien)
                    : 'Non affectée'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <nav aria-label="Pagination" className="flex items-center justify-between gap-3 text-sm">
        <button
          type="button"
          disabled={meta.page <= 1}
          onClick={() => onPage(meta.page - 1)}
          className={BOUTON_SECONDAIRE}
        >
          Précédent
        </button>
        <span>
          Page {meta.page} sur {meta.totalPages}
        </span>
        <button
          type="button"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPage(meta.page + 1)}
          className={BOUTON_SECONDAIRE}
        >
          Suivant
        </button>
      </nav>
    </section>
  );
}
