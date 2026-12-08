import 'server-only';
import { Pool } from 'pg';

let pool: Pool | undefined;
function database() {
  const connectionString = process.env.ARTICLES_DATABASE_URL;
  if (!connectionString) throw new Error('文章儲存尚未設定');
  return pool ??= new Pool({ connectionString, max: 2, idleTimeoutMillis: 10000, connectionTimeoutMillis: 15000 });
}
export interface ArticleInput {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  status: 'draft' | 'published' | 'archived';
  tags: string[];
  cover_url: string;
  version: number;
}
export interface Article extends ArticleInput {
  published_at: Date | null;
  created_at: Date;
  updated_at: Date;
}
const columns = 'id,slug,title,excerpt,body,status,tags,cover_url,version,published_at,created_at,updated_at';
export async function listArticles(includePrivate = false): Promise<Article[]> {
  const result = await database().query<Article>(`SELECT ${columns} FROM maxupport_content.articles
    WHERE ($1::boolean OR status='published') ORDER BY created_at DESC`, [includePrivate]);
  return result.rows;
}
export class ArticleConflict extends Error {}
export async function saveArticle(input: ArticleInput) {
  const client = await database().connect();
  try {
    await client.query('BEGIN');
    if (input.version === 0) {
      // New content always starts private, regardless of the submitted status.
      const created = await client.query<Article>(`INSERT INTO maxupport_content.articles
        (id,slug,title,excerpt,body,status,tags,cover_url) VALUES($1,$2,$3,$4,$5,'draft',$6,$7)
        ON CONFLICT DO NOTHING RETURNING ${columns}`,
      [input.id,input.slug,input.title,input.excerpt,input.body,input.tags,input.cover_url]);
      if (!created.rowCount) throw new ArticleConflict('文章已存在或網址重複，請重新載入確認');
      await client.query('INSERT INTO maxupport_content.article_revisions(article_id,version,snapshot) VALUES($1,1,$2)',
        [input.id,JSON.stringify(created.rows[0])]);
      await client.query('COMMIT');
      return created.rows[0];
    }
    const result = await client.query<Article>(`UPDATE maxupport_content.articles SET
      slug=$2,title=$3,excerpt=$4,body=$5,status=$6,tags=$7,cover_url=$8,
      published_at=CASE WHEN $6='published' THEN COALESCE(published_at,now()) ELSE published_at END,
      version=version+1,updated_at=now() WHERE id=$1 AND version=$9 RETURNING ${columns}`,
    [input.id,input.slug,input.title,input.excerpt,input.body,input.status,input.tags,input.cover_url,input.version]);
    if (!result.rowCount) throw new ArticleConflict('文章已被更新，請重新載入後再儲存');
    await client.query(`INSERT INTO maxupport_content.article_revisions(article_id,version,snapshot)
      VALUES($1,$2,$3)`, [input.id,result.rows[0].version,JSON.stringify(result.rows[0])]);
    await client.query('COMMIT');
    return result.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}
