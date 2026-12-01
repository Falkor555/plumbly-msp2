import { type FormEvent, useId, useState } from 'react';
import type { Role } from '../api/auth.api';
import { ErreurApi } from '../api/erreurs';
import { type CompteCree, type CompteUtilisateur, utilisateursApi } from '../api/utilisateurs.api';
import { BoutonsDuFormulaire } from '../commun/BoutonsDuFormulaire';
import { ChampSaisie } from '../commun/ChampSaisie';
import { CHAMP_DE_SAISIE } from '../commun/classes';
import { ResumeDesErreurs } from '../commun/ResumeDesErreurs';
import { useSoumission } from '../commun/useSoumission';
import {
  erreursDuCompte,
  LIBELLES_ROLE,
  LONGUEUR_EMAIL_MAXIMUM,
  LONGUEUR_NOM_MAXIMUM,
  SAISIE_VIDE,
  type SaisieCompte,
  versModification,
  versNouveauCompte,
  versSaisie,
} from './validationCompte';

const ROLES: readonly Role[] = ['ADMIN', 'GESTIONNAIRE', 'TECHNICIEN'];

interface Props {
  /** Compte à modifier ; absent, le formulaire crée un compte. */
  compte?: CompteUtilisateur;
  /** Vrai quand le compte modifié est celui de l'administrateur connecté. */
  estLeCompteConnecte?: boolean;
  onCree: (resultat: CompteCree) => void;
  onModifie: (compte: CompteUtilisateur) => void;
  onAnnuler: () => void;
}

/**
 * US03 : création ou modification d'un compte par l'administrateur. À la création, le serveur
 * génère un mot de passe provisoire, à changer à la première connexion : aucun e-mail n'est
 * envoyé. Un e-mail déjà pris (RG23, 409) marque le champ e-mail.
 */
export function FormulaireCompte({
  compte,
  estLeCompteConnecte = false,
  onCree,
  onModifie,
  onAnnuler,
}: Props) {
  const id = useId();
  const [saisie, setSaisie] = useState<SaisieCompte>(compte ? versSaisie(compte) : SAISIE_VIDE);
  const [emailRefuse, setEmailRefuse] = useState<string | null>(null);
  const { formulaire, repliApresEchec, envoiEnCours, refus, erreurServeur, soumettre } =
    useSoumission(compte ? 'Modification du compte' : 'Création du compte');
  const [tentee, setTentee] = useState(false);
  const erreurs = tentee ? erreursDuCompte(saisie) : {};
  const [nombreAuRefus, setNombreAuRefus] = useState(0);

  function changer<C extends keyof SaisieCompte>(champ: C, valeur: SaisieCompte[C]) {
    setSaisie((precedente) => ({ ...precedente, [champ]: valeur }));
    if (champ === 'email') setEmailRefuse(null);
  }

  async function envoyer(): Promise<void> {
    try {
      if (!compte) {
        onCree(await utilisateursApi.creer(versNouveauCompte(saisie)));
        return;
      }
      const modification = versModification(compte, saisie);
      // Rien de changé : rien à envoyer, l'API refuserait d'ailleurs un corps vide (400).
      onModifie(
        Object.keys(modification).length === 0
          ? compte
          : await utilisateursApi.modifier(compte.id, modification),
      );
    } catch (cause) {
      if (cause instanceof ErreurApi && cause.statut === 409 && /e-mail/i.test(cause.message)) {
        setEmailRefuse('Cet e-mail est déjà utilisé.');
      }
      throw cause;
    }
  }

  function valider(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    setTentee(true);
    const restantes = Object.keys(erreursDuCompte(saisie)).length;
    setNombreAuRefus(restantes);
    void soumettre(restantes === 0, envoyer);
  }

  const restantes = Object.keys(erreurs).length;
  const roleVerrouille = estLeCompteConnecte;

  return (
    <form
      ref={formulaire}
      noValidate
      aria-labelledby={`${id}-titre`}
      onSubmit={valider}
      className="space-y-4"
    >
      <h2 id={`${id}-titre`} className="text-lg font-semibold">
        {compte ? `Modifier le compte de ${compte.prenom} ${compte.nom}` : 'Créer un compte'}
      </h2>
      <ChampSaisie
        libelle="Prénom"
        obligatoire
        valeur={saisie.prenom}
        onChanger={(valeur) => changer('prenom', valeur)}
        longueurMax={LONGUEUR_NOM_MAXIMUM}
        erreur={erreurs.prenom}
      />
      <ChampSaisie
        libelle="Nom"
        obligatoire
        valeur={saisie.nom}
        onChanger={(valeur) => changer('nom', valeur)}
        longueurMax={LONGUEUR_NOM_MAXIMUM}
        erreur={erreurs.nom}
      />
      <ChampSaisie
        libelle="Adresse e-mail"
        obligatoire
        type="email"
        inputMode="email"
        valeur={saisie.email}
        onChanger={(valeur) => changer('email', valeur)}
        longueurMax={LONGUEUR_EMAIL_MAXIMUM}
        erreur={erreurs.email ?? emailRefuse ?? undefined}
      />
      <div>
        <label htmlFor={`${id}-role`} className="block text-xs font-medium">
          Rôle <span className="font-normal text-gris-texte">(obligatoire)</span>
        </label>
        <select
          id={`${id}-role`}
          value={saisie.role}
          required
          disabled={roleVerrouille}
          aria-invalid={erreurs.role ? true : undefined}
          aria-describedby={
            [erreurs.role && `${id}-role-erreur`, roleVerrouille && `${id}-role-aide`]
              .filter(Boolean)
              .join(' ') || undefined
          }
          onChange={(evenement) => changer('role', evenement.target.value as Role | '')}
          className={CHAMP_DE_SAISIE}
        >
          <option value="">Choisir un rôle</option>
          {ROLES.map((role) => (
            <option key={role} value={role}>
              {LIBELLES_ROLE[role]}
            </option>
          ))}
        </select>
        {roleVerrouille && (
          <p id={`${id}-role-aide`} className="mt-1 text-xs text-gris-texte">
            Vous ne pouvez pas retirer votre propre rôle d’administrateur.
          </p>
        )}
        {erreurs.role && (
          <p id={`${id}-role-erreur`} className="mt-1 text-xs font-medium text-erreur-texte">
            {erreurs.role}
          </p>
        )}
      </div>

      {!compte && (
        <p className="rounded border border-bordure bg-fond px-3 py-2 text-sm text-gris-texte">
          Le compte est créé avec un mot de passe provisoire à changer à la première connexion.
        </p>
      )}

      <div key={refus}>
        <ResumeDesErreurs
          nombreAuRefus={nombreAuRefus}
          restantes={restantes}
          erreurServeur={erreurServeur}
        />
      </div>
      <BoutonsDuFormulaire
        libelleEnvoi={
          envoiEnCours
            ? 'Enregistrement…'
            : compte
              ? 'Enregistrer les modifications'
              : 'Créer le compte'
        }
        envoiEnCours={envoiEnCours}
        onAnnuler={onAnnuler}
        refEnvoi={repliApresEchec}
      />
    </form>
  );
}
