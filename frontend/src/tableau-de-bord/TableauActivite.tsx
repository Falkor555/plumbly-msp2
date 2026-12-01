import type { Activite } from '../api/types';
import { CELLULE_TABLEAU, ENTETE_TABLEAU } from '../commun/classes';
import { nomComplet } from '../planning/presentation';
import { phraseHorsTournee, totalDeLEquipe } from './presentation';

const CELLULE_NOMBRE = `${CELLULE_TABLEAU} text-right tabular-nums`;
const ENTETE_NOMBRE = `${ENTETE_TABLEAU} text-right`;

/** US26 : interventions par technicien et par statut, sur la date de la tournée. */
export function TableauActivite({ activite }: { activite: Activite }) {
  const total = totalDeLEquipe(activite.techniciens);

  return (
    <div className="space-y-3">
      {/* Défilable au clavier : le tableau peut être plus large que l’écran (RGAA 12.8). */}
      <div
        role="region"
        aria-label="Interventions par technicien et par statut"
        tabIndex={0}
        className="overflow-x-auto rounded border border-bordure bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle"
      >
        <table className="w-full text-left">
          <caption className="sr-only">Interventions par technicien et par statut</caption>
          <thead className="border-b border-bordure bg-gray-50">
            <tr>
              <th scope="col" className={ENTETE_TABLEAU}>
                Technicien
              </th>
              <th scope="col" className={ENTETE_NOMBRE}>
                Planifiées
              </th>
              <th scope="col" className={ENTETE_NOMBRE}>
                En cours
              </th>
              <th scope="col" className={ENTETE_NOMBRE}>
                Terminées
              </th>
              <th scope="col" className={ENTETE_NOMBRE}>
                Total
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-bordure">
            {activite.techniciens.map((ligne) => (
              <tr key={ligne.idTechnicien}>
                <th scope="row" className={`${CELLULE_TABLEAU} font-medium`}>
                  {nomComplet(ligne)}
                </th>
                <td className={CELLULE_NOMBRE}>{ligne.planifiees}</td>
                <td className={CELLULE_NOMBRE}>{ligne.enCours}</td>
                <td className={CELLULE_NOMBRE}>{ligne.terminees}</td>
                <td className={`${CELLULE_NOMBRE} font-semibold`}>{ligne.total}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-2 border-bordure bg-gray-50 font-semibold">
            <tr>
              <th scope="row" className={CELLULE_TABLEAU}>
                Toute l’équipe
              </th>
              <td className={CELLULE_NOMBRE}>{total.planifiees}</td>
              <td className={CELLULE_NOMBRE}>{total.enCours}</td>
              <td className={CELLULE_NOMBRE}>{total.terminees}</td>
              <td className={CELLULE_NOMBRE}>{total.total}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      {/* Sans tournée, ces interventions n'ont pas de technicien : elles ne vont dans aucune ligne. */}
      <p className="text-sm text-gris-texte">{phraseHorsTournee(activite.horsTournee)}</p>
    </div>
  );
}
