import { useCallback, useId, useRef, useState } from 'react';
import { lireToutesLesPages } from '../api/toutesLesPages';
import { type CompteCree, type CompteUtilisateur, utilisateursApi } from '../api/utilisateurs.api';
import { AccesRefuse } from '../commun/AccesRefuse';
import { AlerteChargement } from '../commun/AlerteChargement';
import {
  BADGE,
  BOUTON_PRINCIPAL,
  BOUTON_SECONDAIRE,
  CELLULE_TABLEAU,
  CHAMP_DE_FILTRE,
  CLASSES_ARCHIVE,
  ENTETE_TABLEAU,
} from '../commun/classes';
import { FenetreConfirmation } from '../commun/FenetreConfirmation';
import { messageErreur } from '../commun/messageErreur';
import { useChargement } from '../commun/useChargement';
import { ZoneAnnonce } from '../commun/ZoneAnnonce';
import { useSession } from '../session/session';
import {
  AUCUN_FILTRE,
  type EtatDuCompte,
  type FiltresComptes,
  filtrerComptes,
  filtresActifs,
} from './filtresComptes';
import { FormulaireCompte } from './FormulaireCompte';
import { comparerComptes, LIBELLES_ROLE } from './validationCompte';

const CARTE = 'rounded-lg border border-bordure bg-white';
const BOUTON_LIGNE =
  'h-9 rounded border border-gray-300 bg-white px-3 text-xs font-semibold text-sarcelle-profonde hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle disabled:cursor-not-allowed disabled:opacity-50';

function lireComptes(signal: AbortSignal): Promise<CompteUtilisateur[]> {
  return lireToutesLesPages((page, limit) =>
    utilisateursApi.lister({ page, limit, tri: 'nom' }, signal),
  );
}

/**
 * US03 : gestion des comptes par l'administrateur. La page reste ouverte aux autres rôles pour
 * leur dire pourquoi ils ne peuvent pas l'utiliser, sans les rediriger ; l'API refuse de toute
 * façon toutes ces routes à un autre rôle (403).
 */
export function PageComptes() {
  const { etat } = useSession();
  if (etat.statut !== 'connecte') return null;
  if (etat.profil.role !== 'ADMIN') return <AccesRefuse titre="Comptes" />;
  return <GestionDesComptes idConnecte={etat.profil.id} />;
}

type Panneau = { mode: 'creation' } | { mode: 'modification'; compte: CompteUtilisateur };

function GestionDesComptes({ idConnecte }: { idConnecte: number }) {
  const { etat, recharger } = useChargement(lireComptes);
  // Les changements faits sur la page s'appliquent à la liste lue, sans la relire en entier.
  const [ajustee, setAjustee] = useState<CompteUtilisateur[] | null>(null);
  const comptes = ajustee ?? (etat.statut === 'pret' ? etat.donnees : null);
  const [panneau, setPanneau] = useState<Panneau>({ mode: 'creation' });
  // Change à chaque ouverture : le formulaire repart d'une saisie neuve.
  const [versionFormulaire, setVersionFormulaire] = useState(0);
  const [aDesactiver, setADesactiver] = useState<CompteUtilisateur | null>(null);
  const [annonce, setAnnonce] = useState<string | null>(null);
  const [compteCree, setCompteCree] = useState<CompteCree | null>(null);
  const [erreurAction, setErreurAction] = useState<string | null>(null);
  const [activationEnCours, setActivationEnCours] = useState<number | null>(null);
  const [filtres, setFiltres] = useState<FiltresComptes>(AUCUN_FILTRE);
  const affiches = comptes ? filtrerComptes(comptes, filtres) : [];
  const premierChamp = useRef<HTMLDivElement>(null);
  const titreListe = useId();

  const remplacer = useCallback(
    (compte: CompteUtilisateur) =>
      setAjustee((liste) => {
        const base = liste ?? comptes ?? [];
        const autres = base.filter(({ id }) => id !== compte.id);
        return [...autres, compte].sort(comparerComptes);
      }),
    [comptes],
  );

  function ouvrir(nouveau: Panneau) {
    setPanneau(nouveau);
    setVersionFormulaire((version) => version + 1);
    setErreurAction(null);
    // Après le rendu du formulaire neuf : le focus va à son premier champ.
    requestAnimationFrame(() => premierChamp.current?.querySelector('input')?.focus());
  }

  function apresCreation(resultat: CompteCree) {
    remplacer(resultat.utilisateur);
    setCompteCree(resultat);
    setAnnonce(null);
    ouvrir({ mode: 'creation' });
  }

  function apresModification(compte: CompteUtilisateur) {
    remplacer(compte);
    setCompteCree(null);
    setAnnonce(`Compte de ${compte.prenom} ${compte.nom} enregistré.`);
    ouvrir({ mode: 'creation' });
  }

  async function desactiver(compte: CompteUtilisateur): Promise<void> {
    const desactive = await utilisateursApi.desactiver(compte.id);
    remplacer(desactive);
    setADesactiver(null);
    setAnnonce(`Compte de ${compte.prenom} ${compte.nom} désactivé.`);
  }

  async function activer(compte: CompteUtilisateur): Promise<void> {
    if (activationEnCours !== null) return;
    setActivationEnCours(compte.id);
    setErreurAction(null);
    setAnnonce(null);
    try {
      remplacer(await utilisateursApi.activer(compte.id));
      setAnnonce(`Compte de ${compte.prenom} ${compte.nom} réactivé.`);
    } catch (cause) {
      setErreurAction(messageErreur(cause, 'Réactivation du compte'));
    } finally {
      setActivationEnCours(null);
    }
  }

  const actifs = comptes?.filter(({ actif }) => actif).length ?? 0;
  const desactives = (comptes?.length ?? 0) - actifs;

  return (
    <main className="mx-auto max-w-[1440px] space-y-4 px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Gestion des comptes</h1>
          <p className="text-sm text-gris-texte">
            Seul un administrateur crée, modifie, désactive ou réactive un compte.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {comptes && (
            <p className="rounded bg-sarcelle-claire px-3 py-2 text-sm text-sarcelle-profonde">
              {comptes.length} comptes · {actifs} actifs · {desactives}{' '}
              {desactives > 1 ? 'désactivés' : 'désactivé'}
            </p>
          )}
          <button
            type="button"
            onClick={() => ouvrir({ mode: 'creation' })}
            className={BOUTON_PRINCIPAL}
          >
            Créer un compte
          </button>
        </div>
      </header>

      <ZoneAnnonce>{annonce}</ZoneAnnonce>
      {compteCree && (
        <MotDePasseProvisoire resultat={compteCree} onFermer={() => setCompteCree(null)} />
      )}
      {erreurAction && (
        <p
          role="alert"
          className="rounded border border-erreur/30 bg-erreur-fond px-4 py-3 text-sm whitespace-pre-line text-erreur-texte"
        >
          {erreurAction}
        </p>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby={titreListe} className={CARTE}>
          <h2 id={titreListe} className="border-b border-bordure px-4 py-3 text-lg font-semibold">
            Comptes
          </h2>
          {etat.statut === 'chargement' && !comptes && (
            <p className="px-4 py-3 text-sm text-gris-texte">Chargement des comptes…</p>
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
          {comptes && (
            <BarreDeFiltres
              filtres={filtres}
              onChange={setFiltres}
              affiches={affiches.length}
              total={comptes.length}
            />
          )}
          {comptes && comptes.length > 0 && affiches.length === 0 && (
            <p className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm text-gris-texte">
              Aucun compte ne correspond aux filtres.
              <button
                type="button"
                onClick={() => setFiltres(AUCUN_FILTRE)}
                className={BOUTON_SECONDAIRE}
              >
                Effacer les filtres
              </button>
            </p>
          )}
          {comptes && (comptes.length === 0 || affiches.length > 0) && (
            <TableauComptes
              comptes={affiches}
              idConnecte={idConnecte}
              activationEnCours={activationEnCours}
              onModifier={(compte) => ouvrir({ mode: 'modification', compte })}
              onDesactiver={setADesactiver}
              onActiver={(compte) => void activer(compte)}
            />
          )}
        </section>

        <section aria-label="Formulaire du compte" ref={premierChamp} className={`${CARTE} p-4`}>
          <FormulaireCompte
            key={versionFormulaire}
            compte={panneau.mode === 'modification' ? panneau.compte : undefined}
            estLeCompteConnecte={
              panneau.mode === 'modification' && panneau.compte.id === idConnecte
            }
            onCree={apresCreation}
            onModifie={apresModification}
            onAnnuler={() => ouvrir({ mode: 'creation' })}
          />
        </section>
      </div>

      {aDesactiver && (
        <FenetreConfirmation
          titre={`Désactiver le compte de ${aDesactiver.prenom} ${aDesactiver.nom} ?`}
          message={
            <p>L’utilisateur ne pourra plus se connecter. Ses données restent dans l’historique.</p>
          }
          libelleConfirmer="Confirmer la désactivation"
          libelleEnCours="Désactivation…"
          contexteErreur="Désactivation du compte"
          onConfirmer={() => desactiver(aDesactiver)}
          onAnnuler={() => setADesactiver(null)}
        />
      )}
    </main>
  );
}

/**
 * Le mot de passe provisoire n'est renvoyé qu'une fois par l'API : il reste affiché jusqu'à ce
 * que l'administrateur confirme l'avoir transmis.
 */
function MotDePasseProvisoire({
  resultat,
  onFermer,
}: {
  resultat: CompteCree;
  onFermer: () => void;
}) {
  const { utilisateur, motDePasseProvisoire } = resultat;
  const [copie, setCopie] = useState<'aucune' | 'faite' | 'impossible'>('aucune');

  async function copier() {
    try {
      await navigator.clipboard.writeText(motDePasseProvisoire);
      setCopie('faite');
    } catch {
      // Presse-papiers refusé (navigateur, page non sécurisée) : le mot de passe reste lisible.
      setCopie('impossible');
    }
  }

  return (
    <div
      role="status"
      className="space-y-2 rounded border border-succes/30 bg-succes-fond px-4 py-3 text-sm text-succes-texte"
    >
      <p className="font-semibold">
        Compte créé pour {utilisateur.prenom} {utilisateur.nom} ({utilisateur.email}).
      </p>
      <p className="text-anthracite">
        Mot de passe provisoire :{' '}
        <code className="rounded bg-white px-2 py-0.5 font-mono text-base text-anthracite">
          {motDePasseProvisoire}
        </code>
      </p>
      <p className="text-anthracite">
        Il ne sera plus affiché : transmettez-le à l’employé, qui le changera à sa première
        connexion.
      </p>
      {copie !== 'aucune' && (
        <p className="text-anthracite">
          {copie === 'faite'
            ? 'Mot de passe copié dans le presse-papiers.'
            : 'Copie impossible dans ce navigateur : sélectionnez le mot de passe pour le copier.'}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void copier()} className={BOUTON_SECONDAIRE}>
          Copier le mot de passe
        </button>
        <button type="button" onClick={onFermer} className={BOUTON_SECONDAIRE}>
          J’ai transmis le mot de passe
        </button>
      </div>
    </div>
  );
}

const LIBELLES_ETAT: Record<EtatDuCompte, string> = {
  tous: 'Tous',
  actifs: 'Actifs',
  desactives: 'Désactivés',
};

interface PropsFiltres {
  filtres: FiltresComptes;
  onChange: (filtres: FiltresComptes) => void;
  affiches: number;
  total: number;
}

/** Recherche, rôle et état : la liste se filtre à chaque saisie, sans bouton à valider. */
function BarreDeFiltres({ filtres, onChange, affiches, total }: PropsFiltres) {
  const id = useId();
  const modifier = (changement: Partial<FiltresComptes>) => onChange({ ...filtres, ...changement });
  return (
    <div
      role="search"
      aria-label="Filtrer les comptes"
      className="flex flex-wrap items-end gap-3 border-b border-bordure px-4 py-3"
    >
      <label htmlFor={`${id}-recherche`} className="text-xs font-medium">
        Rechercher
        <input
          id={`${id}-recherche`}
          type="search"
          value={filtres.recherche}
          onChange={(evenement) => modifier({ recherche: evenement.target.value })}
          placeholder="Nom, prénom ou e-mail"
          className={`${CHAMP_DE_FILTRE} w-60`}
        />
      </label>
      <label htmlFor={`${id}-role`} className="text-xs font-medium">
        Rôle
        <select
          id={`${id}-role`}
          value={filtres.role}
          onChange={(evenement) =>
            modifier({ role: evenement.target.value as FiltresComptes['role'] })
          }
          className={CHAMP_DE_FILTRE}
        >
          <option value="">Tous les rôles</option>
          {Object.entries(LIBELLES_ROLE).map(([role, libelle]) => (
            <option key={role} value={role}>
              {libelle}
            </option>
          ))}
        </select>
      </label>
      <label htmlFor={`${id}-etat`} className="text-xs font-medium">
        État
        <select
          id={`${id}-etat`}
          value={filtres.etat}
          onChange={(evenement) => modifier({ etat: evenement.target.value as EtatDuCompte })}
          className={CHAMP_DE_FILTRE}
        >
          {Object.entries(LIBELLES_ETAT).map(([etat, libelle]) => (
            <option key={etat} value={etat}>
              {libelle}
            </option>
          ))}
        </select>
      </label>
      {filtresActifs(filtres) && (
        <p role="status" className="pb-2 text-sm text-gris-texte">
          {affiches} sur {total} {total > 1 ? 'comptes' : 'compte'}
        </p>
      )}
    </div>
  );
}

interface PropsTableau {
  comptes: CompteUtilisateur[];
  idConnecte: number;
  activationEnCours: number | null;
  onModifier: (compte: CompteUtilisateur) => void;
  onDesactiver: (compte: CompteUtilisateur) => void;
  onActiver: (compte: CompteUtilisateur) => void;
}

function initiales({ prenom, nom }: CompteUtilisateur): string {
  return `${prenom.charAt(0)}${nom.charAt(0)}`.toUpperCase();
}

function TableauComptes({
  comptes,
  idConnecte,
  activationEnCours,
  onModifier,
  onDesactiver,
  onActiver,
}: PropsTableau) {
  if (comptes.length === 0) {
    return <p className="px-4 py-3 text-sm text-gris-texte">Aucun compte.</p>;
  }
  return (
    // Défilement interne sur un petit écran : la page elle-même ne défile jamais en largeur.
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead className="bg-fond">
          <tr>
            <th scope="col" className={ENTETE_TABLEAU}>
              Utilisateur
            </th>
            <th scope="col" className={ENTETE_TABLEAU}>
              Adresse e-mail
            </th>
            <th scope="col" className={ENTETE_TABLEAU}>
              Rôle
            </th>
            <th scope="col" className={ENTETE_TABLEAU}>
              État
            </th>
            <th scope="col" className={ENTETE_TABLEAU}>
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-bordure">
          {comptes.map((compte) => {
            const nomComplet = `${compte.prenom} ${compte.nom}`;
            const estConnecte = compte.id === idConnecte;
            return (
              <tr key={compte.id} className={compte.actif ? undefined : 'text-gris-texte'}>
                <th scope="row" className={`${CELLULE_TABLEAU} font-semibold`}>
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sarcelle-claire text-xs font-bold whitespace-nowrap text-sarcelle-profonde"
                    >
                      {initiales(compte)}
                    </span>
                    <span>
                      {nomComplet}
                      {estConnecte && (
                        <span className="block text-xs font-normal text-gris-texte">
                          Votre compte
                        </span>
                      )}
                    </span>
                  </span>
                </th>
                <td className={`${CELLULE_TABLEAU} break-all`}>{compte.email}</td>
                <td className={CELLULE_TABLEAU}>
                  <span
                    className={`${BADGE} bg-sarcelle-claire text-sarcelle-profonde ring-sarcelle/20`}
                  >
                    {LIBELLES_ROLE[compte.role]}
                  </span>
                </td>
                <td className={CELLULE_TABLEAU}>
                  {compte.actif ? (
                    <span className={`${BADGE} bg-succes-fond text-succes-texte ring-succes/30`}>
                      Actif
                    </span>
                  ) : (
                    <span className={`${BADGE} ${CLASSES_ARCHIVE}`}>Désactivé</span>
                  )}
                </td>
                <td className={CELLULE_TABLEAU}>
                  <span className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onModifier(compte)}
                      aria-label={`Modifier le compte de ${nomComplet}`}
                      className={BOUTON_LIGNE}
                    >
                      Modifier
                    </button>
                    {compte.actif && !estConnecte && (
                      <button
                        type="button"
                        onClick={() => onDesactiver(compte)}
                        aria-label={`Désactiver le compte de ${nomComplet}`}
                        className={BOUTON_LIGNE}
                      >
                        Désactiver
                      </button>
                    )}
                    {!compte.actif && (
                      <button
                        type="button"
                        onClick={() => onActiver(compte)}
                        disabled={activationEnCours !== null}
                        aria-label={`Activer le compte de ${nomComplet}`}
                        className={BOUTON_LIGNE}
                      >
                        {activationEnCours === compte.id ? 'Activation…' : 'Activer'}
                      </button>
                    )}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
