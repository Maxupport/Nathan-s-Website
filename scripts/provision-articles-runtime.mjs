import pg from 'pg';
import { randomBytes } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const directory = '.local-archive/articles-migration-20261207';
const path = `${directory}/independent-runtime-env.json`;
const role = 'maxupport_articles_runtime';
// Never provision against Museum or an implicitly inherited DATABASE_URL.
if (!process.env.MAXUPPORT_ARTICLES_OWNER_URL || process.env.MAXUPPORT_ARTICLES_INDEPENDENT_PROJECT !== 'true') {
  throw new Error('請先設定獨立 Maxupport Neon 專案的專用連線；禁止沿用 Museum');
}
process.env.DATABASE_URL = process.env.MAXUPPORT_ARTICLES_OWNER_URL;
const owner = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 15000 });
let credentials;
try { credentials = JSON.parse(await readFile(path, 'utf8')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
try {
  await owner.connect();
  const exists = (await owner.query('SELECT 1 FROM pg_roles WHERE rolname=$1', [role])).rowCount > 0;
  if (exists && !credentials) throw new Error('ROLE_EXISTS_WITHOUT_LOCAL_CREDENTIALS');
  if (!exists) {
    const password = randomBytes(32).toString('hex');
    const url = new URL(process.env.DATABASE_URL);
    url.username = role; url.password = password; url.searchParams.set('sslmode','verify-full');
    credentials = { ARTICLES_DATABASE_URL: url.href };
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await writeFile(path, JSON.stringify(credentials), { mode: 0o600 });
    await owner.query('BEGIN');
    await owner.query(`CREATE ROLE ${role} LOGIN PASSWORD '${password}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT`);
    await owner.query(`GRANT USAGE ON SCHEMA maxupport_content TO ${role}`);
    await owner.query(`GRANT SELECT,INSERT,UPDATE ON maxupport_content.articles TO ${role}`);
    await owner.query(`GRANT SELECT,INSERT ON maxupport_content.article_revisions TO ${role}`);
    await owner.query('COMMIT');
  }
  const runtime = new pg.Client({ connectionString: credentials.ARTICLES_DATABASE_URL, connectionTimeoutMillis: 15000 });
  try {
    await runtime.connect();
    const count = (await runtime.query('SELECT count(*)::int AS n FROM maxupport_content.articles')).rows[0].n;
    const permissions = (await runtime.query(`SELECT
      has_schema_privilege(current_user,'maxupport_content','CREATE') AS can_create,
      has_table_privilege(current_user,'maxupport_content.articles','DELETE') AS can_delete,
      has_table_privilege(current_user,'maxupport_content.article_revisions','UPDATE') AS can_edit_history`)).rows[0];
    const museum = (await owner.query(`SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename LIMIT 1`)).rows[0];
    const museumAccess = museum ? (await runtime.query('SELECT has_table_privilege(current_user,$1,$2) AS allowed', [`public."${museum.tablename.replaceAll('"','""')}"`,'SELECT'])).rows[0].allowed : false;
    if (Object.values(permissions).some(Boolean) || museumAccess) throw new Error('PRIVILEGE_ISOLATION_FAILED');
    console.log(JSON.stringify({ verifiedArticles: count, limitedRole: true, museumReadAccess: museumAccess, credentialsPrinted: false }));
  } finally { await runtime.end(); }
} catch (error) {
  await owner.query('ROLLBACK').catch(() => {});
  console.error(JSON.stringify({ failed: true, code: error.code || 'RUNTIME_PROVISION_FAILED' })); process.exitCode = 1;
} finally { await owner.end(); }
