import type { Profil, Role } from './auth.api';
import { api } from './clientHttp';
import { parametresDePagination } from './parametres';
import type { DateHeureIso, ListePaginee, Pagination } from './types';

/** Compte utilisateur renvoyé par GET /users (contrat d'API, 6.2) : jamais le mot de passe. */
export interface CompteUtilisateur {
  id: number;
  email: string;
  nom: string;
  prenom: string;
  role: Role;
  actif: boolean;
  mdpAChanger: boolean;
  derniereConnexion: DateHeureIso | null;
  creeLe: DateHeureIso;
}

/** PATCH /users/me (US05) : l'e-mail et le rôle ne se modifient que par un administrateur. */
export interface ModificationProfil {
  nom: string;
  prenom: string;
}

/** POST /users (US03) : le serveur génère le mot de passe provisoire. */
export interface NouveauCompte {
  prenom: string;
  nom: string;
  email: string;
  role: Role;
}

/** PATCH /users/:id (US03) : seuls les champs changés sont envoyés. */
export type ModificationCompte = Partial<NouveauCompte>;

/** Réponse de POST /users : le mot de passe provisoire n'est renvoyé qu'à cette occasion. */
export interface CompteCree {
  utilisateur: CompteUtilisateur;
  motDePasseProvisoire: string;
}

/** Tris acceptés par GET /users (backend/src/utilisateurs/utilisateurs.types.ts). */
export type TriComptes = 'nom' | '-nom';

/** GET /users (US03) : sans rôle ni état, tous les comptes sont listés. */
export interface FiltresComptes extends Pagination {
  role?: Role;
  actif?: boolean;
  tri?: TriComptes;
}

export const utilisateursApi = {
  /** Réservé à l'administrateur : un gestionnaire reçoit 403. */
  lister: (
    filtres: FiltresComptes,
    signal?: AbortSignal,
  ): Promise<ListePaginee<CompteUtilisateur>> =>
    api.get<ListePaginee<CompteUtilisateur>>('/users', {
      parametres: {
        role: filtres.role,
        actif: filtres.actif,
        tri: filtres.tri,
        ...parametresDePagination(filtres),
      },
      signal,
    }),

  /** US03 : 409 si l'e-mail est déjà utilisé (RG23). */
  creer: (compte: NouveauCompte): Promise<CompteCree> => api.post<CompteCree>('/users', compte),

  /** US03 : 400 si l'administrateur retire son propre rôle, 409 pour un e-mail déjà pris. */
  modifier: (id: number, modification: ModificationCompte): Promise<CompteUtilisateur> =>
    api.patch<CompteUtilisateur>(`/users/${id}`, modification),

  /** US03 : coupe les sessions du compte ; 400 sur son propre compte. */
  desactiver: (id: number): Promise<CompteUtilisateur> =>
    api.post<CompteUtilisateur>(`/users/${id}/deactivate`),

  activer: (id: number): Promise<CompteUtilisateur> =>
    api.post<CompteUtilisateur>(`/users/${id}/activate`),

  /** US05 : renvoie le compte à jour, dont le profil de la session reprend les champs. */
  modifierMonProfil: (modification: ModificationProfil): Promise<Profil> =>
    api.patch<Profil>('/users/me', modification),
};
