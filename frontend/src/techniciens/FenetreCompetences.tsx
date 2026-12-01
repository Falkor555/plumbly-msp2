import { type FormEvent, useCallback, useEffect, useId, useRef, useState } from 'react';
import { techniciensApi } from '../api/techniciens.api';
import type { Competence, FicheTechnicien } from '../api/types';
import { BoutonsDuFormulaire } from '../commun/BoutonsDuFormulaire';
import { Fenetre } from '../commun/Fenetre';
import { ResumeDesErreurs } from '../commun/ResumeDesErreurs';
import { useChargement } from '../commun/useChargement';
import { useSoumission } from '../commun/useSoumission';
import { nomComplet } from '../planning/presentation';

interface Props {
  technicien: FicheTechnicien;
  onFermer: () => void;
  /** L'API a enregistré les compétences ; l'appelant ferme la fenêtre et relit la fiche. */
  onEnregistre: () => void;
}

/**
 * US13 : une case par compétence de la liste de référence. L'ensemble coché remplace les
 * compétences du technicien (PUT) ; tout décocher les retire toutes.
 */
export function FenetreCompetences({ technicien, onFermer, onEnregistre }: Props) {
  const idTitre = useId();
  const premierChamp = useRef<HTMLInputElement>(null);
  const chargerCompetences = useCallback(
    (signal: AbortSignal) => techniciensApi.listerCompetences(signal),
    [],
  );
  const { etat } = useChargement<Competence[]>(chargerCompetences);
  const listeLue = etat.statut === 'pret';
  // La première case n'existe qu'une fois la liste lue : le focus initial de la fenêtre arrive
  // trop tôt pour elle, on l'y place donc à ce moment-là.
  useEffect(() => {
    if (listeLue) premierChamp.current?.focus();
  }, [listeLue]);
  const [cochees, setCochees] = useState<ReadonlySet<number>>(
    () => new Set(technicien.competences.map(({ id }) => id)),
  );
  const { formulaire, repliApresEchec, envoiEnCours, refus, erreurServeur, soumettre } =
    useSoumission('Compétences non enregistrées');

  function basculer(id: number) {
    setCochees((precedentes) => {
      const suivantes = new Set(precedentes);
      if (suivantes.has(id)) suivantes.delete(id);
      else suivantes.add(id);
      return suivantes;
    });
  }

  async function envoyer(): Promise<void> {
    const liste = etat.statut === 'pret' ? etat.donnees : [];
    // Dans l'ordre de la liste de référence : le corps envoyé ne dépend pas de l'ordre des clics.
    const ids = liste.filter(({ id }) => cochees.has(id)).map(({ id }) => id);
    await techniciensApi.modifierCompetences(technicien.id, ids);
    onEnregistre();
  }

  function enregistrer(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    void soumettre(true, envoyer);
  }

  return (
    <Fenetre
      idTitre={idTitre}
      onFermer={onFermer}
      focusInitial={premierChamp}
      fermableParEchap={!envoiEnCours}
    >
      <header className="border-b border-bordure px-4 py-4 sm:px-6">
        <h2 id={idTitre} className="text-lg font-semibold">
          Modifier les compétences
        </h2>
        <p className="text-sm text-gris-texte">{nomComplet(technicien)}</p>
      </header>
      <form
        ref={formulaire}
        noValidate
        onSubmit={enregistrer}
        className="space-y-4 px-4 py-4 sm:px-6"
      >
        {etat.statut === 'chargement' && (
          <p role="status" className="text-sm text-gris-texte">
            Chargement des compétences…
          </p>
        )}
        {etat.statut === 'erreur' && (
          <p role="alert" className="text-sm text-erreur-texte">
            {etat.message}
          </p>
        )}
        {etat.statut === 'pret' && (
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">Compétences du technicien</legend>
            <p className="text-xs text-gris-texte">
              Elles servent à filtrer le planning avant d’affecter une intervention.
            </p>
            {etat.donnees.map((competence, rang) => (
              <label key={competence.id} className="flex items-center gap-2 text-sm">
                <input
                  ref={rang === 0 ? premierChamp : undefined}
                  type="checkbox"
                  checked={cochees.has(competence.id)}
                  disabled={envoiEnCours}
                  onChange={() => basculer(competence.id)}
                  className="size-4 accent-sarcelle"
                />
                {competence.libelle}
              </label>
            ))}
          </fieldset>
        )}
        <ResumeDesErreurs
          key={refus}
          nombreAuRefus={0}
          restantes={0}
          erreurServeur={erreurServeur}
        />
        <BoutonsDuFormulaire
          libelleEnvoi={envoiEnCours ? 'Enregistrement en cours…' : 'Enregistrer les compétences'}
          envoiEnCours={envoiEnCours || etat.statut !== 'pret'}
          onAnnuler={onFermer}
          refEnvoi={repliApresEchec}
        />
      </form>
    </Fenetre>
  );
}
