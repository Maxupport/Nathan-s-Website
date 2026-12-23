import assert from "node:assert/strict";
import { test } from "node:test";
import {
  decodeAdmin,
  parseChanges,
  parseShow,
  changesSince,
} from "./admin-state.ts";
const song = {
  id: "S001",
  title: "歌曲",
  artist: "歌手",
  category: "",
  ready: true,
  serious: false,
  showcase: false,
  opener: false,
};
const show = {
  id: "show-1",
  sequence: 1,
  date: "",
  location: "",
  copy: "",
  mode: "oldies",
  artist: "",
  items: [],
  status: "draft",
  overrideWarnings: [],
};
test("native Sheet decoding preserves blank classifications and uses the real song library", () => {
  const data = decodeAdmin({
    revision: "a".repeat(64),
    songs: [
      ["S001", "歌曲", "歌手", "", "否", "是", "否", "是", "Kala", "keep"],
    ],
    shows: [],
    submissions: [],
  });
  assert.equal(data.songs[0].category, "");
  assert.equal(data.songs[0].showcase, true);
  assert.equal(data.songs[0].kala, undefined);
});
test("save diffs modify only changed songs and explicit raw-record actions", () => {
  const submission = {
    id: "raw-1",
    nickname: "原始",
    email: "private@example.com",
    instagram: "",
    message: "private",
    status: "待處理",
  };
  const before = {
    songs: [song],
    shows: [show],
    submissions: [submission],
    revision: "a".repeat(64),
  };
  assert.deepEqual(changesSince(before, before), {
    songs: [],
    shows: null,
    submissions: [],
  });
  const changes = changesSince(before, {
    ...before,
    songs: [{ ...song, category: "台文" }],
    submissions: [
      {
        ...submission,
        nickname: "已匿名",
        email: "",
        message: "",
        status: "已完成",
      },
    ],
  });
  assert.equal(changes.songs.length, 1);
  assert.deepEqual(changes.submissions, [
    { id: "raw-1", action: "anonymize" },
    { id: "raw-1", action: "status", status: "已完成" },
  ]);
  assert.deepEqual(
    changesSince(before, { ...before, submissions: [] }).submissions,
    [{ id: "raw-1", action: "delete" }],
  );
});
test("public show reconstruction strips contact fields and draft publishing requires valid metadata", () => {
  const published = {
    ...show,
    status: "next",
    date: "2026-11-06T18:30",
    location: "測試街角",
    items: [{ slot: "機動", song: { ...song, email: "private" } }],
    email: "private",
  };
  const clean = parseShow(published);
  assert.equal(clean.email, undefined);
  assert.equal(clean.items[0].song.email, undefined);
  assert.throws(() => parseShow({ ...published, date: "" }));
  assert.throws(() =>
    parseChanges({
      songs: [],
      shows: [published, { ...published, id: "show-2" }],
      submissions: [],
    }),
  );
  assert.throws(() =>
    parseChanges({
      songs: [],
      shows: null,
      submissions: [{ id: "1", action: "overwrite", email: "bad" }],
    }),
  );
});

test("publishing accepts a manually arranged setlist without category quotas or warning overrides", () => {
  const custom = {
    ...show,
    status: "next",
    date: "2026-12-20T18:30",
    location: "隔離測試場地",
    items: Array.from({ length: 7 }, (_, index) => ({
      slot: "機動",
      song: { ...song, id: "custom-" + index, title: "自選歌曲 " + index, category: "華文" },
    })),
    overrideWarnings: [],
  };
  const changes = parseChanges({ songs: [], shows: [custom], submissions: [] });
  assert.equal(changes.shows[0].items.length, 7);
  assert.deepEqual(changes.shows[0].items.map(item => item.song.id), custom.items.map(item => item.song.id));
  assert.deepEqual(changes.shows[0].overrideWarnings, []);
  assert.throws(() => parseShow({ ...custom, location: "" }));
  assert.throws(() => parseShow({ ...custom, date: "" }));
});

test("draw eligibility requires approved YouTube backing, not a cover, placeholder or candidate",()=>{
 const url="https://youtu.be/ag4TkCpfHlM";
 const songs=[["否",url],["是","V"],["是",""],["是","https://youtu.be/short"],["是","https://example.org"],["是","V\n"+url]].map(([flag,value],i)=>{
  const row=["s"+i,"歌曲","歌手","華文","否","否","否","是",flag,value,url];
  row[19]=url;return row;
 });
 const data=decodeAdmin({revision:"a".repeat(64),songs,shows:[],submissions:[]});
 assert.deepEqual(data.songs.map(s=>s.hasBacking),[false,false,false,false,false,true]);
 assert.ok(data.songs.every(s=>s.ready));
});

test("derived backing flags do not dirty saved shows",()=>{
 const before={shows:[{...show,items:[{song,slot:"台文"}]}],songs:[],submissions:[]};
 const after=structuredClone(before);
 after.shows[0].items[0].song.hasBacking=true;
 assert.equal(changesSince(before,after).shows,null);
});
