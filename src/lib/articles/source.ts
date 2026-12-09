import 'server-only';

// All public article reads use the independent Maxupport database.
export { getPublishedArticles as getPublishedPosts, getPublishedArticle as getSinglePost } from './public';
export type { Post } from './types';
