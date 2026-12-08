import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { resolveBlogSlug } from '../src/lib/blog-links.mjs';

const snapshot = resolve(process.argv[2] || '.local-archive/articles-migration-20261207/snapshot-2026-12-07T07-37-16.720Z');
const manifest = JSON.parse(await readFile(join(snapshot, 'manifest.json'), 'utf8'));
const text = p => (p?.title || p?.rich_text || []).map(t => t.plain_text || t.text?.content || '').join('');
const rich = values => (values || []).map(t => {
  let value = t.plain_text || t.text?.content || '';
  if (t.annotations?.code) value = '`' + value + '`';
  if (t.annotations?.bold) value = `**${value}**`;
  if (t.annotations?.italic) value = `*${value}*`;
  if (t.annotations?.strikethrough) value = `~~${value}~~`;
  return t.href ? `[${value}](${t.href})` : value;
}).join('');
const records = [];
for (const record of manifest.records) {
  const raw = await readFile(join(snapshot, `${record.id}.json`));
  if (createHash('sha256').update(raw).digest('hex') !== record.hash) throw new Error('來源校驗失敗');
  const source = JSON.parse(raw);
  const { page, blocks } = source;
  // Reject unknown structures instead of silently truncating source content.
  if (blocks.some(b => b.type !== 'paragraph' || b.has_children)) throw new Error('需先實作此來源區塊的無損轉換');
  const p = page.properties;
  const status = p['發布狀態']?.select?.name || '';
  const body = blocks.map(b => rich(b.paragraph.rich_text)).join('\n\n');
  records.push({ id: page.id, slug: resolveBlogSlug(page.id, [p['短網址'], p.Slug, p.URL].map(v => v?.url || text(v))),
    title: text(p['標題'] || p.Title || p.Name), excerpt: text(p['文字']), body,
    status: status === 'Published' ? 'published' : 'draft', sourceStatus: status,
    tags: (p['#標籤']?.multi_select || []).map(t => t.name), createdAt: page.created_time,
    source, hash: record.hash });
}
const client = new pg.Client({ connectionString: process.env.ARTICLES_DATABASE_URL || process.env.DATABASE_URL, connectionTimeoutMillis: 15000 });
try {
  await client.connect();
  await client.query('BEGIN');
  let inserted = 0;
  for (const r of records) {
    const result = await client.query(`INSERT INTO maxupport_content.articles
      (id,source_id,slug,title,excerpt,body,status,tags,published_at,created_at,source_hash,source_status,source_json)
      VALUES ($1::uuid,$1::text,$2,$3,$4,$5,$6,$7,$8,$8,$9,$10,$11) ON CONFLICT (source_id) DO NOTHING RETURNING id`,
    [r.id,r.slug,r.title,r.excerpt,r.body,r.status,r.tags,r.createdAt,r.hash,r.sourceStatus,JSON.stringify(r.source)]);
    inserted += result.rowCount;
    const stored = (await client.query('SELECT source_hash,body,version FROM maxupport_content.articles WHERE source_id=$1',[r.id])).rows[0];
    if (!stored || stored.source_hash !== r.hash || (stored.version === 1 && stored.body !== r.body)) throw new Error('匯入讀回不一致，交易已停止');
    if (result.rowCount) await client.query(`INSERT INTO maxupport_content.article_revisions(article_id,version,snapshot)
      SELECT id,version,to_jsonb(a)-'source_json' FROM maxupport_content.articles a WHERE id=$1`,[r.id]);
  }
  await client.query('COMMIT');
  console.log(JSON.stringify({ verified: records.length, inserted, mediaPending: true, publicSourceChanged: false }));
} catch (error) {
  await client.query('ROLLBACK').catch(() => {});
  console.error(JSON.stringify({ failed: true, code: error.code || 'IMPORT_VALIDATION_FAILED' }));
  process.exitCode = 1;
} finally { await client.end(); }
