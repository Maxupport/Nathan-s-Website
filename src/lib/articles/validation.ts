import type { ArticleInput } from './store';

export function validArticle(value: unknown): value is ArticleInput {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  if (typeof v.id !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v.id)) return false;
  for (const [key, limit] of [['slug', 500], ['title', 500], ['excerpt', 10000], ['body', 1000000], ['cover_url', 2000]] as const) {
    if (typeof v[key] !== 'string' || (v[key] as string).length > limit) return false;
  }
  if (!(v.title as string).trim() || !(v.slug as string).trim()) return false;
  if (!['draft', 'published', 'archived'].includes(String(v.status))) return false;
  if (!Number.isSafeInteger(v.version) || Number(v.version) < 0) return false;
  if (!Array.isArray(v.tags) || v.tags.length > 50 || v.tags.some(t => typeof t !== 'string' || t.length > 100)) return false;
  if (v.cover_url) {
    try { const u = new URL(String(v.cover_url)); if (u.protocol !== 'https:' || u.username || u.password) return false; }
    catch { return false; }
  }
  const slug = (v.slug as string).trim();
  if (/^https?:\/\//i.test(slug)) {
    try { const u = new URL(slug); if (u.protocol !== "https:" || u.username || u.password) return false; } catch { return false; }
  } else if (/[\/#?&:\\]/.test(slug) || slug === "." || slug === "..") return false;
  return true;
}
