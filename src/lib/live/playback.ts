export function usesDeck(show: { sequence: number; status: string }) {
  return show.sequence >= 4 && show.status !== "performed";
}
export function youtubeId(link: string) {
  try {
    const u = new URL(link);
    if (u.protocol !== "https:") return "";
    const parts = u.pathname.split("/");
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
  const tested: Record<string, string> = {
    YT019: "10002600070011",
    YT073: "10066300140002",
    YT069: "10016200040002",
    "LIVE-CLOSER-001": "10573900020005",
  };
  if (tested[song.id]) return "https://mojimlyrics.com/song/" + tested[song.id];
  if (urls[song.id]?.startsWith("https://")) return urls[song.id];
  return (
    "https://mojimlyrics.com/search?mode=song&q=" +
    encodeURIComponent(song.title)
  );
}
