import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';

const snapshot = resolve(process.argv[2] || '.local-archive/articles-migration-20261207/snapshot-2026-12-07T07-37-16.720Z');
const manifest = JSON.parse(await readFile(join(snapshot, 'manifest.json'), 'utf8'));
const destination = join(snapshot, 'media');
await mkdir(destination, { recursive: true, mode: 0o700 });
const assets = [];
const credentials = JSON.parse(await readFile(join(snapshot, '..', 'source-env.json'), 'utf8'));
for (const entry of manifest.records) {
  const raw = await readFile(join(snapshot, `${entry.id}.json`));
  if (createHash('sha256').update(raw).digest('hex') !== entry.hash) throw new Error('來源校驗失敗');
  // Refresh only expiring asset URLs; retain the immutable article snapshot.
  const refreshed = await fetch(`https://api.notion.com/v1/pages/${entry.id}`, {
    headers: { Authorization: `Bearer ${credentials.NOTION_TOKEN}`, 'Notion-Version': '2022-06-28' },
    signal: AbortSignal.timeout(60000),
  });
  if (!refreshed.ok) throw new Error(`來源圖片設定讀取失敗 HTTP ${refreshed.status}`);
  const page = await refreshed.json();
  const files = Object.values(page.properties).filter(p => p.type === 'files').flatMap(p => p.files);
  for (const [index, file] of files.entries()) {
    const url = file.file?.url || file.external?.url;
    if (!url || new URL(url).protocol !== 'https:') throw new Error('圖片來源不安全或缺失');
    const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
    if (!response.ok) throw new Error(`圖片讀取失敗 HTTP ${response.status}`);
    const data = Buffer.from(await response.arrayBuffer());
    const type = response.headers.get('content-type')?.split(';')[0];
    const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' }[type];
    if (!extension || !data.length) throw new Error('圖片格式無法確認');
    const name = `${entry.id}-${index}.${extension}`;
    await writeFile(join(destination, name), data, { mode: 0o600 });
    assets.push({ articleId: entry.id, index, name, type, bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') });
  }
}
await writeFile(join(destination, 'manifest.json'), JSON.stringify(assets, null, 2), { mode: 0o600 });
console.log(JSON.stringify({ archivedImages: assets.length, bytes: assets.reduce((sum, asset) => sum + asset.bytes, 0) }));
