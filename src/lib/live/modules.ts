import {
  drawable,
  isClosingSong,
  type Item,
  type Show,
  type Song,
  type Submission,
} from "./model.ts";

export const topics = [
  "escape",
  "youth",
  "second",
  "dream",
  "women",
  "culture",
] as const;
export type Theme = (typeof topics)[number];
export const groups = ["signature", ...topics] as const;
export type Group = (typeof groups)[number];
export const names: Record<Group, string> = {
  signature: "張學友＋鄭中基",
  escape: "人生困境與逃脫",
  youth: "回憶青春・重溫青春",
  second: "人生下半場・通透",
  dream: "夢想永駐",
  women: "男唱女歌",
  culture: "非華語・多元文化",
};
export const isTheme = (v: unknown): v is Theme => topics.some((t) => t === v);
export type Practice = {
  songId: string;
  ready: boolean;
  video: string;
  sent: boolean;
};
export function readPractice(value: unknown): Practice {
  const p = value as Practice;
  if (
    !p ||
    typeof p.songId !== "string" ||
    p.songId.length > 80 ||
    typeof p.ready !== "boolean" ||
    typeof p.sent !== "boolean" ||
    typeof p.video !== "string" ||
    p.video.length > 2000 ||
    (p.ready && !p.songId) ||
    (p.sent && (!p.video || !p.ready))
  )
    throw Error("點歌資料不完整");
  if (p.video) {
    const u = new URL(p.video);
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      /\s/.test(p.video)
    )
      throw Error("請使用 HTTPS 影片連結");
  }
  return { songId: p.songId, ready: p.ready, video: p.video, sent: p.sent };
}
export function rotation(shows: Show[]): Theme {
  const last = shows
    .filter((s) => s.status === "performed" && s.theme)
    .sort((a, b) => b.sequence - a.sequence)[0];
  return last?.theme
    ? topics[(topics.indexOf(last.theme) + 1) % topics.length]
    : topics[0];
}
export function requestShow(r: Submission, shows: Show[]) {
  return shows.find(
    (s) =>
      s.requestIds?.includes(r.id) &&
      s.items.some(
        (i) => i.slot === "點歌" && i.song.id === r.practice?.songId,
      ) &&
      (s.status !== "performed" ||
        s.performedIds?.includes(r.practice!.songId)),
  );
}
export function prepared(songs: Song[], shows: Show[], requests: Submission[]) {
  return requests
    .filter(
      (r) =>
        r.kind === "點歌" &&
        r.practice?.ready &&
        !r.practice.sent &&
        !requestShow(r, shows) &&
        songs.some(
          (s) =>
            s.id === r.practice!.songId && drawable(s) && !isClosingSong(s),
        ),
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
const key = (s: Song) =>
  s.title.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
export function drawModules(
  songs: Song[],
  shows: Show[],
  theme: Theme,
  requests: Submission[],
  random = Math.random,
) {
  const closer = songs.find((s) => drawable(s) && isClosingSong(s));
  if (!closer) throw Error("請先補齊〈晚安台灣〉的正式伴奏並開啟可上場。");
  const history = shows
    .filter((s) => s.status === "performed")
    .sort((a, b) => b.sequence - a.sequence);
  const last = new Map<string, number>();
  history.forEach((show, index) => {
    for (const item of show.items)
      if (
        show.performedIds?.includes(item.song.id) &&
        !last.has(key(item.song))
      )
        last.set(key(item.song), index + 1);
  });
  const ready = prepared(songs, shows, requests);
  const request = songs.find((s) => s.id === ready[0]?.practice?.songId);
  const pool = songs.filter(
    (s) =>
      drawable(s) &&
      key(s) !== key(closer) &&
      (!request || key(s) !== key(request)),
  );
  // One transition per title, including when two versions carry different tags.
  // Minimise recent repeats across both blocks, without starving the smaller group.
  type Choice = { a: Song[]; b: Song[]; cost: number };
  let choices = new Map<number, Choice>([[0, { a: [], b: [], cost: 0 }]]);
  const versions = new Map<string, Song[]>();
  for (const s of pool)
    versions.set(key(s), [...(versions.get(key(s)) || []), s]);
  function rank(s: Song, avoid: number) {
    const age = last.get(key(s)) ?? Infinity;
    return (age <= avoid ? 100 + 10 * (avoid - age) : 0) + 2 / age + random();
  }
  for (const alternatives of versions.values()) {
    const next = new Map(choices);
    for (const song of alternatives)
      for (const block of ["a", "b"] as const) {
        if (!song.groups?.includes(block === "a" ? "signature" : theme))
          continue;
        const cost = rank(song, block === "a" ? 1 : 3);
        for (const [n, c] of choices) {
          if (c[block].length === 4) continue;
          const dest = n + (block === "a" ? 5 : 1);
          if ((next.get(dest)?.cost ?? Infinity) > c.cost + cost)
            next.set(dest, {
              ...c,
              [block]: [...c[block], song],
              cost: c.cost + cost,
            });
        }
      }
    choices = next;
  }
  const chosen = [...choices.values()].sort(
    (x, y) =>
      y.a.length + y.b.length - x.a.length - x.b.length || x.cost - y.cost,
  )[0];
  const used = new Set([...chosen.a, ...chosen.b].map(key));
  const wild = [...versions.values()]
    .map((list) => list.find((s) => !s.groups?.length) ?? list[0])
    .filter((s) => !used.has(key(s)))
    .map((song) => ({
      song,
      score: rank(song, 3) + (song.groups?.length ? 5 : 0),
    }))
    .sort((a, b) => a.score - b.score);
  function filler(): Item {
    const pick = wild.shift();
    if (!pick)
      throw Error(
        "可抽的不重複歌曲不足 12 首。請先增加可上場且有正式伴奏的歌曲。",
      );
    return { slot: "機動", song: pick.song };
  }
  function four(list: Song[], slot: Item["slot"]) {
    const result: Item[] = list
      .map((song) => ({ song, slot, order: random() }))
      .sort((a, b) => a.order - b.order)
      .map(({ song, slot }) => ({ song, slot }));
    while (result.length < 4) result.push(filler());
    return result;
  }
  const items: Item[] = [
    ...four(chosen.a, "招牌"),
    ...four(chosen.b, "主題"),
    request ? { song: request, slot: "點歌" } : filler(),
    filler(),
    filler(),
    { song: closer, slot: "壓軸" },
  ];
  const requestIds = request
    ? ready.filter((r) => r.practice?.songId === request.id).map((r) => r.id)
    : [];
  return { theme, items, requestIds };
}
export function moduleDraft(
  songs: Song[],
  shows: Show[],
  theme: Theme,
  requests: Submission[],
): Show {
  return {
    id: crypto.randomUUID(),
    sequence: 1 + Math.max(0, ...shows.map((s) => s.sequence)),
    mode: "modules",
    artist: "",
    status: "draft",
    date: "",
    location: "",
    copy: "",
    overrideWarnings: [],
    ...drawModules(songs, shows, theme, requests),
  };
}
export function moduleWarnings(show: Show, songs: Song[]) {
  const out: string[] = [];
  if (show.items.length !== 12)
    out.push("目前共 " + show.items.length + " 首，預計 12 首。");
  if (new Set(show.items.map((i) => key(i.song))).size !== show.items.length)
    out.push("同一場含有重複歌曲。");
  if (!show.items.length || !isClosingSong(show.items.at(-1)!.song))
    out.push("請將〈晚安台灣〉留在最後。");
  for (const item of show.items) {
    const song = songs.find((s) => s.id === item.song.id);
    if (!song || !drawable(song))
      out.push("〈" + item.song.title + "〉不可上場或缺伴奏。");
  }
  return out;
}

// Keep the other eight positions intact, even after hand-editing the draft.
export function redrawBlock(
  show: Show,
  songs: Song[],
  history: Show[],
  block: 0 | 1,
  random = Math.random,
) {
  const start = block * 4;
  const replace = show.items.slice(start, start + 4);
  if (
    !show.theme ||
    show.status !== "draft" ||
    replace.length !== 4 ||
    replace.some((i) => i.slot === "點歌" || isClosingSong(i.song))
  )
    throw Error("請保留觀眾點歌與壓軸，確認這一段有四首歌。");
  const keep = new Set(
    show.items
      .filter((_, i) => i < start || i >= start + 4)
      .map((i) => key(i.song)),
  );
  const tag = block === 0 ? "signature" : show.theme;
  const past = history
    .filter((s) => s.status === "performed")
    .sort((a, b) => b.sequence - a.sequence);
  const options = songs
    .filter((s) => drawable(s) && !isClosingSong(s) && !keep.has(key(s)))
    .map((song) => {
      const recent = past.findIndex((s) =>
        s.items.some(
          (i) =>
            s.performedIds?.includes(i.song.id) && key(i.song) === key(song),
        ),
      );
      const age = recent < 0 ? Infinity : recent + 1;
      const fits = song.groups?.includes(tag);
      const cost =
        (fits ? 0 : 1000 + (song.groups?.length ? 5 : 0)) +
        (age <= (block === 0 ? 1 : 3)
          ? 100 + 10 * ((block === 0 ? 1 : 3) - age)
          : 0) +
        2 / age +
        random();
      return { song, cost, fits };
    })
    .sort((a, b) => a.cost - b.cost);
  const picks: Item[] = [];
  for (const { song, fits } of options) {
    if (keep.has(key(song))) continue;
    picks.push({ song, slot: fits ? (block === 0 ? "招牌" : "主題") : "機動" });
    keep.add(key(song));
    if (picks.length === 4) break;
  }
  if (picks.length < 4) throw Error("可用歌曲不足，已保留原歌單。");
  const items = [...show.items];
  items.splice(start, 4, ...picks);
  return items;
}
