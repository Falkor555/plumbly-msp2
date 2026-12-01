import { http, HttpResponse, type HttpHandler } from 'msw';
import type { Role } from '../api/auth.api';
import type { CompteUtilisateur } from '../api/utilisateurs.api';
import type { JeuDeDemonstration } from './donneesDemonstration';
import { compteAuthentifie } from './handlersAuthentification';
import {
  compteurApres,
  lireCorps,
  lireEmail,
  lireEnumeration,
  lireIdentifiant,
  lireObjet,
  lireTexte,
  refuser,
  repondre,
  signalerErreurs,
} from './validationSimulee';

/*
 * Simulation des routes d'administration des comptes (docs/api.md 6.2, US03) : créer, modifier,
 * désactiver, réactiver. GET /users reste dans handlersTechniciens.ts, qui le partage avec la
 * fiche technicien. Mêmes codes et mêmes messages que le back (utilisateurs.service.ts et
 * utilisateurs.validation.ts). Un compte créé ici apparaît dans la liste mais ne peut pas se
 * connecter : seuls les comptes de comptesDemonstration.ts le peuvent.
 */

const ROLES: readonly Role[] = ['ADMIN', 'GESTIONNAIRE', 'TECHNICIEN'];
const NOM = { obligatoire: true, maximum: 100 };
const NOM_FACULTATIF = { obligatoire: false, maximum: 100 };
const EMAIL_DEJA_UTILISE = 'Cet e-mail est déjà utilisé par un autre compte.';
const COMPTE_INTROUVABLE = 'Compte introuvable.';
// Mêmes jeux de caractères que le back (sans 0, O, 1, l, I), qui génère 14 caractères.
const MAJUSCULES = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const MINUSCULES = 'abcdefghijkmnopqrstuvwxyz';
const CHIFFRES = '23456789';
const SPECIAUX = '!#$%&*+-=?@';

interface Options {
  urlApi: (chemin: string) => string;
  maintenant?: () => Date;
}

/** Gardes du back : jeton et session (401), puis rôle ADMIN (403). Renvoie l'administrateur. */
function verifierAdministrateur(request: Request): { id: number } {
  const compte = compteAuthentifie(request);
  if (compte === null) throw refuser('Authentification requise.', 401);
  if (compte.role !== 'ADMIN') throw refuser('Accès refusé.', 403);
  return compte;
}

function tirer(alphabet: string): string {
  const [aleatoire] = crypto.getRandomValues(new Uint32Array(1));
  return alphabet[aleatoire % alphabet.length];
}

/** Conforme à la politique : au moins un caractère de chaque famille, 14 en tout. */
function motDePasseProvisoire(): string {
  const tous = MAJUSCULES + MINUSCULES + CHIFFRES + SPECIAUX;
  const caracteres = [tirer(MAJUSCULES), tirer(MINUSCULES), tirer(CHIFFRES), tirer(SPECIAUX)];
  while (caracteres.length < 14) caracteres.push(tirer(tous));
  return caracteres.join('');
}

function emailPris(jeu: JeuDeDemonstration, email: string, sauf?: number): boolean {
  return jeu.comptes.some((compte) => compte.email === email && compte.id !== sauf);
}

function trouverCompte(jeu: JeuDeDemonstration, id: number): CompteUtilisateur {
  const compte = jeu.comptes.find((candidat) => candidat.id === id);
  if (!compte) throw refuser(COMPTE_INTROUVABLE, 404);
  return compte;
}

function lireNouveauCompte(corps: unknown) {
  const champs = lireObjet(corps, ['email', 'nom', 'prenom', 'role']);
  const erreurs: string[] = [];
  const email = lireEmail(champs, 'email', erreurs, { obligatoire: true });
  const nom = lireTexte(champs, 'nom', erreurs, NOM);
  const prenom = lireTexte(champs, 'prenom', erreurs, NOM);
  const role = lireEnumeration(champs, 'role', ROLES, erreurs, { obligatoire: true });
  signalerErreurs(erreurs);
  return {
    email: (email as string).toLowerCase(),
    nom: nom as string,
    prenom: prenom as string,
    role: role as Role,
  };
}

function lireModificationCompte(corps: unknown): Partial<CompteUtilisateur> {
  const champs = lireObjet(corps, ['email', 'nom', 'prenom', 'role']);
  const erreurs: string[] = [];
  const email = lireEmail(champs, 'email', erreurs, { obligatoire: false });
  const nom = lireTexte(champs, 'nom', erreurs, NOM_FACULTATIF);
  const prenom = lireTexte(champs, 'prenom', erreurs, NOM_FACULTATIF);
  const role = lireEnumeration(champs, 'role', ROLES, erreurs, { obligatoire: false });
  signalerErreurs(erreurs);
  const modification: Partial<CompteUtilisateur> = {};
  if (typeof email === 'string') modification.email = email.toLowerCase();
  if (typeof nom === 'string') modification.nom = nom;
  if (typeof prenom === 'string') modification.prenom = prenom;
  if (role !== undefined) modification.role = role;
  if (Object.keys(modification).length === 0) {
    throw refuser(['Aucun champ à modifier : préciser email, nom, prenom ou role']);
  }
  return modification;
}

export function creerHandlersComptes(
  jeu: JeuDeDemonstration,
  { urlApi, maintenant = () => new Date() }: Options,
): HttpHandler[] {
  const prochainId = compteurApres(jeu.comptes.map(({ id }) => id));

  function remplacer(modifie: CompteUtilisateur): CompteUtilisateur {
    jeu.comptes = jeu.comptes.map((compte) => (compte.id === modifie.id ? modifie : compte));
    return modifie;
  }

  return [
    http.post(urlApi('/users'), ({ request }) =>
      repondre(async () => {
        verifierAdministrateur(request);
        const nouveau = lireNouveauCompte(await lireCorps(request));
        if (emailPris(jeu, nouveau.email)) throw refuser(EMAIL_DEJA_UTILISE, 409);
        const utilisateur: CompteUtilisateur = {
          id: prochainId(),
          ...nouveau,
          actif: true,
          mdpAChanger: true,
          derniereConnexion: null,
          creeLe: maintenant().toISOString(),
        };
        jeu.comptes.push(utilisateur);
        return HttpResponse.json(
          { utilisateur, motDePasseProvisoire: motDePasseProvisoire() },
          { status: 201 },
        );
      }),
    ),

    http.patch(urlApi('/users/:id'), ({ params, request }) =>
      repondre(async () => {
        const auteur = verifierAdministrateur(request);
        const id = lireIdentifiant(params.id);
        const modification = lireModificationCompte(await lireCorps(request));
        const compte = trouverCompte(jeu, id);
        if (modification.role !== undefined && modification.role !== compte.role) {
          if (id === auteur.id) {
            throw refuser('Un administrateur ne peut pas retirer son propre rôle.');
          }
          const aUneFiche = jeu.techniciens.some(({ utilisateurId }) => utilisateurId === id);
          if (compte.role === 'TECHNICIEN' && aUneFiche) {
            throw refuser(
              'Ce compte a une fiche technicien : ses tournées pointeraient vers un compte qui ne serait plus technicien.',
              409,
            );
          }
        }
        if (modification.email !== undefined && emailPris(jeu, modification.email, id)) {
          throw refuser(EMAIL_DEJA_UTILISE, 409);
        }
        return HttpResponse.json(remplacer({ ...compte, ...modification }));
      }),
    ),

    http.post(urlApi('/users/:id/deactivate'), ({ params, request }) =>
      repondre(() => {
        const auteur = verifierAdministrateur(request);
        const id = lireIdentifiant(params.id);
        if (id === auteur.id) {
          throw refuser('Un administrateur ne peut pas désactiver son propre compte.');
        }
        return HttpResponse.json(remplacer({ ...trouverCompte(jeu, id), actif: false }));
      }),
    ),

    http.post(urlApi('/users/:id/activate'), ({ params, request }) =>
      repondre(() => {
        verifierAdministrateur(request);
        const id = lireIdentifiant(params.id);
        return HttpResponse.json(remplacer({ ...trouverCompte(jeu, id), actif: true }));
      }),
    ),
  ];
}
