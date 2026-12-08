import { isOwner } from '@/lib/live/auth';
import { put } from '@vercel/blob';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';

export const runtime = 'nodejs';
const headers = { 'Cache-Control': 'no-store' };
const respond = (body: unknown, status: number) => Response.json(body, { status, headers });
export async function POST(request: Request) {
  if (!await isOwner()) return respond({ error: '請先登入管理帳號' }, 401);
  if (request.headers.get('origin') !== new URL(request.url).origin) return respond({ error: '請從管理頁面上傳' }, 403);
  if (!['image/jpeg','image/png','image/webp'].includes(request.headers.get('content-type') || '')) return respond({ error: '請選擇 JPG、PNG 或 WebP 圖片' }, 415);
  const reader = request.body?.getReader();
  if (!reader) return respond({ error: '沒有收到圖片' }, 400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.length;
      if (size > 4 * 1024 * 1024) { await reader.cancel(); return respond({ error: '圖片上限為 4MB' }, 413); }
      chunks.push(part.value);
    }
    const input = Buffer.concat(chunks);
    let image: Buffer;
    try { image = await sharp(input, { limitInputPixels: 40000000 }).rotate().resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true }).webp({ quality: 88 }).toBuffer(); }
    catch { return respond({ error: '無法辨識圖片，請重新選擇' }, 400); }
    const blob = await put(`articles/covers/${randomUUID()}.webp`, image, { access: 'public', contentType: 'image/webp' });
    return respond({ url: blob.url }, 201);
  } catch { return respond({ error: '上傳未完成，請稍後重試' }, 503); }
}
