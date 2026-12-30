// Local development server only. No Google, notification or media endpoints.
import assert from "node:assert/strict";
import { createOwnerSession } from "../../src/lib/live/auth-core.ts";
import { parseChanges } from "../../src/lib/live/admin-state.ts";
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright"
);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_BIN,
});
const url = "http://127.0.0.1:43917";
const ctx = await browser.newContext({
  viewport: { width: 1180, height: 730 },
  hasTouch: true,
});
await ctx.addCookies([
  {
    name: "maxupport_live_session",
    value: createOwnerSession("isolated-test-only-stage-local-123456789"),
    url,
  },
]);
const page = await ctx.newPage();
page.setDefaultTimeout(9000);
const error = [];
page.on("pageerror", (e) => error.push(e.message));
const songs = Array.from({ length: 34 }, (_, i) => ({
  id: "s" + i,
  title: "測試歌曲" + i,
  artist: "歌手",
  category: "華文",
  era: "",
  ready: true,
  hasBacking: true,
  serious: false,
  showcase: false,
  opener: false,
  groups: i < 10 ? ["signature"] : i < 22 ? ["dream"] : [],
}));
songs.push({ ...songs[32], id: "end", title: "晚安台灣", artist: "滅火器" });
const r = {
  id: "qa-row",
  kind: "點歌",
  nickname: "測試觀眾",
  email: "test@example.org",
  createdAt: "2026-12-29T10:00:00Z",
  title: "測試歌曲22",
  artist: "歌手",
  status: "待處理",
};
const data = {
  revision: "a".repeat(64),
  songs,
  shows: [],
  closedShowIds: [],
  submissions: [r],
  modulesEnabled: true,
};
let draws = 0;
await ctx.route("**/*", async (route) => {
  const req = route.request(),
    u = new URL(req.url());
  if (u.origin !== url) return route.abort();
  if (!u.pathname.startsWith("/api/")) return route.continue();
  if (u.pathname !== "/api/live/admin/state")
    return route.fulfill({ json: { ok: true, links: [] } });
  if (req.method() === "GET") return route.fulfill({ json: data });
  const changes = parseChanges(req.postDataJSON().changes);
  if (changes.tags) {
    assert.deepEqual(changes.songs, []);
    assert.equal(changes.tags[0].id, "s22");
    songs[22].groups = changes.tags[0].flags[1] ? ["escape"] : [];
  }
  for (const s of changes.submissions)
    if (s.action === "practice") r.practice = s.practice;
  if (changes.shows) {
    draws++;
    data.shows = changes.shows;
  }
  return route.fulfill({
    json: { ok: true, revision: data.revision, shows: changes.shows },
  });
});
const click = (name) => page.getByRole("button", { name, exact: true }).click();
try {
  await page.goto(url + "/live/admin", {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await click("歌單模組");
  await page.getByPlaceholder("搜尋歌名或演唱者").fill("測試歌曲22");
  await page.locator(".module-admin summary").click();
  await page.locator(".module-tags input").nth(1).check();
  await click("儲存修改");
  await page.getByText("已確認保存至 Google Sheet。").waitFor();
  assert.deepEqual(songs[22].groups, ["escape"]);
  await click("點歌練習");
  await page.locator(".module-admin summary").click();
  await click("已練好，加入待安排");
  await click("儲存修改");
  await page.getByText("已確認保存至 Google Sheet。").waitFor();
  assert.equal(r.practice.songId, "s22");
  await click("演出與歌單");
  await page.getByLabel("本場主題").selectOption("dream");
  await click("一鍵抽歌並安排一場");
  await page.getByText("已抽出並", { exact: false }).waitFor();
  assert.equal(draws, 1);
  const draft = data.shows[0];
  assert.equal(draft.items[8].song.id, "s22");
  assert.equal(draft.items[11].song.id, "end");
  assert.deepEqual(draft.requestIds, ["qa-row"]);
  await click("重抽第 5–8 首");
  await page.locator("#live-show-date").fill("2027-02-03T18:30");
  await page.locator("#live-show-location").fill("測試街角");
  await page.getByText("換主題或重抽這份草稿").click();
  await click("重新抽 12 首");
  await click("儲存修改");
  await page.getByText("已確認保存至 Google Sheet。").waitFor();
  assert.equal(data.shows[0].location, "測試街角");
  assert.equal(data.shows[0].date, "2027-02-03T18:30");
  assert.equal(data.shows[0].items[8].song.id, "s22");
  assert.equal(draws, 2);
  assert.ok(
    await page
      .getByRole("button", { name: "儲存修改", exact: true })
      .isDisabled(),
  );
  for (const width of [1180, 390]) {
    await page.setViewportSize({ width, height: 800 });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
      "layout width " + width,
    );
  }
  assert.deepEqual(error, []);
  console.log(
    "Tags, rehearsal, module selection, draw, redraw, date, location and tablet/mobile layout OK",
  );
} finally {
  await browser.close();
}
