"use client";

import {logoutKey,snapshotKey} from "@/lib/live/stage-offline";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  Download,
  GripVertical,
  Inbox,
  ListMusic,
  Music2,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useState, useEffect, useEffectEvent, useCallback, type FormEvent } from "react";
import {
  categories,
  drawable,
  isClosingSong,
  drawWithRefill,
  drawShowDrafts,
  previousIds,
  warnings,
  transitionShow,
  songKey,
  type Mode,
  type Show,
  type Slot,
  type Song,
} from "@/lib/live/model";
import {ModuleAdmin,PracticeQueue,ThemeSelect} from "./ModuleAdmin";
import {drawModules,redrawBlock,moduleDraft,moduleWarnings,names,rotation,prepared,type Theme} from "@/lib/live/modules";
import ShowOperations from "./ShowOperations";
import CloseoutPanel from "./CloseoutPanel";
import ServiceLinkAdmin from "./ServiceLinkAdmin";
import { useLive } from "./LiveProvider";

type Tab = "modules" | "requests" | "shows" | "songs" | "inbox" | "services";
const tabs: Array<{ key: Tab; label: string; icon: typeof Inbox }> = [
  { key: "shows", label: "演出與歌單", icon: ListMusic },
  { key:"modules",label:"歌單模組",icon:Music2 },
  { key:"requests",label:"點歌練習",icon:ListMusic },
  { key: "songs", label: "歌曲資料庫", icon: Music2 },
  { key: "services", label: "服務連結設定", icon: ArrowUpRight },
  { key: "inbox", label: "觀眾收件匣", icon: Inbox },
];
export default function LiveAdmin() {
  const {
    songs,
    closedShowIds,modulesEnabled,
    setSongs,
    shows,
    setShows,
    submissions,
    setSubmissions,
    managed,
    loaded,
    saving,
    dirty,
    syncMessage,
    refreshAdmin,
    saveAdmin,
  } = useLive();
  const poll = useEffectEvent(() => {
    if (document.visibilityState === "visible" && !operationBusy) void refreshAdmin();
  });
  useEffect(() => {
    if (!managed) return;
    poll();
    const interval = setInterval(poll, 5000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [managed]);
  const [tab, setTab] = useState<Tab>("shows");
  const [selected, setSelected] = useState("show-1");
  useEffect(()=>{const id=new URLSearchParams(window.location.search).get("show");if(id)setSelected(id);},[]);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("全部");
  const [dragged, setDragged] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [replacement, setReplacement] = useState("");
  const [slot, setSlot] = useState<Slot>("機動");
  const [closeoutDirty, setCloseoutDirty] = useState(false);
  const [operationBusy, setOperationBusy] = useState(false);
  const [demoClosed, setDemoClosed] = useState<string[]>([]);
  const changeCloseoutDirty=useCallback((value:boolean)=>setCloseoutDirty(value),[]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [drawMode, setDrawMode] = useState<Mode>("oldies");
  const [legacy,setLegacy]=useState(false);
  const [choice,setChoice]=useState<Theme>();
  const suggested=rotation(shows);
  const theme=choice??suggested;
  const modular=modulesEnabled&&!legacy;
  const [drawArtist, setDrawArtist] = useState("");
  const [drawing, setDrawing] = useState(false);
  const show = shows.find((s) => s.id === selected) ?? shows[0];
  const pendingShow = shows.find(s=>s.status==="current") ?? shows.find(s=>s.status==="next") ?? shows.find(s=>s.status==="draft");
  const lastPerformed = [...shows].filter(s=>s.status==="performed").sort((a,b)=>b.sequence-a.sequence)[0];
  const unclosedShow = lastPerformed && !(managed ? closedShowIds : demoClosed).includes(lastPerformed.id) ? lastPerformed : undefined;
  const excluded = previousIds(shows);
  const editable = show?.status === "draft";
  const matches = songs.filter(
    (s) =>
      `${s.title} ${s.artist}`.toLowerCase().includes(search.toLowerCase()) &&
      (category === "全部" || s.category === category),
  );
  function updateShow(change: Partial<Show>) {
    if (show)
      setShows((old) =>
        old.map((s) => (s.id === show.id ? { ...s, ...change } : s)),
      );
  }
  function move(from: number, to: number) {
    if (!show || !editable || to < 0 || to >= show.items.length) return;
    if(show.theme&&(isClosingSong(show.items[from].song)||isClosingSong(show.items[to].song)))return;
    const items = [...show.items];
    const [item] = items.splice(from, 1);
    items.splice(to, 0, item);
    updateShow({ items });
  }
  async function newShow() {
    if (drawing || saving || operationBusy || closeoutDirty || (managed && dirty)) return;
    if (pendingShow) {setSelected(pendingShow.id);setNotice(`請先完成第 ${pendingShow.sequence} 場；現有草稿可以重新抽歌，不需再新增。`);return;}
    if (unclosedShow) {setSelected(unclosedShow.id);setNotice("上一場尚未完成結案。資料可留白，完成結案後即可安排下一場。");return;}
    setDrawing(true);
    try {
      const drafts = modular?[moduleDraft(songs,shows,theme,submissions)]:drawShowDrafts(songs, shows, drawMode, drawArtist);
      const nextShows = [...shows, ...drafts];
      setSelected(drafts[0].id);
      if (managed) {
        const saved = await saveAdmin(nextShows);
        if (!saved) {
          setNotice("歌單已抽出，但尚未確認保存。請保留畫面，按「儲存修改」重試；不要重複建立。");
          return;
        }
      } else setShows(nextShows);
      setChoice(undefined);
      const incomplete = drafts.some(draft=>draft.theme?moduleWarnings(draft,songs).length:warnings(draft,songs,excluded).length);
      const repeats = drafts[0].items.slice(0,-1).filter(i=>i.slot==="招牌"?lastPerformed?.performedIds?.includes(i.song.id):i.slot!=="點歌"&&excluded.includes(i.song.id)).map(i=>i.song.title);
      const extra = drafts[0].items.slice(0,modular?8:-1).filter(i=>i.slot==="機動").map(i=>i.song.title);
      setNotice(`已抽出並${managed ? "儲存" : "建立"} ${drafts.length} 份可編輯歌單。${repeats.length ? "近期遞補："+repeats.join("、")+"。" : ""}${extra.length ? "機動補位："+extra.join("、")+"。" : ""}${incomplete ? "請確認下方配置與近期重唱提醒，可再調整。" : "可以直接調整順序與替換歌曲。"}`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "無法建立歌單，請稍後重試。");
    } finally {
      setDrawing(false);
    }
  }
  function addSong(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const song: Song = {
      id: crypto.randomUUID(),
      title: String(data.get("title")).trim(),
      artist: String(data.get("artist")).trim(),
      category: String(data.get("category")) as Song["category"],
      ready: true,
      showcase: false,
      serious: false,
      opener: false,
    };
    if (!song.title || !song.artist) return;
    if(modulesEnabled)song.groups=[];
    setSongs((old) => [...old, song]);
    setAdding(false);
    setNotice(
      managed
        ? "歌曲已加入，預設可上場；請儲存修改。"
        : "已加入示例歌庫，預設可上場。",
    );
  }
  async function deleteShow() {
    if (!show || !["draft", "next"].includes(show.status) || saving || drawing) return;
    if (managed && dirty) { setNotice("請先儲存目前修改，再刪除歌單。"); return; }
    if (!confirmDelete) { setConfirmDelete(true); return; }
    setConfirmDelete(false);
    const next = shows.filter((s) => s.id !== show.id);
    const saved = managed ? await saveAdmin(next) : (setShows(next), true);
    setSelected(next[0]?.id ?? "");
    setNotice(saved ? "已刪除未演出的歌單。" : "尚未確認刪除成功，請保留畫面並檢查同步訊息。");
  }
  async function downloadRecord(record: string, sequence: number) {
    const image = new Image();
    image.src = record;
    try {
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      canvas.getContext("2d")?.drawImage(image, 0, 0);
      const link = document.createElement("a");
      link.href = canvas.toDataURL("image/png"); link.download = `Maxupport-LIVE-第${sequence}場紀錄.png`; link.click();
    } catch { setNotice("無法下載紀錄圖，請稍後重試。"); }
  }
  function exportCsv() {
    const rows = [
      [
        "類型",
        "聊聊主題",
        "暱稱",
        "Email",
        "Instagram",
        "歌曲",
        "演唱者",
        "內容",
        "狀態",
        "通知",
        "回覆同意",
        "訂閱同意",
        "提交時間",
      ],
      ...submissions.map((s) => [
        s.kind,
        s.topic ?? "",
        s.nickname,
        s.email,
        s.instagram,
        s.title,
        s.artist,
        s.message,
        s.status,
        s.notification,
        "是",
        s.subscriptionConsent ? "是" : "否",
        s.createdAt,
      ]),
    ];
    const safe = (value: string) =>
      `"${(/^[\s]*[=+@\-]/.test(value) ? "'" + value : value).replaceAll('"', '""')}"`;
    const url = URL.createObjectURL(
      new Blob(
        ["\uFEFF", rows.map((row) => row.map(safe).join(",")).join("\r\n")],
        { type: "text/csv;charset=utf-8" },
      ),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = managed ? "maxupport-live.csv" : "maxupport-live-demo.csv";
    a.click();
    URL.revokeObjectURL(url);
  }
  if (managed && !loaded)
    return (
      <main className="live-container live-section">
        <h1>正在讀取私人管理資料</h1>
        <p role="status">{syncMessage || "正在連接 Google Sheet…"}</p>
        <button className="live-button" onClick={() => void refreshAdmin()}>
          重新載入
        </button>
      </main>
    );
  return (
    <div className="live-admin">
      <aside className="live-sidebar">
        <Link href="/live" className="live-logo">
          Maxupport<span>LIVE / STUDIO</span>
        </Link>
        <p className="live-eyebrow">演出前，先把歌準備好。</p>
        <nav aria-label="管理端導覽">
          {tabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              className={tab === key ? "active" : ""}
              onClick={() => {
                if(operationBusy)return;
                if(closeoutDirty && !window.confirm("放棄未儲存的結案紀錄並離開？"))return;
                setTab(key);
                setNotice("");
              }}
            >
              <Icon size={19} />
              {label}
              {key === "inbox" && <small>{submissions.length}</small>}
            </button>
          ))}
        </nav>
        <div className="live-sidebar-bottom">
          <span className="live-pill">
            {managed ? "PRIVATE WORKSPACE" : "DEMO WORKSPACE"}
          </span>
          <p>
            {managed
              ? "已登入 Max 的私人管理端。"
              : "獨立示例歌庫，未同步 Google Sheet。"}
            <br />
            {managed
              ? "資料來源為同一份 Google Sheet。"
              : "尚未啟用登入、永久保存或寄信。"}
            <br />
            {managed
              ? "修改後請儲存，未儲存內容只在本頁。"
              : "重新整理會重設所有操作。"}
          </p>
          {managed && (
            <button
              className="live-text-link"
              onClick={async () => {
                await fetch("/api/live/auth/session", { method: "DELETE" });
                try {
                  sessionStorage.removeItem(snapshotKey);
                  localStorage.setItem(logoutKey, String(Date.now()));
                } catch { /* Storage may be disabled. */ }
                location.replace("/live/admin");
              }}
            >
              登出管理端
            </button>
          )}
          <Link href="/live">
            查看觀眾頁 <ArrowUpRight size={16} />
          </Link>
        </div>
      </aside>
      <main className="live-admin-main">
        <header className="live-admin-header">
          <div>
            <p className="live-eyebrow">MAXUPPORT LIVE / 管理工作室</p>
            <h1>{tabs.find((t) => t.key === tab)?.label}</h1>
          </div>
          <Link href="/live" className="live-button secondary">
            觀眾頁 <ArrowUpRight size={16} />
          </Link>
        </header>
        <div role="status" aria-live="polite">
          {managed && tab !== "services" && (
            <div className="live-notice">
              <div>
                <p>{syncMessage || "正在讀取 Google Sheet…"}</p>
                <small>
                  {dirty ? "有尚未儲存的修改" : "每 5 秒更新可見頁面"}
                </small>
              </div>
              <button
                className="live-button"
                disabled={!loaded || saving || operationBusy || !dirty}
                onClick={() => void saveAdmin()}
              >
                {saving ? "正在儲存…" : "儲存修改"}
              </button>
              <button
                className="live-button secondary"
                disabled={saving || operationBusy}
                onClick={() => {
                  if (
                    !dirty ||
                    window.confirm("放棄尚未儲存的修改並讀取 Google Sheet？")
                  )
                    void refreshAdmin(true);
                }}
              >
                重新載入
              </button>
            </div>
          )}
          {notice && (
            <div className="live-notice">
              <Check size={18} />
              {notice}
            </div>
          )}
        </div>
        <div className="live-stats">
          <div>
            <small>{managed ? "歌曲資料庫" : "示例歌曲"}</small>
            <strong>
              {songs.length}
              <span>首</span>
            </strong>
          </div>
          <div>
            <small>可抽歌（有正式伴奏）</small>
            <strong>
              {songs.filter(drawable).length}
              <span>首</span>
            </strong>
          </div>
          <div>
            <small>待處理互動</small>
            <strong>
              {submissions.filter((s) => s.status === "待處理").length}
              <span>則</span>
            </strong>
          </div>
          <div>
            <small>已完成演出</small>
            <strong>
              {shows.filter((s) => s.status === "performed").length}
              <span>場</span>
            </strong>
          </div>
        </div>
        <div hidden={tab !== "services"}><ServiceLinkAdmin managed={managed} /></div>
        {tab==="modules"&&<ModuleAdmin/>}
        {tab==="requests"&&<PracticeQueue/>}
        {tab === "shows" && (
          <>
            <div className="live-workspace-heading">
              <div>
                <h2>每一場，都值得好好準備。</h2>
                <p>一次安排一場：建立草稿、發布預告、開始演出、結束與結案，再安排下一場。</p>
              </div>
            </div>
            <section className="live-panel live-build-panel" aria-label="一鍵建構歌單">
              <h2>{pendingShow ? `繼續第 ${pendingShow.sequence} 場` : unclosedShow ? "先完成上一場結案" : "安排一場新的演出"}</h2>
              {modulesEnabled&&!pendingShow&&!unclosedShow&&<label className="module-mode">抽歌方式<select value={legacy?"legacy":"modules"} onChange={e=>setLegacy(e.target.value==="legacy")}>
                <option value="modules">招牌＋主題模組</option><option value="legacy">原有分類抽歌</option>
              </select></label>}
              {modular&&!pendingShow&&!unclosedShow&&<p>招牌 4 首 ＋ 主題 4 首 ＋ {prepared(songs,shows,submissions).length?"點歌 1 首 ＋ 機動 2 首":"機動 3 首（暫無已練好的點歌）"} ＋ 〈晚安台灣〉。</p>}
              <div className="live-generation">
                {!pendingShow&&!unclosedShow&&(modular?<ThemeSelect value={theme} onChange={setChoice} suggested={suggested}/>:<>
              <p className="live-form-note">台文 2 · 英文 2 · 中國歌 2 · 專題 5 · 固定壓軸 1（晚安台灣／滅火器）；共 12 首，至少一首炫技。壓軸固定，其餘優先避開近三場。只抽可上場且有正式 YouTube 伴奏的歌曲，候選連結不列入。缺額先由同類最久沒唱的歌遞補，仍不足則補機動歌曲。</p>

                <label>新歌單的五首專題
                  <select value={drawMode} disabled={drawing} onChange={(event) => setDrawMode(event.target.value as Mode)}>
                    <option value="oldies">2010 年以前</option>
                    <option value="artist">指定歌手</option>
                  </select>
                </label>
                {drawMode === "artist" && <label>專題歌手<input value={drawArtist} disabled={drawing} placeholder="輸入歌手名稱" onChange={(event) => setDrawArtist(event.target.value)} /></label>}
                </>)}
                <button className="live-button" disabled={drawing || saving || (managed && dirty) || (!pendingShow&&!unclosedShow&&!modular&&drawMode === "artist" && !drawArtist.trim())} onClick={() => void newShow()}>
                  <Sparkles size={18} />{drawing ? "正在抽歌與儲存…" : pendingShow ? "繼續處理現有場次" : unclosedShow ? "前往上一場結案" : "一鍵抽歌並安排一場"}
                </button>
              </div>
              <p className="live-form-note">{managed && dirty ? "請先儲存目前的修改，再建立新歌單。" : managed ? "抽出後自動儲存為私人草稿；你調整並發布後，觀眾才會看見。" : "Demo 僅建立本頁草稿。"}</p>
            </section>
            {(pendingShow || unclosedShow) && <div className="live-notice"><p>{pendingShow ? `請先處理第 ${pendingShow.sequence} 場，再安排新的一場。` : `第 ${unclosedShow!.sequence} 場待結案；人數、收入、心得與照片都可留白及日後補充。`}</p><button className="live-button secondary" disabled={operationBusy || closeoutDirty} onClick={()=>setSelected((pendingShow ?? unclosedShow)!.id)}>前往處理</button></div>}
            <div className="live-show-tabs" aria-label="選擇場次">
              {shows.map((s) => (
                <button
                  key={s.id}
                  className={show?.id === s.id ? "active" : ""}
                  onClick={() => {
                    if(operationBusy)return;
                    if(closeoutDirty && !window.confirm("結案紀錄有未儲存的文字或照片，確定放棄並切換？"))return;
                    setSelected(s.id);
                    setConfirmDelete(false);
                    setNotice("");
                  }}
                >
                  第 {s.sequence} 場{" "}
                  <small>
                    {s.status === "draft"
                      ? "草稿"
                      : s.status === "next"
                        ? "已發布"
                        : s.status === "current"
                          ? "演出中"
                          : "已演出"}
                  </small>
                </button>
              ))}
            </div>
            {show && (
              <fieldset className="live-operation-scope" disabled={operationBusy}><div className="live-editor-grid">
                <section className="live-panel">
                  <div className="live-panel-heading">
                    <div>
                      <p className="live-eyebrow">
                        SETLIST / {show.items.length} SONGS
                      </p>
                      <h2>第 {show.sequence} 場歌單</h2>
                      {managed && <Link className="live-button secondary" href={`/live/stage?show=${encodeURIComponent(show.id)}`}>進入本場演出工作台 ↗</Link>}
                    </div>
                    <span className="live-pill">
                      {show.status === "draft" ? "可編輯" : "發布快照"}
                    </span>
                  </div>
                  {["draft", "next"].includes(show.status) && <div><button className="live-button secondary" disabled={saving || drawing || (managed && dirty)} onClick={() => void deleteShow()}><Trash2 size={16} />{confirmDelete ? `確認刪除第 ${show.sequence} 場歌單` : "刪除這份未演出歌單"}</button>{confirmDelete && <><p role="alert">再次確認後會刪除此歌單；若已發布，觀眾頁的預告也會移除。</p><button className="live-button secondary" onClick={() => setConfirmDelete(false)}>取消刪除</button></>}</div>}
                  {show.status === "performed" && <div className="live-notice"><p>已演出紀錄已鎖定，不能修改或刪除。{show.performedIds && <>實唱 {show.performedIds.length} 首，紀錄圖保留原排歌單。</>}</p>{show.recordImage && <><a href={show.recordImage} target="_blank" rel="noreferrer">檢視演出紀錄圖</a><button className="live-button secondary" onClick={() => void downloadRecord(show.recordImage!, show.sequence)}>下載演出紀錄 PNG</button></>}</div>}
                  {show.theme?<div className="module-admin">
                    <h3>{names[show.theme]}</h3>
                    <p>第 1 段招牌 · 第 2 段主題 · 第 3 段點歌、機動與壓軸</p>
                    {editable&&<>
                      {show.items.slice(0,8).some(i=>i.slot==="機動")&&<p role="status">組內歌曲不足，已用機動歌曲遞補。</p>}
                      {moduleWarnings(show,songs).map((msg,i)=><p role="status" key={i}>{msg}</p>)}
                      <div className="module-tags">
                        {([0,1] as const).map(block=><button key={block} className="live-button secondary" onClick={()=>{
                          try{
                            updateShow({items:redrawBlock(show,songs,shows,block)});
                            setNotice("已重抽第 "+(block+1)+" 段，其餘曲目不變。請儲存修改。");
                          }catch(e){setNotice(e instanceof Error?e.message:"無法重抽")}
                        }}>{block===0?"重抽第 1–4 首":"重抽第 5–8 首"}</button>)}
                      </div>
                      <details><summary>換主題或重抽這份草稿</summary>
                        <div className="live-generation">
                        <ThemeSelect value={choice??show.theme} suggested={suggested} onChange={setChoice}/>
                        <button className="live-button secondary" onClick={()=>{
                          try{
                            updateShow(drawModules(songs,shows.filter(s=>s.id!==show.id),choice??show.theme!,submissions));
                            setNotice("已重新抽取，日期和地點不變。請儲存修改。");
                          }catch(e){setNotice(e instanceof Error?e.message:"抽歌失敗")}
                        }}>重新抽 12 首</button></div>
                      </details>
                    </>}
                  </div>:<>
                  <details className="live-redraw">
                  <summary>重新抽選這份草稿（會替換目前歌單）</summary>
                  <div className="live-generation">
                    <label>
                      五首專題
                      <select
                        disabled={!editable}
                        value={show.mode}
                        onChange={(e) =>
                          updateShow({ mode: e.target.value as Mode })
                        }
                      >
                        <option value="oldies">2010 年以前</option>
                        <option value="artist">指定歌手</option>
                      </select>
                    </label>
                    {show.mode === "artist" && (
                      <label>
                        歌手
                        <input
                          disabled={!editable}
                          value={show.artist}
                          placeholder="例如：鄧麗君"
                          onChange={(e) =>
                            updateShow({ artist: e.target.value })
                          }
                        />
                      </label>
                    )}
                    <button
                      disabled={
                        !editable ||
                        (show.mode === "artist" && !show.artist.trim())
                      }
                      className="live-button secondary"
                      onClick={() => {
                        updateShow({
                          items: drawWithRefill(
                            songs,
                            shows,
                            show.mode,
                            show.artist,
                          ),
                        });
                        setNotice("已重新抽選；請確認下方配置警告與演出順序。");
                      }}
                    >
                      <Sparkles size={16} />
                      重新抽選
                    </button>
                  </div>
                  </details>
                  <p className="live-form-note">
                    台文 2 · 英文 2 · 中國歌 2 · 專題 5 · 固定壓軸 1（晚安台灣／滅火器）；共 12 首。可自由替換或調整順序，發布時採用目前歌單。
                  </p>
                  </>}
                  <ol className="live-editor-list">
                    {show.items.map((item, index) => (
                      <li
                        key={`${index}-${item.song.id}`}
                        draggable={editable&&!(show.theme&&isClosingSong(item.song))}
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", String(index));
                          setDragged(index);
                        }}
                        onDragEnd={() => setDragged(null)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          const from = Number(
                            e.dataTransfer.getData("text/plain"),
                          );
                          if (Number.isInteger(from)) move(from, index);
                          setDragged(null);
                        }}
                        className={dragged === index ? "dragging" : ""}
                      >
                        <GripVertical size={16} aria-hidden="true" />
                        <span className="live-track-number">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <div className="live-track-name">
                          <strong>{item.song.title}</strong>
                          <small>
                            {item.song.artist}
                            {show.performedIds && (show.performedIds.includes(item.song.id) ? " · 已唱" : " · 未唱")}
                            {item.song.showcase ? " · 炫技" : ""}
                          </small>
                        </div>
                        <span className="live-slot">{item.slot}</span>
                        {editable && (
                          <div className="live-track-actions">
                            <button
                              aria-label={`上移 ${item.song.title}`}
                              disabled={index === 0||!!show.theme&&isClosingSong(item.song)}
                              onClick={() => move(index, index - 1)}
                            >
                              <ArrowUp size={15} />
                            </button>
                            <button
                              aria-label={`下移 ${item.song.title}`}
                              disabled={index >= show.items.length - (show.theme?2:1)}
                              onClick={() => move(index, index + 1)}
                            >
                              <ArrowDown size={15} />
                            </button>
                            <button
                              aria-label={`移除 ${item.song.title}`} disabled={!!show.theme&&isClosingSong(item.song)}
                              onClick={() =>
                                updateShow({
                                  ...(item.slot==="點歌"?{requestIds:[]}:{}),
                                  items: show.items.filter(
                                    (_, i) => i !== index,
                                  ),
                                })
                              }
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>
                  {editable && (
                    <div className="live-add-track">
                      <label>
                        加入／替換歌曲
                        <select
                          value={replacement}
                          onChange={(e) => setReplacement(e.target.value)}
                        >
                          <option value="">
                            {managed ? "選擇歌曲" : "選擇示例歌曲"}
                          </option>
                          {songs.filter(s=>!show.theme||(drawable(s)&&!isClosingSong(s)&&!show.items.some(i=>i.song.title.trim().toLowerCase()===s.title.trim().toLowerCase()))).map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.title} — {s.artist}
                              {!s.ready ? "（不可上場）" : !s.hasBacking ? "（缺正式伴奏）" : ""}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        配置
                        <select
                          value={show.theme&&!(["招牌","主題","機動"].includes(slot))?"機動":slot}
                          onChange={(e) => setSlot(e.target.value as Slot)}
                        >
                          {(show.theme?["招牌","主題","機動"]:["台文", "英文", "中國歌", "專題", "機動"]).map(
                            (s) => (
                              <option key={s}>{s}</option>
                            ),
                          )}
                        </select>
                      </label>
                      <button
                        className="live-button secondary"
                        disabled={!replacement}
                        onClick={() => {
                          const song = songs.find((s) => s.id === replacement);
                          if(song&&show.theme){
                            if(!drawable(song)||isClosingSong(song)||show.items.some(i=>i.song.title.trim().toLowerCase()===song.title.trim().toLowerCase()))return;
                            const items=[...show.items];
                            items.splice(items.length-1,0,{song,slot:slot==="招牌"||slot==="主題"?slot:"機動"});
                            updateShow({items});
                          }else if (song)
                            updateShow({
                              items: [
                                ...show.items,
                                { song: { ...song }, slot },
                              ],
                            });
                          setReplacement("");
                        }}
                      >
                        <Plus size={16} />
                        加入
                      </button>
                    </div>
                  )}
                </section>
                <aside className="live-editor-side">
                  <section className="live-panel">
                    <div className="live-panel-heading">
                      <h2>演出預告</h2>
                      <Settings2 size={18} />
                    </div>
                    <div className="live-form">
                      <label>
                        日期與時間（台北）
                        <input
                          id="live-show-date"
                          type="datetime-local"
                          disabled={!editable}
                          value={show.date}
                          onInput={(e) =>
                            updateShow({ date: e.currentTarget.value })
                          }
                          onChange={(e) => updateShow({ date: e.target.value })}
                        />
                      </label>
                      <label>
                        演出地點
                        <input
                          id="live-show-location"
                          disabled={!editable}
                          value={show.location}
                          maxLength={200}
                          placeholder="街角、場地與地址"
                          onChange={(e) =>
                            updateShow({ location: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        其他預告文案
                        <textarea
                          disabled={!editable}
                          value={show.copy}
                          maxLength={1000}
                          rows={4}
                          placeholder="這一場想跟大家說的話…"
                          onChange={(e) => updateShow({ copy: e.target.value })}
                        />
                      </label>
                    </div>
                  </section>
                  <p className="live-form-note">
                    抽歌時依規則配置；發布時以目前歌單為準，可自由調整曲目與順序。
                  </p>
                  <ShowOperations key={show.id} show={show} shows={shows} managed={managed} saving={saving} dirty={dirty} save={()=>saveAdmin()} refresh={()=>refreshAdmin(true)} onSelect={id=>{if(!closeoutDirty || window.confirm("放棄未儲存的結案紀錄並切換？"))setSelected(id);}} onBusyChange={setOperationBusy} onDemo={action=>{
                    if(action==="start" || action==="finish")setShows(transitionShow(shows,show.id,action));
                    else updateShow({status:action==="publish"?"next":"draft"});
                  }} />
                  {show.status === "performed" && <CloseoutPanel key={"closeout-"+show.id} show={show} managed={managed} onDirtyChange={changeCloseoutDirty} onClosed={()=>{if(managed)void refreshAdmin(true);else setDemoClosed(old=>[...old,show.id]);}} />}
                </aside>
              </div></fieldset>
            )}
          </>
        )}
        {tab === "songs" && (
          <>
            <div className="live-workspace-heading">
              <div>
                <h2>把熟悉的歌，一首首收好。</h2>
                <p>
                  {managed
                    ? "分類留給你決定；未分類歌曲不會自動套用主題。修改後請儲存至 Google Sheet。"
                    : "以下為獨立示例分類。你正在編輯的 Google Sheet 不受影響。"}
                </p>
              </div>
              <button
                className="live-button"
                onClick={() => setAdding(!adding)}
              >
                <Plus size={17} />
                {managed ? "新增歌曲" : "新增示例歌曲"}
              </button>
            </div>
            {adding && (
              <form className="live-panel live-new-song" onSubmit={addSong}>
                <label>
                  歌曲
                  <input name="title" required maxLength={160} />
                </label>
                <label>
                  演唱者
                  <input name="artist" required maxLength={100} />
                </label>
                <label>
                  主分類
                  <select name="category">
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <button className="live-button">加入歌庫</button>
              </form>
            )}
            <div className="live-toolbar">
              <label className="live-search">
                <Search size={18} />
                <input
                  placeholder="搜尋歌曲或演唱者"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="搜尋歌曲或演唱者"
                />
              </label>
              <select
                aria-label="篩選主分類"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option>全部</option>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <span>{matches.length} 首</span>
            </div>
            <div className="live-table-wrap">
              <table className="live-table">
                <thead>
                  <tr>
                    <th>歌曲／演唱者</th>
                    <th>主分類</th><th>歌曲年代</th><th>歌詞連結</th>
                    <th>認真演</th>
                    <th>炫技</th>
                    <th>開場＆壓軸</th>
                    <th>可上場</th>
                  </tr>
                </thead>
                <tbody>
                  {matches.map((song) => (
                    <tr key={song.id}>
                      <td>
                        <strong>{song.title}</strong>
                        <small>{song.artist}</small>
                      </td>
                      <td>
                        <select
                          aria-label={`${song.title}主分類`}
                          value={song.category}
                          onChange={(e) =>
                            setSongs((old) =>
                              old.map((s) =>
                                s.id === song.id
                                  ? {
                                      ...s,
                                      category: e.target
                                        .value as Song["category"],
                                    }
                                  : s,
                              ),
                            )
                          }
                        >
                          <option value="">未分類</option>
                          {categories.map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </td>
                      <td><select aria-label={`${song.title}歌曲年代`} value={song.era ?? ""} onChange={(e) => setSongs((old) => old.map((s) => s.id === song.id ? {...s, era: e.target.value as Song["era"]} : s))}><option value="">未標年代</option><option>2010 年以前</option><option>2010 年起</option></select></td>
                      <td><input type="url" aria-label={`${song.title}歌詞網址`} placeholder="https://…" value={song.lyricsUrl ?? ""} onChange={(e) => setSongs((old) => old.map((s) => s.id === song.id ? {...s, lyricsUrl: e.target.value} : s))} /></td>
                      {(
                        ["serious", "showcase", "opener", "ready"] as const
                      ).map((field, i) => (
                        <td key={field}>
                          <input
                            type="checkbox"
                            aria-label={`${song.title}${["認真演", "炫技", "開場＆壓軸", "可上場"][i]}`}
                            checked={song[field]}
                            onChange={(e) =>
                              setSongs((old) =>
                                old.map((s) =>
                                  s.id === song.id
                                    ? { ...s, [field]: e.target.checked }
                                    : s,
                                ),
                              )
                            }
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {matches.length === 0 && (
                <p className="live-empty">
                  沒有符合條件的歌曲，試試其他關鍵字。
                </p>
              )}
            </div>
          </>
        )}
        {tab === "inbox" && (
          <>
            <div className="live-workspace-heading">
              <div>
                <h2>每一個聲音，都有地方放。</h2>
                <p>
                  {managed
                    ? "來自 Google Sheet 的正式提交。處理狀態、匿名化與刪除需按「儲存修改」才會生效。"
                    : "在同一分頁送出 Demo 表單，即可在這裡查看。"}
                </p>
              </div>
              <div className="live-inline-actions">
                <button
                  className="live-button secondary"
                  disabled={!submissions.length}
                  onClick={exportCsv}
                >
                  <Download size={16} />
                  CSV 匯出
                </button>
                {managed && (
                  <button
                    className="live-button secondary"
                    onClick={async () => {
                      const response = await fetch(
                        "/api/live/admin/notifications",
                        { method: "POST" },
                      );
                      setNotice(
                        response.ok
                          ? "已開始處理待寄通知，實際結果請查看通知狀態。"
                          : "通知服務尚未啟用或暫時無法處理，請稍後再試。",
                      );
                    }}
                  >
                    處理待寄通知
                  </button>
                )}
                <button
                  className="live-button secondary"
                  disabled={!submissions.length}
                  onClick={() => {
                    if (
                      window.confirm(
                        "確認將目前這些互動匿名化？將清除暱稱、Email、IG 與留言內容。",
                      )
                    ) {
                      setSubmissions((old) =>
                        old.map((s) => ({
                          ...s,
                          nickname: "已匿名",
                          email: "",
                          instagram: "",
                          message: "",
                          notification: "無聯絡方式",
                        })),
                      );
                      setNotice(
                        managed
                          ? "已準備匿名化，請儲存修改。"
                          : "本次 Demo 互動已匿名化。",
                      );
                    }
                  }}
                >
                  批次匿名化
                </button>
              </div>
            </div>
            {!submissions.length ? (
              <div className="live-inbox-empty">
                <Inbox size={42} strokeWidth={1.2} />
                <h3>街角，等待第一個聲音。</h3>
                <p>
                  先到觀眾頁留一首歌，或寫一句話。
                  <br />
                  回到這裡，就能體驗完整收件流程。
                </p>
                <Link className="live-button" href="/live#interact">
                  體驗觀眾表單 <ArrowUpRight size={17} />
                </Link>
              </div>
            ) : (
              <div className="live-inbox-list">
                {submissions.map((s) => (
                  <article className="live-panel" key={s.id}>
                    <div className="live-panel-heading">
                      <span className="live-pill">
                        {s.topic ?? (s.kind === "鼓勵" ? "跟我說話" : s.kind)}
                      </span>
                      <small>
                        {new Date(s.createdAt).toLocaleString("zh-TW", {
                          timeZone: "Asia/Taipei",
                        })}
                      </small>
                    </div>
                    <h3>
                      {s.kind === "點歌"
                        ? `${s.title} — ${s.artist}`
                        : s.message || s.kind}
                    </h3>
                    {s.kind === "點歌" && <p>{s.message}</p>}
                    <p className="live-muted">
                      {s.nickname || "未留暱稱"} ·{" "}
                      {s.email || s.instagram || "未留聯絡方式"}
                    </p>
                    <p className="live-form-note">
                      回覆已同意{s.subscriptionConsent ? " · 訂閱另行同意" : ""}{" "}
                      · {s.notification}
                      {s.kind === "點歌"
                        ? ` · 同曲 ${submissions.filter((other) => other.kind === "點歌" && songKey(other.title, other.artist) === songKey(s.title, s.artist)).length} 次`
                        : ""}
                    </p>
                    <div className="live-inline-actions">
                      <label>
                        處理狀態
                        <select
                          value={s.status}
                          onChange={(e) =>
                            setSubmissions((old) =>
                              old.map((item) =>
                                item.id === s.id
                                  ? {
                                      ...item,
                                      status: e.target.value as typeof s.status,
                                    }
                                  : item,
                              ),
                            )
                          }
                        >
                          <option>待處理</option>
                          <option>處理中</option>
                          <option>已完成</option>
                        </select>
                      </label>
                      <button
                        className="live-icon-button"
                        aria-label="刪除此則互動"
                        onClick={() => {
                          if (
                            window.confirm(
                              "確認刪除此則互動？儲存後會從 Google Sheet 移除。",
                            )
                          )
                            setSubmissions((old) =>
                              old.filter((item) => item.id !== s.id),
                            );
                        }}
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
