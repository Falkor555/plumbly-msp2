import { HttpException } from '@nestjs/common';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Horloge } from '../commun/horloge.js';
import {
  ECHECS_PAR_ADRESSE,
  ECHECS_PAR_COMPTE,
  FENETRE_MS,
  LimiteDesEchecsDeConnexion,
  TROP_DE_TENTATIVES,
} from './limite-des-echecs.js';

const ADRESSE = '203.0.113.7';
const AUTRE_ADRESSE = '198.51.100.2';
const SOPHIE = 'sophie.martin@test.re';
const PAUL = 'paul.payet@test.re';

let instant: number;
let limite: LimiteDesEchecsDeConnexion;

beforeEach(() => {
  instant = Date.UTC(2026, 11, 1, 6, 0);
  limite = new LimiteDesEchecsDeConnexion({ maintenant: () => new Date(instant) } as Horloge);
});

function echouer(fois: number, adresse = ADRESSE, email = SOPHIE): void {
  for (let essai = 0; essai < fois; essai += 1) {
    limite.verifier(adresse, email);
    limite.noterEchec(adresse, email);
  }
}

function refus(adresse: string, email: string): HttpException | undefined {
  try {
    limite.verifier(adresse, email);
    return undefined;
  } catch (erreur) {
    return erreur as HttpException;
  }
}

describe('limite des échecs de connexion (US01, #83)', () => {
  it('US01 : laisse passer 4 échecs puis bloque en 429 après le 5e, même avec le bon mot de passe', () => {
    echouer(ECHECS_PAR_COMPTE - 1);
    expect(refus(ADRESSE, SOPHIE)).toBeUndefined();

    limite.noterEchec(ADRESSE, SOPHIE);

    const erreur = refus(ADRESSE, SOPHIE);
    expect(erreur?.getStatus()).toBe(429);
    expect(erreur?.message).toBe(TROP_DE_TENTATIVES);
  });

  it('US01 : ne compte jamais les connexions réussies', () => {
    for (let connexion = 0; connexion < 50; connexion += 1) {
      limite.verifier(ADRESSE, SOPHIE);
      limite.noterReussite(ADRESSE, SOPHIE);
    }

    expect(refus(ADRESSE, SOPHIE)).toBeUndefined();
  });

  it('US01 : une connexion réussie efface les échecs précédents du même e-mail', () => {
    echouer(ECHECS_PAR_COMPTE - 1);
    limite.noterReussite(ADRESSE, SOPHIE);

    echouer(ECHECS_PAR_COMPTE - 1);

    expect(refus(ADRESSE, SOPHIE)).toBeUndefined();
  });

  it('US01 : un e-mail bloqué ne bloque ni un autre e-mail, ni le même e-mail ailleurs', () => {
    echouer(ECHECS_PAR_COMPTE);

    expect(refus(ADRESSE, PAUL)).toBeUndefined();
    expect(refus(AUTRE_ADRESSE, SOPHIE)).toBeUndefined();
  });

  it('US01 : débloque l’e-mail 15 minutes après le premier échec, pas avant', () => {
    echouer(ECHECS_PAR_COMPTE);

    instant += FENETRE_MS - 1;
    expect(refus(ADRESSE, SOPHIE)?.getStatus()).toBe(429);

    instant += 1;
    expect(refus(ADRESSE, SOPHIE)).toBeUndefined();
  });

  it('US01 : bloque l’adresse qui essaie de nombreux e-mails, même après une réussite', () => {
    for (let numero = 0; numero < ECHECS_PAR_ADRESSE; numero += 1) {
      echouer(1, ADRESSE, `essai${numero}@test.re`);
    }
    limite.noterReussite(ADRESSE, SOPHIE);

    expect(refus(ADRESSE, SOPHIE)?.getStatus()).toBe(429);
    expect(refus(AUTRE_ADRESSE, SOPHIE)).toBeUndefined();
  });

  it('US01 : purge les compteurs expirés au-delà de 10 000, la mémoire reste bornée', () => {
    const compteurs = limite as unknown as {
      parCompte: Map<string, unknown>;
      parAdresse: Map<string, unknown>;
    };
    for (let numero = 0; numero < 10_000; numero += 1) {
      limite.noterEchec(`10.0.${Math.floor(numero / 256)}.${numero % 256}`, SOPHIE);
    }
    expect(compteurs.parAdresse.size).toBe(10_000);
    instant += FENETRE_MS;

    limite.noterEchec(ADRESSE, PAUL);

    expect(compteurs.parCompte.size).toBe(1);
    expect(compteurs.parAdresse.size).toBe(1);
  });
});
