export function safeLyricsUrl(value: unknown): string {
  if (typeof value !== "string" || value.length > 2000) return "";
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.username || url.password) return "";
    return url.href;
  } catch { return ""; }
}

export function directLyricsUrl(value: unknown): string {
  const safe = safeLyricsUrl(value);
  if (!safe) return "";
  const url = new URL(safe);
  if (url.pathname === "/" || /(?:^|\/)(search|results?)(?:\/|$)/i.test(url.pathname)
      || ["q", "keyword", "search_query"].some(key => url.searchParams.has(key))) return "";
  return safe;
}
