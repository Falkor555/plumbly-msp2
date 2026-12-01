import { type FormEvent, useId, useState } from 'react';
import { ErreurApi } from '../api/erreurs';
import type { TypeIntervention } from '../api/types';
import { typesInterventionApi } from '../api/typesIntervention.api';
import { BoutonsDuFormulaire } from '../commun/BoutonsDuFormulaire';
import { ChampSaisie } from '../commun/ChampSaisie';
import { ResumeDesErreurs } from '../commun/ResumeDesErreurs';
import { useSoumission } from '../commun/useSoumission';
import {
  DUREE_MAXIMUM_MIN,
  DUREE_MINIMUM_MIN,
  erreursDuType,
  libelleDuree,
  LONGUEUR_LIBELLE_MAXIMUM,
  SAISIE_VIDE,
  type SaisieType,
  versModification,
  versNouveauType,
  versSaisie,
} from './validationType';

interface Props {
  /** Type à modifier ; absent, le formulaire crée un type. */
  type?: TypeIntervention;
  onEnregistre: (type: TypeIntervention, cree: boolean) => void;
  onAnnuler: () => void;
}

/**
 * Création ou modification d'un type d'intervention par l'administrateur (docs/api.md 6.4). La
 * durée par défaut préremplit le formulaire d'intervention (US14) : la changer ne modifie pas les
 * interventions déjà créées. Un libellé déjà pris (409) marque le champ.
 */
export function FormulaireType({ type, onEnregistre, onAnnuler }: Props) {
  const id = useId();
  const [saisie, setSaisie] = useState<SaisieType>(type ? versSaisie(type) : SAISIE_VIDE);
  const [libelleRefuse, setLibelleRefuse] = useState<string | null>(null);
  const { formulaire, repliApresEchec, envoiEnCours, refus, erreurServeur, soumettre } =
    useSoumission(type ? 'Modification du type' : 'Création du type');
  const [tentee, setTentee] = useState(false);
  const [nombreAuRefus, setNombreAuRefus] = useState(0);
  const erreurs = tentee ? erreursDuType(saisie) : {};

  function changer(champ: keyof SaisieType, valeur: string) {
    setSaisie((precedente) => ({ ...precedente, [champ]: valeur }));
    if (champ === 'libelle') setLibelleRefuse(null);
  }

  async function envoyer(): Promise<void> {
    try {
      if (!type) {
        onEnregistre(await typesInterventionApi.creer(versNouveauType(saisie)), true);
        return;
      }
      const modification = versModification(type, saisie);
      // Rien de changé : rien à envoyer, l'API refuserait d'ailleurs un corps vide (400).
      onEnregistre(
        Object.keys(modification).length === 0
          ? type
          : await typesInterventionApi.modifier(type.id, modification),
        false,
      );
    } catch (cause) {
      if (cause instanceof ErreurApi && cause.statut === 409) {
        setLibelleRefuse('Ce libellé est déjà utilisé.');
      }
      throw cause;
    }
  }

  function valider(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    setTentee(true);
    const restantes = Object.keys(erreursDuType(saisie)).length;
    setNombreAuRefus(restantes);
    void soumettre(restantes === 0, envoyer);
  }

  const minutes = Number(saisie.duree.trim());
  const apercu =
    /^\d+$/.test(saisie.duree.trim()) &&
    minutes >= DUREE_MINIMUM_MIN &&
    minutes <= DUREE_MAXIMUM_MIN
      ? `Soit ${libelleDuree(minutes)}.`
      : null;

  return (
    <form
      ref={formulaire}
      noValidate
      aria-labelledby={`${id}-titre`}
      onSubmit={valider}
      className="space-y-4"
    >
      <h2 id={`${id}-titre`} className="text-lg font-semibold">
        {type ? `Modifier « ${type.libelle} »` : 'Créer un type'}
      </h2>
      <ChampSaisie
        libelle="Libellé"
        obligatoire
        valeur={saisie.libelle}
        onChanger={(valeur) => changer('libelle', valeur)}
        longueurMax={LONGUEUR_LIBELLE_MAXIMUM}
        erreur={erreurs.libelle ?? libelleRefuse ?? undefined}
      />
      <ChampSaisie
        libelle="Durée par défaut, en minutes"
        obligatoire
        inputMode="numeric"
        valeur={saisie.duree}
        onChanger={(valeur) => changer('duree', valeur)}
        aide={`De ${DUREE_MINIMUM_MIN} à ${DUREE_MAXIMUM_MIN} minutes.${apercu ? ` ${apercu}` : ''}`}
        erreur={erreurs.duree}
      />
      <p className="rounded border border-bordure bg-fond px-3 py-2 text-sm text-gris-texte">
        La durée par défaut préremplit les nouvelles interventions. Les interventions déjà créées
        gardent leur durée.
      </p>

      <div key={refus}>
        <ResumeDesErreurs
          nombreAuRefus={nombreAuRefus}
          restantes={Object.keys(erreurs).length}
          erreurServeur={erreurServeur}
        />
      </div>
      <BoutonsDuFormulaire
        libelleEnvoi={envoiEnCours ? 'Enregistrement…' : type ? 'Enregistrer' : 'Créer le type'}
        envoiEnCours={envoiEnCours}
        onAnnuler={onAnnuler}
        refEnvoi={repliApresEchec}
      />
    </form>
  );
}
