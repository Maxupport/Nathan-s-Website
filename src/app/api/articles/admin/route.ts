import { validArticle } from '@/lib/articles/validation';
import { isOwner } from '@/lib/live/auth';
import { ArticleConflict, listArticles, saveArticle } from '@/lib/articles/store';

export const runtime = 'nodejs';
const headers = { 'Cache-Control': 'no-store' };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });
export async function GET() {
  if (!await isOwner()) return reply({ error: '請先登入管理帳號' }, 401);
  try { return reply({ articles: await listArticles(true) }); }
  catch { return reply({ error: '文章暫時無法讀取，請稍後重試' }, 503); }
}
export async function PUT(request: Request) {
  if (!await isOwner()) return reply({ error: '請先登入管理帳號' }, 401);
  const origin = request.headers.get('origin');
  if (!origin || origin !== new URL(request.url).origin) return reply({ error: '請從管理頁面儲存文章' }, 403);
  if (!request.headers.get('content-type')?.startsWith('application/json')) return reply({ error: '資料格式錯誤' }, 415);
  try {
    const raw = await request.text();
    if (raw.length > 1100000) return reply({ error: '文章超過長度限制' }, 413);
    let input: unknown;
    try { input = JSON.parse(raw); } catch { return reply({ error: '資料格式錯誤' }, 400); }
    if (!validArticle(input)) return reply({ error: '請檢查文章必填欄位與網址格式' }, 400);
    return reply({ article: await saveArticle(input) });
  } catch (error) {
    if (error instanceof ArticleConflict) return reply({ error: error.message }, 409);
    return reply({ error: '儲存未完成，請保留內文並稍後重試' }, 503);
  }
}
