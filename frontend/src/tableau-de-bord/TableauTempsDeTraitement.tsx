import type { MesuresDeTraitement, TempsDeTraitement } from '../api/types';
import { CELLULE_TABLEAU, ENTETE_TABLEAU } from '../commun/classes';
import { heures, minutes } from './presentation';

const CELLULE_NOMBRE = `${CELLULE_TABLEAU} text-right tabular-nums`;
const ENTETE_NOMBRE = `${ENTETE_TABLEAU} text-right`;

/**
 * US27 : délai moyen entre la demande et la fin, par type d'intervention, avec le temps passé sur
 * place comparé à la durée estimée. La ligne « Tous types » est calculée par l'API sur toutes les
 * interventions, et non comme une moyenne des moyennes.
 */
export function TableauTempsDeTraitement({ temps }: { temps: TempsDeTraitement }) {
  if (temps.ensemble.nombreInterventions === 0) {
    return (
      <p className="rounded border border-bordure bg-white px-4 py-3 text-sm text-gris-texte">
        Aucune intervention terminée sur la période.
      </p>
    );
  }
  return (
    <div
      role="region"
      aria-label="Délai moyen de traitement par type d’intervention"
      tabIndex={0}
      className="overflow-x-auto rounded border border-bordure bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle"
    >
      {/* Défilable au clavier : le tableau peut être plus large que l’écran (RGAA 12.8). */}
      <table className="w-full text-left">
        <caption className="sr-only">Délai moyen de traitement par type d’intervention</caption>
        <thead className="border-b border-bordure bg-gray-50">
          <tr>
            <th scope="col" className={ENTETE_TABLEAU}>
              Type d’intervention
            </th>
            <th scope="col" className={ENTETE_NOMBRE}>
              Terminées
            </th>
            <th scope="col" className={ENTETE_NOMBRE}>
              Délai depuis la demande
            </th>
            <th scope="col" className={ENTETE_NOMBRE}>
              Durée sur place
            </th>
            <th scope="col" className={ENTETE_NOMBRE}>
              Durée estimée
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-bordure">
          {temps.parType.map((ligne) => (
            <LigneMesures
              key={ligne.typeIntervention}
              libelle={ligne.typeIntervention}
              mesures={ligne}
            />
          ))}
        </tbody>
        <tfoot className="border-t-2 border-bordure bg-gray-50 font-semibold">
          <LigneMesures libelle="Tous types" mesures={temps.ensemble} />
        </tfoot>
      </table>
    </div>
  );
}

function LigneMesures({ libelle, mesures }: { libelle: string; mesures: MesuresDeTraitement }) {
  return (
    <tr>
      <th scope="row" className={`${CELLULE_TABLEAU} font-medium`}>
        {libelle}
      </th>
      <td className={CELLULE_NOMBRE}>{mesures.nombreInterventions}</td>
      <td className={CELLULE_NOMBRE}>{heures(mesures.delaiMoyenHeures)}</td>
      <td className={CELLULE_NOMBRE}>{minutes(mesures.dureeMoyenneMin)}</td>
      <td className={CELLULE_NOMBRE}>{minutes(mesures.dureeEstimeeMoyenneMin)}</td>
    </tr>
  );
}
