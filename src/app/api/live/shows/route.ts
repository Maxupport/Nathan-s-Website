import {loadHistory} from "@/lib/live/sung-history";
import {performedItems} from "@/lib/live/model";
import { callBridge } from "@/lib/live/bridge";
import { parseShow } from "@/lib/live/admin-state";
import { liveAvailable } from "@/lib/live/config";
export const runtime = "nodejs";
export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  if (process.env.LIVE_ADMIN_AUTH_ENABLED !== "true" || !liveAvailable())
    return Response.json({ shows: [] }, { headers });
  try {
    const result = await callBridge({ operation: "publicRead" });
    if (result.ok !== true || !Array.isArray(result.shows)) throw new Error();
    // Reconstruct each allowed field, discarding unknown Sheet JSON properties.
    const shows = result.shows.map(parseShow).filter(s => s.status !== "draft");
    for (const show of shows) delete show.requestIds;
    const previous = shows.filter(s => s.status === "performed").sort((a,b)=>b.sequence-a.sequence)[0];
    if(previous){
      try {
        await loadHistory([previous]);
        previous.items=performedItems(previous);
        delete previous.performedIds;
      } catch {
        // Keep the current show available when the previous record is unavailable.
        shows.splice(shows.indexOf(previous),1);
      }
    }
    return Response.json(
      {
        shows: shows.filter(s=>s.status!=="performed"||s===previous),
      },
      {
        headers: {
          "Cache-Control":
            "public, max-age=0, s-maxage=5, stale-while-revalidate=5",
        },
      },
    );
  } catch {
    return Response.json(
      { error: "暫時無法更新演出資訊。" },
      { status: 503, headers },
    );
  }
}
