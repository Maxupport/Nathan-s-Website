import 'server-only';
import { listArticles } from './store';
import { findBlogPost } from '../blog-links.mjs';

// Public routes and sitemap read published articles from the independent database.
export async function getPublishedArticles() {
  return (await listArticles()).map(article => ({
    id: article.id, slug: article.slug, title: article.title,
    excerpt: article.excerpt, status: 'Published', tags: article.tags,
    cover: article.cover_url, date: article.created_at.toISOString(),
  }));
}
export async function getPublishedArticle(slug: string) {
  const articles = await listArticles();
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
