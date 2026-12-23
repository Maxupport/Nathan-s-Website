import { test } from "node:test";
import assert from "node:assert/strict";
import { usesDeck, youtubeId, lyricsFor } from "./playback.ts";
test("only active cycles from four onward", () => {
  for (const sequence of [1, 2, 3])
    for (const status of ["draft", "next", "current", "performed"])
      assert.equal(usesDeck({ sequence, status }), false);
  for (const status of ["draft", "next", "current"])
    assert.equal(usesDeck({ sequence: 4, status }), true);
  assert.equal(usesDeck({ sequence: 4, status: "performed" }), false);
});
test("video and lyric routing", () => {
  for (const url of [
    "https://youtu.be/ag4TkCpfHlM?si=x",
    "https://www.youtube.com/watch?v=ag4TkCpfHlM",
  ])
    assert.equal(youtubeId(url), "ag4TkCpfHlM");
  assert.equal(
    youtubeId("https://youtube.com.example/watch?v=ag4TkCpfHlM"),
    "",
  );
  const song = { title: "A&B", id: "other", artist: "C" };
  assert.equal(lyricsFor(song, {}), "");
  assert.equal(lyricsFor(song,{other:"https://mojimlyrics.com/search?mode=song&q=test"}),"");
  assert.equal(lyricsFor({...song,id:"YT019"},{YT019:"https://www.kkbox.com/tw/tc/song/test"}),"https://www.kkbox.com/tw/tc/song/test");
  assert.equal(
    lyricsFor(song, { other: "https://example.org/song/42" }),
    "https://example.org/song/42",
  );
});
