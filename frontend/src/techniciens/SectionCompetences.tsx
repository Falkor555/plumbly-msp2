import type { FicheTechnicien } from '../api/types';
import { type ActionsDeLaFiche, BoutonDeLaFiche, Section } from '../commun/ElementsDeLaFiche';
import type { ActionFicheTechnicien } from './FenetreDeLaFicheTechnicien';
import { ListeDesCompetences } from './ListeDesCompetences';

interface Props {
  technicien: FicheTechnicien;
  /** Absentes pour un technicien archivé : sa fiche ne se modifie plus (RG22). */
  actions?: ActionsDeLaFiche<ActionFicheTechnicien>;
}

/** US13 : compétences du technicien, qui servent à filtrer le planning avant une affectation. */
export function SectionCompetences({ technicien, actions }: Props) {
  return (
    <Section
      titre="Compétences"
      action={
        actions && (
          <BoutonDeLaFiche actions={actions} action={{ nom: 'competences' }}>
            Modifier les compétences
          </BoutonDeLaFiche>
        )
      }
    >
      <div className="px-4 py-4 text-sm">
        <ListeDesCompetences competences={technicien.competences} />
      </div>
    </Section>
  );
}
