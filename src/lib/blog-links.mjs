// Missing editorial slugs must still produce stable, addressable article routes.
export function resolveBlogSlug(id, candidates) {
  for (const candidate of candidates) {
    const value = String(candidate || '').trim();
    if (!value) continue;
    if (/^https?:\/\//i.test(value)) {
      try {
        const url = new URL(value);
        if (!url.username && !url.password) return url.href;
      } catch { /* Try the next configured field. */ }
      continue;
    }
    const slug = value.replace(/[?#&/]/g, '').trim();
    if (slug && slug !== '.' && slug !== '..') return slug;
  }
  return `post-${String(id).replace(/-/g, '').toLowerCase()}`;
}

export function isExternalBlogSlug(slug) {
  return /^https?:\/\//i.test(slug);
}

export function blogHref(slug) {
  return isExternalBlogSlug(slug) ? slug : `/blog/${encodeURIComponent(slug)}`;
}

export function findBlogPost(posts, slug) {
  const normalize = (value) => {
    let decoded = value;
    try { decoded = decodeURIComponent(value); } catch { /* Keep literal text. */ }
    return decoded.trim().toLowerCase().replace(/\s+/g, '');
  };
  const target = normalize(slug);
  if (!target) return undefined;
  return posts.find(post => !isExternalBlogSlug(post.slug) && normalize(post.slug) === target);
}
