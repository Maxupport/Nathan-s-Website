import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { resolveBlogSlug } from '../src/lib/blog-links.mjs';

const directory = resolve(process.argv[2] || '.local-archive/articles-migration-20261207/snapshot-2026-12-07T07-37-16.720Z');
const manifest = JSON.parse(await readFile(join(directory, 'manifest.json'), 'utf8'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const database = await readFile(join(directory,'database.json'));
if (hash(database) !== manifest.databaseHash) throw new Error('資料庫原件校驗失敗');
const slugs = new Set(), ids = new Set();
let blocks = 0, mediaReferences = 0;
for (const record of manifest.records) {
  const bytes = await readFile(join(directory,`${record.id}.json`));
  if (hash(bytes) !== record.hash) throw new Error('文章原件校驗失敗');
  const source = JSON.parse(bytes);
  if (source.page.id !== record.id || ids.has(record.id)) throw new Error('來源 ID 不一致');
  ids.add(record.id);
  const properties = source.page.properties;
  const propertyText = p => p?.url || (p?.rich_text || []).map(t => t.plain_text).join('');
  const slug = resolveBlogSlug(record.id,[properties['短網址'],properties.Slug,properties.URL].map(propertyText));
  const normalized = slug.trim().toLowerCase().replace(/\s+/g,'');
  if (slugs.has(normalized)) throw new Error('前台網址發生衝突');
  slugs.add(normalized);
  function inspect(values) {
    for (const block of values) {
      blocks++;
      if (block.has_children && !Array.isArray(block.children)) throw new Error('子區塊未完整備份');
      if (block.children) inspect(block.children);
    }
  }
  inspect(source.blocks);
  mediaReferences += Object.values(properties).filter(p => p.type === 'files').reduce((sum,p)=>sum+p.files.length,0);
}
const media = JSON.parse(await readFile(join(directory,'media','manifest.json'),'utf8'));
for (const asset of media) {
  const bytes = await readFile(join(directory,'media',asset.name));
  if (hash(bytes)!==asset.sha256 || bytes.length!==asset.bytes || !ids.has(asset.articleId)) throw new Error('媒體原件校驗失敗');
}
if (blocks !== manifest.blocks || ids.size !== manifest.pages || media.length !== mediaReferences) throw new Error('來源總數不一致');
const report = { verifiedAt: new Date().toISOString(), articles: ids.size, blocks, images: media.length, uniquePublicSlugs: slugs.size, originalSourcesUnchanged: true, cloudDeploymentVerified: false };
await writeFile(join(directory,'verification.json'),JSON.stringify(report,null,2),{mode:0o600});
console.log(JSON.stringify(report));
