import {
  groups,
  isTheme,
  readPractice,
  type Group,
  type Practice,
} from "./modules.ts";
import { youtubeId } from "./playback.ts";
import { categories, type Song, type Show, type Submission } from "./model.ts";
import { safeLyricsUrl } from "./lyrics.ts";

export type AdminState = {
  songs: Song[];
  shows: Show[];
  submissions: Submission[];
  revision: string;
  closedShowIds?: string[];
  modulesEnabled?: boolean;
};
type SubmissionChange =
  | { id: string; action: "practice"; practice: Practice }
  | { id: string; action: "status"; status: Submission["status"] }
  | { id: string; action: "anonymize" | "delete" };
export type AdminChanges = {
  tags?: { id: string; flags: boolean[] }[];
  songs: Song[];
  shows: Show[] | null;
  submissions: SubmissionChange[];
};
const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("資料格式不正確。");
  return value as Record<string, unknown>;
};
function string(value: unknown, max = 2000) {
  if (typeof value !== "string" || value.length > max)
    throw new Error("欄位內容不正確。");
  return value;
}
export function parseSong(value: unknown): Song {
  const s = object(value);
  const category = string(s.category, 20);
  const era = string(s.era ?? "", 20);
  if (!["", "2010 年以前", "2010 年起"].includes(era))
    throw new Error("歌曲年代不正確。");
  if (category && !categories.includes(category as (typeof categories)[number]))
    throw new Error("歌曲分類不正確。");
  for (const key of ["ready", "showcase", "serious", "opener"])
    if (typeof s[key] !== "boolean") throw new Error("歌曲標籤不正確。");
  const id = string(s.id, 80),
    title = string(s.title, 160);
  if (!id || !title) throw new Error("歌曲缺少識別碼或名稱。");
  return {
    id,
    title,
    artist: string(s.artist, 100),
    category: category as Song["category"],
    era: era as Song["era"],
    ...(s.lyricsUrl !== undefined
      ? { lyricsUrl: safeLyricsUrl(s.lyricsUrl) }
      : {}),
    ready: s.ready as boolean,
    showcase: s.showcase as boolean,
    serious: s.serious as boolean,
    opener: s.opener as boolean,
  };
}
export function parseShow(value: unknown): Show {
  const s = object(value);
  const status = string(s.status, 15),
    mode = string(s.mode, 10),
    date = string(s.date, 30);
  if (
    !["draft", "next", "current", "performed"].includes(status) ||
    !["oldies", "artist", "modules"].includes(mode) ||
    (mode === "modules" &&
      (!isTheme(s.theme) ||
        (s.requestIds !== undefined &&
          (!Array.isArray(s.requestIds) ||
            s.requestIds.some(
              (id) => typeof id !== "string" || id.length > 80,
            ))))) ||
    !Number.isSafeInteger(s.sequence) ||
    Number(s.sequence) < 1 ||
    !Array.isArray(s.items) ||
    s.items.length > 100 ||
    !Array.isArray(s.overrideWarnings) ||
    s.overrideWarnings.length > 100
  )
    throw new Error("場次資料不正確。");
  if (
    status !== "draft" &&
    (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date + "+08:00")))
  )
    throw new Error("已發布場次需要有效日期與時間。");
  const id = string(s.id, 80),
    location = string(s.location, 300);
  if (!id || (status !== "draft" && !location.trim()))
    throw new Error("場次缺少識別碼或地點。");
  return {
    id,
    sequence: Number(s.sequence),
    date,
    location,
    copy: string(s.copy, 2000),
    mode: mode as Show["mode"],
    ...(mode === "modules" && isTheme(s.theme)
      ? {
          theme: s.theme,
          ...(s.requestIds ? { requestIds: s.requestIds as string[] } : {}),
        }
      : {}),
    artist: string(s.artist, 100),
    status: status as Show["status"],
    overrideWarnings: s.overrideWarnings.map((v) => string(v, 300)),
    ...(s.recordImage ? { recordImage: string(s.recordImage, 40000) } : {}),
    items: s.items.map((value) => {
      const item = object(value);
      const slot = string(item.slot, 20);
      if (
        ![
          "台文",
          "英文",
          "中國歌",
          "專題",
          "機動",
          "招牌",
          "主題",
          "點歌",
          "壓軸",
        ].includes(slot)
      )
        throw new Error("歌單配置不正確。");
      return {
        song: parseSong(item.song),
        slot: slot as Show["items"][number]["slot"],
      };
    }),
  };
}
export function parseChanges(value: unknown): AdminChanges {
  const c = object(value);
  if (
    (c.tags !== undefined &&
      (!Array.isArray(c.tags) ||
        c.tags.length > 500 ||
        c.tags.some(
          (t) =>
            !t ||
            typeof t.id !== "string" ||
            !t.id ||
            t.id.length > 80 ||
            !Array.isArray(t.flags) ||
            t.flags.length !== groups.length ||
            t.flags.some((f: unknown) => typeof f !== "boolean"),
        ))) ||
    !Array.isArray(c.songs) ||
    c.songs.length > 500 ||
    !Array.isArray(c.submissions) ||
    c.submissions.length > 10000 ||
    (c.shows !== null && (!Array.isArray(c.shows) || c.shows.length > 1000))
  )
    throw new Error("修改範圍過大或格式不正確。");
  const shows = c.shows === null ? null : (c.shows as unknown[]).map(parseShow);
  if (
    shows &&
    (["current", "next"].some(
      (status) => shows.filter((s) => s.status === status).length > 1,
    ) ||
      new Set(shows.map((s) => s.id)).size !== shows.length)
  )
    throw new Error("只能有一場本場演出與一場下一場預告。");
  return {
    ...(c.tags ? { tags: c.tags as AdminChanges["tags"] } : {}),
    songs: c.songs.map(parseSong),
    shows,
    submissions: c.submissions.map((value) => {
      const r = object(value),
        id = string(r.id, 80);
      if (r.action === "practice")
        return { id, action: "practice", practice: readPractice(r.practice) };
      if (r.action === "delete" || r.action === "anonymize")
        return { id, action: r.action };
      if (
        r.action === "status" &&
        ["待處理", "處理中", "已完成"].includes(String(r.status))
      )
        return {
          id,
          action: "status",
          status: r.status as Submission["status"],
        };
      throw new Error("互動修改操作不正確。");
    }),
  };
}
// Eligibility is derived from the live library, never part of the saved show.
function showJSON(shows: Show[]) {
  return JSON.stringify(shows, (key, value) => {
    if (key === "hasBacking" || key === "groups") return undefined;
    if (value && typeof value === "object" && !Array.isArray(value))
      return Object.fromEntries(
        Object.keys(value)
          .sort()
          .map((k) => [k, value[k]]),
      );
    return value;
  });
}

export function changesSince(
  before: AdminState,
  after: Pick<AdminState, "songs" | "shows" | "submissions">,
): AdminChanges {
  const originals = new Map(before.songs.map((s) => [s.id, s]));
  const current = new Map(after.submissions.map((s) => [s.id, s]));
  const changes: SubmissionChange[] = [];
  for (const old of before.submissions) {
    const item = current.get(old.id);
    if (!item) changes.push({ id: old.id, action: "delete" });
    else if (
      item.nickname === "已匿名" &&
      !item.email &&
      !item.instagram &&
      !item.message &&
      (old.nickname !== item.nickname ||
        old.email ||
        old.instagram ||
        old.message)
    )
      changes.push({ id: old.id, action: "anonymize" });
    if (
      item?.practice &&
      item.kind === "點歌" &&
      item.nickname !== "已匿名" &&
      JSON.stringify(item.practice) !== JSON.stringify(old.practice)
    )
      changes.push({
        id: item.id,
        action: "practice",
        practice: item.practice,
      });
    if (item && item.status !== old.status)
      changes.push({ id: item.id, action: "status", status: item.status });
  }
  const tags = after.songs
    .filter(
      (s) =>
        s.groups &&
        JSON.stringify(s.groups) !==
          JSON.stringify(originals.get(s.id)?.groups),
    )
    .map((s) => ({
      id: s.id,
      flags: groups.map((g) => s.groups!.includes(g)),
    }));
  return {
    ...(tags.length ? { tags } : {}),
    songs: after.songs.filter(
      (s) =>
        JSON.stringify({ ...s, groups: undefined }) !==
        JSON.stringify({ ...originals.get(s.id), groups: undefined }),
    ),
    shows:
      showJSON(before.shows) === showJSON(after.shows) ? null : after.shows,
    submissions: changes,
  };
}
export function decodeAdmin(value: unknown): AdminState {
  const result = object(value);
  if (
    !Array.isArray(result.songs) ||
    !Array.isArray(result.shows) ||
    !Array.isArray(result.submissions)
  )
    throw new Error("無法讀取管理資料。");
  const tags = new Map<string, Group[]>();
  const practice = new Map<string, Practice>();
  const delivery = new Map<string, string>();
  if (Array.isArray(result.modules))
    for (const row of result.modules)
      if (row[0])
        tags.set(
          row[0],
          groups.filter((_, i) => row[3 + i] === true),
        );
  if (Array.isArray(result.practice))
    for (const row of result.practice)
      if (row[0]) {
        delivery.set(row[0], String(row[4] || ""));
        practice.set(
          row[0],
          readPractice({
            songId: row[1],
            ready: row[2],
            video: row[3],
            sent: row[4] === "已寄送",
          }),
        );
      }
  return {
    modulesEnabled: Array.isArray(result.modules),
    revision: string(result.revision, 64),
    closedShowIds: Array.isArray(result.closedShowIds)
      ? result.closedShowIds.filter(
          (id): id is string => typeof id === "string",
        )
      : [],
    songs: result.songs
      .filter((r) => Array.isArray(r) && r[0] && r[1])
      .map((r) => ({
        ...parseSong({
          id: String(r[0]),
          title: String(r[1]),
          artist: String(r[2] ?? ""),
          category: String(r[3] ?? ""),
          era: String(r[17] ?? ""),
          lyricsUrl: safeLyricsUrl(r[18]),
          serious: r[4] === "是",
          showcase: r[5] === "是",
          opener: r[6] === "是",
          ready: r[7] === "是",
        }),
        ...(Array.isArray(result.modules)
          ? { groups: tags.get(r[0]) ?? [] }
          : {}),
        // Only approved Kala links in J count. K is a cover and T–V are candidates.
        hasBacking:
          r[8] === "是" &&
          String(r[9] ?? "")
            .split(/\s+/)
            .some((url) => !!youtubeId(url)),
      })),
    shows: result.shows.map(parseShow).map((show) => {
      if (
        show.sequence < 4 &&
        show.status === "performed" &&
        Array.isArray(result.legacySung)
      ) {
        const ids = result.legacySung
          .filter((r) => r[0] === show.id)
          .map((r) => r[1]);
        if (ids.length) show.performedIds = ids;
      }
      return show;
    }),
    submissions: result.submissions
      .filter((r) => Array.isArray(r) && r[0])
      .map((r) => ({
        id: String(r[0]),
        createdAt: new Date(r[1]).toISOString(),
        kind: r[2],
        ...(r[2] === "點歌" && practice.has(r[0])
          ? { practice: practice.get(r[0]), delivery: delivery.get(r[0]) }
          : {}),
        topic: r[3] || undefined,
        nickname: String(r[4] ?? ""),
        email: String(r[5] ?? ""),
        instagram: String(r[6] ?? ""),
        title: String(r[7] ?? ""),
        artist: String(r[8] ?? ""),
        message: String(r[9] ?? ""),
        replyConsent: true,
        subscriptionConsent: r[11] === "是",
        status: r[13],
        notification: String(r[14] ?? ""),
      })),
  };
}
