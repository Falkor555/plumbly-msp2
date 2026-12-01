import { useCallback, useId, useRef, useState } from 'react';
import type { TypeIntervention } from '../api/types';
import { typesInterventionApi } from '../api/typesIntervention.api';
import { AccesRefuse } from '../commun/AccesRefuse';
import { AlerteChargement } from '../commun/AlerteChargement';
import { BOUTON_PRINCIPAL, CELLULE_TABLEAU, ENTETE_TABLEAU } from '../commun/classes';
import { useChargement } from '../commun/useChargement';
import { ZoneAnnonce } from '../commun/ZoneAnnonce';
import { useSession } from '../session/session';
import { FormulaireType } from './FormulaireType';
import { comparerTypes, libelleDuree } from './validationType';

const CARTE = 'rounded-lg border border-bordure bg-white';
const BOUTON_LIGNE =
  'h-9 rounded border border-gray-300 bg-white px-3 text-xs font-semibold text-sarcelle-profonde hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle';

/**
 * Types d'intervention et durées par défaut (docs/api.md 6.4), que le formulaire d'intervention
 * reprend (US14). Seul l'administrateur les crée ou les modifie ; un type ne se supprime pas, car
 * des interventions le citent. La page dit aux autres rôles qu'elle ne leur est pas ouverte.
 */
export function PageTypesIntervention() {
  const { etat } = useSession();
  if (etat.statut !== 'connecte') return null;
  if (etat.profil.role !== 'ADMIN') return <AccesRefuse titre="Types d’intervention" />;
  return <GestionDesTypes />;
}

type Panneau = { mode: 'creation' } | { mode: 'modification'; type: TypeIntervention };

function GestionDesTypes() {
  const { etat, recharger } = useChargement(typesInterventionApi.lister);
  // Les changements faits sur la page s'appliquent à la liste lue, sans la relire en entier.
  const [ajustee, setAjustee] = useState<TypeIntervention[] | null>(null);
  const types = ajustee ?? (etat.statut === 'pret' ? etat.donnees : null);
  const [panneau, setPanneau] = useState<Panneau>({ mode: 'creation' });
  // Change à chaque ouverture : le formulaire repart d'une saisie neuve.
  const [versionFormulaire, setVersionFormulaire] = useState(0);
  const [annonce, setAnnonce] = useState<string | null>(null);
  const zoneFormulaire = useRef<HTMLElement>(null);
  const titreListe = useId();

  const remplacer = useCallback(
    (type: TypeIntervention) =>
      setAjustee((liste) => {
        const autres = (liste ?? types ?? []).filter(({ id }) => id !== type.id);
        return [...autres, type].sort(comparerTypes);
      }),
    [types],
  );

  function ouvrir(nouveau: Panneau) {
    setPanneau(nouveau);
    setVersionFormulaire((version) => version + 1);
    // Après le rendu du formulaire neuf : le focus va à son premier champ.
    requestAnimationFrame(() => zoneFormulaire.current?.querySelector('input')?.focus());
  }

  function apresEnregistrement(type: TypeIntervention, cree: boolean) {
    remplacer(type);
    setAnnonce(`Type « ${type.libelle} » ${cree ? 'créé' : 'enregistré'}.`);
    ouvrir({ mode: 'creation' });
  }

  return (
    <main className="mx-auto max-w-[1440px] space-y-4 px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Types d’intervention</h1>
          <p className="text-sm text-gris-texte">
            La durée par défaut d’un type préremplit le formulaire d’une nouvelle intervention.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {types && (
            <p className="rounded bg-sarcelle-claire px-3 py-2 text-sm text-sarcelle-profonde">
              {types.length} {types.length > 1 ? 'types' : 'type'}
            </p>
          )}
          <button
            type="button"
            onClick={() => ouvrir({ mode: 'creation' })}
            className={BOUTON_PRINCIPAL}
          >
            Créer un type
          </button>
        </div>
      </header>

      <ZoneAnnonce>{annonce}</ZoneAnnonce>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby={titreListe} className={CARTE}>
          <h2 id={titreListe} className="border-b border-bordure px-4 py-3 text-lg font-semibold">
            Types
          </h2>
          {etat.statut === 'chargement' && !types && (
            <p className="px-4 py-3 text-sm text-gris-texte">Chargement des types…</p>
          )}
          {etat.statut === 'erreur' && (
            <div className="p-4">
              <AlerteChargement
                message={etat.message}
                onReessayer={() => {
                  setAjustee(null);
                  recharger();
                }}
              />
            </div>
          )}
          {types && (
            <TableauTypes
              types={types}
              onModifier={(type) => {
                setAnnonce(null);
                ouvrir({ mode: 'modification', type });
              }}
            />
          )}
        </section>

        <section aria-label="Formulaire du type" ref={zoneFormulaire} className={`${CARTE} p-4`}>
          <FormulaireType
            key={versionFormulaire}
            type={panneau.mode === 'modification' ? panneau.type : undefined}
            onEnregistre={apresEnregistrement}
            onAnnuler={() => ouvrir({ mode: 'creation' })}
          />
        </section>
      </div>
    </main>
  );
}

function TableauTypes({
  types,
  onModifier,
}: {
  types: TypeIntervention[];
  onModifier: (type: TypeIntervention) => void;
}) {
  if (types.length === 0) {
    return <p className="px-4 py-3 text-sm text-gris-texte">Aucun type d’intervention.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead className="bg-fond">
          <tr>
            <th scope="col" className={ENTETE_TABLEAU}>
              Libellé
            </th>
            <th scope="col" className={ENTETE_TABLEAU}>
              Durée par défaut
            </th>
            <th scope="col" className={ENTETE_TABLEAU}>
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-bordure">
          {types.map((type) => (
            <tr key={type.id}>
              <th scope="row" className={`${CELLULE_TABLEAU} font-semibold`}>
                {type.libelle}
              </th>
              <td className={`${CELLULE_TABLEAU} whitespace-nowrap tabular-nums`}>
                {libelleDuree(type.dureeDefautMin)}
              </td>
              <td className={CELLULE_TABLEAU}>
                <button
                  type="button"
                  onClick={() => onModifier(type)}
                  aria-label={`Modifier le type ${type.libelle}`}
                  className={BOUTON_LIGNE}
                >
                  Modifier
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
