import { type FormEvent, useId, useState } from 'react';
import type { Profil, Role } from '../api/auth.api';
import { utilisateursApi } from '../api/utilisateurs.api';
import { messageErreur } from '../commun/messageErreur';
import { ZoneAnnonce } from '../commun/ZoneAnnonce';
import { FormulaireMotDePasse } from '../mot-de-passe/FormulaireMotDePasse';
import { useSession } from '../session/session';

const LIBELLES_ROLE: Record<Role, string> = {
  ADMIN: 'Administrateur',
  GESTIONNAIRE: 'Gestionnaire',
  TECHNICIEN: 'Technicien',
};

/** Borne de PATCH /users/me (backend/src/utilisateurs/utilisateurs.validation.ts). */
const LONGUEUR_NOM_MAXIMUM = 100;

const CARTE = 'rounded-lg border border-bordure bg-white p-6';
const CHAMP =
  'mt-1 block h-11 w-full rounded border border-gray-300 bg-white px-3 text-base text-anthracite focus-visible:border-sarcelle focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sarcelle aria-[invalid=true]:border-erreur';
const CHAMP_LECTURE_SEULE =
  'mt-1 block h-11 w-full rounded border border-bordure bg-fond px-3 text-base text-gris-texte';
const BOUTON_PRINCIPAL =
  'h-11 rounded bg-sarcelle px-4 font-semibold whitespace-nowrap text-white hover:bg-sarcelle-profonde focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sarcelle disabled:cursor-not-allowed disabled:opacity-50';

/**
 * US05 : chacun consulte son compte, corrige son prénom et son nom, et change son mot de passe.
 * L'e-mail et le rôle ne se modifient que par un administrateur (US03) : ils sont affichés en
 * lecture seule, et l'API refuserait de toute façon ces champs (400).
 */
export function PageMonCompte() {
  const { etat } = useSession();
  const titreMotDePasse = useId();
  // RouteProtegee garantit une session ouverte avant d'afficher cette page.
  if (etat.statut !== 'connecte') return null;
  const { profil } = etat;

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 md:px-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Mon compte</h1>
        <p className="text-sm text-gris-texte">
          Vos informations personnelles et votre mot de passe.
        </p>
      </header>

      <Identite profil={profil} />

      <div className="grid items-start gap-6 md:grid-cols-2">
        <InformationsPersonnelles profil={profil} />
        <section aria-labelledby={titreMotDePasse} className={`${CARTE} space-y-4`}>
          <h2 id={titreMotDePasse} className="text-lg font-semibold">
            Mot de passe
          </h2>
          <FormulaireMotDePasse obligatoire={false} />
        </section>
      </div>
    </main>
  );
}

function initiales({ prenom, nom }: Profil): string {
  return `${prenom.charAt(0)}${nom.charAt(0)}`.toUpperCase();
}

function Identite({ profil }: { profil: Profil }) {
  return (
    <section aria-label="Identité" className={`${CARTE} flex items-center gap-4`}>
      {/* Décoratives : le nom complet est écrit juste à côté. */}
      <span
        aria-hidden="true"
        className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-sarcelle-claire font-titre text-xl font-bold whitespace-nowrap text-sarcelle-profonde"
      >
        {initiales(profil)}
      </span>
      <div className="min-w-0 space-y-1">
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-titre text-lg font-bold">
            {profil.prenom} {profil.nom}
          </span>
          <span className="rounded bg-anthracite px-2 py-0.5 text-xs font-semibold text-white">
            {LIBELLES_ROLE[profil.role]}
          </span>
        </p>
        <p className="text-sm break-all">{profil.email}</p>
        <p className="text-sm text-gris-texte">
          Le rôle et l’adresse e-mail ne sont modifiables que par un administrateur.
        </p>
      </div>
    </section>
  );
}

/** Erreurs de saisie, avant tout appel : mêmes règles que l'API (1 à 100 caractères). */
function erreursDeSaisie(prenom: string, nom: string): string[] {
  const erreurs: string[] = [];
  for (const [libelle, valeur] of [
    ['Le prénom', prenom],
    ['Le nom', nom],
  ] as const) {
    if (valeur === '') erreurs.push(`${libelle} est obligatoire.`);
    else if (valeur.length > LONGUEUR_NOM_MAXIMUM) {
      erreurs.push(`${libelle} ne doit pas dépasser ${LONGUEUR_NOM_MAXIMUM} caractères.`);
    }
  }
  return erreurs;
}

function InformationsPersonnelles({ profil }: { profil: Profil }) {
  const { mettreAJourProfil } = useSession();
  const id = useId();
  const [prenom, setPrenom] = useState(profil.prenom);
  const [nom, setNom] = useState(profil.nom);
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [annonce, setAnnonce] = useState<string | null>(null);

  async function enregistrer(evenement: FormEvent<HTMLFormElement>): Promise<void> {
    evenement.preventDefault();
    if (envoiEnCours) return;
    setAnnonce(null);
    const saisie = { prenom: prenom.trim(), nom: nom.trim() };
    const erreurs = erreursDeSaisie(saisie.prenom, saisie.nom);
    if (erreurs.length > 0) {
      setErreur(erreurs.join('\n'));
      return;
    }
    setErreur(null);
    setEnvoiEnCours(true);
    try {
      const modifie = await utilisateursApi.modifierMonProfil(saisie);
      // Seuls le nom et le prénom changent : le reste du profil de la session est gardé.
      mettreAJourProfil({ ...profil, nom: modifie.nom, prenom: modifie.prenom });
      setPrenom(modifie.prenom);
      setNom(modifie.nom);
      setAnnonce('Informations personnelles enregistrées.');
    } catch (cause) {
      setErreur(messageErreur(cause, 'Enregistrement impossible'));
    } finally {
      setEnvoiEnCours(false);
    }
  }

  return (
    <section aria-labelledby={`${id}-titre`} className={`${CARTE} space-y-4`}>
      <h2 id={`${id}-titre`} className="text-lg font-semibold">
        Informations personnelles
      </h2>
      <form noValidate onSubmit={(evenement) => void enregistrer(evenement)} className="space-y-4">
        <div>
          <label htmlFor={`${id}-prenom`} className="text-sm font-semibold">
            Prénom
          </label>
          <input
            id={`${id}-prenom`}
            autoComplete="given-name"
            required
            maxLength={LONGUEUR_NOM_MAXIMUM}
            value={prenom}
            onChange={(evenement) => setPrenom(evenement.target.value)}
            className={CHAMP}
          />
        </div>
        <div>
          <label htmlFor={`${id}-nom`} className="text-sm font-semibold">
            Nom
          </label>
          <input
            id={`${id}-nom`}
            autoComplete="family-name"
            required
            maxLength={LONGUEUR_NOM_MAXIMUM}
            value={nom}
            onChange={(evenement) => setNom(evenement.target.value)}
            className={CHAMP}
          />
        </div>
        <div>
          <label htmlFor={`${id}-email`} className="text-sm font-semibold">
            Adresse e-mail (non modifiable)
          </label>
          <input
            id={`${id}-email`}
            type="email"
            readOnly
            value={profil.email}
            className={CHAMP_LECTURE_SEULE}
          />
        </div>

        {erreur !== null && (
          <p role="alert" className="text-sm whitespace-pre-line text-erreur-texte">
            {erreur}
          </p>
        )}
        <ZoneAnnonce>{annonce}</ZoneAnnonce>

        <div className="flex justify-end">
          <button
            type="submit"
            aria-disabled={envoiEnCours || undefined}
            className={BOUTON_PRINCIPAL}
          >
            {envoiEnCours ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </form>
    </section>
  );
}
