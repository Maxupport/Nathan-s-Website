import { after } from "next/server";
import { isOwner } from "@/lib/live/auth";
import { callBridge } from "@/lib/live/bridge";
import { drainNotifications } from "@/lib/live/mail";
import {
  readLiveBody,
  liveFailure,
  liveBridgeReply,
  privateHeaders,
  LiveRequestError,
} from "@/lib/live/private-request";
export const maxDuration = 120;
export async function POST(request: Request) {
  if (!(await isOwner()))
    return Response.json(
      { error: "請重新登入。" },
      { status: 401, headers: privateHeaders },
    );
  try {
    const { id, showId, url, address } = JSON.parse(
      (await readLiveBody(request, 4000)).toString("utf8"),
    );
    if (
      ![id, showId, url, address].every(
        (v) => typeof v === "string" && v.length > 0,
      ) ||
      !url.startsWith("https://")
    )
      throw new LiveRequestError("請核對點歌及影片連結。");
    const result = await callBridge({
      operation: "sendReplay",
      id,
      showId,
      url,
      address,
    });
    if (result.ok === true) after(() => drainNotifications());
    return liveBridgeReply(result);
  } catch (e) {
    return liveFailure(e);
  }
}
