import type { MetadataRoute } from 'next';
import { getPublishedPosts, type Post } from '@/lib/articles/source';
import { blogHref, isExternalBlogSlug } from '@/lib/blog-links.mjs';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.maxupport.space';
  
  // Fetch dynamic blog posts for sitemap
  let posts: Post[] = [];
  try {
    posts = await getPublishedPosts(true);
  } catch (error) {
    console.error("Failed to fetch posts for sitemap", error);
  }
  
  const blogUrls = posts.filter(post => !isExternalBlogSlug(post.slug)).map((post) => ({
    url: `${baseUrl}${blogHref(post.slug)}`,
    lastModified: post.date ? new Date(post.date).toISOString() : new Date().toISOString(),
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }));

  return [
    {
      url: `${baseUrl}`,
      lastModified: new Date().toISOString(),
      changeFrequency: 'monthly',
      priority: 1,
    },
    {url:'https://www.maxupport.space/life-check',changeFrequency:'monthly',priority:0.9},
    ...blogUrls,
  ];
}
