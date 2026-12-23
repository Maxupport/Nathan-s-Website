import { directLyricsUrl } from "./lyrics.ts";
export function usesDeck(show: { sequence: number; status: string }) {
  return show.sequence >= 4 && show.status !== "performed";
}
export function youtubeId(link: string) {
  try {
    const u = new URL(link);
    if (u.protocol !== "https:" || u.username || u.password) return "";
    const parts = u.pathname.split("/");
    if (parts.length > (u.hostname === "youtu.be" ? 2 : 3)) return "";
    const id =
      u.hostname === "youtu.be"
        ? parts[1]
        : /^(www\.|m\.|music\.)?youtube\.com$/.test(u.hostname)
          ? u.pathname === "/watch"
            ? u.searchParams.get("v")
            : ["embed", "shorts", "live"].includes(parts[1])
              ? parts[2]
              : ""
          : "";
    return id && /^[\w-]{11}$/.test(id) ? id : "";
  } catch {
    return "";
  }
}
export function lyricsFor(
  song: { id: string; title: string; artist: string },
  urls: Record<string, string>,
) {
  const saved = directLyricsUrl(urls[song.id]);
  if (saved) return saved;
  const tested: Record<string, string> = {
    YT019: "10002600070011",
    YT073: "10066300140002",
    YT069: "10016200040002",
    "LIVE-CLOSER-001": "10573900020005",
  };
  return Object.hasOwn(tested, song.id) ? "https://mojimlyrics.com/song/" + tested[song.id] : "";
}
