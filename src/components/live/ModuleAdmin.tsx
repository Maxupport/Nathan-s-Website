"use client";
import { useState } from "react";
import {
  drawable,
  isClosingSong,
  songKey,
  type Submission,
} from "@/lib/live/model";
import {
  groups,
  names,
  topics,
  requestShow,
  type Group,
  type Theme,
  type Practice,
} from "@/lib/live/modules";
import { useLive } from "./LiveProvider";

export function ThemeSelect({
  value,
  onChange,
  suggested,
}: {
  value: Theme;
  onChange: (theme: Theme) => void;
  suggested: Theme;
}) {
  const { songs } = useLive();
  return (
    <label>
      本場主題
      <select value={value} onChange={(e) => onChange(e.target.value as Theme)}>
        {topics.map((tag) => (
          <option key={tag} value={tag}>
            {names[tag]} ·{" "}
            {
              songs.filter(
                (s) =>
                  drawable(s) && !isClosingSong(s) && s.groups?.includes(tag),
              ).length
            }{" "}
            首{tag === suggested ? "（輪替建議）" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ModuleAdmin() {
  const { songs, setSongs, modulesEnabled, saving } = useLive();
  const [filter, setFilter] = useState<Group | "all" | "free">("all");
  const [search, setSearch] = useState("");
  const pool = songs.filter((s) => !isClosingSong(s));
  const matched = pool.filter(
    (s) =>
      (filter === "all" ||
        (filter === "free" ? !s.groups?.length : s.groups?.includes(filter))) &&
      (s.title + " " + s.artist)
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  if (!modulesEnabled) return <p>請先連接新版 Google Sheet 模組表。</p>;
  return (
    <section className="live-panel module-admin">
      <h2>招牌與六個主題</h2>
      <p>
        每組至少儲備 10 首，無上限。可複選，同場只抽一次。〈晚安台灣〉固定壓軸。
      </p>
      <div className="module-filters">
        {groups.map((g) => {
          const total = pool.filter((s) => s.groups?.includes(g));
          const n = total.filter(drawable).length;
          return (
            <button
              key={g}
              aria-pressed={filter === g}
              onClick={() => setFilter(filter === g ? "all" : g)}
            >
              {names[g]}
              <small>
                可抽 {n} ／ 共 {total.length} 首{" "}
                {n < 10 ? " · 還差 " + (10 - n) + " 首" : ""}
              </small>
            </button>
          );
        })}
        <button
          aria-pressed={filter === "free"}
          onClick={() => setFilter(filter === "free" ? "all" : "free")}
        >
          未分組 · 機動優先
          <small>
            可抽 {pool.filter((s) => drawable(s) && !s.groups?.length).length}{" "}
            首
          </small>
        </button>
      </div>
      <div className="module-lookup">
        <input
          type="search"
          aria-label="搜尋模組歌曲"
          placeholder="搜尋歌名或演唱者"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button
          onClick={() => {
            setFilter("all");
            setSearch("");
          }}
        >
          全部歌曲
        </button>
      </div>
      <p>共 {matched.length} 首。點開歌名編輯，完成後按上方「儲存修改」。</p>
      {matched.map((s) => (
        <details key={s.id}>
          <summary>
            <strong>{s.title}</strong>　{s.artist}{" "}
            {!drawable(s) && " · 暫不抽取"}
            <small>
              {s.groups?.map((g) => names[g]).join(" ／ ") || "未分組"}
            </small>
          </summary>
          <div className="module-tags">
            {groups.map((g) => (
              <label key={g}>
                <input
                  type="checkbox"
                  disabled={saving}
                  checked={s.groups?.includes(g) ?? false}
                  onChange={() =>
                    setSongs((old) =>
                      old.map((row) =>
                        row.id !== s.id
                          ? row
                          : {
                              ...row,
                              groups: groups.filter((k) =>
                                k === g
                                  ? !row.groups?.includes(k)
                                  : row.groups?.includes(k),
                              ),
                            },
                      ),
                    )
                  }
                />
                {names[g]}
              </label>
            ))}
          </div>
        </details>
      ))}
    </section>
  );
}

function RequestRow({ r }: { r: Submission }) {
  const { songs, shows, setSubmissions, dirty, saving, refreshAdmin } =
    useLive();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const matched = songs.find(
    (s) =>
      songKey(s.title, s.artist) === songKey(r.title, r.artist) &&
      !isClosingSong(s),
  );
  const p = r.practice ?? {
    songId: matched?.id ?? "",
    ready: false,
    video: "",
    sent: false,
  };
  const song = songs.find((s) => s.id === p.songId);
  const eligible = song && drawable(song) && !isClosingSong(song);
  const event = requestShow(r, shows);
  const sung = event?.status === "performed";
  const stage = sung
    ? "已實唱"
    : event?.status === "draft"
      ? "草稿"
      : event
        ? "已排入"
        : null;
  function change(update: Partial<Practice>) {
    setNotice("");
    setSubmissions((old) =>
      old.map((entry) =>
        entry.id === r.id ? { ...entry, practice: { ...p, ...update } } : entry,
      ),
    );
  }
  async function send() {
    if (!sung || !event || dirty || !p.video || !r.email || busy || r.delivery)
      return;
    if (
      !window.confirm(
        "寄給 " +
          r.email +
          " 的〈" +
          r.title +
          "〉演出影片，請確認連結可供對方觀看。\n" +
          p.video,
      )
    )
      return;
    setBusy(true);
    try {
      const res = await fetch("/api/live/admin/replay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: r.id,
          showId: event.id,
          url: p.video,
          address: r.email,
        }),
        signal: AbortSignal.timeout(30000),
      });
      const body = await res.json();
      if (!res.ok || !body.ok)
        throw Error(body.error || "尚未確認，請重新載入。");
      setNotice("已加入寄送佇列，請查看通知狀態。");
      await refreshAdmin();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "尚未確認，請先重新載入。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details>
      <summary>
        <strong>{r.title}</strong>　{r.artist} · {r.nickname || "一位朋友"}
        <small>
          {stage
            ? "第 " + event?.sequence + " 場 · " + stage
            : p.ready && eligible
              ? "待安排"
              : r.practice
                ? "練習中"
                : "待確認"}{" "}
          {r.delivery && " · 影片" + r.delivery}
        </small>
      </summary>
      <p>
        {new Date(r.createdAt).toLocaleDateString("zh-TW")}　
        {r.email || "未留 Email"}　{r.message}
      </p>
      <div className="live-form">
        <label>
          對應歌曲
          <select
            value={p.songId}
            disabled={!!event || saving || !!r.delivery}
            onChange={(e) => change({ songId: e.target.value, ready: false })}
          >
            <option value="">尚未入庫／待練習</option>
            {songs
              .filter((s) => !isClosingSong(s))
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} · {s.artist}
                  {drawable(s) ? "" : "（暫不可抽）"}
                </option>
              ))}
          </select>
        </label>
        {!event && (
          <div className="module-tags">
            <button
              className="live-button secondary"
              disabled={saving}
              onClick={() => change({ ready: false })}
            >
              列入練習
            </button>
            <button
              className="live-button"
              disabled={!eligible || saving || p.ready}
              onClick={() => change({ ready: true })}
            >
              已練好，加入待安排
            </button>
          </div>
        )}
        {!eligible && <small>請先加入曲庫、設為可上場並確認正式伴奏。</small>}
        {sung && (
          <>
            <label>
              演出影片連結（只存網址）
              <input
                type="url"
                disabled={saving || busy || !!r.delivery}
                placeholder="https://"
                value={p.video}
                onChange={(e) => change({ video: e.target.value.trim() })}
              />
            </label>
            <button
              className="live-button"
              disabled={
                !r.email || !p.video || dirty || saving || busy || !!r.delivery
              }
              onClick={() => void send()}
            >
              確認收件人並寄送連結
            </button>
            <small>
              請先儲存修改。請確認對方可觀看，系統不會變更分享權限。
            </small>
          </>
        )}
      </div>
      <p role="status">{notice}</p>
    </details>
  );
}

export function PracticeQueue() {
  const { submissions, modulesEnabled } = useLive();
  const list = submissions
    .filter((r) => r.kind === "點歌" && r.nickname !== "已匿名")
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  if (!modulesEnabled) return <p>請先連接新版 Google Sheet 模組表。</p>;
  return (
    <section className="live-panel module-admin">
      <h2>觀眾點歌 · {list.length} 筆</h2>
      <p>
        點開歌曲，選擇相符版本，標為「已練好」後儲存。已練好的歌曲按點歌時間排隊，同曲合併演唱、分別回覆。未實唱會自動回到待安排。
      </p>
      {list.length === 0 ? (
        <p>尚無點歌。新點歌會在這裡出現。</p>
      ) : (
        list.map((r) => <RequestRow key={r.id} r={r} />)
      )}
    </section>
  );
}
