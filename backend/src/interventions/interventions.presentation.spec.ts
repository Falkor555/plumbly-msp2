import { fabriquerInterventionDetaillee } from '../../test/support/intervention-detaillee.js';
import { estEnRetard, nomAffiche, versInterventionApi } from './interventions.presentation.js';

const DEBUT = new Date('2026-12-08T09:00:00+04:00');

describe('RG20 : intervention en retard', () => {
  it.each([
    ['planifiée, 16 minutes après le début', 'PLANIFIEE', '09:16', true],
    ['planifiée, 15 minutes après le début', 'PLANIFIEE', '09:15', false],
    ['déjà démarrée', 'EN_COURS', '10:00', false],
  ] as const)('%s → %s', (_cas, statut, heure, attendu) => {
    const maintenant = new Date(`2026-12-08T${heure}:00+04:00`);

    expect(estEnRetard({ statut, debutPrevu: DEBUT }, maintenant)).toBe(attendu);
  });

  it('ne signale pas une intervention sans début prévu', () => {
    expect(estEnRetard({ statut: 'PLANIFIEE', debutPrevu: null }, new Date())).toBe(false);
  });
});

describe('mise en forme d’une intervention (contrat 6.3)', () => {
  // Mardi 8 décembre 2026, 8 h à La Réunion : avant le début prévu (9 h).
  const MAINTENANT = new Date('2026-12-08T04:00:00Z');

  it('US15 : renvoie les champs du contrat et le résumé du client, de l’adresse et de la tournée', () => {
    const api = versInterventionApi(fabriquerInterventionDetaillee(), MAINTENANT);

    expect(api).toMatchObject({
      id: 30,
      statut: 'PLANIFIEE',
      enRetard: false,
      type: { id: 1, libelle: 'Fuite' },
      adresse: {
        id: 15,
        rue: '12 rue des Manguiers',
        complement: null,
        codePostal: '97400',
        ville: 'Saint-Denis',
        infosAcces: 'Code 4521',
      },
      client: {
        id: 8,
        typeClient: 'PARTICULIER',
        nomAffiche: 'Marie Dupont',
        telephone: '0692123456',
      },
      tournee: {
        id: 1,
        dateTournee: '2026-12-08',
        technicien: { id: 4, nom: 'Hoarau', prenom: 'Kévin' },
      },
      createur: { id: 3, nom: 'Martin', prenom: 'Sophie' },
      signature: null,
    });
  });

  it('US15 : ne laisse sortir ni l’e-mail du client, ni les clés étrangères, ni l’archivage', () => {
    const api = versInterventionApi(fabriquerInterventionDetaillee(), MAINTENANT);

    for (const cle of ['idAdresse', 'idTypeIntervention', 'idCreateur', 'idTournee']) {
      expect(api).not.toHaveProperty(cle);
    }
    expect(api.client).not.toHaveProperty('emailClient');
    expect(api.adresse).not.toHaveProperty('archive');
    expect(api.tournee?.technicien).not.toHaveProperty('telephone');
  });

  it('RG02 : renvoie une tournée nulle pour une intervention à planifier', () => {
    const api = versInterventionApi(
      fabriquerInterventionDetaillee({
        statut: 'A_PLANIFIER',
        debutPrevu: null,
        finPrevue: null,
        ordreTournee: null,
        idTournee: null,
        tournee: null,
      }),
      MAINTENANT,
    );

    expect(api.tournee).toBeNull();
    expect(api.enRetard).toBe(false);
  });

  it('RG20 : signale en retard une intervention planifiée non démarrée 16 minutes après son début', () => {
    const api = versInterventionApi(
      fabriquerInterventionDetaillee(),
      new Date('2026-12-08T05:16:00Z'),
    );

    expect(api.enRetard).toBe(true);
  });

  it('US33 : ne renvoie de la signature que le nom du signataire et la date, jamais l’image', () => {
    const signeeLe = new Date('2026-12-08T06:10:00Z');
    const signature = { nomSignataire: 'Marie Dupont', signeeLe, image: Buffer.from('png') };

    const api = versInterventionApi(
      fabriquerInterventionDetaillee({ statut: 'TERMINEE', signature }),
      MAINTENANT,
    );

    expect(api.signature).toEqual({ nomSignataire: 'Marie Dupont', signeeLe });
  });

  describe('nom affiché du client', () => {
    const CLIENT = fabriquerInterventionDetaillee().adresse.client;

    it('US06 : donne la raison sociale d’un professionnel', () => {
      expect(
        nomAffiche({ ...CLIENT, typeClient: 'PROFESSIONNEL', raisonSociale: 'SCI Les Filaos' }),
      ).toBe('SCI Les Filaos');
    });

    it('US06 : donne une chaîne vide pour un professionnel sans raison sociale', () => {
      expect(nomAffiche({ ...CLIENT, typeClient: 'PROFESSIONNEL', raisonSociale: null })).toBe('');
    });

    it('US06 : donne le seul nom d’un particulier sans prénom', () => {
      expect(nomAffiche({ ...CLIENT, prenomClient: null })).toBe('Dupont');
    });
  });
});
