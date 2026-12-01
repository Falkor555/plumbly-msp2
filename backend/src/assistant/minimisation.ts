import type { DonneesPersonnellesClient } from './assistant.types.js';

/*
 * Minimisation du texte avant l'envoi au modèle (ADR 0012, point 3 ; RGPD, article 5). Le
 * classement d'une demande n'a besoin ni du nom, ni des coordonnées, ni de l'adresse du client.
 *
 * Deux passes : d'abord les valeurs connues du client désigné, retirées telles quelles, puis les
 * motifs reconnaissables d'un téléphone, d'un e-mail ou d'une adresse. Ce n'est pas une
 * anonymisation : un nom quelconque tapé dans le texte n'est pas détecté (ADR 0012, conséquences).
 */

/**
 * Texte passé par minimiser() : le type marqué empêche de donner à l'analyseur le texte reçu tel
 * quel. Seule minimiser() fabrique une valeur de ce type.
 */
export type TexteMinimise = string & { readonly __marque: 'TexteMinimise' };

export const MARQUEUR_CLIENT = '[CLIENT]';
export const MARQUEUR_TELEPHONE = '[TEL]';
export const MARQUEUR_EMAIL = '[EMAIL]';
export const MARQUEUR_ADRESSE = '[ADRESSE]';

// Une valeur connue d'un seul caractère (initiale) remplacerait des lettres au milieu des mots.
const LONGUEUR_MINIMUM_VALEUR_CONNUE = 2;

// Lettre ou chiffre, accents compris : \b de JavaScript ignore les lettres accentuées.
const AVANT_UN_MOT = '(?<![\\p{L}\\p{N}])';
const APRES_UN_MOT = '(?![\\p{L}\\p{N}])';

const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}/gu;

/**
 * Numéro français ou réunionnais : 0X XX XX XX XX, ou +33 / +262 / 0033 / 00262 suivi de
 * 9 chiffres, séparés ou non par des espaces, des points ou des tirets.
 */
const TELEPHONE =
  /(?<!\d)(?:(?:\+|00)\s?(?:33|262)\s?(?:\(0\)\s?)?|0)[1-9](?:[\s.-]?\d{2}){4}(?!\d)/gu;

const TYPES_DE_VOIE = [
  'rue',
  'avenue',
  'av\\.?',
  'boulevard',
  'bd',
  'chemin',
  'ch\\.?',
  'impasse',
  'all[ée]e',
  'place',
  'route',
  'rte',
  'ruelle',
  'quai',
  'cours',
  'lotissement',
  'lot\\.?',
  'r[ée]sidence',
  'cit[ée]',
  'square',
  'sentier',
  'ravine',
]
  .map(sansCasse)
  .join('|');
const ARTICLE_DE_VOIE = "(?:(?:de\\s+la|des|du|de|la|le|les)\\s+|(?:de\\s+)?[dl]['’])";
const MOT_DU_NOM_DE_VOIE = "[\\p{Lu}\\p{N}][\\p{L}\\p{N}'’-]*";

/**
 * Numéro, type de voie et nom de la voie : « 12 bis rue des Lilas », « 4, chemin Ylang-Ylang ».
 * Le nom s'arrête au premier mot sans majuscule pour garder la suite de la phrase (« 12 rue des
 * Lilas fuite sous l'évier » devient « [ADRESSE] fuite sous l'évier »).
 */
const NUMERO_ET_VOIE = new RegExp(
  `${AVANT_UN_MOT}\\d{1,4}(?:\\s?(?:bis|ter))?,?\\s+(?:${TYPES_DE_VOIE})` +
    `(?:\\s+${ARTICLE_DE_VOIE}?${MOT_DU_NOM_DE_VOIE}(?:\\s+${ARTICLE_DE_VOIE}?${MOT_DU_NOM_DE_VOIE}){0,3})?` +
    APRES_UN_MOT,
  // Sans le drapeau i : il ferait accepter une minuscule à \p{Lu}, et le nom de la voie avalerait
  // toute la suite de la phrase. Le type de voie est rendu insensible à la casse par sansCasse().
  'gu',
);

/** Code postal suivi d'une ville : « 97400 Saint-Denis ». */
const CODE_POSTAL_ET_VILLE = new RegExp(
  `${AVANT_UN_MOT}\\d{5}\\s+\\p{Lu}[\\p{L}'’-]*(?:\\s+\\p{Lu}[\\p{L}'’-]*)*${APRES_UN_MOT}`,
  'gu',
);

/** Retire du texte les données personnelles connues du client, puis les motifs reconnaissables. */
export function minimiser(texte: string, client?: DonneesPersonnellesClient): TexteMinimise {
  let resultat = texte;
  if (client !== undefined) {
    resultat = remplacerValeursConnues(resultat, client.emails, MARQUEUR_EMAIL);
    resultat = remplacerValeursConnues(resultat, client.adresses, MARQUEUR_ADRESSE);
    resultat = remplacerValeursConnues(resultat, client.noms, MARQUEUR_CLIENT);
    resultat = remplacerTelephonesConnus(resultat, client.telephones);
  }
  resultat = resultat
    .replace(EMAIL, MARQUEUR_EMAIL)
    .replace(TELEPHONE, MARQUEUR_TELEPHONE)
    .replace(NUMERO_ET_VOIE, MARQUEUR_ADRESSE)
    .replace(CODE_POSTAL_ET_VILLE, MARQUEUR_ADRESSE);
  return resultat as TexteMinimise;
}

/**
 * Les plus longues d'abord : « Saint-Denis » doit partir avant « Denis », sinon il resterait
 * « Saint-[CLIENT] ». Comparaison sans tenir compte de la casse, sur des mots entiers.
 */
function remplacerValeursConnues(texte: string, valeurs: string[], marqueur: string): string {
  const candidates = [...new Set(valeurs.map((valeur) => valeur.trim()))]
    .filter((valeur) => valeur.length >= LONGUEUR_MINIMUM_VALEUR_CONNUE)
    .sort((a, b) => b.length - a.length);
  return candidates.reduce(
    (courant, valeur) =>
      courant.replace(
        new RegExp(`${AVANT_UN_MOT}${echapper(valeur)}${APRES_UN_MOT}`, 'giu'),
        marqueur,
      ),
    texte,
  );
}

/**
 * Le téléphone est enregistré sans séparateur (0692123456) mais peut être tapé « 06 92 12 34 56 » :
 * chaque chiffre accepte un espace, un point ou un tiret avant le suivant.
 */
function remplacerTelephonesConnus(texte: string, telephones: string[]): string {
  return telephones
    .map((telephone) => telephone.replace(/\D/g, ''))
    .filter((chiffres) => chiffres.length >= LONGUEUR_MINIMUM_VALEUR_CONNUE)
    .reduce(
      (courant, chiffres) =>
        courant.replace(
          new RegExp(`(?<!\\d)${chiffres.split('').join('[\\s.-]?')}(?!\\d)`, 'g'),
          MARQUEUR_TELEPHONE,
        ),
      texte,
    );
}

/** « rue » devient « [rR][uU][eE] » ; les classes et les échappements restent tels quels. */
function sansCasse(motif: string): string {
  return motif.replace(
    /(?<![\\[])\p{Ll}(?![^[]*\])/gu,
    (lettre) => `[${lettre}${lettre.toUpperCase()}]`,
  );
}

function echapper(valeur: string): string {
  return valeur.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
