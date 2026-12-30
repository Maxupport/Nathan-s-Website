import 'server-only';
import { listArticles } from './store';
import { findBlogPost } from '../blog-links.mjs';

// Never borrow production credentials for a preview without an article store.
// Keep production and editor reads fail-closed when their database is missing.
async function publishedRows() {
  if (process.env.VERCEL_ENV === 'preview' && !process.env.ARTICLES_DATABASE_URL) return [];
  return listArticles();
}
export async function getPublishedArticles() {
  return (await publishedRows()).map(article => ({
    id: article.id, slug: article.slug, title: article.title,
    excerpt: article.excerpt, status: 'Published', tags: article.tags,
    cover: article.cover_url, date: article.created_at.toISOString(),
  }));
}
export async function getPublishedArticle(slug: string) {
  const articles = await publishedRows();
  const article = findBlogPost(articles, slug);
  if (!article) return null;
  const index = articles.findIndex(value => value.id === article.id);
  const next = articles[index + 1] || articles[0];
  return {
    post: {
      id: article.id, slug: article.slug, title: article.title, excerpt: article.excerpt,
      status: 'Published', tags: article.tags, cover: article.cover_url,
      date: article.created_at.toISOString(),
    },
    markdown: article.body,
    nextPost: next ? { slug: next.slug, title: next.title } : null,
  };
}
