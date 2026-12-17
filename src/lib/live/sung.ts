import type { StageData } from "./stage.ts";
import { LiveRequestError } from "./private-request.ts";
type Bridge = (
  request: Record<string, unknown>,
) => Promise<Record<string, unknown>>;
export async function finishReviewed(
  showId: string,
  review: { revision: string; doneIds: string[] },
  bridge: Bridge,
) {
  if (
    !review ||
    typeof review.revision !== "string" ||
    !review.revision ||
    !Array.isArray(review.doneIds) ||
    new Set(review.doneIds).size !== review.doneIds.length
  )
    throw new LiveRequestError("請先核對本場實唱歌單。");
  const result = await bridge({ operation: "stageRead", showId });
  const stage = result as unknown as StageData;
  if (
    result.ok !== true ||
    stage.show.id !== showId ||
    stage.show.status !== "current" ||
    stage.revision !== review.revision
  )
    throw new LiveRequestError("場次或進度已更新，請返回並重新核對。", 409);
  const allowed = new Set(stage.show.songs.map((s) => s.id));
  if (review.doneIds.some((id) => !allowed.has(id)))
    throw new LiveRequestError("請只勾選本場歌曲。");
  const saved = await bridge({
    operation: "stageSave",
    action: "progress",
    showId,
    revision: stage.revision,
    doneIds: review.doneIds,
    songId: allowed.has(stage.state.songId) ? stage.state.songId : "",
    overrides: Object.fromEntries(
      Object.entries(stage.state.overrides).filter(([id]) => allowed.has(id)),
    ),
  });
  if (saved.ok !== true)
    throw new LiveRequestError(
      "未能保存實唱清單，請返回並重新核對。",
      saved.conflict ? 409 : 503,
    );
  return bridge({ operation: "showAction", action: "finish", showId });
}
