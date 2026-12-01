import type { AuteurJournal, EmailMasque } from './journal.types.js';
import { versDocumentJournal } from './vers-document-journal.js';

const DATE = new Date('2026-12-08T05:03:12.000Z');
const GESTIONNAIRE: AuteurJournal = { id: 2, role: 'GESTIONNAIRE' };
const TECHNICIEN: AuteurJournal = { id: 7, role: 'TECHNICIEN' };

describe('versDocumentJournal', () => {
  it('STATUT_MODIFIE : statut avant et après sur l’intervention', () => {
    const document = versDocumentJournal(
      {
        type: 'STATUT_MODIFIE',
        auteur: TECHNICIEN,
        interventionId: 42,
        ancienStatut: 'PLANIFIEE',
        nouveauStatut: 'EN_COURS',
      },
      DATE,
    );

    expect(document).toEqual({
      date: DATE,
      action: 'STATUT_MODIFIE',
      auteur: { id: 7, role: 'TECHNICIEN' },
      entite: { type: 'intervention', id: 42 },
      avant: { statut: 'PLANIFIEE' },
      apres: { statut: 'EN_COURS' },
    });
  });

  it('INTERVENTION_ANNULEE : passage à ANNULEE et motif dans le contexte', () => {
    const document = versDocumentJournal(
      {
        type: 'INTERVENTION_ANNULEE',
        auteur: GESTIONNAIRE,
        interventionId: 42,
        ancienStatut: 'PLANIFIEE',
        motif: 'Client absent',
      },
      DATE,
    );

    expect(document).toEqual({
      date: DATE,
      action: 'INTERVENTION_ANNULEE',
      auteur: { id: 2, role: 'GESTIONNAIRE' },
      entite: { type: 'intervention', id: 42 },
      avant: { statut: 'PLANIFIEE' },
      apres: { statut: 'ANNULEE' },
      contexte: { motif: 'Client absent' },
    });
  });

  it('SIGNATURE_ENREGISTREE : empreinte dans le contexte de l’intervention, rien d’autre', () => {
    const empreinte = 'a'.repeat(64);
    const action = {
      type: 'SIGNATURE_ENREGISTREE' as const,
      auteur: TECHNICIEN,
      interventionId: 42,
      empreinte,
      // Surplus qu'un appelant pourrait passer par erreur : il ne doit pas entrer dans MongoDB.
      nomSignataire: 'Jean Dupont',
      image: 'data:image/png;base64,iVBORw0KGgo=',
    };

    const document = versDocumentJournal(action, DATE);

    expect(document).toEqual({
      date: DATE,
      action: 'SIGNATURE_ENREGISTREE',
      auteur: { id: 7, role: 'TECHNICIEN' },
      entite: { type: 'intervention', id: 42 },
      contexte: { empreinte },
    });
  });

  it('CONNEXION_REUSSIE : l’entité est l’utilisateur qui se connecte', () => {
    const document = versDocumentJournal({ type: 'CONNEXION_REUSSIE', auteur: TECHNICIEN }, DATE);

    expect(document).toEqual({
      date: DATE,
      action: 'CONNEXION_REUSSIE',
      auteur: { id: 7, role: 'TECHNICIEN' },
      entite: { type: 'utilisateur', id: 7 },
    });
  });

  it('CONNEXION_ECHOUEE : sans auteur, avec l’e-mail masqué et le compte visé', () => {
    const document = versDocumentJournal(
      {
        type: 'CONNEXION_ECHOUEE',
        emailMasque: 'k***@exemple.fr' as EmailMasque,
        utilisateurId: 7,
      },
      DATE,
    );

    expect(document).toEqual({
      date: DATE,
      action: 'CONNEXION_ECHOUEE',
      entite: { type: 'utilisateur', id: 7 },
      contexte: { emailMasque: 'k***@exemple.fr' },
    });
  });

  it('CONNEXION_ECHOUEE sur un e-mail inconnu : entite.id vaut null', () => {
    const document = versDocumentJournal(
      { type: 'CONNEXION_ECHOUEE', emailMasque: 'x***@inconnu.fr' as EmailMasque },
      DATE,
    );

    expect(document.entite).toEqual({ type: 'utilisateur', id: null });
    expect(document).not.toHaveProperty('auteur');
  });

  it('COMPTE_CREE : rôle et état actif du nouveau compte', () => {
    const document = versDocumentJournal(
      {
        type: 'COMPTE_CREE',
        auteur: { id: 1, role: 'ADMIN' },
        utilisateurId: 9,
        role: 'TECHNICIEN',
      },
      DATE,
    );

    expect(document).toEqual({
      date: DATE,
      action: 'COMPTE_CREE',
      auteur: { id: 1, role: 'ADMIN' },
      entite: { type: 'utilisateur', id: 9 },
      apres: { role: 'TECHNICIEN', actif: true },
    });
  });

  it('COMPTE_DESACTIVE : le compte passe d’actif à inactif', () => {
    const document = versDocumentJournal(
      { type: 'COMPTE_DESACTIVE', auteur: { id: 1, role: 'ADMIN' }, utilisateurId: 9 },
      DATE,
    );

    expect(document).toEqual({
      date: DATE,
      action: 'COMPTE_DESACTIVE',
      auteur: { id: 1, role: 'ADMIN' },
      entite: { type: 'utilisateur', id: 9 },
      avant: { actif: true },
      apres: { actif: false },
    });
  });

  it.each(['REINITIALISATION_DEMANDEE', 'MOT_DE_PASSE_REINITIALISE'] as const)(
    'US04 : %s garde le compte visé seul, sans auteur ni jeton',
    (type) => {
      const action = {
        type,
        utilisateurId: 7,
        // Surplus qu'un appelant pourrait passer par erreur : il ne doit pas entrer dans MongoDB.
        jeton: 'jeton-du-lien',
        email: 'k@exemple.fr',
      };

      const document = versDocumentJournal(action, DATE);

      expect(document).toEqual({
        date: DATE,
        action: type,
        entite: { type: 'utilisateur', id: 7 },
      });
    },
  );

  it('ACCES_REFUSE : l’entité est l’utilisateur refusé, méthode et modèle de route dans le contexte', () => {
    const action = {
      type: 'ACCES_REFUSE' as const,
      auteur: TECHNICIEN,
      methode: 'POST',
      route: '/api/v1/interventions/:id/start',
      // Surplus qu'un appelant pourrait passer par erreur : l'URL réelle ne doit pas entrer.
      url: '/api/v1/interventions?recherche=Hélène',
    };

    const document = versDocumentJournal(action, DATE);

    expect(document).toEqual({
      date: DATE,
      action: 'ACCES_REFUSE',
      auteur: { id: 7, role: 'TECHNICIEN' },
      entite: { type: 'utilisateur', id: 7 },
      contexte: { methode: 'POST', route: '/api/v1/interventions/:id/start' },
    });
  });

  it('EXPORT_CSV : l’entité est l’auteur ; ressource, lignes et noms des filtres dans le contexte', () => {
    const action = {
      type: 'EXPORT_CSV' as const,
      auteur: GESTIONNAIRE,
      ressource: 'interventions' as const,
      lignes: 128,
      filtres: ['statut', 'du', 'au'],
      // Surplus qu'un appelant pourrait passer par erreur : les valeurs ne doivent pas entrer.
      valeurs: { recherche: 'Hélène Grondin' },
    };

    const document = versDocumentJournal(action, DATE);

    expect(document).toEqual({
      date: DATE,
      action: 'EXPORT_CSV',
      auteur: { id: 2, role: 'GESTIONNAIRE' },
      entite: { type: 'utilisateur', id: 2 },
      contexte: { ressource: 'interventions', lignes: 128, filtres: ['statut', 'du', 'au'] },
    });
  });

  it('EXPORT_CSV : le tableau des filtres est une copie, pas celui de l’appelant', () => {
    const filtres = ['recherche'];

    const document = versDocumentJournal(
      { type: 'EXPORT_CSV', auteur: GESTIONNAIRE, ressource: 'clients', lignes: 0, filtres },
      DATE,
    );
    filtres.push('ajout après coup');

    expect(document.contexte).toEqual({ ressource: 'clients', lignes: 0, filtres: ['recherche'] });
  });

  it('CLIENTS_IMPORTES : l’entité est l’auteur ; stratégie et compteurs seulement', () => {
    const action = {
      type: 'CLIENTS_IMPORTES' as const,
      auteur: GESTIONNAIRE,
      strategieDoublons: 'IGNORER' as const,
      crees: 41,
      misAJour: 0,
      ignores: 5,
      rejetes: 2,
      // Surplus qu'un appelant pourrait passer par erreur : les lignes du fichier ne doivent pas entrer.
      lignes: [{ nomClient: 'Grondin', telephone: '0692123456' }],
    };

    const document = versDocumentJournal(action, DATE);

    expect(document).toEqual({
      date: DATE,
      action: 'CLIENTS_IMPORTES',
      auteur: { id: 2, role: 'GESTIONNAIRE' },
      entite: { type: 'utilisateur', id: 2 },
      contexte: { strategieDoublons: 'IGNORER', crees: 41, misAJour: 0, ignores: 5, rejetes: 2 },
    });
  });

  it('US30 : SUGGESTION_IA garde le résultat seul, jamais le texte ni la suggestion', () => {
    const action = {
      type: 'SUGGESTION_IA' as const,
      auteur: GESTIONNAIRE,
      resultat: 'SUGGESTION' as const,
      // Surplus qu'un appelant pourrait passer par erreur : la demande ne doit pas entrer.
      texte: 'Mme Grondin, 0692123456, fuite sous l’évier',
      suggestion: { description: 'Fuite sous l’évier' },
    };

    const document = versDocumentJournal(action, DATE);

    expect(document).toEqual({
      date: DATE,
      action: 'SUGGESTION_IA',
      auteur: { id: 2, role: 'GESTIONNAIRE' },
      entite: { type: 'utilisateur', id: 2 },
      contexte: { resultat: 'SUGGESTION' },
    });
  });

  it('ne recopie de l’auteur que son identifiant et son rôle', () => {
    const utilisateurComplet = { id: 7, role: 'TECHNICIEN', email: 'k@exemple.fr', nom: 'Benali' };

    const document = versDocumentJournal(
      { type: 'CONNEXION_REUSSIE', auteur: utilisateurComplet as AuteurJournal },
      DATE,
    );

    expect(document.auteur).toEqual({ id: 7, role: 'TECHNICIEN' });
  });
});
