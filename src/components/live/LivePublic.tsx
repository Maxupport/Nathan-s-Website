"use client";

import Link from "next/link";
import { emptyServices, parseServices, serviceTopic, type ServiceLink } from "@/lib/live/services";
import { directLyricsUrl } from "@/lib/live/lyrics";
import {
  ArrowDown,
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  Heart,
  MapPin,
  MessageCircle,
  Mic2,
  Music2,
  Compass,
  Lightbulb,
  Shield,
  Sparkles,
} from "lucide-react";
import { useState, useEffect } from "react";
import { useLive } from "./LiveProvider";
import InteractionForm from "./InteractionForm";
import type { ConversationTopic, Kind, Show } from "@/lib/live/model";

const entrances: Array<{
  title: string;
  subtitle: string;
  kind: Kind;
  topic?: ConversationTopic;
  icon: typeof Music2;
  color: string;
}> = [
  {
    title: "點歌",
    subtitle: "想聽什麼，告訴我",
    kind: "點歌",
    icon: Music2,
    color: "green",
  },
  {
    title: "保險評估",
    subtitle: "不是每個人都需要，但需要的人會很需要",
    kind: "提問",
    topic: "保險評估",
    icon: Shield,
    color: "sand",
  },
  {
    title: "創業想法",
    subtitle: "誠懇不說教投資人",
    kind: "提問",
    topic: "創業想法",
    icon: Lightbulb,
    color: "peach",
  },
  {
    title: "聲音優化",
    subtitle: "從發聲開始自由",
    kind: "提問",
    topic: "聲音優化",
    icon: Mic2,
    color: "blue",
  },
  {
    title: "人生職涯",
    subtitle: "生 / 職涯擺渡對談",
    kind: "提問",
    topic: "人生職涯",
    icon: Compass,
    color: "green",
  },
  {
    title: "跟我說話",
    subtitle: "你的話，我會聽",
    kind: "鼓勵",
    icon: MessageCircle,
    color: "rose",
  },
];

function Setlist({ show }: { show: Show }) {
  if (show.status === "performed" && !show.items.length) return <p>本場沒有實唱歌曲。</p>;
  return (
    <>
    <p className="live-form-note">點歌曲名稱看歌詞，返回即可繼續互動。</p>
    <ol className="live-setlist">
      {show.items.map((item, index) => (
        <li key={`${item.song.id}-${index}`}>
          <span>{String(index + 1).padStart(2, "0")}</span>
          <div>
            <strong>{directLyricsUrl(item.song.lyricsUrl) ? <a href={directLyricsUrl(item.song.lyricsUrl)} rel="noreferrer" aria-label={`${item.song.title}：開啟外部歌詞`}>{item.song.title} <ArrowUpRight size={14} aria-hidden="true" /></a> : item.song.title}</strong>
            <small>{item.song.artist}</small>
          </div>
          {item.song.showcase && <Sparkles size={15} aria-label="炫技歌曲" />}
        </li>
      ))}
    </ol>
    </>
  );
}

export default function LivePublic() {
  const { shows: demoShows, intakeEnabled, managed, preview } = useLive();
  const [publicShows, setPublicShows] = useState<Show[]>([]);
  const shows = managed ? publicShows : demoShows;
  const [showError, setShowError] = useState("");
  const [services, setServices] = useState<ServiceLink[]>([]);
  useEffect(() => {
    let stopped = false, pending = false;
    const controller = new AbortController();
    async function update() {
      if (pending || document.visibilityState !== "visible") return;
      pending = true;
      try {
        const response = await fetch("/api/live/services", {signal: controller.signal});
        if (!response.ok) throw new Error();
        const value = await response.json();
        if (!Array.isArray(value.services)) throw new Error();
        const values = parseServices(emptyServices().map(s => value.services.find((v: ServiceLink) => v.topic === s.topic) ?? s));
        if (!stopped) setServices(values);
      } catch { if (!stopped) setServices([]); }
      finally { pending = false; }
    }
    void update();
    const interval = setInterval(() => void update(), 30000);
    document.addEventListener("visibilitychange", update);
    return () => { stopped = true; controller.abort(); clearInterval(interval); document.removeEventListener("visibilitychange", update); };
  }, []);
  // Public endpoint returns only published show fields, never intake or contacts.
  useEffect(() => {
    if (!managed) return;
    let stopped = false,
      pending = false;
    const update = async () => {
      if (pending || document.visibilityState !== "visible") return;
      pending = true;
      try {
        const response = await fetch("/api/live/shows", {
          cache: "default",
          signal: AbortSignal.timeout(30000),
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!stopped) {
          setPublicShows(data.shows);
          setShowError("");
        }
      } catch {
        if (!stopped)
          setShowError(
            "暫時無法更新演出資訊，請稍後重試；點歌與留言仍可使用。",
          );
      } finally {
        pending = false;
      }
    };
    void update();
    const timer = setInterval(() => void update(), 15000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [managed]);
  const [kind, setKind] = useState<Kind | null>(null);
  const [topic, setTopic] = useState<ConversationTopic | undefined>();
  const [completed, setCompleted] = useState(false);
  const next = shows.find((s) => s.status === "next");
  const current = shows.find((s) => s.status === "current");
  const previous = shows
    .filter((s) => s.status === "performed")
    .sort((a, b) => b.sequence - a.sequence)[0];
  return (
    <>
      <div className="live-arrival">
        <div className="live-demo-bar">
          {!preview
            ? "MAXUPPORT LIVE · 一首歌，一段相遇。"
            : intakeEnabled
              ? managed
                ? "PREVIEW · 表單與演出資訊已連接 Google Sheet。"
                : "PREVIEW · 表單已連接私人 Google Sheet；演出資訊仍為示例。"
              : "PREVIEW · 體驗版，請使用測試資料；重新整理會重設。"}
        </div>
        <header className="live-header live-container">
          <Link href="/live" className="live-logo">
            Maxupport
            <span>
              LIVE
              <span className="live-dot" />
            </span>
          </Link>
          <nav aria-label="頁面導覽">
            <a href="#shows">演出歌單</a>
            <a href="#interact">
              留首歌・留句話 <ArrowUpRight size={15} />
            </a>
          </nav>
        </header>
        <section
          id="interact"
          className="live-entry live-container"
          aria-labelledby="live-entry-title"
        >
          <div className="live-entry-heading">
            <p className="live-eyebrow">
              生涯擺渡人 MAX / 街頭唱歌，也陪你整理想法
            </p>
            <h1 id="live-entry-title">今天，想和我聊什麼？</h1>
            <p>選一個主題，或留一首你想聽的歌。</p>
            <p className="live-orientation-hint">
              ↔ 建議橫向使用，直向也可完整操作。
            </p>
          </div>
          <div className="live-entry-grid">
            {entrances.map(
              ({
                title,
                subtitle,
                kind: entryKind,
                topic: entryTopic,
                icon: Icon,
                color,
              }) => (
                <button
                  type="button"
                  className={`live-entry-button ${color}`}
                  key={title}
                  onClick={() => {
                    setCompleted(false);
                    setTopic(entryTopic);
                    setKind(entryKind);
                  }}
                >
                  <span className="live-entry-main">
                    <Icon size={30} strokeWidth={1.6} aria-hidden="true" />
                    <span>{title}</span>
                  </span>
                  <small className="live-entry-subtitle">{subtitle}</small>
                  <ArrowUpRight
                    size={20}
                    className="live-entry-arrow"
                    aria-hidden="true"
                  />
                </button>
              ),
            )}
          </div>
          <div className="live-entry-links">
            <a href="#shows">
              演出預告與歌單 <ArrowDown size={16} />
            </a>
            <button
              type="button"
              onClick={() => {
                setCompleted(false);
                setTopic(undefined);
                setKind("訂閱");
              }}
            >
              訂閱文章／小說 <ArrowUpRight size={16} />
            </button>
          </div>
        </section>
      </div>
      <main>
        <section className="live-hero live-container">
          <div className="live-hero-copy">
            <p className="live-eyebrow">
              <span className="live-dot" /> SOMEWHERE, A SONG CONNECTS US
            </p>
            <h2>
              在人生的街角，
              <br />
              唱一首<span className="live-handline">你的歌。</span>
            </h2>
            <p className="live-intro">
              嗨，我是 Max。
              <br />
              街頭唱歌，也陪你整理想法。
            </p>
            <p className="live-muted">
              有些話，說不出來。
              <br />
              或許剛好，有一首歌可以替你說。
            </p>
            <a className="live-button" href="#interact">
              留首歌，或留句話 <ArrowUpRight size={19} />
            </a>
            <a className="live-quiet-link" href="#shows">
              看看下一場 <ArrowDown size={15} />
            </a>
          </div>
          <div className="live-stage" aria-label="街角演出插畫">
            <div className="live-stage-label">THE STREET IS OUR STAGE.</div>
            <div className="live-lights" aria-hidden="true">
              {Array.from({ length: 7 }, (_, i) => (
                <i key={i} />
              ))}
            </div>
            <Music2 className="live-note note-one" size={40} />
            <Music2 className="live-note note-two" size={23} />
            <div className="live-stage-circle" />
            <div className="live-mic" aria-hidden="true">
              <Mic2 size={112} strokeWidth={1.4} />
              <i />
            </div>
            <div className="live-board">
              <small>TODAY&apos;S SPECIAL</small>
              <strong>
                街頭唱歌
                <br />
                也聊人生
              </strong>
              <span>一首歌，一段相遇。</span>
              <Heart size={23} />
            </div>
            <div className="live-stage-ground" />
            <div className="live-stage-caption">
              <span>♪</span> 不只聽歌，也聽見彼此。
            </div>
            <div className="live-small-stamp">
              Max
              <br />
              <span>with you.</span>
            </div>
          </div>
        </section>
        <div className="live-ticker" aria-hidden="true">
          <span>把日子唱成歌</span>
          <span>✳</span>
          <span>把心事留給我</span>
          <span>✳</span>
          <span>A LITTLE MUSIC, A LITTLE CONNECTION</span>
          <span>✳</span>
        </div>
        <section id="shows" className="live-shows">
          <div className="live-container live-section">
            {showError && (
              <p className="live-error" role="status">
                {showError}
              </p>
            )}
            <div className="live-section-heading">
              <div>
                <p className="live-eyebrow">02 / SEE YOU AT THE NEXT CORNER</p>
                <h2>
                  {current ? "就在此刻，一起聽歌。" : "下一次，在歌裡見。"}
                </h2>
              </div>
              <span className="live-pill">由 Max 手動更新</span>
            </div>
            {current && (
              <article className="live-next-card live-current-card">
                <span className="live-eyebrow">LIVE NOW / 本場演出</span>
                <h3>第 {current.sequence} 場・正在演出</h3>
                <div className="live-show-meta">
                  <span>
                    <MapPin size={17} />
                    {current.location}
                  </span>
                  <span>
                    <CalendarDays size={17} />
                    {new Date(`${current.date}+08:00`).toLocaleString("zh-TW", {
                      timeZone: "Asia/Taipei",
                      month: "long",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false,
                    })}
                  </span>
                </div>
                <p>{current.copy}</p>
                <Setlist show={current} />
                <a href="#interact" className="live-text-link">
                  本場也可以繼續點歌、留言 <ChevronRight size={16} />
                </a>
              </article>
            )}
            <div className="live-show-grid">
              <article className="live-next-card">
                <span className="live-eyebrow">UP NEXT / 下一場</span>
                <h3>
                  {next ? `第 ${next.sequence} 場・街角見` : "下一場，準備中。"}
                </h3>
                {next ? (
                  <>
                    <div className="live-show-meta">
                      <span>
                        <CalendarDays size={17} />
                        {new Date(`${next.date}+08:00`).toLocaleString(
                          "zh-TW",
                          {
                            timeZone: "Asia/Taipei",
                            month: "long",
                            day: "numeric",
                            weekday: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                            hour12: false,
                          },
                        )}
                      </span>
                      <span>
                        <MapPin size={17} />
                        {next.location}
                      </span>
                    </div>
                    <p>{next.copy}</p>
                    <Setlist show={next} />
                  </>
                ) : (
                  <>
                    <p>
                      正在挑歌，也正在尋找下一個相遇的街角。
                      <br />
                      日期、地點與完整歌單確認後，會在這裡公開。
                    </p>
                    <div className="live-empty-visual">
                      <Music2 size={55} strokeWidth={1} />
                      <span>GOOD THINGS TAKE A LITTLE PRACTICE.</span>
                    </div>
                    <a href="#interact" className="live-text-link">
                      先把想聽的歌留給我 <ChevronRight size={16} />
                    </a>
                  </>
                )}
              </article>
              <article className="live-previous-card">
                <span className="live-eyebrow">LAST TIME / 上一場的回音</span>
                <h3>
                  {previous
                    ? `第 ${previous.sequence} 場・謝謝你來`
                    : "故事，正要開始。"}
                </h3>
                {previous ? (
                  <>
                    <p>{previous.location}</p>
                    <Setlist show={previous} />
                  </>
                ) : (
                  <>
                    <p>
                      第一場結束後，這裡會收好當天唱過的每一首歌。
                      <br />
                      謝謝你，願意成為故事的一部分。
                    </p>
                    <div className="live-quote">
                      「有些相遇很短，
                      <br />
                      但一首歌可以留很久。」
                    </div>
                    <span className="live-signature">— Max</span>
                  </>
                )}
              </article>
            </div>
          </div>
        </section>
        <section className="live-about live-container live-section">
          <div>
            <p className="live-eyebrow">MORE THAN A SONG</p>
            <h2>
              我不只會唱歌，
              <br />
              也想陪你想一想。
            </h2>
          </div>
          <div>
            <p>
              人生職涯、聲音優化、創業想法、保險評估，
              <br />
              或一個還沒有形狀的合作邀約。
            </p>
            <p>不急著給答案。先從一首歌、一段對話開始。</p>
            <a
              href="https://www.instagram.com/maxupport/"
              target="_blank"
              rel="noreferrer"
              className="live-text-link"
            >
              到 Instagram 找 Max <ArrowUpRight size={17} />
            </a>
          </div>
        </section>
      </main>
      <footer className="live-footer live-container">
        <Link href="/live" className="live-logo">
          Maxupport<span>生涯擺渡人 Max</span>
        </Link>
        <p>The Best Setter for everything.</p>
        <span>© {new Date().getFullYear()} Maxupport</span>
      </footer>
      {kind && (
        <InteractionForm
          kind={kind}
          topic={topic}
          service={services.find(s => s.topic === serviceTopic(kind, topic))}
          completed={completed}
          onClose={() => setKind(null)}
          onComplete={() => setCompleted(true)}
        />
      )}
    </>
  );
}
