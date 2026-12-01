import type { Role } from '../api/auth.api';
import type { CompteUtilisateur, ModificationCompte, NouveauCompte } from '../api/utilisateurs.api';

/** Bornes de POST et PATCH /users (backend : utilisateurs.validation.ts). */
export const LONGUEUR_NOM_MAXIMUM = 100;
export const LONGUEUR_EMAIL_MAXIMUM = 255;
const FORMAT_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const LIBELLES_ROLE: Record<Role, string> = {
  ADMIN: 'Administrateur',
  GESTIONNAIRE: 'Gestionnaire',
  TECHNICIEN: 'Technicien',
};

/** Saisie du formulaire, telle que tapée ; le rôle reste vide tant qu'il n'est pas choisi. */
export interface SaisieCompte {
  prenom: string;
  nom: string;
  email: string;
  role: Role | '';
}

export type ErreursCompte = Partial<Record<keyof SaisieCompte, string>>;

export const SAISIE_VIDE: SaisieCompte = { prenom: '', nom: '', email: '', role: '' };

export function versSaisie(compte: CompteUtilisateur): SaisieCompte {
  const { prenom, nom, email, role } = compte;
  return { prenom, nom, email, role };
}

function nettoyer(saisie: SaisieCompte): SaisieCompte {
  return {
    prenom: saisie.prenom.trim(),
    nom: saisie.nom.trim(),
    email: saisie.email.trim().toLowerCase(),
    role: saisie.role,
  };
}

/**
 * Contrôles de confort, les mêmes que l'API, qui reste seule juge : champs obligatoires,
 * longueurs, format de l'e-mail. L'unicité de l'e-mail (RG23) n'est connue que du serveur (409).
 */
export function erreursDuCompte(saisie: SaisieCompte): ErreursCompte {
  const { prenom, nom, email, role } = nettoyer(saisie);
  const erreurs: ErreursCompte = {};
  if (prenom === '') erreurs.prenom = 'Saisissez le prénom.';
  else if (prenom.length > LONGUEUR_NOM_MAXIMUM) {
    erreurs.prenom = `${LONGUEUR_NOM_MAXIMUM} caractères au plus.`;
  }
  if (nom === '') erreurs.nom = 'Saisissez le nom.';
  else if (nom.length > LONGUEUR_NOM_MAXIMUM) {
    erreurs.nom = `${LONGUEUR_NOM_MAXIMUM} caractères au plus.`;
  }
  if (email === '') erreurs.email = 'Saisissez l’adresse e-mail.';
  else if (email.length > LONGUEUR_EMAIL_MAXIMUM || !FORMAT_EMAIL.test(email)) {
    erreurs.email = 'Saisissez une adresse e-mail valide, par exemple nom@entreprise.fr.';
  }
  if (role === '') erreurs.role = 'Choisissez un rôle.';
  return erreurs;
}

/** Corps de POST /users ; à n'appeler qu'avec une saisie sans erreur. */
export function versNouveauCompte(saisie: SaisieCompte): NouveauCompte {
  const { prenom, nom, email, role } = nettoyer(saisie);
  return { prenom, nom, email, role: role as Role };
}

/** Corps de PATCH /users/:id : les seuls champs changés, vide si rien n'a changé. */
export function versModification(
  compte: CompteUtilisateur,
  saisie: SaisieCompte,
): ModificationCompte {
  const nouveau = versNouveauCompte(saisie);
  const modification: ModificationCompte = {};
  if (nouveau.prenom !== compte.prenom) modification.prenom = nouveau.prenom;
  if (nouveau.nom !== compte.nom) modification.nom = nouveau.nom;
  if (nouveau.email !== compte.email) modification.email = nouveau.email;
  if (nouveau.role !== compte.role) modification.role = nouveau.role;
  return modification;
}

/** Ordre de GET /users?tri=nom : nom puis prénom, sans tenir compte des accents ni de la casse. */
export function comparerComptes(a: CompteUtilisateur, b: CompteUtilisateur): number {
  return (
    a.nom.localeCompare(b.nom, 'fr', { sensitivity: 'base' }) ||
    a.prenom.localeCompare(b.prenom, 'fr', { sensitivity: 'base' })
  );
}
