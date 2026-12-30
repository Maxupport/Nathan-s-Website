const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright"
);
import { createOwnerSession } from "../../src/lib/live/auth-core.ts";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_BIN,
});
const ctx = await browser.newContext({
  viewport: { width: 1180, height: 730 },
  hasTouch: true,
});
const url = "http://127.0.0.1:43917";
const page = await ctx.newPage();
page.setDefaultTimeout(10000);
const browserErrors = [];
page.on("pageerror", e => browserErrors.push(e.message.slice(0, 150)));
page.on("console", msg => {
  if (msg.text().includes("children with the same key")) browserErrors.push(msg.text());
});
const songs = [
  "小雨",
  "星空",
  "湖水",
  "海岸",
  "白雲",
  "山丘",
  "月光",
  "晴天",
  "大河",
  "清晨",
  "風景",
  "晚安",
].map((title, i) => ({
  id: "s" + i,
  title,
  artist: "測試",
  urls: i < 2 ? ["https://youtu.be/qaTrack000" + i] : [],
  backingRevision: "-",
}));
const show = {
  songs,
  sequence: 5,
  theme: "dream",
  status: "current",
  location: "測試場",
  date: "2026-12-28T16:00",
  id: "qa-show",
};
let state = { doneIds: [], songId: "s0", overrides: {}, capturing: true },
  revision = 1,
  puts = 0,
  delay = 0,
  conflict = false,
  expired = false;
await ctx.addCookies([
  {
    name: "maxupport_live_session",
    value: createOwnerSession("isolated-test-only-stage-local-123456789"),
    url,
  },
]);
await ctx.route("**/*", async (route) => {
  const req = route.request(),
    u = new URL(req.url());
  if (u.origin !== url) return route.abort();
  if (!u.pathname.startsWith("/api/")) return route.continue();
  if (u.pathname.endsWith("/lyrics"))
    return route.fulfill({
      json: {
        s0: "https://www.kkbox.com/tw/tc/song/qa0",
        s1: "https://www.kkbox.com/tw/tc/song/qa1",
        s99: "secret",
      },
    });
  if (u.pathname !== "/api/live/admin/stage") return route.abort();
  if (expired) return route.fulfill({ status: 401, body: "" });
  if (req.method() === "PUT") {
    const body = req.postDataJSON();
    puts++;
    if (conflict) {
      conflict = false;
      state.doneIds.push("s8");
      revision++;
      return route.fulfill({ status: 409, json: { error: "conflict" } });
    }
    if (delay) await new Promise((r) => setTimeout(r, delay));
    assert.equal(body.revision, String(revision));
    assert.equal(body.showId, show.id);
    state = { ...state, doneIds: body.doneIds, songId: body.songId };
    revision++;
    return route.fulfill({
      json: { ok: true, state, revision: String(revision) },
    });
  }
  return route.fulfill({
    json: {
      ok: true,
      shows: [show],
      show,
      state,
      revision: String(revision),
      serverTime: new Date().toISOString(),
      captureShowId: show.id,
      messages: [],
    },
  });
});
const click = (name) => page.getByRole("button", { name, exact: true }).click();
const title = (s) =>
  page
    .getByRole("button", { name: new RegExp(s) })
    .first()
    .click();
const see = (t) =>
  page
    .getByText(t, { exact: false })
    .filter({ visible: true })
    .first()
    .waitFor();
// No external video or lyrics requests. Track both new tabs and reused tabs.
await page.addInitScript(() => {
  window.lyricVisits = [];
  window.open = (href) => {
    window.lyricVisits.push(href);
    return {
      closed: false,
      location: { set href(next) { window.lyricVisits.push(next); } },
      focus() {},
    };
  };
  window.YT = {
    Player: class {
      constructor(target, { videoId, events }) {
        target.dataset.track = videoId;
        target.textContent = videoId;
        this.playVideo = () => { target.dataset.playing = "true"; };
        queueMicrotask(events.onReady);
      }
      pauseVideo() {}
      destroy() {}
    },
  };
});
try {
  await page.goto(url + "/live/stage?show=qa-show", {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await see("本分頁已備妥離線歌單");
  assert.ok(
    !(
      await page.evaluate(() => sessionStorage.getItem("live-stage:tab:v1"))
    ).includes("secret"),
  );
  await click("提示 · 夢想永駐");
  await see("街頭擺渡人 Max");
  await click("開始計時");
  await click("暫停計時");
  await click("繼續計時");
  await click("收合 · 夢想永駐");
  await see("開歌詞 ↗");
  const visits = () => page.evaluate(() => window.lyricVisits);
  const deck = page.locator(".stage-music");
  await page.getByRole("button", { name: /星空/ }).tap();
  await deck.getByText("星空 · 測試").waitFor();
  await deck.locator('[data-track="qaTrack0001"]').waitFor();
  assert.deepEqual(await visits(), []);
  await click("播放伴奏");
  await deck.locator('[data-playing="true"]').waitFor();
  assert.deepEqual(await visits(), []);
  await click("開歌詞 ↗");
  const firstVisit = ["https://www.kkbox.com/tw/tc/song/qa1"];
  assert.deepEqual(await visits(), firstVisit);
  await title("湖水");
  await see("尚缺歌詞連結");
  await title("小雨");
  await deck.locator('[data-track="qaTrack0000"]').waitFor();
  assert.deepEqual(await visits(), firstVisit);
  assert.equal(puts, 0);
  await click("開歌詞 ↗");
  const manualVisits = [...firstVisit, "https://www.kkbox.com/tw/tc/song/qa0"];
  assert.deepEqual(await visits(), manualVisits);
  assert.equal(page.url(), url + "/live/stage?show=qa-show");
  console.log("tap selects player only, lyrics open on demand OK");

  await ctx.setOffline(true);
  await see("可選歌、記錄已唱");
  await click("唱完了");
  await see("1 筆待同步");
  await title("星空");
  await click("唱完了");
  await see("2 筆待同步");
  assert.equal(puts, 0);
  assert.deepEqual(await visits(), manualVisits);
  await page.reload({ waitUntil: "domcontentloaded" });
  await see("第 5 場 · 已唱 2/12");
  await title("湖水");
  await click("唱完了");
  await see("3 筆待同步");
  await click("取消已唱");
  await see("4 筆待同步");
  console.log("offline including reload and undo OK");

  await ctx.setOffline(false);
  await see("歌曲進度已同步");
  assert.deepEqual(state.doneIds, ["s0", "s1"]);
  assert.equal(puts, 1);
  console.log("resume OK");
  delay = 5500;
  await title("白雲");
  await click("唱完了");
  await see("1 筆待同步");
  await see("緩慢");
  await title("山丘");
  await click("唱完了");
  await see("2 筆待同步");
  delay = 0;
  await page.getByText("歌曲進度已同步").waitFor({ timeout: 16000 });
  assert.deepEqual(state.doneIds, ["s0", "s1", "s4", "s5"]);
  console.log("slow simultaneous changes OK");
  conflict = true;
  await title("月光");
  await click("唱完了");
  await see("conflict");
  await click("立即更新");
  await see("歌曲進度已同步");
  assert.deepEqual(state.doneIds, ["s0", "s1", "s4", "s5", "s8", "s6"]);
  await title("風景");
  await click("唱完了");
  await see("歌曲進度已同步");
  await title("連線紀錄");
  await see("409");
  await see("OFFLINE");
  await see("SLOW");
  console.log("conflict and diagnostic codes OK", puts);
  await click("關閉");
  expired = true;
  await click("立即更新");
  await see("登入已過期");
  assert.equal(
    await page.evaluate(() => sessionStorage.getItem("live-stage:tab:v1")),
    null,
  );
  assert.deepEqual(browserErrors, []);
  console.log("expired session clears tab backup OK");
} finally {
  await browser.close();
}
