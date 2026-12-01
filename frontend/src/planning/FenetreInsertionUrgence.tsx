import { useCallback, useId, useRef, useState } from 'react';
import { interventionsApi } from '../api/interventions.api';
import { type ResultatInsertionUrgente, tourneesApi } from '../api/tournees.api';
import type { DateIso, Intervention } from '../api/types';
import { BOUTON_PRINCIPAL, BOUTON_SECONDAIRE, CHAMP_DE_SAISIE } from '../commun/classes';
import { heureMetier, libelleJourLong, versInstant } from '../commun/dates';
import { Fenetre } from '../commun/Fenetre';
import { messageErreur } from '../commun/messageErreur';
import { useChargement } from '../commun/useChargement';
import type { TourneeDuPlanning } from './modele';
import { peutChangerDePlace } from './ordreTournee';
import { LIBELLES_URGENCE, nomComplet } from './presentation';

const HEURE_PROPOSEE = '08:00';

interface Props {
  technicien: { prenom: string; nom: string };
  jour: DateIso;
  tournee: TourneeDuPlanning;
  /** `planningModifie` : l'urgence est insérée, le planning doit être relu. */
  onFermer: (planningModifie: boolean) => void;
}

interface Position {
  rang: number;
  libelle: string;
  /** Heure proposée : celle de l'étape qu'on précède, sinon la fin de la tournée. */
  heure: string;
}

/**
 * Positions où l'urgence peut aller : avant une étape « planifiée », ou en fin de tournée. Comme
 * l'API (RG15, RG16), pas avant une étape démarrée ou terminée, ni avant une étape qui la suit.
 */
function positionsPossibles(interventions: Intervention[]): Position[] {
  const derniere = interventions.at(-1);
  const positions: Position[] = [
    {
      rang: interventions.length + 1,
      libelle: 'En fin de tournée',
      heure: derniere?.finPrevue ? heureMetier(derniere.finPrevue) : HEURE_PROPOSEE,
    },
  ];
  for (let index = interventions.length - 1; index >= 0; index -= 1) {
    const etape = interventions[index];
    if (!peutChangerDePlace(etape)) break;
    const heure = etape.debutPrevu ? heureMetier(etape.debutPrevu) : HEURE_PROPOSEE;
    positions.unshift({
      rang: index + 1,
      libelle: `Avant l’étape ${index + 1} : ${etape.client.nomAffiche} (${heure})`,
      heure,
    });
  }
  return positions;
}

function libelleIntervention(intervention: Intervention): string {
  const urgence =
    intervention.urgence === 'NORMALE' ? '' : ` · ${LIBELLES_URGENCE[intervention.urgence]}`;
  return `${intervention.client.nomAffiche} · ${intervention.type.libelle} · ${intervention.dureeEstimeeMin} min${urgence}`;
}

/**
 * US25 : insère une intervention à planifier dans une tournée déjà planifiée. Le décalage des
 * étapes suivantes est d'abord calculé par l'API sans rien enregistrer (simulation) ; il n'est
 * enregistré qu'une fois validé. Les étapes qui finiraient après 19 h sont signalées.
 */
export function FenetreInsertionUrgence({ technicien, jour, tournee, onFermer }: Props) {
  const idTitre = useId();
  const idApercu = useId();
  const premierChamp = useRef<HTMLSelectElement>(null);
  const chargerInterventions = useCallback(
    (signal: AbortSignal) => interventionsApi.listerAPlanifier(signal),
    [],
  );
  const { etat } = useChargement(chargerInterventions);
  const positions = positionsPossibles(tournee.interventions);
  const [interventionId, setInterventionId] = useState('');
  const [rang, setRang] = useState(positions[0].rang);
  const [heure, setHeure] = useState(positions[0].heure);
  const [apercu, setApercu] = useState<ResultatInsertionUrgente | null>(null);
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  /** Tout changement de saisie rend l'aperçu caduc : il faut le recalculer avant de valider. */
  function modifier(changement: () => void) {
    changement();
    setApercu(null);
    setErreur(null);
  }

  function choisirPosition(valeur: string) {
    const position = positions.find((candidate) => candidate.rang === Number(valeur));
    if (!position) return;
    modifier(() => {
      setRang(position.rang);
      setHeure(position.heure);
    });
  }

  async function envoyer(simulation: boolean) {
    setErreur(null);
    setEnvoiEnCours(true);
    try {
      const resultat = await tourneesApi.insererUrgence(
        tournee.id,
        {
          interventionId: Number(interventionId),
          ordreTournee: rang,
          debutPrevu: versInstant(jour, heure),
        },
        simulation,
      );
      if (!simulation) {
        onFermer(true);
        return;
      }
      setApercu(resultat);
    } catch (cause) {
      setApercu(null);
      setErreur(messageErreur(cause, 'Insertion de l’urgence impossible'));
    }
    setEnvoiEnCours(false);
  }

  const interventions = etat.statut === 'pret' ? etat.donnees.data : [];
  const saisieComplete = interventionId !== '' && heure !== '';

  return (
    <Fenetre
      idTitre={idTitre}
      onFermer={() => onFermer(false)}
      focusInitial={premierChamp}
      fermableParEchap={!envoiEnCours}
    >
      <header className="border-b border-bordure px-4 py-4 sm:px-6">
        <h2 id={idTitre} className="text-lg font-semibold">
          Insérer une urgence
        </h2>
        <p className="text-sm text-gris-texte">
          {nomComplet(technicien)} · {libelleJourLong(jour)}
        </p>
      </header>

      <div className="space-y-4 px-4 py-4 sm:px-6">
        {etat.statut === 'chargement' && (
          <p className="text-sm text-gris-texte">Chargement des interventions à planifier…</p>
        )}
        {etat.statut === 'erreur' && (
          <p role="alert" className="text-sm text-erreur-texte">
            {etat.message}
          </p>
        )}
        {etat.statut === 'pret' && interventions.length === 0 && (
          <p className="text-sm text-gris-texte">Aucune intervention n’attend d’être planifiée.</p>
        )}

        <label className="block text-xs font-medium">
          Intervention à insérer
          <select
            ref={premierChamp}
            value={interventionId}
            disabled={envoiEnCours || interventions.length === 0}
            onChange={(evenement) => modifier(() => setInterventionId(evenement.target.value))}
            className={CHAMP_DE_SAISIE}
          >
            <option value="">Choisir une intervention</option>
            {interventions.map((intervention) => (
              <option key={intervention.id} value={intervention.id}>
                {libelleIntervention(intervention)}
              </option>
            ))}
          </select>
        </label>

        <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
          <label className="block text-xs font-medium">
            Position dans la tournée
            <select
              value={rang}
              disabled={envoiEnCours}
              onChange={(evenement) => choisirPosition(evenement.target.value)}
              className={CHAMP_DE_SAISIE}
            >
              {positions.map((position) => (
                <option key={position.rang} value={position.rang}>
                  {position.libelle}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-medium">
            Heure de début
            <input
              type="time"
              value={heure}
              disabled={envoiEnCours}
              onChange={(evenement) => modifier(() => setHeure(evenement.target.value))}
              className={`${CHAMP_DE_SAISIE} tabular-nums`}
            />
          </label>
        </div>

        <div id={idApercu} aria-live="polite">
          {apercu && <ApercuDuDecalage apercu={apercu} />}
        </div>

        {erreur && (
          <p
            role="alert"
            className="rounded border border-erreur/30 bg-erreur-fond px-3 py-2 text-sm text-erreur-texte"
          >
            {erreur}
          </p>
        )}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => onFermer(false)}
            disabled={envoiEnCours}
            className={BOUTON_SECONDAIRE}
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={() => void envoyer(true)}
            disabled={!saisieComplete || envoiEnCours}
            className={BOUTON_SECONDAIRE}
          >
            Calculer le décalage
          </button>
          <button
            type="button"
            onClick={() => void envoyer(false)}
            disabled={apercu === null || envoiEnCours}
            aria-describedby={apercu ? idApercu : undefined}
            className={BOUTON_PRINCIPAL}
          >
            {envoiEnCours && apercu ? 'Insertion en cours…' : 'Valider l’insertion'}
          </button>
        </div>
      </div>
    </Fenetre>
  );
}

/** Décalage proposé par l'API, à valider ou à refaire avec une autre heure ou position. */
function ApercuDuDecalage({ apercu }: { apercu: ResultatInsertionUrgente }) {
  const client = (id: number) =>
    apercu.tournee.interventions.find((intervention) => intervention.id === id)?.client
      .nomAffiche ?? `Intervention n° ${id}`;
  return (
    <section aria-label="Décalage proposé" className="space-y-2 rounded border border-bordure p-3">
      <h3 className="text-sm font-semibold">Décalage proposé</h3>
      {apercu.decalees.length === 0 ? (
        <p className="text-sm">Aucune étape n’est décalée.</p>
      ) : (
        <ul className="space-y-1 text-sm tabular-nums">
          {apercu.decalees.map(({ interventionId, ancienDebut, nouveauDebut }) => (
            <li key={interventionId}>
              {client(interventionId)} : {heureMetier(ancienDebut)} → {heureMetier(nouveauDebut)}
            </li>
          ))}
        </ul>
      )}
      {apercu.apresFermeture.length > 0 && (
        <p className="rounded border border-chantier/40 bg-white px-3 py-2 text-sm text-chantier">
          <strong>Attention :</strong> {apercu.apresFermeture.map(client).join(', ')}{' '}
          {apercu.apresFermeture.length === 1 ? 'finirait' : 'finiraient'} après 19 h. Vous pouvez
          valider quand même, ou choisir une autre heure ou une autre position.
        </p>
      )}
    </section>
  );
}
