import { BadRequestException, Logger } from '@nestjs/common';
import type { Horloge } from '../commun/horloge.js';
import { type Email, EnvoiDesEmails } from '../emails/envoi-des-emails.js';
import type { JournalDesActions } from '../journal/journal-des-actions.js';
import { hacherJeton } from './jetons.js';
import { verifierMotDePasse } from './mots-de-passe.js';
import type {
  CompteAReinitialiser,
  JetonDeReinitialisation,
  ReinitialisationRepository,
} from './reinitialisation.repository.js';
import { ReinitialisationService } from './reinitialisation.service.js';

const MAINTENANT = new Date('2026-12-08T08:00:00+04:00');
const TRENTE_MINUTES_MS = 30 * 60 * 1000;
const NOUVEAU_MOT_DE_PASSE = 'Nouveau#MotDePasse2';
const LIEN_INVALIDE = 'Lien de réinitialisation invalide ou expiré : faites une nouvelle demande.';
const FORMAT_DU_LIEN =
  /^http:\/\/localhost:5173\/reinitialiser-mot-de-passe#jeton=([A-Za-z0-9_-]{43})$/m;

class FauxEnvoiDesEmails extends EnvoiDesEmails {
  readonly recus: Email[] = [];
  envoyer = vi.fn((email: Email): Promise<void> => {
    this.recus.push(email);
    return Promise.resolve();
  });
}

function compte(modification: Partial<CompteAReinitialiser> = {}): CompteAReinitialiser {
  return {
    id: 3,
    email: 'sophie.martin@plomberie-durand.fr',
    prenom: 'Sophie',
    actif: true,
    ...modification,
  };
}

function jetonStocke(modification: Partial<JetonDeReinitialisation> = {}): JetonDeReinitialisation {
  return {
    id: 10,
    idUtilisateur: 3,
    expireLe: new Date(MAINTENANT.getTime() + TRENTE_MINUTES_MS),
    utiliseLe: null,
    compteActif: true,
    ...modification,
  };
}

function creerService(remplacements: Record<string, unknown> = {}, instant = MAINTENANT) {
  const depot = {
    trouverCompteParEmail: vi.fn().mockResolvedValue(null),
    remplacerLesJetons: vi.fn().mockResolvedValue(true),
    trouverJeton: vi.fn().mockResolvedValue(null),
    reinitialiserMotDePasse: vi.fn().mockResolvedValue(true),
    ...remplacements,
  };
  const emails = new FauxEnvoiDesEmails();
  const journal = { enregistrer: vi.fn().mockResolvedValue(undefined) };
  const service = new ReinitialisationService(
    depot as unknown as ReinitialisationRepository,
    emails,
    { maintenant: () => instant } as Horloge,
    journal as unknown as JournalDesActions,
  );
  return { service, depot, emails, journal };
}

/** Laisse finir le traitement que demander() lance sans l'attendre. */
const laisserFinir = () => new Promise<void>((resolve) => setImmediate(resolve));

function jetonDuLien(email: Email): string {
  return FORMAT_DU_LIEN.exec(email.texte)?.[1] ?? '';
}

let traces: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.stubEnv('URL_FRONT', 'http://localhost:5173');
  traces = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('demande de réinitialisation (US04)', () => {
  it('US04 : enregistre pour un compte actif un jeton haché valable 30 minutes et envoie le lien en fragment', async () => {
    const { service, depot, emails } = creerService({
      trouverCompteParEmail: vi.fn().mockResolvedValue(compte()),
    });

    await service.demander(compte().email);
    await laisserFinir();

    expect(emails.recus).toHaveLength(1);
    const [email] = emails.recus;
    expect(email.a).toBe(compte().email);
    const jeton = jetonDuLien(email);
    expect(jeton).not.toBe('');
    expect(depot.remplacerLesJetons).toHaveBeenCalledExactlyOnceWith(
      {
        idUtilisateur: 3,
        hashJeton: hacherJeton(jeton),
        expireLe: new Date(MAINTENANT.getTime() + TRENTE_MINUTES_MS),
      },
      MAINTENANT,
    );
  });

  it('US04 : l’e-mail salue par le prénom, annonce les 30 minutes et l’usage unique, sans autre donnée', async () => {
    const { service, emails } = creerService({
      trouverCompteParEmail: vi.fn().mockResolvedValue(compte()),
    });

    await service.demander(compte().email);
    await laisserFinir();

    const { texte } = emails.recus[0];
    expect(texte).toContain('Bonjour Sophie,');
    expect(texte).toContain(
      "Ce lien est valable 30 minutes et ne sert qu'une fois. Si vous n'avez rien demandé, ignorez ce message.",
    );
    expect(texte).not.toContain(compte().email);
  });

  it.each([
    ['un e-mail inconnu', null],
    ['un compte désactivé', compte({ actif: false })],
  ])(
    'TS-07 : répond de la même façon pour %s, sans écriture, e-mail ni journal',
    async (_cas, trouve) => {
      const { service, depot, emails, journal } = creerService({
        trouverCompteParEmail: vi.fn().mockResolvedValue(trouve),
      });

      await expect(service.demander('quelqu.un@test.re')).resolves.toBeUndefined();
      await laisserFinir();

      expect(depot.remplacerLesJetons).not.toHaveBeenCalled();
      expect(emails.envoyer).not.toHaveBeenCalled();
      expect(journal.enregistrer).not.toHaveBeenCalled();
    },
  );

  it('TS-07 : n’envoie rien si le compte est désactivé pendant la demande', async () => {
    const { service, emails, journal } = creerService({
      trouverCompteParEmail: vi.fn().mockResolvedValue(compte()),
      remplacerLesJetons: vi.fn().mockResolvedValue(false),
    });

    await service.demander(compte().email);
    await laisserFinir();

    expect(emails.envoyer).not.toHaveBeenCalled();
    expect(journal.enregistrer).not.toHaveBeenCalled();
  });

  it('TS-07 : répond sans attendre le serveur d’e-mails, dont la lenteur trahirait un compte', async () => {
    const { service, emails } = creerService({
      trouverCompteParEmail: vi.fn().mockResolvedValue(compte()),
    });
    emails.envoyer.mockReturnValue(new Promise(() => undefined));

    await expect(service.demander(compte().email)).resolves.toBeUndefined();
    await laisserFinir();

    expect(emails.envoyer).toHaveBeenCalledOnce();
  });

  it('TS-07 : un échec d’envoi ne fait pas échouer la demande et se trace sans adresse ni lien', async () => {
    const { service, emails } = creerService({
      trouverCompteParEmail: vi.fn().mockResolvedValue(compte()),
    });
    let lien = '';
    emails.envoyer.mockImplementation((email) => {
      lien = jetonDuLien(email);
      // Le message d'un vrai serveur SMTP cite le destinataire.
      const refus = new Error(`550 ${email.a} refusé : ${email.texte}`);
      return Promise.reject(Object.assign(refus, { code: 'EENVELOPE' }));
    });

    await expect(service.demander(compte().email)).resolves.toBeUndefined();
    await laisserFinir();

    expect(lien).not.toBe('');
    expect(traces).toHaveBeenCalledExactlyOnceWith(
      'Lien de réinitialisation non envoyé à s***@plomberie-durand.fr : EENVELOPE',
    );
  });

  it('TS-07 : un échec de la base après la lecture du compte ne fait pas échouer la demande', async () => {
    const { service, emails } = creerService({
      trouverCompteParEmail: vi.fn().mockResolvedValue(compte()),
      remplacerLesJetons: vi.fn().mockRejectedValue(new Error('base coupée')),
    });

    await expect(service.demander(compte().email)).resolves.toBeUndefined();
    await laisserFinir();

    expect(emails.envoyer).not.toHaveBeenCalled();
    expect(traces).toHaveBeenCalledExactlyOnceWith(
      'Lien de réinitialisation non envoyé à s***@plomberie-durand.fr : Error',
    );
  });

  it('TS-02 : journalise la demande après l’écriture du jeton, sans le jeton', async () => {
    const { service, depot, emails, journal } = creerService({
      trouverCompteParEmail: vi.fn().mockResolvedValue(compte()),
    });

    await service.demander(compte().email);
    await laisserFinir();

    expect(journal.enregistrer).toHaveBeenCalledExactlyOnceWith({
      type: 'REINITIALISATION_DEMANDEE',
      utilisateurId: 3,
    });
    expect(journal.enregistrer.mock.invocationCallOrder[0]).toBeGreaterThan(
      depot.remplacerLesJetons.mock.invocationCallOrder[0],
    );
    expect(JSON.stringify(journal.enregistrer.mock.calls)).not.toContain(
      jetonDuLien(emails.recus[0]),
    );
  });
});

describe('réinitialisation du mot de passe (US04)', () => {
  const demande = { jeton: 'jeton-du-lien', nouveauMotDePasse: NOUVEAU_MOT_DE_PASSE };

  it('US04 : change l’empreinte du mot de passe avec un lien valide, retrouvé par son SHA-256', async () => {
    const { service, depot } = creerService({
      trouverJeton: vi.fn().mockResolvedValue(jetonStocke()),
    });

    await service.reinitialiser(demande);

    expect(depot.trouverJeton).toHaveBeenCalledExactlyOnceWith(hacherJeton('jeton-du-lien'));
    expect(depot.reinitialiserMotDePasse).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ id: 10, idUtilisateur: 3 }),
      expect.stringMatching(/^\$argon2id\$/),
      MAINTENANT,
    );
    const empreinte = depot.reinitialiserMotDePasse.mock.calls[0][1] as string;
    expect(await verifierMotDePasse(NOUVEAU_MOT_DE_PASSE, empreinte)).toBe(true);
  });

  it('TS-02 : journalise la réinitialisation après la transaction, sans jeton ni mot de passe', async () => {
    const { service, depot, journal } = creerService({
      trouverJeton: vi.fn().mockResolvedValue(jetonStocke()),
    });

    await service.reinitialiser(demande);

    expect(journal.enregistrer).toHaveBeenCalledExactlyOnceWith({
      type: 'MOT_DE_PASSE_REINITIALISE',
      utilisateurId: 3,
    });
    expect(journal.enregistrer.mock.invocationCallOrder[0]).toBeGreaterThan(
      depot.reinitialiserMotDePasse.mock.invocationCallOrder[0],
    );
  });

  it.each([
    ['inconnu', null],
    ['expiré', jetonStocke({ expireLe: MAINTENANT })],
    ['déjà utilisé', jetonStocke({ utiliseLe: MAINTENANT })],
    ['d’un compte désactivé', jetonStocke({ compteActif: false })],
  ])('US04 : refuse un jeton %s avec le même message, sans rien changer', async (_cas, trouve) => {
    const { service, depot, journal } = creerService({
      trouverJeton: vi.fn().mockResolvedValue(trouve),
    });

    await expect(service.reinitialiser(demande)).rejects.toThrow(
      new BadRequestException(LIEN_INVALIDE),
    );

    expect(depot.reinitialiserMotDePasse).not.toHaveBeenCalled();
    expect(journal.enregistrer).not.toHaveBeenCalled();
  });

  it('US04 : accepte le lien 1 ms avant les 30 minutes et le refuse 1 ms après', async () => {
    const apres = (duree: number) =>
      creerService(
        { trouverJeton: vi.fn().mockResolvedValue(jetonStocke()) },
        new Date(MAINTENANT.getTime() + duree),
      ).service.reinitialiser(demande);

    await expect(apres(TRENTE_MINUTES_MS - 1)).resolves.toBeUndefined();
    await expect(apres(TRENTE_MINUTES_MS + 1)).rejects.toThrow(
      new BadRequestException(LIEN_INVALIDE),
    );
  });

  it('US04 : refuse si une autre requête a consommé le jeton au même instant, sans journaliser', async () => {
    const { service, journal } = creerService({
      trouverJeton: vi.fn().mockResolvedValue(jetonStocke()),
      reinitialiserMotDePasse: vi.fn().mockResolvedValue(false),
    });

    await expect(service.reinitialiser(demande)).rejects.toThrow(
      new BadRequestException(LIEN_INVALIDE),
    );
    expect(journal.enregistrer).not.toHaveBeenCalled();
  });
});
