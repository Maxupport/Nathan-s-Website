import pg from 'pg';
import { readFile } from 'node:fs/promises';

const config = JSON.parse(await readFile('.local-archive/articles-migration-20261207/independent-owner-env.json','utf8'));
if (config.NEON_PROJECT_ID !== 'dark-pond-21980301') throw new Error('INDEPENDENT_PROJECT_MISMATCH');
const url = new URL(config.MAXUPPORT_ARTICLES_OWNER_URL);
if (!url.hostname.endsWith('.neon.tech')) throw new Error('INVALID_NEON_HOST');
url.searchParams.set('sslmode','verify-full');
const client = new pg.Client({connectionString:url.href,connectionTimeoutMillis:15000});
try {
  await client.connect();
  const publicTables=(await client.query("SELECT tablename FROM pg_tables WHERE schemaname='public'")).rows;
  if(publicTables.length)throw new Error('UNEXPECTED_EXISTING_PUBLIC_TABLES');
  await client.query(await readFile('scripts/articles-schema.sql','utf8'));
  console.log(JSON.stringify({independentProject:config.NEON_PROJECT_ID,publicTables:0,schemaReady:true}));
} finally {await client.end();}
process.env.DATABASE_URL=url.href;
process.env.ARTICLES_DATABASE_URL=url.href;
process.env.MAXUPPORT_ARTICLES_OWNER_URL=url.href;
process.env.MAXUPPORT_ARTICLES_INDEPENDENT_PROJECT='true';
await import('./import-article-snapshot.mjs');
await import('./provision-articles-runtime.mjs');
