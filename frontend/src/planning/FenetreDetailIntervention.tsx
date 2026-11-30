import { useId, useRef, useState, type ReactNode } from 'react';
import { tourneesApi } from '../api/tournees.api';
import type { Intervention } from '../api/types';
import { Fenetre } from '../commun/Fenetre';
import { lienTelephone } from '../commun/liens';
import { LienItineraire } from '../commun/LiensContact';
import { messageErreur } from '../commun/messageErreur';
import { telephoneLisible } from '../commun/telephone';
import { BlocSignature } from '../signature/BlocSignature';
import { BadgesIntervention } from './BadgesIntervention';
import { creneau } from './presentation';

interface Props {
  intervention: Intervention;
  onFermer: () => void;
  /** Tournée affichée au planning qui contient l'intervention : permet de l'en retirer. */
  tourneeId?: number;
  /** US21, RG04 : appelé après le retrait ; sans lui, la fenêtre reste en lecture seule. */
  onRetiree?: () => void;
}

/**
 * US23 : détail d'une intervention du planning, en lecture seule. Construit avec les données
 * du planning déjà chargé, sauf la signature du client (US33) : pour une intervention signée,
 * le bloc « Signature du client » la lit à l'ouverture (GET /interventions/:id/signature), car
 * l'image n'est jamais dans le planning. Une intervention non signée ne fait aucun appel.
 * Une intervention planifiée, pas encore démarrée, peut être retirée de sa tournée (RG04).
 */
export function FenetreDetailIntervention({ intervention, onFermer, tourneeId, onRetiree }: Props) {
  const idTitre = useId();
  const boutonFermer = useRef<HTMLButtonElement>(null);
  const { client, adresse } = intervention;

  return (
    <Fenetre idTitre={idTitre} onFermer={onFermer} focusInitial={boutonFermer}>
      <header className="flex items-start gap-3 border-b border-bordure px-6 py-4">
        <div className="min-w-0 flex-1">
          <h2 id={idTitre} className="text-lg font-semibold">
            {intervention.type.libelle}
          </h2>
          <p className="text-sm text-gris-texte tabular-nums">{creneau(intervention)}</p>
          <div className="mt-1">
            <BadgesIntervention intervention={intervention} />
          </div>
        </div>
        <button
          ref={boutonFermer}
          type="button"
          onClick={onFermer}
          className="h-9 rounded border border-gray-300 bg-white px-3 text-sm font-semibold hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle"
        >
          Fermer
        </button>
      </header>

      <dl className="space-y-3 px-6 py-4 text-sm">
        <Rubrique titre="Client">
          {client.nomAffiche}
          <a
            href={lienTelephone(client.telephone)}
            className="block font-semibold text-sarcelle-profonde underline"
          >
            {telephoneLisible(client.telephone)}
          </a>
        </Rubrique>
        <Rubrique titre="Adresse">
          <address className="not-italic">
            {adresse.rue}
            {adresse.complement && <span className="block">{adresse.complement}</span>}
            <span className="block">
              {adresse.codePostal} {adresse.ville}
            </span>
          </address>
          <span className="mt-2 block">
            <LienItineraire adresse={adresse} />
          </span>
        </Rubrique>
        {adresse.infosAcces && <Rubrique titre="Accès">{adresse.infosAcces}</Rubrique>}
        <Rubrique titre="Description">{intervention.description}</Rubrique>
      </dl>
      {intervention.signature && (
        <div className="border-t border-bordure px-6 py-4">
          <BlocSignature idIntervention={intervention.id} />
        </div>
      )}
      {onRetiree && intervention.statut === 'PLANIFIEE' && tourneeId !== undefined && (
        <RetraitDeLaTournee
          tourneeId={tourneeId}
          interventionId={intervention.id}
          onRetiree={onRetiree}
        />
      )}
    </Fenetre>
  );
}

const BOUTON_SECONDAIRE =
  'h-11 rounded border border-gray-300 bg-white px-4 text-sm font-semibold text-sarcelle-profonde hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle disabled:cursor-not-allowed disabled:opacity-50';

interface PropsRetrait {
  tourneeId: number;
  interventionId: number;
  onRetiree: () => void;
}

/** US21, RG04 : retrait en deux temps (demande, puis confirmation), car il libère le créneau. */
function RetraitDeLaTournee({ tourneeId, interventionId, onRetiree }: PropsRetrait) {
  const [confirmation, setConfirmation] = useState(false);
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function retirer() {
    setErreur(null);
    setEnvoiEnCours(true);
    try {
      await tourneesApi.retirerIntervention(tourneeId, interventionId);
      onRetiree();
    } catch (cause) {
      setErreur(messageErreur(cause, 'Retrait impossible'));
      setEnvoiEnCours(false);
    }
  }

  return (
    <div className="space-y-3 border-t border-bordure px-6 py-4 text-sm">
      {confirmation ? (
        <>
          <p>
            L’intervention quittera la tournée et reviendra « à planifier ». Les interventions
            suivantes remontent d’un rang.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={retirer}
              disabled={envoiEnCours}
              className="h-11 rounded bg-sarcelle px-4 text-sm font-semibold text-white hover:bg-sarcelle-profonde focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle disabled:cursor-not-allowed disabled:opacity-50"
            >
              Confirmer le retrait
            </button>
            <button
              type="button"
              onClick={() => setConfirmation(false)}
              disabled={envoiEnCours}
              className={BOUTON_SECONDAIRE}
            >
              Garder dans la tournée
            </button>
          </div>
        </>
      ) : (
        <button type="button" onClick={() => setConfirmation(true)} className={BOUTON_SECONDAIRE}>
          Retirer de la tournée
        </button>
      )}
      {erreur && (
        <p
          role="alert"
          className="rounded border border-erreur/30 bg-erreur-fond px-3 py-2 text-erreur-texte"
        >
          {erreur}
        </p>
      )}
    </div>
  );
}

function Rubrique({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-gris-texte">{titre}</dt>
      <dd>{children}</dd>
    </div>
  );
}
