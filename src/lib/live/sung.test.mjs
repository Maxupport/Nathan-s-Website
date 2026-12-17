import test from "node:test";
import assert from "node:assert/strict";
import { finishReviewed } from "./sung.ts";
import { performedItems, previousIds } from "./model.ts";
const songs = [{ id: "a" }, { id: "b" }];
const stage = {
  ok: true,
  revision: "v1",
  show: { id: "four", status: "current", songs },
  state: {
    songId: "b",
    doneIds: ["a"],
    overrides: { a: "https://example.org" },
  },
};
test("實唱只採用核對後的歌曲，保留原歌單與前三場", () => {
  const plan = {
    items: songs.map((song) => ({ song })),
    sequence: 4,
    status: "performed",
    performedIds: ["b"],
  };
  assert.deepEqual(previousIds([plan]), ["b"]);
  assert.deepEqual(performedItems(plan), [plan.items[1]]);
  assert.deepEqual(previousIds([{ ...plan, performedIds: [] }]), []);
  assert.deepEqual(
    previousIds([{ ...plan, sequence: 3, performedIds: undefined }]),
    ["a", "b"],
  );
  assert.equal(plan.items.length, 2);
});
test("取消、補勾或零首均先保存進度再鎖定", async () => {
  for (const doneIds of [[], ["b"], ["a", "b"]]) {
    const calls = [];
    await finishReviewed("four", { revision: "v1", doneIds }, async (r) => {
      calls.push(r);
      return r.operation === "stageRead" ? stage : { ok: true };
    });
    assert.deepEqual(
      calls.map((c) => c.operation),
      ["stageRead", "stageSave", "showAction"],
    );
    assert.deepEqual(calls[1].doneIds, doneIds);
    assert.deepEqual(calls[1].overrides, stage.state.overrides);
    assert.equal(calls[2].action, "finish");
  }
});
test("漏核對、重複、跨場、版本過期或儲存衝突皆不結束演出", async () => {
  for (const review of [
    null,
    { revision: "old", doneIds: [] },
    ...[["a", "a"], ["c"], ["a"]].map((doneIds) => ({
      revision: "v1",
      doneIds,
    })),
  ]) {
    const calls = [];
    await assert.rejects(
      finishReviewed("four", review, async (r) => {
        calls.push(r.operation);
        return r.operation === "stageRead"
          ? stage
          : { ok: false, conflict: true };
      }),
    );
    assert.ok(!calls.includes("showAction"));
  }
});
