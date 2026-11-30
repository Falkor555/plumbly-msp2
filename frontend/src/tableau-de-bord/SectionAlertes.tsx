import { useId } from 'react';
import { Link } from 'react-router';
import type { Alertes, Intervention } from '../api/types';
import { dateHeureMetier } from '../commun/dates';
import { LIEN } from '../commun/classes';
import { nomComplet } from '../planning/presentation';
import { nombreDInterventions } from './presentation';

interface DescriptionListe {
  titre: string;
  regle: string;
  vide: string;
  detail: (intervention: Intervention) => string;
}

const demandeeLe = (intervention: Intervention) =>
  `Demandée le ${dateHeureMetier(intervention.creeLe)}`;

function prevueLe(intervention: Intervention): string {
  const debut = intervention.debutPrevu ? dateHeureMetier(intervention.debutPrevu) : '';
  const technicien = intervention.tournee ? `, ${nomComplet(intervention.tournee.technicien)}` : '';
  return `Début prévu le ${debut}${technicien}`;
}

// Ordre d'affichage : les urgences d'abord (US28 : « signalée en tête », RG19).
const LISTES: [keyof Alertes, DescriptionListe][] = [
  [
    'urgencesNonPlanifiees',
    {
      titre: 'Urgences non planifiées',
      regle: 'Urgentes, à planifier depuis plus de 4 h.',
      vide: 'Aucune urgence en attente depuis plus de 4 h.',
      detail: demandeeLe,
    },
  ],
  [
    'enRetard',
    {
      titre: 'Interventions en retard',
      regle: 'Planifiées, non démarrées 15 minutes après leur début prévu.',
      vide: 'Aucune intervention en retard.',
      detail: prevueLe,
    },
  ],
  [
    'enAttente',
    {
      titre: 'Demandes en attente',
      regle: 'À planifier depuis plus de 48 h, la plus ancienne d’abord.',
      vide: 'Aucune demande en attente depuis plus de 48 h.',
      detail: demandeeLe,
    },
  ],
];

/** US28 : interventions à traiter en priorité, chacune menant à sa fiche. */
export function SectionAlertes({ alertes }: { alertes: Alertes }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {LISTES.map(([cle, description]) => (
        <ListeDAlertes key={cle} interventions={alertes[cle]} description={description} />
      ))}
    </div>
  );
}

function ListeDAlertes({
  interventions,
  description,
}: {
  interventions: Intervention[];
  description: DescriptionListe;
}) {
  const idTitre = useId();
  const signalee = interventions.length > 0;
  return (
    <section
      aria-labelledby={idTitre}
      className={`rounded border bg-white p-4 ${signalee ? 'border-chantier' : 'border-bordure'}`}
    >
      <h3 id={idTitre} className="text-base font-semibold">
        {description.titre}{' '}
        <span className="font-normal text-gris-texte">
          ({nombreDInterventions(interventions.length)})
        </span>
      </h3>
      <p className="text-xs text-gris-texte">{description.regle}</p>
      {signalee ? (
        <ul className="mt-3 divide-y divide-bordure">
          {interventions.map((intervention) => (
            <li key={intervention.id} className="py-2 text-sm">
              <Link to={`/interventions/${intervention.id}`} className={`${LIEN} font-medium`}>
                {intervention.client.nomAffiche} : {intervention.type.libelle}
              </Link>
              <p className="text-xs text-gris-texte">
                {description.detail(intervention)} · {intervention.adresse.ville}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-gris-texte">{description.vide}</p>
      )}
    </section>
  );
}
