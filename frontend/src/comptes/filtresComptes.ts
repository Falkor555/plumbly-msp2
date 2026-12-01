import type { Role } from '../api/auth.api';
import type { CompteUtilisateur } from '../api/utilisateurs.api';

export type EtatDuCompte = 'tous' | 'actifs' | 'desactives';

/** Filtres de la page Comptes, tels que saisis : vides, ils laissent passer tous les comptes. */
export interface FiltresComptes {
  recherche: string;
  role: Role | '';
  etat: EtatDuCompte;
}

export const AUCUN_FILTRE: FiltresComptes = { recherche: '', role: '', etat: 'tous' };

/** Minuscules sans accents : « Técher » se trouve en tapant « techer », comme sur l'API. */
function sansAccents(texte: string): string {
  return texte.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function filtresActifs({ recherche, role, etat }: FiltresComptes): boolean {
  return recherche.trim() !== '' || role !== '' || etat !== 'tous';
}

/**
 * Filtre la liste déjà chargée (quelques dizaines de comptes) : les comptes créés ou modifiés sur
 * la page sont filtrés comme les autres, sans relire l'API. La recherche porte sur le prénom, le
 * nom, les deux ensemble et l'e-mail, comme le paramètre `recherche` de GET /users.
 */
export function filtrerComptes(
  comptes: CompteUtilisateur[],
  filtres: FiltresComptes,
): CompteUtilisateur[] {
  const motif = sansAccents(filtres.recherche.trim());
  return comptes.filter((compte) => {
    if (filtres.role !== '' && compte.role !== filtres.role) return false;
    if (filtres.etat === 'actifs' && !compte.actif) return false;
    if (filtres.etat === 'desactives' && compte.actif) return false;
    if (motif === '') return true;
    return [compte.prenom, compte.nom, `${compte.prenom} ${compte.nom}`, compte.email].some(
      (champ) => sansAccents(champ).includes(motif),
    );
  });
}
