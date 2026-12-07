# 上線與驗證紀錄

2026-12-07 main 整合驗證基準：使用者已明確授權合併 PR #1。合併前重新 fetch，main 為 ce85edc 且已包含於功能分支，沒有覆蓋其他主站變更。59 項 LIVE 測試、30 項主站測試、TypeScript、LIVE ESLint 全部通過；README 與操作手冊改為合併後由 main 維護，早期規劃文件標示歷史用途。Google 第 16 版及原私人 Sheet 沿用，不透過合併改動授權、場次或通知。合併提交、正式網域部署與後續操作驗證以 GitHub PR 合併紀錄及本次交付為準。下列較早紀錄中的「main 尚未合併」均為當時歷史狀態。

2026-11-06：已從功能分支提交 `eccbcecf79e678810d523cd13ba7048280374354` 建立 Production，Vercel 狀態 READY，正式別名包含 `www.maxupport.space` 與 `maxupport.space`。Google 資料橋接器獨立更新至第 6 版，唯讀查詢不占用寫入鎖。

- 公開入口：<https://www.maxupport.space/live>
- 私人後台：<https://www.maxupport.space/live/admin>
- 原首頁回應 200，未新增 LIVE 選單；main 仍為既有提交，沒有推送或合併。
- 正式表單使用原有系統測試 ID 驗證，回應 201、duplicate=true、保存時間與原始紀錄一致，未新增重複留言。
- 正式 Google 本人登入及 Sheet 讀回完成，後台顯示真實 159 首歌曲、兩份草稿及測試互動；匿名私人 API 回應 401。
- 三個公開查詢與一筆原 ID 重送同時驗證，全部成功；僅為小量併發驗證。
- 36 項本機測試、TypeScript、LIVE 範圍 ESLint 與完整建置通過。
- 手機模擬尺寸 320×568／844×390 的六入口順序、顯示與水平溢出檢查通過，實際 iPhone Safari 尚待實機驗收。

## 通知驗證與待提供資料

Google 寄信權限已由使用者具體同意，寄信服務與正式環境設定已啟用。最新 Production 網站使用功能分支提交 `6563d7332f73abe4b98f3a1c2bf90634f4d0016f`，Vercel 為 READY，沒有推送 main。

本人 Gmail 已確認收到系統測試信；同一通知編號重試回傳 duplicate=true。另以原生工具先核對既有系統測試紀錄，再由正式網站重送同 ID，取得原保存回執、不新增留言；自動通知佇列記為已寄送，Gmail 確認收到含該提交 ID 的提醒。這兩封驗證信均只寄給 Max，沒有對觀眾寄送測試。

訂閱成功頁提供既有 Google 表單，由觀眾完成最後一步；不是後端自動建立文章／小說分眾。歌曲分類、首場日期／時間／地點仍由 Max 提供，原易拉展 QR 圖檔尚未替換。

## 維護

2026-11-06 歌單重置及歷史保護：經使用者要求，5 份舊草稿已從正式演出資料移除，同檔案保留隱藏備份；讀回只餘標題列，公開歌單 API 200、shows=[]。網站提交 `0488b8f` 已 Production READY，資料橋接器第 11 版。未演出草稿／預告提供頁內二次確認刪除，演出中不可刪除；完成演出由伺服器產生固定 SVG 紀錄圖，可在後台下載 PNG。已演出內容與紀錄圖由橋接器禁止變更或移除，不只隱藏按鈕。Sheet 擁有者仍可手動改原始檔，不宣稱防竄改儲存。

43 項測試、TypeScript 與 LIVE ESLint 通過；Vercel 正式建置 READY。隔離測試確認刪除草稿、保護演出中、完成後產生安全轉義的圖像、拒絕刪除／修改歷史、後續儲存保留圖像。瀏覽器刪除互動驗證遇到原生確認視窗阻擋，改為頁內確認後仍未完成瀏覽器點擊驗收，不能宣稱 UI 刪除與 PNG 下載已實測成功；未建立假正式演出或寄出測試預告。使用者將自行由建立、填寫演出資訊、發布並儲存，到觀眾頁驗收。

2026-11-06 歌單與演出訂閱更新：新增手機／電腦共用的一鍵規則抽選與草稿自動儲存，保留人工編輯及缺額警告，重抽控制預設收合。點歌／提問改為 Email 必填、送出後詢問訂閱意願，依最新指示預設接收、明確拒絕即停寄；同檔案新增私人演出訂閱分頁，以 Email 去重、發布時排入完整預告、同場不重複廣播，並提供確認式退訂。既有 Google 資料橋接器更新第 9 版，未新增帳號權限或付費服務。41 項測試、TypeScript、LIVE ESLint 與完整建置通過；390×844 手機模擬及桌面 Demo 一鍵抽選通過，正式儲存驗證另記。未發布假演出或對觀眾寄送測試預告。iPhone 實際登入尚未通過，不以尺寸模擬替代。

Production 提交 `4add015` 已 READY 並綁定正式網域。正式瀏覽器填表先驗證缺 Email 被阻擋，再以 Max 本人信箱送出一筆明確標示系統測試的點歌；成功後顯示訂閱問題，原生 Sheet 工具確認「預設接收（未回答）」與告知版本。按「暫不訂閱」後，畫面及 Sheet 均確認「不同意」。正式 API 另驗證無 Email 提問及無效退訂連結均為 400，沒有保存或寄信。

正式後台一鍵建立第 3 場私人草稿，自動儲存回執成功；重新載入仍可選第 3 場，Sheet 保留原兩場及新草稿。未分類歌庫只抽出可符合機動配置的歌曲並列出缺額，未任意推定歌曲分類；要生成完整 12 首仍需完成分類。此草稿保留供 Max 調整，沒有發布。訂閱者廣播、去重與取消邏輯以隔離測試驗證，本次沒有實際發送演出預告。

2026-11-06 手機驗收修正：使用者回報 Google 橋接頁只有拒絕文字，未提供登入操作。網站登入入口改為先選擇 Google 帳號；既有橋接器新增可重試、返回網站的行動版頁面，仍驗證 active user、固定返回位置、state 與簽章。36 項測試（含拒絕頁操作及惡意返回位置防護）、TypeScript 與登入路由 ESLint 通過；實機重測結果另行確認。

網站修正提交 `ac353c1` 已部署 Production READY，既有 Google 資料橋接器更新為第 7 版，未另建專案或擴大帳號權限。瀏覽器已驗證新登入入口→Google 帳號確認→返回網站→讀取私人管理資料；另直接驗證缺少登入參數時的可操作引導頁。此桌面瀏覽器已有 Google 登入，iPhone 初次登入仍待使用者重測。

Draft PR 與功能分支保留，main 未合併。未來重新部署 main 會覆蓋這個功能分支的正式網站版本；Sheet 資料保留。回滾只處理網站部署，不刪除原始互動。Google 程式與網站需分別確認版本，私人檔案位置及密鑰不放入此紀錄。


2026-11-07 lyrics release: Production `cf1c19d337e429ebb6758847a9930371faf368ac` is READY; existing Google bridge is version 12. Song master column S is the sole URL source, editable in admin. Public shows resolve current URLs by song ID without modifying stored show snapshots, republishing shows, or queuing announcements. The redundant per-show lyrics tab and its generator were removed.

The two setlists contain 24 entries / 21 distinct songs: 19 verified KKBOX pages, one MoJimLyrics page, and one previously verified alternate source. No LINE MUSIC links remain. Elton John uses a live version, noted in the master cell. Only external URLs are stored; lyrics text is not copied or cached.

Old production song names were plain text. The new names link directly in the current tab, avoiding reliance on popups, with browser Back returning to LIVE. Link targets are at least 44px high and have keyboard focus styles.

Validation: 45 tests, TypeScript, LIVE ESLint, and production Vercel build passed. Public API returns only one published show with 12 links matching the master, with no draft/contact data. Browser clicks on two songs reached the matching KKBOX pages and Back returned successfully. All six interaction entries opened the expected dialogs without submitting anything. Viewport override did not take effect (observed width remained 1272px); these checks do NOT count as portrait/landscape mobile validation. Real iPhone retesting remains outstanding.

2026-11-18 service links: Production feature commit `a2822ab54da8641cdfbc28648a174fb3e3012f63` is READY; the existing Google data bridge is version 13. Six global topic settings have independent revision checks and owner-only editing. Public projection exposes enabled service buttons only. Settings do not modify shows, intake, existing service/blog pages or notification queues.

Validation: 49 tests pass, TypeScript and LIVE ESLint pass, and the Vercel production build is READY. Anonymous admin settings GET returns 401; public GET starts empty. Browser owner sign-in, six-setting save, full-page reload/readback, unsaved edits across admin tabs, unsafe URL rejection and inline reload confirmation were exercised. Each of the six public interaction dialogs showed its correct configured service link above the consent/fill flow, with the expected HTTPS destination and new-tab attributes. This verifies rendering and link attributes, not third-party browsing behavior or iPhone hardware. No interaction forms were submitted. All temporary labels/URLs were cleared and six settings disabled after verification; reloaded admin and public API confirmed the final empty/disabled state. User supplies real service URLs before enabling them.

2026-12-07 performance workspace implementation prepared: owner-only `/live/stage`, private stage API, independent song progress/accompaniment overrides, manual single-show intake capture, card filtering, three handling states and undo. Stage updates do not publish shows or send reply emails. Original audience page remains separate. Raw intake column P tags only new submissions received while capture is active; offstage/legacy messages remain available separately. Ordinary inbox status is kept compatible with stage handling.

2026-12-07 正式驗證完成：現有 Google 資料橋接器已更新為第 14 版；正式網站使用 `019cfc0b89114674df6ed8b9a1d255d8cea193b5`，Vercel READY，正式別名確認為 `www.maxupport.space` 與 `maxupport.space`。Google 重新登入已完成，前述待啟用狀態已解除，沒有新增專案或帳號權限。

部署前發現正式網站已使用較新的 main。先將 `origin/main` 的 `ce85edc` 合併進功能分支，保留原網站與人生健檢的更新，再部署功能分支；沒有推送或合併 main。Draft PR 保留供驗收。

驗證結果：54 項 LIVE 測試、30 項既有主站測試、TypeScript、LIVE ESLint 通過；正式建置 READY。實際本人登入後，歌曲「已唱／下一首」與復原、重整後進度保存通過。從正式觀眾頁送出一筆無聯絡方式、明確標示的「工作台系統測試」留言，工作台收到本場留言；稍後、演出後聯絡、已回答及復原均保存成功。未發布假演出或寄送觀眾演出預告，處理按鈕本身不寄信。

瀏覽器發現工作台根類別與原觀眾頁街角插畫的 `.live-stage` 重名，造成大圓角裁切與點擊遮擋。已將工作台樣式改為獨立 `.live-performance`；正式讀回工作台圓角為 0、觀眾插畫保留原 48% 圓角與 440px 高度，滑鼠開始／停止收件均實測成功。觀眾頁六入口及原發布歌單的 12 個外部歌詞連結仍存在。

驗證後停止本場收件，歌曲進度回復第一首、0/12 已唱；測試留言保留於「已致謝／現場已回答」，方便辨識。未變更原公開場次、歌曲主資料或伴奏覆寫。目前第 1 場日期仍為 2026-11-11 15:30；實際演出前請先確認日期、時間與地點。

伴奏盤點：目前第 1 場 12 首中 9 首有網址，〈浪流連〉、〈Can You Feel the Love Tonight〉、〈你一定要幸福〉尚缺，已在工作台列出。可補充本場 HTTPS 連結；不將網址存在等同於音訊可播放／可離線。此次桌面瀏覽器通過，尚未驗收新工作台的 iPhone 實機、滑動手勢及實際音訊播放。

2026-12-07 伴奏回寫：正式前端 `77871a8` READY，既有 Google 橋接器第 16 版。工作台新增網址改為回寫歌曲主資料 I/J 欄（有 Kala／Kala 網址），新版本排前、保留舊網址並去重；選擇已收錄版本仍只影響本場。採歌曲網址獨立 revision 防止覆蓋同時編輯，stage revision 保護工作台，拒絕不安全網址、歌庫／本場不存在歌曲與已演出內容。不修改公開場次快照或通知佇列。

56 項 LIVE 測試、TypeScript 與 LIVE ESLint 通過，Vercel 正式建置 READY。實際工作台保存 Max 已提供的〈浪流連〉、〈浪子回頭〉、〈Can You Feel the Love Tonight〉、〈A Man Can Cry〉、〈你應該很快樂〉連結，原生 Sheet 讀回確認五首均入主資料且有 Kala 為是；所有已存工作台覆寫網址均已存在歌曲主資料。重新整理後伴奏保留，第 2 場回復原目前歌曲〈浪流連〉、0/12 已唱及原未收件狀態，未改動歌曲順序、場次發布或發送預告。舊分頁須重新整理才使用新保存操作。

YouTube 登入與 Premium 狀態由 YouTube 管理，本站無法跨站讀取或保證；請在實際開啟伴奏的同一瀏覽器設定檔／InPrivate 視窗或 YouTube App 確認 Premium 帳號與試播。沒有增加自動登入、帳號權限或廣告阻擋功能。

2026-12-07 固定壓軸：網站 `53a6b85` Production READY，正式別名確認。新增／重抽歌單最後一首固定滅火器〈晚安台灣〉，占用原機動名額、維持總數 12 首；只有此曲允許連場重複，亦不會重複抽到其他位置。保留 2 台文、2 英文、2 中國歌、5 專題與至少一首炫技的條件。壓軸缺失／停用保留缺額，手動移動顯示提醒。既有場次不自動重寫。

歌曲主資料新增一筆固定 ID，台文、開場＆壓軸及可上場，伴奏使用 Max 本次提供網址；既有 SongsTable 及連動篩選範圍已延伸至新列，其餘範圍不改動。原生讀回與 Google 畫面確認名稱、歌手、伴奏、驗證規則。

58 項 LIVE 測試、TypeScript、LIVE ESLint 與正式建置通過。以真實歌庫的唯讀副本測試老歌及張學友專題，均產出完整 12 首、固定壓軸與零配置提醒，未寫入或發布測試場次。正式後台讀回目前已有的第 3 場草稿，確認第 12 首為〈晚安台灣〉、12 首配置檢查通過；工作台該曲伴奏 href 與 Max 提供連結一致。僅讀取驗證該草稿，未代為重抽、發布或變更進度。實際音訊播放未驗證。

2026-12-07 工作台切歌修正：正式 `3e7670c` READY。重現到舊版點歌會先送出雲端進度 PUT，保存回傳失敗便留在原曲，且下一次輪詢會清掉錯誤。這是已確認的阻擋機制；該次 Google 端拒絕的原始例外未完整取得，不推定為資料遺失或特定瀏覽器問題。私人診斷保存原進度後，正式進度保存恢復；臨時診斷函式已移除，未發布該函式，Google 部署仍為第 16 版。

歌曲點選與上一首改為立即切換本頁查看，不依賴進度寫入；記住同分頁每場選歌，輪詢不覆蓋選看的歌曲，各首未送出的伴奏網址在切換時分開保留。演唱進度仍需明確保存，伴奏仍確認寫回主資料。同步錯誤與操作錯誤分開，輪詢不再抹除保存失敗提示。59 項 LIVE 測試、TypeScript、LIVE ESLint 與正式建置通過。

正式瀏覽器驗證長途夜車→孤獨患者→長途夜車：即時換曲、不把前一首網址帶到另一首、返回後草稿保留。用 Max 已提供的同一伴奏連結保存確認成功，重新整理仍選在長途夜車；別哭切換與伴奏 href 核對成功。最後回復浪流連、0/12 已唱、未收件；沒有修改歌單順序或發布場次。另將 Max 提供的長途夜車、孤獨患者、別哭、你一定要幸福四個網址存回主資料 I/J 欄並原生讀回驗證，現有場次不需重填。未驗證實際音訊播放。
