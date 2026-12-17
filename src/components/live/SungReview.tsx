"use client";
import { useEffect, useRef, useState } from "react";
import type { StageData } from "@/lib/live/stage";

export default function SungReview({
  stage,
  busy,
  error,
  cancel,
  submit,
}: {
  stage: StageData;
  busy: boolean;
  error: string;
  cancel: () => void;
  submit: (review: { revision: string; doneIds: string[] }) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [snapshot] = useState(stage);
  const songs = snapshot.show.songs;
  const [ids, setIds] = useState(
    () =>
      new Set(
        songs
          .filter((s) => snapshot.state.doneIds.includes(s.id))
          .map((s) => s.id),
      ),
  );
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const stale = stage.revision !== snapshot.revision;
  return (
    <dialog
      className="sung-review"
      aria-labelledby="review-heading"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) cancel();
      }}
    >
      <h2 id="review-heading">第 {snapshot.show.sequence} 場・確認實唱歌單</h2>
      <p>
        已勾選按過「唱完了」的歌。可補勾或取消，只有勾選的歌會列入演唱紀錄。確認後停止收件並鎖定歌單。
      </p>
      <div className="sung-choices">
        {songs.map((s) => (
          <label key={s.id}>
            <input
              type="checkbox"
              disabled={busy}
              checked={ids.has(s.id)}
              onChange={(e) => {
                const next = new Set(ids);
                if (e.target.checked) next.add(s.id);
                else next.delete(s.id);
                setIds(next);
              }}
            />
            <strong>{s.title}</strong> <small>{s.artist}</small>
          </label>
        ))}
      </div>
      <strong aria-live="polite">
        實唱 {ids.size} 首・未唱 {songs.length - ids.size} 首
      </strong>
      {!ids.size && <p>目前沒有勾選歌曲，確認後本場將記為 0 首。</p>}
      {(error || stale) && (
        <p role="alert">{error || "進度已更新，請返回再重新確認。"}</p>
      )}
      <footer>
        <button type="button" disabled={busy} onClick={cancel}>
          返回演出
        </button>
        <button
          type="button"
          className="live-button"
          disabled={busy || stale}
          onClick={() =>
            submit({ revision: snapshot.revision, doneIds: [...ids] })
          }
        >
          {busy ? "儲存中…" : "確認實唱 " + ids.size + " 首並結束"}
        </button>
      </footer>
    </dialog>
  );
}
