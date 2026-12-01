import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Horloge } from '../commun/horloge.js';
import type { JournalDesActions } from '../journal/journal-des-actions.js';
import type {
  AuthentificationRepository,
  CompteAvecMotDePasse,
  JetonStocke,
} from './authentification.repository.js';
import { AuthentificationService } from './authentification.service.js';
import { DUREE_JETON_RAFRAICHISSEMENT_MS, hacherJeton } from './jetons.js';
import { hacherMotDePasse } from './mots-de-passe.js';

const MAINTENANT = new Date('2026-12-08T08:00:00+04:00');
const MOT_DE_PASSE = 'Plombier#2026!';
const jwt = new JwtService({
  secret: 'secret-des-tests-unitaires-de-32-caracteres-au-moins',
  signOptions: { algorithm: 'HS256', expiresIn: 900 },
  verifyOptions: { algorithms: ['HS256'] },
});
const horloge = { maintenant: () => MAINTENANT } as Horloge;

let empreinte: string;
beforeAll(async () => {
  empreinte = await hacherMotDePasse(MOT_DE_PASSE);
});

function compte(modification: Partial<CompteAvecMotDePasse> = {}): CompteAvecMotDePasse {
  return {
    id: 3,
    email: 'sophie.martin@plomberie-durand.fr',
    nom: 'Martin',
    prenom: 'Sophie',
    role: 'GESTIONNAIRE',
    actif: true,
    mdpAChanger: false,
    motDePasseHash: empreinte,
    ...modification,
  };
}

function jetonStocke(modification: Partial<JetonStocke> = {}): JetonStocke {
  return {
    id: 10,
    idUtilisateur: 3,
    expireLe: new Date(MAINTENANT.getTime() + 3_600_000),
    revoqueLe: null,
    compte: { role: 'GESTIONNAIRE', actif: true },
    ...modification,
  };
}

function creerService(remplacements: Record<string, unknown> = {}) {
  const depot = {
    trouverCompteParEmail: vi.fn().mockResolvedValue(null),
    ouvrirSession: vi.fn().mockResolvedValue(true),
    trouverJetonRafraichissement: vi.fn().mockResolvedValue(null),
    remplacerJetonRafraichissement: vi.fn().mockResolvedValue(true),
    revoquerJetonRafraichissement: vi.fn().mockResolvedValue(undefined),
    revoquerTousLesJetons: vi.fn().mockResolvedValue(undefined),
    ...remplacements,
  };
  const journal = { enregistrer: vi.fn().mockResolvedValue(undefined) };
  const service = new AuthentificationService(
    depot as unknown as AuthentificationRepository,
    jwt,
    horloge,
    journal as unknown as JournalDesActions,
  );
  return { service, depot, journal };
}

describe('connexion (US01)', () => {
  it('ouvre une session avec un jeton d’accès signé et un jeton de rafraîchissement', async () => {
    const { service, depot } = creerService({
      trouverCompteParEmail: vi.fn().mockResolvedValue(compte()),
    });

    const session = await service.connecter({ email: compte().email, motDePasse: MOT_DE_PASSE });

    expect(await jwt.verifyAsync(session.reponse.accessToken)).toMatchObject({
      sub: 3,
      role: 'GESTIONNAIRE',
    });
    expect(session.reponse.expiresIn).toBe(900);
    expect(session.reponse.utilisateur).not.toHaveProperty('motDePasseHash');
    expect(depot.ouvrirSession).toHaveBeenCalledExactlyOnceWith({
      idUtilisateur: 3,
      empreinteLue: compte().motDePasseHash,
      hashJeton: hacherJeton(session.jetonRafraichissement),
      expireLe: new Date(MAINTENANT.getTime() + DUREE_JETON_RAFRAICHISSEMENT_MS),
      le: MAINTENANT,
    });
  });

  it('US04 : refuse avec le message générique, et journalise l’échec, si le mot de passe a changé pendant la vérification', async () => {
    const { service, journal } = creerService({
      trouverCompteParEmail: vi.fn().mockResolvedValue(compte()),
      ouvrirSession: vi.fn().mockResolvedValue(false),
    });

    await expect(
      service.connecter({ email: compte().email, motDePasse: MOT_DE_PASSE }),
    ).rejects.toThrow(new UnauthorizedException('E-mail ou mot de passe incorrect.'));
    expect(journal.enregistrer).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ type: 'CONNEXION_ECHOUEE', utilisateurId: 3 }),
    );
  });

  it.each([
    ['un mot de passe faux', compte(), 'Mauvais#Mot2Passe'],
    ['un e-mail inconnu', null, MOT_DE_PASSE],
  ])('refuse %s avec le message générique', async (_cas, trouve, motDePasse) => {
    const { service, depot } = creerService({
      trouverCompteParEmail: vi.fn().mockResolvedValue(trouve === null ? null : compte()),
    });
    await expect(service.connecter({ email: 'x@exemple.fr', motDePasse })).rejects.toThrow(
      new UnauthorizedException('E-mail ou mot de passe incorrect.'),
    );
    expect(depot.ouvrirSession).not.toHaveBeenCalled();
  });

  it('refuse un compte désactivé avec le même message', async () => {
    const { service } = creerService({
      trouverCompteParEmail: vi.fn().mockResolvedValue(compte({ actif: false })),
    });
    await expect(
      service.connecter({ email: compte().email, motDePasse: MOT_DE_PASSE }),
    ).rejects.toThrow(new UnauthorizedException('E-mail ou mot de passe incorrect.'));
  });
});

describe('journal des connexions (RG07, #88)', () => {
  it('TS-02 : journalise une connexion réussie avec son auteur, après l’ouverture de session', async () => {
    const { service, depot, journal } = creerService({
      trouverCompteParEmail: vi.fn().mockResolvedValue(compte()),
    });

    await service.connecter({ email: compte().email, motDePasse: MOT_DE_PASSE });

    expect(journal.enregistrer).toHaveBeenCalledExactlyOnceWith({
      type: 'CONNEXION_REUSSIE',
      auteur: { id: 3, role: 'GESTIONNAIRE' },
    });
    expect(journal.enregistrer.mock.invocationCallOrder[0]).toBeGreaterThan(
      depot.ouvrirSession.mock.invocationCallOrder[0],
    );
  });

  it('TS-02 : journalise l’échec sur un e-mail inconnu avec l’e-mail masqué, sans compte', async () => {
    const { service, journal } = creerService();

    await expect(
      service.connecter({ email: 'karim.benali@exemple.fr', motDePasse: MOT_DE_PASSE }),
    ).rejects.toThrow(UnauthorizedException);

    expect(journal.enregistrer).toHaveBeenCalledExactlyOnceWith({
      type: 'CONNEXION_ECHOUEE',
      emailMasque: 'k***@exemple.fr',
    });
  });

  it.each([
    ['un mot de passe faux', compte(), 'Mauvais#Mot2Passe'],
    ['un compte désactivé', compte({ actif: false }), MOT_DE_PASSE],
  ])(
    'TS-02 : journalise l’échec pour %s avec le compte visé, jamais le mot de passe',
    async (_cas, trouve, motDePasse) => {
      const { service, journal } = creerService({
        trouverCompteParEmail: vi.fn().mockResolvedValue(trouve),
      });

      await expect(service.connecter({ email: trouve.email, motDePasse })).rejects.toThrow(
        UnauthorizedException,
      );

      expect(journal.enregistrer).toHaveBeenCalledExactlyOnceWith({
        type: 'CONNEXION_ECHOUEE',
        emailMasque: 's***@plomberie-durand.fr',
        utilisateurId: 3,
      });
      expect(JSON.stringify(journal.enregistrer.mock.calls)).not.toContain(motDePasse);
    },
  );
});

describe('rafraîchissement', () => {
  it('remplace le jeton par un nouveau (rotation)', async () => {
    const { service, depot } = creerService({
      trouverJetonRafraichissement: vi.fn().mockResolvedValue(jetonStocke()),
    });

    const session = await service.rafraichir('ancien-jeton');

    expect(session.jetonRafraichissement).not.toBe('ancien-jeton');
    expect(depot.trouverJetonRafraichissement).toHaveBeenCalledWith(hacherJeton('ancien-jeton'));
    expect(depot.remplacerJetonRafraichissement).toHaveBeenCalledWith(
      10,
      expect.objectContaining({
        idUtilisateur: 3,
        hashJeton: hacherJeton(session.jetonRafraichissement),
      }),
      MAINTENANT,
    );
    expect(await jwt.verifyAsync(session.reponse.accessToken)).toMatchObject({ sub: 3 });
  });

  it('coupe toutes les sessions si un jeton déjà remplacé revient (vol probable)', async () => {
    const { service, depot } = creerService({
      trouverJetonRafraichissement: vi
        .fn()
        .mockResolvedValue(jetonStocke({ revoqueLe: MAINTENANT })),
    });
    await expect(service.rafraichir('jeton-copie')).rejects.toThrow(UnauthorizedException);
    expect(depot.revoquerTousLesJetons).toHaveBeenCalledWith(3, MAINTENANT);
    expect(depot.remplacerJetonRafraichissement).not.toHaveBeenCalled();
  });

  it.each([
    ['sans cookie', undefined, null],
    ['un jeton inconnu', 'inconnu', null],
    ['un jeton expiré', 'expire', jetonStocke({ expireLe: MAINTENANT })],
    [
      'un compte désactivé',
      'desactive',
      jetonStocke({ compte: { role: 'GESTIONNAIRE', actif: false } }),
    ],
  ])('refuse %s', async (_cas, jeton, trouve) => {
    const { service, depot } = creerService({
      trouverJetonRafraichissement: vi.fn().mockResolvedValue(trouve),
    });
    await expect(service.rafraichir(jeton)).rejects.toThrow(UnauthorizedException);
    expect(depot.remplacerJetonRafraichissement).not.toHaveBeenCalled();
  });

  it('refuse si une autre requête a déjà utilisé le jeton au même instant', async () => {
    const { service } = creerService({
      trouverJetonRafraichissement: vi.fn().mockResolvedValue(jetonStocke()),
      remplacerJetonRafraichissement: vi.fn().mockResolvedValue(false),
    });
    await expect(service.rafraichir('jeton')).rejects.toThrow(UnauthorizedException);
  });
});

describe('déconnexion (US02)', () => {
  it('révoque le jeton de la session', async () => {
    const { service, depot } = creerService();
    await service.deconnecter('jeton-de-session');
    expect(depot.revoquerJetonRafraichissement).toHaveBeenCalledWith(
      hacherJeton('jeton-de-session'),
      MAINTENANT,
    );
  });

  it('ne fait rien sans cookie', async () => {
    const { service, depot } = creerService();
    await service.deconnecter(undefined);
    expect(depot.revoquerJetonRafraichissement).not.toHaveBeenCalled();
  });
});
