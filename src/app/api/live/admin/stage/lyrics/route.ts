import { isOwner } from "@/lib/live/auth";
import { callBridge } from "@/lib/live/bridge";
import { safeLyricsUrl } from "@/lib/live/lyrics";
const headers = { "Cache-Control": "private, no-store" };
export async function GET() {
  if (!(await isOwner())) return new Response(null, { status: 401, headers });
  try {
    const result = await callBridge({ operation: "adminRead" });
    if (!result.ok || !Array.isArray(result.songs)) throw Error();
    const urls: Record<string, string> = {};
    for (const row of result.songs)
      if (Array.isArray(row) && row[0] && safeLyricsUrl(row[18]))
        urls[String(row[0])] = safeLyricsUrl(row[18]);
    return Response.json(urls, { headers });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
