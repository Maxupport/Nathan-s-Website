"use client";
import { useEffect, useRef, useState } from "react";
import {
  diagnostics,
  networkCode,
  recordIssue,
  type Diagnostic,
} from "@/lib/live/stage-offline";

export type Health =
  "檢查中" | "正常" | "緩慢" | "離線" | "連線異常" | "請重新登入";
export async function requestStage(
  operation: string,
  url: string,
  options: RequestInit,
  report?: (state: Health) => void,
) {
  const start = performance.now();
  const slow = setTimeout(() => {
    if (navigator.onLine) report?.("緩慢");
  }, 5000);
  let code = "";
  try {
    const response = await fetch(url, {
      cache: "no-store",
      credentials: "same-origin",
      signal: AbortSignal.timeout(30000),
      ...options,
    });
    if (!response.ok) code = String(response.status);
    if (response.status === 401)
      throw new Error("登入已過期，請回管理後台重新登入。");
    const result = await response.json();
    if (
      !result ||
      typeof result !== "object" ||
      (operation !== "歌詞網址" && result.ok !== true && result.ok !== false)
    ) {
      code = "INVALID_RESPONSE";
      throw new Error("伺服器回覆不完整，請稍後重試。");
    }
    if (!response.ok || result?.ok === false) {
      code ||= "REJECTED";
      throw new Error(result.error || "雲端未確認操作，請稍後重試。");
    }
    report?.(performance.now() - start >= 5000 ? "緩慢" : "正常");
    return result;
  } catch (e) {
    const elapsed = performance.now() - start;
    code ||= e instanceof SyntaxError ? "INVALID_RESPONSE" : networkCode(e);
    recordIssue(operation, code, elapsed);
    report?.(
      code === "401" ? "請重新登入" : !navigator.onLine ? "離線" : "連線異常",
    );
    if (code === "TIMEOUT" || code === "NETWORK" || e instanceof SyntaxError)
      throw new Error(operation + "未完成，請檢查網路。");
    throw e;
  } finally {
    clearTimeout(slow);
    const elapsed = performance.now() - start;
    if (!code && elapsed >= 5000) recordIssue(operation, "SLOW", elapsed);
  }
}
export default function StageHealth({
  health,
  count,
  ready,
}: {
  health: Health;
  count: number;
  ready: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<Diagnostic[]>([]);
  const color =
    health === "正常"
      ? "#17623b"
      : health === "緩慢" || health === "檢查中"
        ? "#965900"
        : "#a13223";
  useEffect(() => {
    const d = dialog.current;
    return () => d?.close();
  }, []);
  return (
    <>
      <button
        className="stage-health"
        style={{ color }}
        onClick={() => {
          setRows(diagnostics());
          dialog.current?.showModal();
        }}
      >
        ● {health} · {count ? count + " 筆待同步" : "連線紀錄"}
      </button>
      <dialog className="stage-log" ref={dialog} aria-label="工作台連線紀錄">
        <button onClick={() => dialog.current?.close()}>關閉</button>
        <h2>工作台連線紀錄</h2>
        <p>
          {ready ? "本分頁已備妥離線歌單" : "離線備份尚未就緒，請保持本頁開啟"}
          。YouTube、外部歌詞與新留言仍需連線。
        </p>
        <p>
          本機最近 50 筆異常或慢速操作，時間依裝置顯示。SLOW 表示耗時至少 5 秒。
        </p>
        {rows.length ? (
          <table>
            <thead>
              <tr>
                <th>時間</th>
                <th>操作</th>
                <th>結果</th>
                <th>毫秒</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>
                    {new Date(r.at).toLocaleString("zh-TW", { hour12: false })}
                  </td>
                  <td>{r.operation}</td>
                  <td>{r.code}</td>
                  <td>{r.ms}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>尚無異常紀錄。</p>
        )}
      </dialog>
    </>
  );
}
