import { BadgesIntervention } from '../planning/BadgesIntervention';
import { CLASSES_STATUT, LIBELLES_STATUT } from '../planning/presentation';
import {
  A_PLANIFIER_DEMO,
  compteursDemo,
  HEURE_DEMO,
  JOUR_DEMO,
  PLANNING_DEMO,
  positionSurLEchelle,
} from './donneesDemo';
import { Icone } from './Icone';

/*
 * Aperçus des écrans dessinés avec les composants de l'application (badges, couleurs de statut)
 * et les données de démonstration. Ce sont des illustrations : cachées des technologies
 * d'assistance, chacune est résumée par une phrase en sr-only.
 */

const CADRE = 'rounded-lg border border-bordure bg-white text-anthracite';
const HEURES = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00'];

export function ApercuPlanning() {
  const compteurs = compteursDemo();
  return (
    <figure className="m-0">
      <figcaption className="sr-only">
        Aperçu du planning du {JOUR_DEMO} : quatre techniciens, une intervention en cours, deux
        planifiées, deux terminées et trois demandes à planifier.
      </figcaption>
      <div aria-hidden="true" className={`${CADRE} overflow-hidden text-xs`}>
        <div className="flex items-center justify-between border-b border-bordure bg-fond px-3 py-2">
          <span className="font-semibold">Planning du {JOUR_DEMO}</span>
          <span className="rounded border border-bordure bg-white px-2 py-0.5">Vue jour</span>
        </div>
        <dl className="grid grid-cols-4 gap-2 p-3">
          {(['A_PLANIFIER', 'PLANIFIEE', 'EN_COURS', 'TERMINEE'] as const).map((statut) => (
            <div key={statut} className={`rounded p-2 ring-1 ring-inset ${CLASSES_STATUT[statut]}`}>
              <dt className="truncate">{LIBELLES_STATUT[statut]}</dt>
              <dd className="font-titre text-lg font-bold">{compteurs[statut]}</dd>
            </div>
          ))}
        </dl>
        <div className="px-3 pb-3">
          <div className="ml-24 flex justify-between text-gris-texte">
            {HEURES.map((heure) => (
              <span key={heure}>{heure}</span>
            ))}
          </div>
          {PLANNING_DEMO.map((ligne) => (
            <div
              key={ligne.technicien}
              className="flex items-center border-t border-bordure py-1.5"
            >
              <span className="w-24 shrink-0 truncate font-semibold">{ligne.technicien}</span>
              <div className="relative h-7 flex-1">
                {ligne.interventions.map((intervention) => {
                  const { gauche, largeur } = positionSurLEchelle(
                    intervention.debut ?? '08:00',
                    intervention.fin ?? '08:00',
                  );
                  return (
                    <span
                      key={intervention.reference}
                      className={`absolute inset-y-0 truncate rounded px-1.5 leading-7 ring-1 ring-inset ${CLASSES_STATUT[intervention.statut]}`}
                      style={{ left: `${gauche}%`, width: `${largeur}%` }}
                    >
                      {intervention.reference} {intervention.titre}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </figure>
  );
}

export function ApercuTournee() {
  const [enCours, suivante] = PLANNING_DEMO[1].interventions;
  return (
    <figure className="m-0">
      <figcaption className="sr-only">
        Aperçu de la tournée d’Alexandre V. sur téléphone à {HEURE_DEMO} : {enCours.reference} en
        cours, puis {suivante.reference} planifiée de {suivante.debut} à {suivante.fin}.
      </figcaption>
      <div
        aria-hidden="true"
        className="w-64 rounded-xl border-4 border-anthracite bg-fond p-3 text-xs text-anthracite"
      >
        <div className="mb-2 flex justify-between font-semibold">
          <span>{HEURE_DEMO}</span>
          <span>Ma tournée</span>
        </div>
        <p className="text-gris-texte">Tournée du 24 oct. 2024 · Alexandre V.</p>
        <div className={`${CADRE} mt-2 border-l-4 border-l-sarcelle p-2`}>
          <div className="flex items-center justify-between gap-1">
            <span className="font-semibold">
              {enCours.reference} · {enCours.debut}–{enCours.fin}
            </span>
            <BadgesIntervention intervention={{ ...enCours, enRetard: false }} />
          </div>
          <p className="mt-1 font-titre text-sm font-bold">{enCours.titre}</p>
          <p className="text-gris-texte">{enCours.client}</p>
          <p className="mt-1 flex items-center gap-1 text-gris-texte">
            <Icone nom="epingle" className="size-3.5" />
            Saint-Denis, 14 rue de Paris
          </p>
          <span className="mt-2 flex h-9 items-center justify-center rounded bg-sarcelle font-semibold text-white">
            Terminer l’intervention
          </span>
        </div>
        <div className={`${CADRE} mt-2 p-2`}>
          <div className="flex items-center justify-between gap-1">
            <span className="font-semibold">
              {suivante.reference} · {suivante.debut}–{suivante.fin}
            </span>
            <BadgesIntervention intervention={{ ...suivante, enRetard: false }} />
          </div>
          <p className="mt-1">
            {suivante.titre} · {suivante.client}
          </p>
        </div>
      </div>
    </figure>
  );
}

export function ApercuDemandes() {
  return (
    <figure className="m-0">
      <figcaption className="sr-only">
        Aperçu des demandes à planifier : {A_PLANIFIER_DEMO.length} demandes, dont une urgente.
      </figcaption>
      <div aria-hidden="true" className={`${CADRE} text-xs`}>
        <div className="flex justify-between border-b border-bordure px-3 py-2 font-semibold">
          <span>Demandes à planifier</span>
          <span className="text-chantier">{A_PLANIFIER_DEMO.length} demandes</span>
        </div>
        <ul>
          {A_PLANIFIER_DEMO.map((demande) => (
            <li
              key={demande.reference}
              className="flex items-center justify-between gap-2 border-b border-bordure px-3 py-2 last:border-b-0"
            >
              <span>
                <span className="block font-semibold">
                  {demande.reference} · {demande.titre}
                </span>
                <span className="text-gris-texte">{demande.client}</span>
              </span>
              <BadgesIntervention intervention={{ ...demande, enRetard: false }} />
            </li>
          ))}
        </ul>
      </div>
    </figure>
  );
}

export function ApercuCompteRendu() {
  return (
    <figure className="m-0">
      <figcaption className="sr-only">
        Aperçu de la saisie du compte rendu d’IT-904 sur téléphone, avant de terminer
        l’intervention.
      </figcaption>
      <div aria-hidden="true" className={`${CADRE} p-3 text-xs`}>
        <div className="flex justify-between font-semibold">
          <span>Compte rendu</span>
          <span className="text-gris-texte">IT-904</span>
        </div>
        <p className="mt-2 rounded border border-gray-300 bg-white p-2 text-gris-texte">
          Coupure de la vanne générale. Remplacement de la bague d’étanchéité de la colonne montante
          et resserrage des raccords. Remise en eau vérifiée, aucune perte de pression.
        </p>
        <span className="mt-2 flex h-9 items-center justify-center rounded bg-sarcelle font-semibold text-white">
          Terminer l’intervention
        </span>
      </div>
    </figure>
  );
}
