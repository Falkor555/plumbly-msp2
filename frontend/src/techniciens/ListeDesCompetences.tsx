import type { Competence } from '../api/types';
import { BADGE } from '../commun/classes';

/** US13 : compétences d'un technicien en badges, ou « Aucune ». */
export function ListeDesCompetences({ competences }: { competences: Competence[] }) {
  if (competences.length === 0) {
    return <span className="text-gris-texte">Aucune</span>;
  }
  return (
    <ul className="flex flex-wrap gap-1" aria-label="Compétences">
      {competences.map(({ id, libelle }) => (
        <li
          key={id}
          className={`${BADGE} bg-sarcelle-claire text-sarcelle-profonde ring-sarcelle/20`}
        >
          {libelle}
        </li>
      ))}
    </ul>
  );
}
