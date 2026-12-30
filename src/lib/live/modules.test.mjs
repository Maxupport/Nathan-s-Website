import { test } from "node:test";
import assert from "node:assert/strict";
import {
  redrawBlock,
  drawModules,
  moduleDraft,
  prepared,
  requestShow,
  rotation,
  topics,
} from "./modules.ts";
import {
  decodeAdmin,
  parseChanges,
  changesSince,
  parseShow,
} from "./admin-state.ts";
import { cue } from "./talking.ts";

const lib = Array.from({ length: 32 }, (_, i) => ({
  id: "s" + i,
  title: "歌" + i,
  artist: "測試",
  category: "台文",
  era: "",
  serious: false,
  opener: false,
  showcase: false,
  ready: true,
  hasBacking: true,
  groups: i < 9 ? ["signature"] : i < 19 ? [...topics] : [],
}));
const end = {
  ...lib[0],
  id: "end",
  title: "晚安台灣",
  artist: "滅火器",
  groups: ["culture"],
};
const songs = [...lib, end];
const r = {
  id: "row1",
  kind: "點歌",
  createdAt: "2026-01-01",
  practice: { songId: "s3", ready: true, sent: false, video: "" },
};
test("all six themes independently produce 4 + 4 + request + 2 + closer, untagged flex first", () => {
  for (const theme of topics) {
    const draft = moduleDraft(songs, [], theme, [r, { ...r, id: "row2" }]);
    assert.deepEqual(
      draft.items.map((i) => i.slot),
      [
        "招牌",
        "招牌",
        "招牌",
        "招牌",
        "主題",
        "主題",
        "主題",
        "主題",
        "點歌",
        "機動",
        "機動",
        "壓軸",
      ],
    );
    assert.equal(draft.items[8].song.id, "s3");
    assert.deepEqual(draft.requestIds, ["row1", "row2"]);
    assert.ok(draft.items.slice(9, 11).every((i) => !i.song.groups.length));
    assert.equal(draft.items[11].song.id, "end");
    assert.equal(new Set(draft.items.map((i) => i.song.id)).size, 12);
    const clean = parseShow(draft);
    assert.equal(clean.theme, theme);
    const base = { shows: [clean], songs: [], submissions: [] };
    assert.equal(changesSince(base, { ...base, shows: [draft] }).shows, null);
    assert.equal(clean.items[0].song.groups, undefined);
  }
});
test("overlap does not starve scarce group; repeated title, excluded and unapproved versions never inflate counts", () => {
  const overlapping = songs.map((s, i) => ({
    ...s,
    groups: i < 4 ? ["signature", "dream"] : i < 8 ? ["signature"] : [],
  }));
  const result = drawModules(
    [
      ...overlapping,
      { ...lib[1], id: "copy" },
      { ...lib[1], id: "bad", title: "not ready", ready: false },
    ],
    [],
    "dream",
    [],
  );
  assert.ok(result.items.slice(4, 8).every((i) => i.slot === "主題"));
  assert.equal(new Set(result.items.map((i) => i.song.title)).size, 12);
  assert.equal(result.items.filter((i) => i.slot === "機動").length, 3);
  assert.throws(
    () => drawModules(songs.slice(0, -1), [], "dream", []),
    /晚安台灣/,
  );
  assert.throws(
    () => drawModules([end, ...lib.slice(0, 10)], [], "dream", []),
    /12/,
  );
});
test("only actual performances count; last signature and last three themes are deferred", () => {
  const history = [1, 2, 3].map((n) => ({
    sequence: n,
    status: "performed",
    performedIds: ["s" + n, "s" + (n + 8)],
    items: lib.map((song) => ({ song })),
  }));
  const result = drawModules(songs, history, "dream", [], () => 0.5);
  assert.ok(
    !result.items.some((i) => ["s3", "s9", "s10", "s11"].includes(i.song.id)),
  );
  assert.ok(result.items.some((i) => i.song.id === "s0"));
  assert.equal(rotation([{ ...history[0], theme: "culture" }]), "escape");
});
test("request stays until performance, practice needs confirmed backing and no anonymous public info", () => {
  const show = moduleDraft(songs, [], "escape", [r]);
  assert.equal(prepared(songs, [show], [r]).length, 0);
  show.status = "performed";
  show.performedIds = [];
  assert.deepEqual(prepared(songs, [show], [r]), [r]);
  show.performedIds = ["s3"];
  assert.equal(requestShow(r, [show]), show);
  assert.equal(prepared(songs, [show], [r]).length, 0);
  assert.equal(
    prepared(
      songs.map((s) => ({ ...s, hasBacking: false })),
      [],
      [r],
    ).length,
    0,
  );
  assert.equal(
    prepared(songs, [], [{ ...r, practice: { ...r.practice, ready: false } }])
      .length,
    0,
  );
});
test("tag edits affect only module cells; invalid tags and insecure replay URLs rejected", () => {
  const data = decodeAdmin({
    revision: "0".repeat(64),
    songs: [["x", "歌", "歌手"]],
    modules: [["x", "", "", true]],
    submissions: [],
    shows: [],
  });
  const delta = changesSince(data, {
    ...data,
    songs: [{ ...data.songs[0], groups: ["dream"] }],
  });
  assert.deepEqual(delta.songs, []);
  assert.deepEqual(parseChanges(delta).tags[0].flags, [
    false,
    false,
    false,
    false,
    true,
    false,
    false,
  ]);
  assert.throws(() =>
    parseChanges({ ...delta, tags: [{ id: "x", flags: [true] }] }),
  );
  assert.throws(() =>
    parseChanges({
      ...delta,
      submissions: [
        {
          id: "r",
          action: "practice",
          practice: { ...r.practice, video: "javascript:bad" },
        },
      ],
    }),
  );
});
test("six cues change at 5 and 15 minute boundaries and stop at one hour", () => {
  assert.deepEqual(
    [0, 299, 300, 1199, 1200, 1500, 2400, 2700, 3600, 4050].map(
      (t) => cue("culture", t).step,
    ),
    [0, 0, 1, 1, 2, 3, 4, 5, 6, 6],
  );
  assert.match(cue("culture", 1200).tip, /語言/);
  assert.equal(cue("youth", 3599).remaining, 1);
});
test("redraw just four, never move a prepared request or the closer", () => {
  const draft = moduleDraft(songs, [], "escape", [r]);
  const next = redrawBlock(draft, songs, [], 1);
  assert.deepEqual(next.slice(0, 4), draft.items.slice(0, 4));
  assert.deepEqual(next.slice(8), draft.items.slice(8));
  assert.equal(new Set(next.map((i) => i.song.id)).size, 12);
  assert.throws(() =>
    redrawBlock({ ...draft, status: "performed" }, songs, [], 0),
  );
});
