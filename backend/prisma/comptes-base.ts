/*
 * Comptes à moindre privilège des deux bases (ADR 0019).
 *
 * L'API se connecte avec des comptes applicatifs limités ; les comptes propriétaires
 * (POSTGRES_USER, MONGO_USER) ne servent qu'aux migrations, au seed et aux sauvegardes.
 *  - PostgreSQL : SELECT, INSERT, UPDATE, DELETE sur les tables métier, rien sur le schéma
 *    (ni CREATE, ni ALTER, ni DROP, ni TRUNCATE) ni sur la table des migrations Prisma.
 *  - MongoDB : lecture et ajout dans journal_actions, création de ses index ; ni modification,
 *    ni suppression, ni accès aux autres collections. Le journal est en ajout seul.
 *
 * Les fonctions sont rejouables : elles alignent les droits à chaque démarrage, y compris sur
 * les tables ajoutées par une nouvelle migration.
 */
import type { Client } from 'pg';
import type { Db } from 'mongodb';

export interface CompteDeBase {
  utilisateur: string;
  motDePasse: string;
  base: string;
}

export const NOM_ROLE_JOURNAL = 'journalEnAjoutSeul';
export const COLLECTION_JOURNAL = 'journal_actions';

/** Lit l'utilisateur, le mot de passe et la base d'une URL de connexion (postgresql:// ou mongodb://). */
export function lireCompte(url: string): CompteDeBase {
  const lue = new URL(url);
  return {
    utilisateur: decodeURIComponent(lue.username),
    motDePasse: decodeURIComponent(lue.password),
    base: decodeURIComponent(lue.pathname.replace(/^\//, '')),
  };
}

/**
 * Crée ou met à jour le compte applicatif PostgreSQL et aligne ses droits.
 * `proprietaire` est connecté avec le compte qui possède les tables (celui des migrations).
 */
export async function appliquerDroitsPostgres(
  proprietaire: Client,
  compte: CompteDeBase,
): Promise<void> {
  if (compte.utilisateur === '' || compte.motDePasse === '') {
    throw new Error(
      'Compte applicatif PostgreSQL incomplet : utilisateur et mot de passe obligatoires.',
    );
  }
  await proprietaire.query('BEGIN');
  try {
    const existe = await proprietaire.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [
      compte.utilisateur,
    ]);
    const verbe = existe.rowCount === 0 ? 'CREATE' : 'ALTER';
    // format(%I, %L) échappe le nom et le mot de passe côté serveur : aucune concaténation de valeur.
    await executerGenere(
      proprietaire,
      `SELECT format('${verbe} ROLE %I WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L', $1::text, $2::text)`,
      [compte.utilisateur, compte.motDePasse],
    );
    const instructions = [
      // Personne d'autre que le propriétaire ne crée d'objet dans la base ou le schéma.
      `REVOKE CREATE, TEMPORARY ON DATABASE %2$I FROM PUBLIC`,
      `GRANT CONNECT ON DATABASE %2$I TO %1$I`,
      `REVOKE CREATE ON SCHEMA public FROM PUBLIC`,
      `GRANT USAGE ON SCHEMA public TO %1$I`,
      // On repart de zéro, puis on n'accorde que la manipulation des lignes.
      `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %1$I`,
      `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO %1$I`,
      `REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %1$I`,
      `GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO %1$I`,
    ];
    for (const instruction of instructions) {
      await executerGenere(proprietaire, `SELECT format('${instruction}', $1::text, $2::text)`, [
        compte.utilisateur,
        compte.base,
      ]);
    }
    // L'historique des migrations n'est utile qu'au compte des migrations.
    const migrations = await proprietaire.query(
      `SELECT to_regclass('public._prisma_migrations') IS NOT NULL AS existe`,
    );
    if (migrations.rows[0]?.existe === true) {
      await executerGenere(
        proprietaire,
        `SELECT format('REVOKE ALL ON TABLE public._prisma_migrations FROM %I', $1::text)`,
        [compte.utilisateur],
      );
    }
    // RG32 : une signature est définitive. Le déclencheur refuse déjà la modification ; sans
    // DELETE, l'API ne peut pas non plus effacer une signature pour en réinsérer une autre.
    // L'anonymisation RGPD, quand elle existera, passera par le compte propriétaire.
    const signatures = await proprietaire.query(
      `SELECT to_regclass('public.signature_intervention') IS NOT NULL AS existe`,
    );
    if (signatures.rows[0]?.existe === true) {
      await executerGenere(
        proprietaire,
        `SELECT format('REVOKE UPDATE, DELETE ON TABLE public.signature_intervention FROM %I', $1::text)`,
        [compte.utilisateur],
      );
    }
    await proprietaire.query('COMMIT');
  } catch (erreur) {
    await proprietaire.query('ROLLBACK');
    throw erreur;
  }
}

/** Exécute l'instruction produite par une requête format() paramétrée. */
async function executerGenere(
  client: Client,
  generation: string,
  valeurs: string[],
): Promise<void> {
  const resultat = await client.query<{ format: string }>(generation, valeurs);
  const instruction = resultat.rows[0]?.format;
  if (instruction === undefined) {
    throw new Error('Instruction de droits non générée.');
  }
  await client.query(instruction);
}

/**
 * Crée ou met à jour le compte applicatif MongoDB, limité au journal en ajout seul.
 * `base` est ouverte avec le compte administrateur (MONGO_USER, authSource=admin).
 */
export async function appliquerDroitsMongo(base: Db, compte: CompteDeBase): Promise<void> {
  if (compte.utilisateur === '' || compte.motDePasse === '') {
    throw new Error(
      'Compte applicatif MongoDB incomplet : utilisateur et mot de passe obligatoires.',
    );
  }
  const privileges = [
    {
      resource: { db: base.databaseName, collection: COLLECTION_JOURNAL },
      actions: ['find', 'insert', 'createIndex', 'listIndexes', 'createCollection'],
    },
  ];
  const roles = await base.command({ rolesInfo: NOM_ROLE_JOURNAL });
  await base.command(
    (roles.roles as unknown[]).length === 0
      ? { createRole: NOM_ROLE_JOURNAL, privileges, roles: [] }
      : { updateRole: NOM_ROLE_JOURNAL, privileges, roles: [] },
  );
  const utilisateurs = await base.command({ usersInfo: compte.utilisateur });
  const rolesDuCompte = [{ role: NOM_ROLE_JOURNAL, db: base.databaseName }];
  await base.command(
    (utilisateurs.users as unknown[]).length === 0
      ? { createUser: compte.utilisateur, pwd: compte.motDePasse, roles: rolesDuCompte }
      : { updateUser: compte.utilisateur, pwd: compte.motDePasse, roles: rolesDuCompte },
  );
}
