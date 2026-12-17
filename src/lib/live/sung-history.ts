import { unstable_cache } from "next/cache";
import { callBridge } from "./bridge";
import type { Show } from "./model";
import type { StageData } from "./stage";

// Performed stage progress is locked. Cache only song IDs, never the private stage response.
const lockedIds = unstable_cache(
  async (showId: string) => {
    const result = await callBridge({ operation: "stageRead", showId });
    const stage = result as unknown as StageData;
    if (
      result.ok !== true ||
      stage.show.id !== showId ||
      stage.show.status !== "performed" ||
      !Array.isArray(stage.state.doneIds) ||
      !stage.state.doneIds.every((id) => typeof id === "string")
    )
      throw new Error("無法確認實唱紀錄");
    return stage.state.doneIds;
  },
  ["live-locked-songs-v1"],
);
export async function loadHistory(shows: Show[]) {
  const records = shows.filter(
    (show) => show.status === "performed" && show.sequence >= 4,
  );
  for (let i = 0; i < records.length; i += 3) {
    await Promise.all(
      records.slice(i, i + 3).map(async (show) => {
        show.performedIds = await lockedIds(show.id);
      }),
    );
  }
}
