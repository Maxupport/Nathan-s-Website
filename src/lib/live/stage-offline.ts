import type { StageData } from "./stage.ts";

// Keep only explicit edits. Never retry an old snapshot of the whole show.
export type Change = { id: string; done: boolean; at: number };
export type Entry = { key: string; change: Change };
export const snapshotKey = "live-stage:tab:v1";
export const logoutKey = "live-stage:logout";
const logKey = "live-stage:log:v1";
export function prefix(show: string) {
  return "live-stage:done:v1:" + encodeURIComponent(show) + ":";
}
export function enqueue(
  store: Storage,
  show: string,
  id: string,
  done: boolean,
) {
  const at = Date.now();
  const key = prefix(show) + at + ":" + crypto.randomUUID();
  store.setItem(key, JSON.stringify({ id, done, at }));
}

export function pending(store: Storage, show: string): Entry[] {
  const start = prefix(show);
  const entries: Entry[] = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (!key?.startsWith(start)) continue;
    const change = JSON.parse(store.getItem(key) || "null");
    if (
      !change ||
      typeof change.id !== "string" ||
      typeof change.done !== "boolean" ||
      !Number.isFinite(change.at)
    )
      throw new Error("待同步紀錄無法讀取，請先核對本場進度。");
    entries.push({ key, change });
  }
  return entries.sort((a, b) => a.change.at - b.change.at);
}

export function reconcile(current: StageData, entries: Entry[]) {
  if (!entries.length) return current;
  const allowed = new Set(current.show.songs.map((s) => s.id));
  if (
    current.show.status === "performed" ||
    entries.some((e) => !allowed.has(e.change.id))
  )
    throw new Error(
      "場次已結束或歌單已變更，已保留本機紀錄並暫停補傳，請核對。",
    );
  const done = new Set(current.state.doneIds);
  for (const { change } of entries) {
    if (change.done) done.add(change.id);
    else done.delete(change.id);
  }
  return {
    ...current,
    state: {
      ...current.state,
      doneIds: [...done],
      songId: entries[entries.length - 1].change.id,
    },
  };
}

type Receipt = Pick<StageData, "revision" | "state">;
export async function flush(
  store: Storage,
  cloud: StageData,
  send: (data: StageData) => Promise<Receipt>,
) {
  const batch = pending(store, cloud.show.id);
  if (!batch.length) return cloud;
  const merged = reconcile(cloud, batch);
  // A failed response may already have committed. Never re-send an acknowledged mark.
  const unchanged =
    JSON.stringify(merged.state.doneIds) ===
    JSON.stringify(cloud.state.doneIds);
  const receipt = unchanged ? cloud : await send(merged);
  if (
    !receipt.revision ||
    JSON.stringify(receipt.state?.doneIds) !==
      JSON.stringify(merged.state.doneIds)
  )
    throw new Error("雲端尚未確認歌曲進度，稍後重試。");
  for (const entry of batch) store.removeItem(entry.key);
  // Clicks made during the request have their own keys.
  return { ...cloud, state: receipt.state, revision: receipt.revision };
}

export function remember(
  stage: StageData,
  links: Record<string, string> | null,
) {
  const show = stage.show;
  if (show.status === "performed") {
    sessionStorage.removeItem(snapshotKey);
    return;
  }
  // Only the current tab can recover the list. Do not persist audience data or credentials.
  const songs = show.songs.map(({ id, title, artist, urls }) => ({
    id,
    title,
    artist,
    url: stage.state.overrides[id] || urls[0] || "",
    lyrics: links?.[id] || "",
  }));
  sessionStorage.setItem(
    snapshotKey,
    JSON.stringify({
      at: Date.now(),
      show: show.id,
      sequence: show.sequence,
      songs,
      done: stage.state.doneIds,
    }),
  );
}

export type Diagnostic = {
  at: number;
  operation: string;
  code: string;
  ms: number;
};
export function diagnostics(): Diagnostic[] {
  try {
    const list = JSON.parse(localStorage.getItem(logKey) || "[]");
    return Array.isArray(list)
      ? list
          .filter(
            (e) =>
              e &&
              typeof e.operation === "string" &&
              typeof e.code === "string" &&
              Number.isFinite(e.ms) &&
              Number.isFinite(e.at),
          )
          .slice(0, 50)
      : [];
  } catch {
    return [];
  }
}
export function recordIssue(operation: string, code: string, ms: number) {
  try {
    localStorage.setItem(
      logKey,
      JSON.stringify(
        [
          { operation, code, ms: Math.round(ms), at: Date.now() },
          ...diagnostics(),
        ].slice(0, 50),
      ),
    );
  } catch {
    /* An unavailable diagnostic store must never prevent playback. */
  }
}
export function networkCode(e: unknown) {
  return e instanceof Error && /TimeoutError|AbortError/.test(e.name)
    ? "TIMEOUT"
    : "NETWORK";
}
