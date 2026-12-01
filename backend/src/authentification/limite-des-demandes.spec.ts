import { HttpException } from '@nestjs/common';
import type { Horloge } from '../commun/horloge.js';
import { LimiteDesDemandesDeReinitialisation } from './limite-des-demandes.js';

// Valeurs du contrat écrites en dur : un changement de constante doit faire échouer ces tests.
const DEMANDES_PAR_COMPTE = 3;
const DEMANDES_PAR_ADRESSE = 20;
const FENETRE_MS = 15 * 60 * 1000;

const ADRESSE = '203.0.113.7';
const AUTRE_ADRESSE = '198.51.100.2';
const SOPHIE = 'sophie.martin@test.re';
const PAUL = 'paul.payet@test.re';

let instant: number;
let limite: LimiteDesDemandesDeReinitialisation;

beforeEach(() => {
  instant = Date.UTC(2026, 11, 1, 6, 0);
  limite = new LimiteDesDemandesDeReinitialisation({
    maintenant: () => new Date(instant),
  } as Horloge);
});

function demander(fois: number, adresse = ADRESSE, email = SOPHIE): void {
  for (let demande = 0; demande < fois; demande += 1) {
    limite.compter(adresse, email);
  }
}

function refus(adresse: string, email: string): HttpException | undefined {
  try {
    limite.compter(adresse, email);
    return undefined;
  } catch (erreur) {
    return erreur as HttpException;
  }
}

describe('limite des demandes de réinitialisation (US04)', () => {
  it('US04 : accepte 3 demandes puis refuse la 4e en 429', () => {
    demander(DEMANDES_PAR_COMPTE);

    const erreur = refus(ADRESSE, SOPHIE);

    expect(erreur?.getStatus()).toBe(429);
    expect(erreur?.message).toBe(
      'Trop de demandes de réinitialisation : réessayer dans 15 minutes.',
    );
  });

  it('US04 : rouvre la fenêtre 15 minutes après la première demande, pas avant, malgré les refus', () => {
    demander(DEMANDES_PAR_COMPTE);

    instant += FENETRE_MS - 1;
    expect(refus(ADRESSE, SOPHIE)?.getStatus()).toBe(429);

    instant += 1;
    demander(DEMANDES_PAR_COMPTE);
    expect(refus(ADRESSE, SOPHIE)?.getStatus()).toBe(429);
  });

  it('US04 : un e-mail bloqué ne bloque ni un autre e-mail, ni le même e-mail ailleurs', () => {
    demander(DEMANDES_PAR_COMPTE);

    expect(refus(ADRESSE, PAUL)).toBeUndefined();
    expect(refus(AUTRE_ADRESSE, SOPHIE)).toBeUndefined();
  });

  it('US04 : bloque l’adresse qui vise de nombreux e-mails, sans bloquer les autres adresses', () => {
    for (let numero = 0; numero < DEMANDES_PAR_ADRESSE; numero += 1) {
      demander(1, ADRESSE, `cible${numero}@test.re`);
    }

    expect(refus(ADRESSE, SOPHIE)?.getStatus()).toBe(429);
    expect(refus(AUTRE_ADRESSE, SOPHIE)).toBeUndefined();
  });

  it('US04 : purge les compteurs expirés au-delà de 10 000, la mémoire reste bornée', () => {
    const compteurs = limite as unknown as {
      parCompte: Map<string, unknown>;
      parAdresse: Map<string, unknown>;
    };
    for (let numero = 0; numero < 10_000; numero += 1) {
      demander(1, `10.0.${Math.floor(numero / 256)}.${numero % 256}`);
    }
    expect(compteurs.parAdresse.size).toBe(10_000);
    instant += FENETRE_MS;

    demander(1, ADRESSE, PAUL);

    expect(compteurs.parCompte.size).toBe(1);
    expect(compteurs.parAdresse.size).toBe(1);
  });
});
