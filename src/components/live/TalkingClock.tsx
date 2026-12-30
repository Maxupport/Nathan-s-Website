"use client";
import { useEffect, useState } from "react";
import { names, type Theme } from "@/lib/live/modules";
import { cue } from "@/lib/live/talking";

type Clock = { start: number; elapsed: number };
const empty: Clock = { start: 0, elapsed: 0 };
function duration(s: number) {
  return [Math.floor(s / 60), s % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
function read(key: string) {
  try {
    const c = JSON.parse(sessionStorage.getItem(key) || "null");
    if (
      c &&
      Number.isSafeInteger(c.start) &&
      Number.isSafeInteger(c.elapsed) &&
      c.start >= 0 &&
      c.elapsed >= 0
    )
      return c as Clock;
  } catch {}
  return empty;
}

export default function TalkingClock({
  id,
  theme,
}: {
  id: string;
  theme: Theme;
}) {
  const key = "max-live-clock:" + id;
  const [clock, setClock] = useState(() => read(key));
  const [now, setNow] = useState(() => Date.now());
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!clock.start) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [clock.start]);
  function change(value: Clock) {
    setNow(Date.now());
    setClock(value);
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }
  const elapsed = (n: number) =>
    clock.elapsed + (clock.start ? Math.max(0, n - clock.start) : 0);
  const seconds = Math.floor(elapsed(now) / 1000);
  const current = cue(theme, seconds);
  return (
    <div className="live-clock">
      <div>
        <button aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? "收合" : "提示"} · {names[theme]}
        </button>
        <strong>
          {current.label}　{duration(current.remaining)}
        </strong>
        {current.step < 6 && (
          <span className={current.remaining <= 60 ? "due" : ""}>
            接著 {current.next}
          </span>
        )}
        <button
          onClick={() =>
            change(
              clock.start
                ? { start: 0, elapsed: elapsed(Date.now()) }
                : { ...clock, start: Date.now() },
            )
          }
        >
          {clock.start ? "暫停計時" : clock.elapsed ? "繼續計時" : "開始計時"}
        </button>
      </div>
      {open && (
        <section>
          <p>{current.tip}</p>
          <small>
            共 {duration(seconds)} ／ 60:00　每輪談 5 分鐘、唱 15
            分鐘。提示不會切歌。
          </small>
          <button
            onClick={() => {
              if (window.confirm("將本場計時歸零？實唱紀錄不受影響。"))
                change(empty);
            }}
          >
            歸零
          </button>
        </section>
      )}
    </div>
  );
}
