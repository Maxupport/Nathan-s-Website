import type { Theme } from "./modules.ts";

const prompts: Record<Theme, string> = {
  escape:
    "卡住時，先問自己，是能力、位置，還是時機？邀請大家聊一個最近想改變的選擇。",
  youth:
    "分享百首青春翻唱計畫。兩千年前後的哪一首歌，讓你想把當時的熱情找回來？",
  second: "以前會拿什麼跟人比較？現在如何看自己？聊聊下一段人生想留下的價值。",
  dream: "站在街頭唱歌，就是我今天追夢的方式。你還想試試哪件一直放在心裡的事？",
  women:
    "同一首歌換個聲音、換個人生階段，心情有什麼不同？邀請大家點一首女歌手的歌。",
  culture: "換個語言，和不同世代的人打招呼。台語或英文，哪一首讓你想到家？",
};
export function cue(theme: Theme, seconds: number) {
  const blocks = [
    "開場介紹",
    "招牌歌曲",
    "主題分享",
    "主題歌曲",
    "留言與點歌",
    "機動與壓軸",
  ];
  const starts = [0, 300, 1200, 1500, 2400, 2700, 3600];
  const step = starts.findLastIndex((s) => s <= Math.max(0, seconds));
  const tips = [
    "我是街頭擺渡人 Max，自稱最會唱歌的保險業務員。財會看懂風險，投資承擔風險，保險管理風險。今天三輪，每輪聊五分鐘、唱十五分鐘。把我當 AI，掃 QR Code 來問問題或點歌。",
    "張學友和鄭中基的四首歌，先用你最有把握的一首開場。",
    prompts[theme],
    "唱四首主題歌，留意右側留言。",
    "謝謝點歌的朋友。點歌保證唱，練好再安排。請留 Email，演出後可以收到影片連結。",
    "看現場時間安排點歌與機動曲。邀請掃碼訂閱，下次再見。最後唱〈晚安台灣〉。",
    "確認實唱曲目，結束演出後回管理頁結案。",
  ];
  return {
    step,
    label: blocks[step] ?? "時間到",
    next: blocks[step + 1] ?? "結束演出",
    tip: tips[step],
    remaining: Math.max(0, (starts[step + 1] ?? 3600) - seconds),
  };
}
