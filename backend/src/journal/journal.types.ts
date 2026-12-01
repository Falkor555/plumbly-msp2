import type { Role, StatutIntervention } from '../generated/prisma/client.ts';

/*
 * Types du journal des actions (docs/modele-donnees.md, section 8). Chaque action ne porte que
 * des champs typés (identifiants, statuts, rôle) : aucun objet libre ne peut y faire entrer un
 * mot de passe, un nom ou une adresse.
 */

/** Utilisateur qui a agi : son identifiant et son rôle, jamais son nom ni son e-mail. */
export interface AuteurJournal {
  id: number;
  role: Role;
}

/**
 * E-mail déjà masqué par masquerEmail() (k***@exemple.fr). Le type marqué empêche de passer
 * l'e-mail saisi tel quel : seul masquerEmail() fabrique une valeur de ce type.
 */
export type EmailMasque = string & { readonly __marque: 'EmailMasque' };

export interface StatutModifie {
  type: 'STATUT_MODIFIE';
  auteur: AuteurJournal;
  interventionId: number;
  ancienStatut: StatutIntervention;
  nouveauStatut: StatutIntervention;
}

export interface InterventionAnnulee {
  type: 'INTERVENTION_ANNULEE';
  auteur: AuteurJournal;
  interventionId: number;
  ancienStatut: StatutIntervention;
  /** Déjà limité à 500 caractères par le contrat d'API. */
  motif: string;
}

/**
 * US33 : signature du client enregistrée à la clôture. Ni l'image ni le nom du signataire
 * (données personnelles) : l'empreinte suffit à rapprocher l'entrée de la signature en base.
 */
export interface SignatureEnregistree {
  type: 'SIGNATURE_ENREGISTREE';
  auteur: AuteurJournal;
  interventionId: number;
  /** SHA-256 hexadécimal du contenu signé (RG34). */
  empreinte: string;
}

export interface ConnexionReussie {
  type: 'CONNEXION_REUSSIE';
  auteur: AuteurJournal;
}

/** Sans auteur : personne n'est authentifié. */
export interface ConnexionEchouee {
  type: 'CONNEXION_ECHOUEE';
  emailMasque: EmailMasque;
  /** Compte visé, s'il existe ; absent pour un e-mail inconnu. */
  utilisateurId?: number;
}

export interface CompteCree {
  type: 'COMPTE_CREE';
  auteur: AuteurJournal;
  utilisateurId: number;
  role: Role;
}

export interface CompteDesactive {
  type: 'COMPTE_DESACTIVE';
  auteur: AuteurJournal;
  utilisateurId: number;
}

/**
 * US04 : lien de réinitialisation enregistré pour un compte actif. Sans auteur : personne n'est
 * authentifié. Jamais écrite pour un e-mail inconnu, et jamais avec le jeton.
 */
export interface ReinitialisationDemandee {
  type: 'REINITIALISATION_DEMANDEE';
  utilisateurId: number;
}

/** US04 : mot de passe changé avec un lien valide. Sans auteur, pour la même raison. */
export interface MotDePasseReinitialise {
  type: 'MOT_DE_PASSE_REINITIALISE';
  utilisateurId: number;
}

/**
 * Requête refusée en 403 (TS-03), par RolesGuard ou par un contrôle de propriété. route est le
 * modèle de la route (/api/v1/interventions/:id/start), jamais l'URL reçue : une recherche ou
 * un identifiant dans l'URL feraient entrer une donnée personnelle dans le journal.
 */
export interface AccesRefuse {
  type: 'ACCES_REFUSE';
  auteur: AuteurJournal;
  methode: string;
  route: string;
}

/**
 * Export CSV réussi (RG25). filtres contient le NOM des paramètres reçus, jamais leur valeur :
 * une recherche peut être le nom d'un client. Aucune donnée de client n'est journalisée.
 */
export interface ExportCsv {
  type: 'EXPORT_CSV';
  auteur: AuteurJournal;
  ressource: 'clients' | 'interventions';
  /** Lignes de données du fichier, en-tête exclu. */
  lignes: number;
  filtres: string[];
}

/**
 * Import de clients enregistré (RG25, RG29) : la stratégie choisie et les compteurs du rapport,
 * jamais un nom, un téléphone ni un e-mail.
 */
export interface ClientsImportes {
  type: 'CLIENTS_IMPORTES';
  auteur: AuteurJournal;
  strategieDoublons: 'IGNORER' | 'METTRE_A_JOUR';
  crees: number;
  misAJour: number;
  ignores: number;
  rejetes: number;
}

/**
 * Analyse d'une demande par l'assistant de saisie (US30, ADR 0012) : seul le résultat est gardé,
 * jamais le texte de la demande, la suggestion ni le client désigné (données personnelles).
 */
export interface SuggestionIa {
  type: 'SUGGESTION_IA';
  auteur: AuteurJournal;
  resultat: 'SUGGESTION' | 'IA_DESACTIVEE' | 'INSUFFISANT' | 'INDISPONIBLE';
}

export type ActionJournalisee =
  | StatutModifie
  | InterventionAnnulee
  | SignatureEnregistree
  | ConnexionReussie
  | ConnexionEchouee
  | CompteCree
  | CompteDesactive
  | ReinitialisationDemandee
  | MotDePasseReinitialise
  | AccesRefuse
  | ExportCsv
  | ClientsImportes
  | SuggestionIa;

export type TypeAction = ActionJournalisee['type'];

export type TypeEntite = 'intervention' | 'utilisateur';

/** id vaut null seulement pour une connexion échouée sur un e-mail inconnu. */
export interface EntiteJournalisee {
  type: TypeEntite;
  id: number | null;
}

/** Entité dont on lit l'historique : toujours un identifiant connu. */
export interface EntiteConsultee {
  type: TypeEntite;
  id: number;
}

// Tableaux admis pour les noms de filtres d'un export : verifierClesSures parcourt leurs éléments.
export type ValeurJournal =
  string | number | boolean | null | ValeurJournal[] | { [cle: string]: ValeurJournal };
export type DonneesJournal = { [cle: string]: ValeurJournal };

/** Document de la collection journal_actions, sans _id (généré par MongoDB). */
export interface DocumentJournal {
  date: Date;
  action: TypeAction;
  auteur?: AuteurJournal;
  entite: EntiteJournalisee;
  avant?: DonneesJournal;
  apres?: DonneesJournal;
  contexte?: DonneesJournal;
}

/** Lecture du journal impossible (MongoDB injoignable) : l'historique répond 503. */
export class JournalIndisponible extends Error {
  constructor(options?: ErrorOptions) {
    super('Journal des actions indisponible.', options);
    this.name = 'JournalIndisponible';
  }
}
