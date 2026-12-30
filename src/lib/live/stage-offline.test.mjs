import { test } from "node:test";
import assert from "node:assert/strict";
import {
  pending,
  enqueue,
  flush,
  reconcile,
  remember,
  diagnostics,
  recordIssue,
} from "./stage-offline.ts";
function memory() {
  const m = new Map();
  return {
    get length() {
      return m.size;
    },
    key: (i) => Array.from(m.keys())[i],
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, v),
    removeItem: (k) => m.delete(k),
  };
}
const show = {
  id: "one",
  status: "current",
  songs: ["a", "b", "c"].map((id) => ({
    id,
    title: id,
    urls: ["https://example.com/" + id],
  })),
};
const cloud = {
  show,
  state: {
    doneIds: ["c"],
    overrides: { c: "https://example.com/c" },
    songId: "c",
  },
  revision: "rev",
  messages: [{ message: "secret" }],
};
test("merge with a fresh read, keep completion order, isolate shows and preserve newer clicks", async () => {
  const store = memory();
  enqueue(store, "one", "b", true);
  enqueue(store, "two", "b", true);
  const saved = await flush(store, cloud, async (s) => {
    assert.deepEqual(s.state.doneIds, ["c", "b"]);
    enqueue(store, "one", "a", true);
    return s;
  });
  assert.deepEqual(cloud.state.doneIds, ["c"]);
  assert.equal(pending(store, "two").length, 1);
  assert.deepEqual(reconcile(saved, pending(store, "one")).state.doneIds, [
    "c",
    "b",
    "a",
  ]);
  assert.deepEqual(saved.state.overrides, cloud.state.overrides);
});
test("lost response preserves intent, confirmed read does not duplicate writes", async () => {
  const store = memory();
  enqueue(store, "one", "a", true);
  const committed = reconcile(cloud, pending(store, "one"));
  await assert.rejects(
    flush(store, cloud, async () => {
      throw Error("timeout");
    }),
  );
  assert.equal(pending(store, "one").length, 1);
  await flush(store, committed, () => assert.fail("already stored"));
  assert.equal(pending(store, "one").length, 0);
});
test("manual undo, conflict and late retries never reopen completed shows", async () => {
  const store = memory();
  enqueue(store, "one", "c", false);
  await assert.rejects(
    flush(store, cloud, async () => {
      throw Error("409");
    }),
  );
  for (const changes of [{ status: "performed" }, { songs: [] }]) {
    await assert.rejects(
      flush(store, { ...cloud, show: { ...show, ...changes } }, () =>
        assert.fail(),
      ),
      /歌單已變更/,
    );
  }
  assert.equal(pending(store, "one").length, 1);
  const saved = await flush(store, cloud, async (s) => s);
  assert.deepEqual(saved.state.doneIds, []);
});
test("cache excludes messages, unrelated links and authorization, diagnostics capped", () => {
  globalThis.localStorage = memory();
  globalThis.sessionStorage = memory();
  remember(cloud, { a: "https://example.com/lyrics", z: "secret" });
  const raw = sessionStorage.getItem("live-stage:tab:v1");
  assert.ok(!raw.includes("secret") && !raw.includes("rev"));
  assert.equal(JSON.parse(raw).songs[0].lyrics, "https://example.com/lyrics");
  for (let i = 0; i < 60; i++) recordIssue("更新工作台", "TIMEOUT", i);
  assert.equal(diagnostics().length, 50);
  assert.equal(diagnostics()[0].ms, 59);
});
