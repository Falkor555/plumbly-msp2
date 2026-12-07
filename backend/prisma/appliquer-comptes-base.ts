/*
 * Aligne les comptes applicatifs des bases (ADR 0019), après `prisma migrate deploy`.
 * Lancé par `npm run start:dev` (prestart:dev) ; exécuté par Node 24 directement, sans compilation.
 *
 * Variables (fournies par docker-compose.yml) :
 *  - MIGRATION_DATABASE_URL : compte propriétaire PostgreSQL (migrations, seed, droits) ;
 *  - DATABASE_URL           : compte applicatif PostgreSQL, celui de l'API ;
 *  - MONGODB_ADMIN_URI      : compte administrateur MongoDB ;
 *  - MONGODB_URI            : compte applicatif MongoDB, celui de l'API.
 * Sans compte propriétaire distinct (lancement hors Docker avec un seul compte), rien n'est
 * modifié et un avertissement le dit.
 */
import { existsSync } from 'node:fs';
import pg from 'pg';
import { MongoClient } from 'mongodb';
import { appliquerDroitsMongo, appliquerDroitsPostgres, lireCompte } from './comptes-base.ts';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

function variable(nom: string): string | undefined {
  const valeur = process.env[nom];
  return valeur === undefined || valeur.trim() === '' ? undefined : valeur;
}

async function postgres(): Promise<void> {
  const urlProprietaire = variable('MIGRATION_DATABASE_URL');
  const urlApplicative = variable('DATABASE_URL');
  if (urlProprietaire === undefined || urlApplicative === undefined) {
    console.warn(
      'PostgreSQL : un seul compte configuré, droits applicatifs non appliqués (ADR 0019).',
    );
    return;
  }
  const compte = lireCompte(urlApplicative);
  if (compte.utilisateur === lireCompte(urlProprietaire).utilisateur) {
    throw new Error(
      'DATABASE_URL utilise le compte propriétaire : définir POSTGRES_APP_USER différent de POSTGRES_USER.',
    );
  }
  const client = new pg.Client({ connectionString: urlProprietaire });
  await client.connect();
  try {
    await appliquerDroitsPostgres(client, compte);
    console.log(
      `PostgreSQL : compte applicatif « ${compte.utilisateur} » limité aux lignes des tables.`,
    );
  } finally {
    await client.end();
  }
}

async function mongo(): Promise<void> {
  const urlAdmin = variable('MONGODB_ADMIN_URI');
  const urlApplicative = variable('MONGODB_URI');
  if (urlAdmin === undefined || urlApplicative === undefined) {
    console.warn(
      'MongoDB : un seul compte configuré, droits applicatifs non appliqués (ADR 0019).',
    );
    return;
  }
  const compte = lireCompte(urlApplicative);
  if (compte.utilisateur === lireCompte(urlAdmin).utilisateur) {
    throw new Error(
      'MONGODB_URI utilise le compte administrateur : définir MONGO_APP_USER différent de MONGO_USER.',
    );
  }
  const client = new MongoClient(urlAdmin, { serverSelectionTimeoutMS: 10_000 });
  try {
    await appliquerDroitsMongo(client.db(compte.base), compte);
    console.log(
      `MongoDB : compte applicatif « ${compte.utilisateur} » limité au journal en ajout seul.`,
    );
  } finally {
    await client.close();
  }
}

await postgres();
await mongo();
