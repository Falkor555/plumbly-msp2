import type { DonneesPersonnellesClient } from './assistant.types.js';
import { minimiser } from './minimisation.js';

const GRONDIN: DonneesPersonnellesClient = {
  noms: ['Grondin', 'Hélène'],
  telephones: ['0692123456'],
  emails: ['helene.grondin@exemple.re'],
  adresses: ['12 rue des Lilas', 'Bâtiment B', '97400', 'Saint-Denis', 'Digicode 4589'],
};

describe('minimisation du texte avant l’envoi (RG38, ADR 0012)', () => {
  describe('valeurs connues du client désigné', () => {
    it('RG38 : retire le nom et le prénom, sans tenir compte de la casse', () => {
      const texte = minimiser('Mme GRONDIN Hélène signale une fuite', GRONDIN);

      expect(texte).toBe('Mme [CLIENT] [CLIENT] signale une fuite');
    });

    it('RG38 : retire le téléphone enregistré, même tapé avec des espaces ou des points', () => {
      const texte = minimiser('rappeler au 06 92 12 34 56 ou 06.92.12.34.56', GRONDIN);

      expect(texte).toBe('rappeler au [TEL] ou [TEL]');
    });

    it('RG38 : retire l’e-mail et chaque partie de l’adresse', () => {
      const texte = minimiser(
        'helene.grondin@exemple.re, 12 rue des Lilas, Bâtiment B, Saint-Denis, Digicode 4589',
        GRONDIN,
      );

      expect(texte).toBe('[EMAIL], [ADRESSE], [ADRESSE], [ADRESSE], [ADRESSE]');
    });

    it('RG38 : ne remplace que des mots entiers (« Hélène » dans « Hélènette » reste)', () => {
      const texte = minimiser('chez Hélènette, la voisine', GRONDIN);

      expect(texte).toBe('chez Hélènette, la voisine');
    });

    it('RG38 : remplace la valeur la plus longue d’abord (« Saint-Denis » avant « Denis »)', () => {
      const client = { ...GRONDIN, noms: ['Denis'], adresses: ['Saint-Denis'] };

      const texte = minimiser('M. Denis habite Saint-Denis', client);

      expect(texte).toBe('M. [CLIENT] habite [ADRESSE]');
    });

    it('RG38 : ignore une valeur d’un seul caractère, qui couperait les mots', () => {
      const client = { ...GRONDIN, noms: ['B'], adresses: [] };

      expect(minimiser('Ballon B de 200 litres', client)).toBe('Ballon B de 200 litres');
    });

    it('RG38 : traite les caractères spéciaux d’un nom comme du texte, pas comme une expression', () => {
      const client = { ...GRONDIN, noms: ['SARL (Eau+)'] };

      expect(minimiser('Devis pour SARL (Eau+) demain', client)).toBe('Devis pour [CLIENT] demain');
    });
  });

  describe('motifs reconnaissables, sans client désigné', () => {
    it.each([
      ['0692 12 34 56', '[TEL]'],
      ['0262-41-00-00', '[TEL]'],
      ['+262 692 12 34 56', '[TEL]'],
      ['+33 6 12 34 56 78', '[TEL]'],
      ['0033612345678', '[TEL]'],
    ])('RG38 : remplace le téléphone %s', (numero, attendu) => {
      expect(minimiser(`appeler le ${numero} svp`)).toBe(`appeler le ${attendu} svp`);
    });

    it('RG38 : remplace un e-mail', () => {
      expect(minimiser('écrire à jean-paul.payet+devis@mail.re merci')).toBe(
        'écrire à [EMAIL] merci',
      );
    });

    it.each([
      ['12 rue des Lilas', '[ADRESSE]'],
      ['4 bis, chemin Ylang-Ylang', '[ADRESSE]'],
      ['27 allée de la Source', '[ADRESSE]'],
      ['3 impasse d’Arnaud', '[ADRESSE]'],
      ['8 Avenue de la Victoire', '[ADRESSE]'],
      ['5 RUE Pasteur', '[ADRESSE]'],
      ['97410 Saint-Pierre', '[ADRESSE]'],
    ])('RG38 : remplace l’adresse « %s »', (adresse, attendu) => {
      expect(minimiser(`au ${adresse}, fuite`)).toBe(`au ${attendu}, fuite`);
    });

    it('RG38 : garde la suite de la phrase après le nom de la voie', () => {
      expect(minimiser('12 rue des Lilas fuite sous l’évier')).toBe('[ADRESSE] fuite sous l’évier');
    });

    it('RG38 : garde les nombres qui ne sont ni un téléphone ni une adresse', () => {
      const texte = 'Chauffe-eau de 200 litres, 3 robinets, depuis 2 jours';

      expect(minimiser(texte)).toBe(texte);
    });
  });
});
