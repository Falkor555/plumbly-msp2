import { randomBytes } from 'node:crypto';
import { MongoDBContainer, type StartedMongoDBContainer } from '@testcontainers/mongodb';
import { MongoClient, MongoServerError } from 'mongodb';
import { Client, DatabaseError } from 'pg';
import {
  appliquerDroitsMongo,
  appliquerDroitsPostgres,
  COLLECTION_JOURNAL,
  lireCompte,
} from '../prisma/comptes-base.ts';

// Code PostgreSQL « insufficient_privilege » et code MongoDB « Unauthorized ».
const REFUS_POSTGRES = '42501';
const REFUS_MONGODB = 13;

function motDePasseAleatoire(): string {
  return randomBytes(16).toString('hex');
}

async function codePostgres(action: Promise<unknown>): Promise<string | undefined> {
  try {
    await action;
    return undefined;
  } catch (erreur) {
    return erreur instanceof DatabaseError ? erreur.code : String(erreur);
  }
}

async function codeMongo(action: Promise<unknown>): Promise<number | string | undefined> {
  try {
    await action;
    return undefined;
  } catch (erreur) {
    return erreur instanceof MongoServerError ? Number(erreur.code) : String(erreur);
  }
}

describe('ADR 0019 : compte applicatif PostgreSQL à moindre privilège', () => {
  const urlProprietaire = process.env.DATABASE_URL ?? '';
  const compte = {
    utilisateur: 'plumbly_app_test',
    motDePasse: motDePasseAleatoire(),
    base: lireCompte(urlProprietaire).base,
  };
  let proprietaire: Client;
  let applicatif: Client;

  beforeAll(async () => {
    proprietaire = new Client({ connectionString: urlProprietaire });
    await proprietaire.connect();
    await appliquerDroitsPostgres(proprietaire, compte);
    // Rejouable : un second passage (redémarrage de l'API) ne doit pas échouer.
    await appliquerDroitsPostgres(proprietaire, compte);
    const url = new URL(urlProprietaire);
    url.username = compte.utilisateur;
    url.password = compte.motDePasse;
    applicatif = new Client({ connectionString: url.toString() });
    await applicatif.connect();
  });

  afterAll(async () => {
    await applicatif.end();
    await proprietaire.query('DROP OWNED BY plumbly_app_test');
    await proprietaire.query('DROP ROLE plumbly_app_test');
    await proprietaire.end();
  });

  it('TS-08 : le compte applicatif n’est ni superutilisateur, ni créateur de base ou de rôle', async () => {
    const { rows } = await proprietaire.query<{
      rolsuper: boolean;
      rolcreatedb: boolean;
      rolcreaterole: boolean;
      rolbypassrls: boolean;
    }>(
      'SELECT rolsuper, rolcreatedb, rolcreaterole, rolbypassrls FROM pg_roles WHERE rolname = $1',
      [compte.utilisateur],
    );

    expect(rows).toEqual([
      { rolsuper: false, rolcreatedb: false, rolcreaterole: false, rolbypassrls: false },
    ]);
  });

  it('TS-08 : il lit, crée, modifie et supprime des lignes, dans une transaction avec verrou', async () => {
    await applicatif.query('BEGIN');
    const cree = await applicatif.query<{ id_competence: number }>(
      `INSERT INTO competence (libelle) VALUES ($1) RETURNING id_competence`,
      ['Compte applicatif'],
    );
    const id = cree.rows[0].id_competence;
    await applicatif.query('SELECT 1 FROM competence WHERE id_competence = $1 FOR UPDATE', [id]);
    await applicatif.query('UPDATE competence SET libelle = $1 WHERE id_competence = $2', [
      'Compte applicatif modifié',
      id,
    ]);
    const supprime = await applicatif.query('DELETE FROM competence WHERE id_competence = $1', [
      id,
    ]);
    await applicatif.query('COMMIT');

    expect(supprime.rowCount).toBe(1);
  });

  it.each([
    ['supprimer une table', 'DROP TABLE intervention'],
    ['vider une table', 'TRUNCATE TABLE intervention'],
    ['modifier une table', 'ALTER TABLE intervention ADD COLUMN pirate text'],
    ['créer une table', 'CREATE TABLE pirate (id int)'],
    [
      'retirer un déclencheur',
      'DROP TRIGGER signature_intervention_definitive ON signature_intervention',
    ],
    ['lire l’historique des migrations', 'SELECT * FROM _prisma_migrations'],
    ['effacer une signature (RG32)', 'DELETE FROM signature_intervention'],
    ['modifier une signature (RG32)', "UPDATE signature_intervention SET nom_signataire = 'x'"],
    ['créer un rôle', "CREATE ROLE pirate LOGIN PASSWORD 'x'"],
  ])('TS-08 : refuse de %s (42501)', async (_libelle, instruction) => {
    expect(await codePostgres(applicatif.query(instruction))).toBe(REFUS_POSTGRES);
  });
});

describe('ADR 0019 : compte applicatif MongoDB limité au journal en ajout seul', () => {
  let conteneur: StartedMongoDBContainer;
  let admin: MongoClient;
  let applicatif: MongoClient;
  const compte = {
    utilisateur: 'plumbly_app_test',
    motDePasse: motDePasseAleatoire(),
    base: 'plumbly',
  };

  beforeAll(async () => {
    // Le MongoDB partagé des tests tourne sans authentification : il faut ici un serveur qui l'exige.
    conteneur = await new MongoDBContainer('mongo:8')
      .withUsername('admin_test')
      .withPassword(motDePasseAleatoire())
      .start();
    const urlAdmin = new URL(conteneur.getConnectionString());
    urlAdmin.searchParams.set('directConnection', 'true');
    admin = new MongoClient(urlAdmin.toString());
    await appliquerDroitsMongo(admin.db(compte.base), compte);
    await appliquerDroitsMongo(admin.db(compte.base), compte);
    await admin.db(compte.base).collection('autre').insertOne({ secret: true });

    const urlApplicative = new URL(urlAdmin);
    urlApplicative.username = compte.utilisateur;
    urlApplicative.password = compte.motDePasse;
    urlApplicative.pathname = `/${compte.base}`;
    urlApplicative.searchParams.set('authSource', compte.base);
    applicatif = new MongoClient(urlApplicative.toString());
    await applicatif.connect();
  });

  afterAll(async () => {
    await applicatif?.close();
    await admin?.close();
    await conteneur?.stop();
  });

  const journal = () => applicatif.db(compte.base).collection(COLLECTION_JOURNAL);

  it('TS-09 : ajoute, lit et indexe le journal', async () => {
    await journal().insertOne({ action: 'TEST', date: new Date() });
    await journal().createIndexes([{ key: { action: 1, date: -1 }, name: 'action_date' }]);

    expect(await journal().countDocuments({ action: 'TEST' })).toBe(1);
  });

  it.each([
    [
      'modifier une entrée',
      () => journal().updateOne({ action: 'TEST' }, { $set: { action: 'X' } }),
    ],
    ['supprimer une entrée', () => journal().deleteMany({})],
    ['supprimer la collection', () => journal().drop()],
    ['lire une autre collection', () => applicatif.db(compte.base).collection('autre').findOne()],
    ['lire la base admin', () => applicatif.db('admin').collection('system.users').findOne()],
    [
      'créer un utilisateur',
      () => applicatif.db(compte.base).command({ createUser: 'pirate', pwd: 'x', roles: [] }),
    ],
  ])('TS-09 : refuse de %s (Unauthorized)', async (_libelle, action) => {
    expect(await codeMongo(action())).toBe(REFUS_MONGODB);
  });
});
