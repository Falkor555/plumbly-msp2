import { BadRequestException } from '@nestjs/common';
import {
  lireConnexion,
  lireDemandeDeReinitialisation,
  lireReinitialisation,
} from './authentification.validation.js';

describe('lecture de POST /auth/login', () => {
  it('met l’e-mail en minuscules et garde le mot de passe intact', () => {
    expect(
      lireConnexion({ email: 'Sophie.Martin@Plomberie-Durand.fr', motDePasse: ' Plombier#2026! ' }),
    ).toEqual({ email: 'sophie.martin@plomberie-durand.fr', motDePasse: ' Plombier#2026! ' });
  });

  it('refuse un champ inconnu', () => {
    expect(() => lireConnexion({ email: 'a@b.fr', motDePasse: 'x', role: 'ADMIN' })).toThrow(
      new BadRequestException(['Le champ role n’est pas autorisé']),
    );
  });

  it('signale tous les champs manquants en une fois', () => {
    expect(() => lireConnexion({})).toThrow(
      new BadRequestException(['email est obligatoire', 'motDePasse est obligatoire']),
    );
  });

  it('refuse un e-mail mal formé', () => {
    expect(() => lireConnexion({ email: 'pas-un-email', motDePasse: 'x' })).toThrow(
      BadRequestException,
    );
  });
});

describe('lecture de POST /auth/forgot-password', () => {
  it('US04 : rend l’e-mail en minuscules, sans les espaces autour', () => {
    expect(lireDemandeDeReinitialisation({ email: ' Sophie.Martin@Test.re ' })).toBe(
      'sophie.martin@test.re',
    );
  });

  it.each([
    [{}, 'email est obligatoire'],
    [{ email: 12 }, 'email doit être un texte'],
    [{ email: 'pas-un-email' }, 'email doit être une adresse e-mail valide'],
    [{ email: 'a@b.fr', jeton: 'x' }, 'Le champ jeton n’est pas autorisé'],
  ])('US04 : refuse %j', (corps, message) => {
    expect(() => lireDemandeDeReinitialisation(corps)).toThrow(new BadRequestException([message]));
  });
});

describe('lecture de POST /auth/reset-password', () => {
  const corps = { jeton: 'jeton-du-lien', nouveauMotDePasse: ' Plombier#2026! ' };

  it('US04 : garde le jeton et le mot de passe tels que reçus', () => {
    expect(lireReinitialisation(corps)).toEqual(corps);
  });

  it('US04 : refuse un mot de passe hors politique, une erreur par règle', () => {
    expect(() => lireReinitialisation({ ...corps, nouveauMotDePasse: 'abc' })).toThrow(
      new BadRequestException([
        'nouveauMotDePasse doit contenir au moins 12 caractères',
        'nouveauMotDePasse doit contenir au moins une majuscule',
        'nouveauMotDePasse doit contenir au moins un chiffre',
        'nouveauMotDePasse doit contenir au moins un caractère spécial',
      ]),
    );
  });

  it.each([
    [{}, ['jeton est obligatoire', 'nouveauMotDePasse est obligatoire']],
    [{ ...corps, jeton: '' }, ['jeton est obligatoire']],
    [{ ...corps, jeton: { contient: '' } }, ['jeton est obligatoire']],
    [{ ...corps, email: 'a@b.fr' }, ['Le champ email n’est pas autorisé']],
  ])('US04 : refuse %j', (saisie, messages) => {
    expect(() => lireReinitialisation(saisie)).toThrow(new BadRequestException(messages));
  });
});
