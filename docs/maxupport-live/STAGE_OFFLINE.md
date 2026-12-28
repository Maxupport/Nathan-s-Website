# 演出工作台斷線處理

1. 在有網路時登入並打開指定場次，確認「本分頁已備妥離線歌單」。保持同一個分頁。點歌名只切換播放器的曲目，按「播放伴奏」才播放，按「開歌詞」才開啟或更新歌詞分頁。點選連線狀態可以查看備用頁是否就緒。
2. 按「唱完了」或取消已唱後會立即更新順序。網路不穩時可繼續選歌。若重新整理且瀏覽器無法連線，備用頁可選歌與記錄已唱。YouTube、歌詞網站與新留言仍需網路。
3. 恢復連線後讓工作台停留在前景，等「待同步」計數消失再結束演出。備用頁會嘗試重新載入，也可按「重新連線」。如已登出，重新登入後開啟同一場。
4. 遇到問題時，點連線狀態查看最近 50 筆慢速或失敗紀錄。時間依裝置時區。SLOW 為至少 5 秒，TIMEOUT 為等待逾時，OFFLINE 為裝置回報離線。數字為 HTTP 狀態，YT 開頭為播放器回報。請保留紀錄供排查。

## 資料與限制

- 私人歌單快照只存在該分頁 sessionStorage，備用頁最多讀取 12 小時內的快照。登出清除快照。請使用自己的裝置。Service Worker 只處理 /live/stage 的頁面導覽，只快取通用備用頁，不快取登入頁、API 回覆、留言或影音。
- 已唱及取消的動作依場次以獨立鍵保存在 localStorage。關閉分頁後要重新連線開啟原場次才會繼續同步。同步前不要清除網站資料。瀏覽器儲存空間不足時會顯示警告。
- 補傳時先讀最新狀態，按操作順序合併，保留其他歌曲與伴奏選擇。僅在伺服器確認後移除該批。409 後重讀；場次已結束或歌曲已移出就暫停。離線期間的記錄時間用於本機排序，雲端時間遵循既有後端，可能是補傳時間。
- 未變更發布、寄信、場次狀態或 Google 授權。留言處理、變更伴奏和開始／結束仍須在線上操作。
- 新增或更改備用 HTML 時同步更新 stage-worker.js 的快取版本。

## 隔離驗證

執行 node --test src/lib/live/*.test.mjs test/*.test.mjs scripts/maxupport-live/*.test.mjs。
瀏覽器測試另需 Playwright 和 Chromium。僅在無正式環境變數的隔離副本操作，無需 Google 憑證。

```sh
LIVE_ADMIN_AUTH_ENABLED=true LIVE_SHEETS_BRIDGE_SECRET=isolated-test-only-stage-local-123456789 npm run dev -- --hostname 127.0.0.1 --port 43917
# 另一個終端機
node scripts/maxupport-live/stage-browser.mjs
```

可用 PLAYWRIGHT_MODULE 指向現有 Playwright 的 index.mjs，CHROMIUM_BIN 指向本機測試瀏覽器。測試會攔截所有 API，模擬斷線、重整、連線恢復、延遲、版本衝突及登入過期。正式上線前另以 iPad Safari 排練場測試。
