import 'server-only';
import { getPublishedArticles, getPublishedArticle } from './public';
import { getPublishedPosts as notionPosts, getSinglePost as notionPost } from '../notion';

// Controlled cutover: database failures never silently fall back to Notion.
export async function getPublishedPosts(withExcerpts = false) {
  return process.env.ARTICLES_SOURCE === 'postgres' ? getPublishedArticles() : notionPosts(withExcerpts);
}
export async function getSinglePost(slug: string) {
  return process.env.ARTICLES_SOURCE === 'postgres' ? getPublishedArticle(slug) : notionPost(slug);
}
export type { Post } from '../notion';
