"use client";
import { useEffect, useRef, useState, useEffectEvent } from "react";
import { recordIssue } from "@/lib/live/stage-offline";
import { youtubeId } from "@/lib/live/playback";

type Video = {
  playVideo(): void;
  pauseVideo(): void;
  destroy(): void;
  getPlayerState(): number;
  getVideoData(): { video_id: string };
};
type API = { Player: new (el: HTMLElement, options: object) => Video };
function createMusic() {
  const ctx = new AudioContext(),
    gain = ctx.createGain();
  gain.connect(ctx.destination);
  const rate = ctx.sampleRate;
  let buffer = ctx.createBuffer(1, rate * 16, rate);
  const wave = buffer.getChannelData(0);
  const notes = [
    60, 64, 67, 71, 57, 60, 64, 67, 53, 57, 60, 64, 55, 59, 62, 69,
  ];
  notes.forEach((n, j) => {
    const w = 2 * Math.PI * 440 * 2 ** ((n - 69) / 12);
    for (let k = 0; k < rate * 5; k++) {
      const t = k / rate;
      wave[(rate * j + k) % wave.length] +=
        0.32 *
        Math.sin(w * t) *
        Math.min(t * 4, 1) *
        Math.exp(-t * 1.2) *
        (1 - t / 5);
    }
  });
  let source: AudioBufferSourceNode | null = null,
    offset = 0,
    start = 0;
  function stop() {
    if (source) {
      offset = (ctx.currentTime - start) % buffer.duration;
      source.stop();
      source.disconnect();
      source = null;
    }
  }
  return {
    ctx,
    gain,
    stop,
    replace(b: AudioBuffer) {
      stop();
      buffer = b;
      offset = 0;
    },
    play() {
      if (source) return;
      source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(gain);
      start = ctx.currentTime - offset;
      source.start(0, offset);
    },
  };
}
export default function MusicDeck({
  url,
  track,
  onDone,
  onLyrics,
  lyricState,
  title,
  disabled,
}: {
  url: string;
  track: string;
  onDone: () => void;
  onLyrics: () => void;
  lyricState: "loading" | "ready" | "missing" | "error";
  title: string;
  disabled: boolean;
}) {
  const id = youtubeId(url),
    host = useRef<HTMLDivElement>(null),
    video = useRef<Video | null>(null),
    music = useRef<ReturnType<typeof createMusic> | null>(null);
  const playing = useRef(false),
    join = useRef(true),
    volume = useRef(0.2);
  const [bg, setBg] = useState(false),
    [notice, setNotice] = useState(""),
    [file, setFile] = useState(""),
    [ready, setReady] = useState("");
  const token = track + ":" + id;
  function audio() {
    const a = (music.current ??= createMusic());
    a.gain.gain.value = volume.current;
    void a.ctx.resume().catch(() => setNotice("請再按輕音樂啟動聲音。"));
    return a;
  }
  function quiet() {
    music.current?.stop();
    setBg(false);
  }
  function light() {
    audio().play();
    setBg(true);
  }
  function stop() {
    playing.current = false;
    video.current?.pauseVideo();
    quiet();
    setNotice("已停止");
  }
  function finish() {
    playing.current = false;
    video.current?.pauseVideo();
    if (join.current) light();
    onDone();
  }
  const state = useEffectEvent((n: number) => {
    if (n === 1) {
      playing.current = true;
      quiet();
      setNotice("伴奏播放中");
    }
    if (n === 2 && playing.current) {
      playing.current = false;
      if (join.current) light();
      setNotice("伴奏已暫停");
    }
    if (n === 0 && playing.current) {
      playing.current = false;
      if (join.current) light();
      setNotice("伴奏已結束。按「唱完了」才會記錄實唱。");
    }
  });
  useEffect(
    () => () => {
      music.current?.stop();
      void music.current?.ctx.close();
      music.current = null;
    },
    [],
  );
  useEffect(() => {
    const el = host.current;
    if (!el || !id) return;
    let dead = false,
      p: Video | undefined;
    const began = performance.now();
    const error = (event?: { data?: number }) => {
      if (!dead) {
        clearTimeout(timer);
        recordIssue("伴奏播放器", typeof event?.data === "number" ? "YT_" + event.data : "LOAD_TIMEOUT", performance.now() - began);
        playing.current = false;
        setReady("");
        setNotice("無法載入，請用備援連結。");
      }
    };
    const timer = setTimeout(error, 15000);
    function mount() {
      const api = (window as Window & { YT?: API }).YT;
      if (!api?.Player || dead || !el) return;
      clearInterval(poll);
      const target = document.createElement("div");
      el.replaceChildren(target);
      p = new api.Player(target, {
        videoId: id,
        playerVars: { playsinline: 1, origin: location.origin },
        events: {
          onReady() {
            if (dead) return;
            clearTimeout(timer);
            video.current = p!;
            setReady(token);
            setNotice("");
          },
          onStateChange(e: { data: number }) {
            if (!dead && p?.getVideoData().video_id === id) state(e.data);
          },
          onAutoplayBlocked() {
            if (!dead) setNotice("請點影片內的播放鍵。");
          },
          onError: error,
        },
      });
    }
    if (
      !document.querySelector(
        'script[src="https://www.youtube.com/iframe_api"]',
      )
    ) {
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      document.head.append(s);
    }
    const poll = setInterval(mount, 150);
    mount();
    return () => {
      dead = true;
      clearTimeout(timer);
      clearInterval(poll);
      playing.current = false;
      video.current = null;
      p?.destroy();
      el.replaceChildren();
    };
  }, [id, token]);
  return (
    <div className="stage-music">
      <div className="line">
        <strong>{title}</strong>
        <button onClick={onLyrics} disabled={lyricState === "loading" || lyricState === "missing"}>
          {{ loading: "載入歌詞連結中…", ready: "開歌詞 ↗", missing: "尚缺歌詞連結", error: "重試載入歌詞" }[lyricState]}
        </button>
        <button
          onClick={() => {
            if (bg) stop();
            else {
              playing.current = false;
              video.current?.pauseVideo();
              light();
              setNotice("");
            }
          }}
        >
          {bg ? "停輕音樂" : "♫ 輕音樂"}
        </button>
        <button onClick={stop}>■ 全部停止</button>
      </div>
      <div ref={host} className="stage-video" hidden={!id} />
      <div className="line">
        {id && (
          <>
            <button
              className="live-button"
              disabled={ready !== token}
              onClick={() => {
                audio();
                quiet();
                video.current?.playVideo();
                setNotice("若未開始，請點影片內播放鍵。");
              }}
            >
              播放伴奏
            </button>
            <button onClick={() => video.current?.pauseVideo()}>暫停</button>
          </>
        )}
        <button disabled={disabled} onClick={finish}>
          唱完了
        </button>
        {url ? (
          <a
            href={url}
            onClick={stop}
            target="_blank"
            rel="noopener noreferrer"
          >
            {id ? "備援" : "開啟伴奏"} ↗
          </a>
        ) : (
          <span>缺少伴奏，請展開編輯。</span>
        )}
        <button
          onClick={() =>
            host.current
              ?.closest("section")
              ?.querySelector("ol")
              ?.scrollIntoView({ block: "start" })
          }
        >
          選歌 ↓
        </button>
      </div>
      <small role="status">
        {bg ? "輕音樂播放中 · " : ""}
        {notice}
      </small>
      <details>
        <summary>輕音樂設定 · {file || "預設和弦"}</summary>
        <label>
          選擇裝置音檔（16 MB 內，重新整理需重選）
          <input
            type="file"
            onChange={async (e) => {
              const input = e.currentTarget,
                f = input.files?.[0];
              input.value = "";
              if (!f) return;
              if (f.size > 16777216)
                return setNotice("請選擇 16 MB 內的音檔。");
              input.disabled = true;
              try {
                const a = audio(),
                  buffer = await a.ctx.decodeAudioData(await f.arrayBuffer());
                a.replace(buffer);
                setBg(false);
                setFile(f.name);
                setNotice("已載入，請按輕音樂。");
              } catch {
                setNotice("音檔無法讀取，請改選 MP3。");
              } finally {
                input.disabled = false;
              }
            }}
          />
        </label>
        <label>
          輕音樂音量
          <input
            type="range"
            max="60"
            defaultValue="20"
            onChange={(e) => {
              volume.current = Number(e.target.value) / 100;
              if (music.current) music.current.gain.gain.value = volume.current;
            }}
          />
        </label>
        <label>
          <input
            type="checkbox"
            defaultChecked
            onChange={(e) => (join.current = e.target.checked)}
          />{" "}
          暫停或唱完後接續輕音樂
        </label>
      </details>
    </div>
  );
}
