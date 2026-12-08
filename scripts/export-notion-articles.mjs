import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

// Source credentials and raw content stay outside Git in the ignored archive.
const base = resolve(process.argv[2] || '.local-archive/articles-migration-20261207');
const credentials = JSON.parse(await readFile(join(base, 'source-env.json'), 'utf8'));
if (!credentials.NOTION_TOKEN || !credentials.NOTION_DATABASE_ID) throw new Error('缺少來源設定');
const destination = join(base, `snapshot-${new Date().toISOString().replaceAll(':', '-')}`);
await mkdir(destination, { recursive: true, mode: 0o700 });
const headers = {
  Authorization: `Bearer ${credentials.NOTION_TOKEN}`,
  'Notion-Version': '2022-06-28',
  'Content-Type': 'application/json',
};
async function request(path, body) {
  for (let attempt = 0; attempt < 6; attempt++) {
    await delay(400);
    const response = await fetch(`https://api.notion.com/v1/${path}`, {
      method: body ? 'POST' : 'GET', headers,
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(60_000),
    });
    if (response.ok) return response.json();
    if ((response.status === 429 || response.status >= 500) && attempt < 5) {
      await delay(Math.max(1, Number(response.headers.get('retry-after')) || 2 ** attempt) * 1000);
      continue;
    }
    // Do not print API payloads or expiring source URLs.
    throw new Error(`Notion 來源讀取失敗 HTTP ${response.status}`);
  }
}
async function save(name, value) {
  const data = JSON.stringify(value, null, 2) + '\n';
  await writeFile(join(destination, name), data, { mode: 0o600, flag: 'wx' });
  return createHash('sha256').update(data).digest('hex');
}
let blockCount = 0;
const types = {};
async function children(id, ancestry = new Set()) {
  if (ancestry.has(id)) throw new Error('來源區塊出現循環');
  const visited = new Set([...ancestry, id]);
  const blocks = [];
  let cursor;
  do {
    const query = new URLSearchParams({ page_size: '100', ...(cursor ? { start_cursor: cursor } : {}) });
    const page = await request(`blocks/${encodeURIComponent(id)}/children?${query}`);
    for (const block of page.results || []) {
      blockCount++;
      types[block.type] = (types[block.type] || 0) + 1;
      // A synced block may point to another source block, which is retained in raw JSON.
      if (block.has_children) block.children = await children(block.id, visited);
      blocks.push(block);
    }
    cursor = page.has_more ? page.next_cursor : null;
    if (page.has_more && !cursor) throw new Error('來源分頁缺少游標');
  } while (cursor);
  return blocks;
}
const database = await request(`databases/${encodeURIComponent(credentials.NOTION_DATABASE_ID)}`);
const databaseHash = await save('database.json', database);
const pages = [];
let cursor;
do {
  const result = await request(`databases/${encodeURIComponent(credentials.NOTION_DATABASE_ID)}/query`, {
    page_size: 100, ...(cursor ? { start_cursor: cursor } : {}),
  });
  pages.push(...result.results);
  cursor = result.has_more ? result.next_cursor : null;
  if (result.has_more && !cursor) throw new Error('資料庫分頁缺少游標');
} while (cursor);
const records = [];
for (const page of pages) {
  const blocks = await children(page.id);
  const hash = await save(`${page.id}.json`, { page, blocks });
  const statusProperty = page.properties?.['發布狀態'] || page.properties?.Status;
  const status = statusProperty?.select?.name || statusProperty?.status?.name || '未設定';
  records.push({ id: page.id, status, hash, topLevelBlocks: blocks.length });
  console.log(JSON.stringify({ exported: records.length, total: pages.length, blocks: blockCount }));
}
const manifest = {
  createdAt: new Date().toISOString(), databaseHash,
  pages: pages.length, blocks: blockCount, blockTypes: types,
  states: records.reduce((counts, record) => ({ ...counts, [record.status]: (counts[record.status] || 0) + 1 }), {}),
  records,
  notes: ['原始資料唯讀匯出；尚未移轉資料庫或下載圖片。', '已封存 API 可存取的資料庫項目，包含非公開項目；未刪除或修改 Notion。'],
};
await save('manifest.json', manifest);
console.log(JSON.stringify({ complete: true, destination, pages: manifest.pages, blocks: blockCount, states: manifest.states, blockTypes: types }));
