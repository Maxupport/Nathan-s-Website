# 人生滿足度測驗整合

測驗全稱：**「現在的生活是你想要的嗎？」人生滿足度測驗**。網站導覽與測驗分頁標題使用「人生滿足度測驗」，統一文字位於 `src/lib/life-check/brand.ts`。Email、PDF 及分享卡同步使用此名稱，網址與計分版本不變。歷史紀錄保留產生當時名稱。

完成頁先呈現使用者選出的兩個重要面向（等級、簡短解讀與小行動），其他四項只列名稱。`POST summary` 在伺服器讀取已核可內容庫後，透過 `preview.mjs` 僅回傳兩項白名單欄位；不回傳其他四項、整體等級或低分排序。手機切換兩項、桌面並列顯示，Email 表單留在同頁。`POST submit` 重新計算並送出完整六項報告，不能傳入精簡預覽代替；寄送後仍保留原本兩項。完整 PDF 包含所有六項，未作答者標示留白。首頁範例使用固定虛構答案，仍明確標示為示範。

收件信箱由 `email.mjs` 在網頁與後端共同檢查格式及明顯服務商網域誤植（例如 `gmail.comcom`）。遇到誤植時要求填寫者確認，不會自動更改私人報告收件人。有效的自訂網域信箱仍可使用，但須已連結 Google 帳戶，才能沿用目前不發送 Google 邀請通知的私人共用方式。語法檢查不代表確認信箱或 Google 帳戶一定存在。

## 已完成

- `/life-check` 與 `/life-check/report`，使用既有 Navbar、Logo 文字、SiteFooter、字體與深色橘色品牌。
- 原站首頁與桌面／手機導覽加入測驗入口。
- 十八題情境、略過、返回修改、選兩個重要面向加權，對外只有字母等級。
- 作答階段隱藏非必要頁尾，依視窗高度安排題目與四個選項。
- Next.js 後端計分，透過 HMAC 簽署的 server-to-server 請求寫入 Google Sheet 與 MailApp 寄信。
- Sheet 為私人、報告使用不可猜測的憑證，資料說明揭露 Max 可查閱。

## 已建立的 Google 資源

私人彙整表：https://docs.google.com/spreadsheets/d/1IPw4ZNQhNBUZksKX1C_u6sbGXDAOzvi3mOBVXAdefeE/edit

綁定 Apps Script：https://script.google.com/home/projects/1PeAELcWDTnmyzRCnZLGsC8biRdI3xlK_LkKENqcKZhBk_VsvG2LmhfA9/edit

Google 後端已於 2026-12-02 完成首次授權、初始化與第 1 版部署。實際 HTTP 驗證已確認無效簽章遭拒，正確簽章可進入報告存取驗證。部署存取設定已由 Max 明確同意；結果表仍維持私人。

測試階段 Script Properties 的來源為功能分支預覽網址；正式上線前需切換／隔離正式來源與金鑰。Vercel 的 `feature/life-check` 預覽環境已連線，金鑰為隱藏的 server-only 環境變數，並已獲 Max 明確同意儲存。

線上預覽：https://maxupportspace-git-feature-life-check-maxupports-projects.vercel.app/life-check

2026-12-02 19:47（台北）已使用虛構答案完成線上作答、寄信、私人 Sheet 寫入及信中私人連結開啟。寄件與收件地址皆為 maxupport@gmail.com；收件匣已確認送達。測試結果為 C+，六面向與 Sheet 一致，缺少憑證的報告網址遭拒。測試資料已在 Sheet 標註，正式網站與 main 尚未切換。

表格建立時已讀回權限：只有 maxupport@gmail.com 的 owner 權限，無任何公開、網域或其他使用者權限。

## 啟用順序

1. 綁定 Apps Script 中已保存 `Code.gs` 對應內容與 `appsscript.json`。
2. `SHEET_ID=1IPw4ZNQhNBUZksKX1C_u6sbGXDAOzvi3mOBVXAdefeE`、功能分支的 `LIFE_CHECK_ORIGIN` 與 64 字元的 `LIFE_CHECK_SECRET` 已填入 Script Properties。金鑰不得寫入原始碼、前端 bundle 或 Sheet。
3. 使用 maxupport@gmail.com 執行 `initializeLifeCheckSecret`，確認新增權限後授權。它只在金鑰不存在時產生連線金鑰，並檢查私有權限與建立每五分鐘維運觸發器，不寄信。首次授權、初始化與清理觸發器已完成。
4. 部署 Web App，執行身分為 maxupport@gmail.com；HTTP 入口供網站後端呼叫，所有操作仍必須通過 HMAC 與五分鐘時效驗證。不要公開 Sheet。
5. 已將 `/exec` URL、相同 secret、預覽 origin 填入該分支的 server-only 環境變數；正式環境尚未設定。原站沒有可直接重用的報告寄信 endpoint，這裡沿用其 Apps Script／MailApp 技術，透過擁有者帳號寄件。
6. 在隔離測試部署，以經授權的信箱驗證：實際收信、原寄件地址、私有連結、Sheet 寫入、重試、到期與權限拒絕。
7. 更新 Sheet「欄位與分級」C11 的服務狀態，再上線正式網站。

寄件地址由 Apps Script 實際執行帳號決定；程式檢查必須為 maxupport@gmail.com，不能只修改顯示名稱或 Reply-To 來冒充寄件地址。

## 資料與失敗處理

- 表格從第 2 列開始追加；50 欄契約（原35欄位置保留）在 `Code.gs` 的 `LC_HEADERS`。
- 新報告改為收件信箱專用 Drive PDF，寄出七天後由每五分鐘排程撤銷共用。彙整與 PDF 不自動刪除，舊 cleanup 已停用。
- 連結到期僅阻止存取，彙整資料可留至其刪除日期。Spreadsheet 版本記錄或 Google 備份不保證同步立即抹除。
- 不自動訂閱每週一信，不把原有公開好評資料表當作結果表。
- 簽名、來源檢查、鎖、持續紀錄限流與去重由後端執行。
- MailApp 與 Sheets 無跨服務交易，若寄送後中斷，狀態可能停在「寄送待確認」。自動重試不會再次寄送，需要 Max 先確認實際投遞，再處理該筆。不能宣稱嚴格 exactly-once。
- 來源限流使用 Vercel 可信轉送標頭；部署到其他平台需明確設定可信代理，不能信任訪客自帶的任意 IP 標頭。
- 若 Sheet 被新增其他檢視者或公開分享，腳本拒絕讀寫報告。Google 本身的平台處理不等於第三方共用權限。

## 驗證

- `npm run build` 在本 checkout 執行。
- 本 checkout 的 `npm test` 十四項通過；模擬測試不會寄出真實郵件。
- 本機整合預覽：`npm run dev -- --port 4174`。
- 實測每題於 1366×768、1024×600、375×667 的一般字級均無頁面溢出，四個選項與略過控制皆在視窗內。放大文字或極小視窗仍允許捲動以保持可讀性。

Google 授權、預覽連線與真實郵件端到端驗證已完成。未設定服務的其他環境仍停用收件表單。Vercel 預覽保持帳戶登入保護，未建立公開分享連結；Sheet 共用狀態於實寄後再次核對，仍只有 Max 的 owner 權限。


## 2026-12-03 PDF 更新

新增 report display name；18 題，使用者選2面向1.5倍權重，只有字母滿足度等級。完成14項測試與正式建置，18題在375×667、1024×600、1366×768共54次逐題量測均無頁面溢出。

GAS v2 已部署，完成 Google Drive 新增授權。2026-12-03 01:11（台北）已寄出虛構測試 PDF 至 max.y.tung@gmail.com；Gmail SENT確認寄件為 maxupport@gmail.com。PDF四頁中文、分頁、字母、預約連結已實際下載渲染檢查。檔名：系統測試_虛構答案_20261203_011126_生活整理.pdf。收件端是否進入收件匣仍需收件者確認。

實寄 PDF 只有 Max owner 與收件人 reader，資料夾與 Sheet 均只有 Max owner。Google 消費者帳號未接受原生 expirationTime，因此使用每5分鐘 maintainLifeCheck 撤銷；七天期限後於下一次成功排程移除，平台中斷會延遲並留下告警，不保證秒級到期。正式上線需維持觸發器與帳號授權有效。

舊 bearer 網頁報告只為既有 v1 保留；新 PDF 不可透過 bearer report endpoint 讀取。MailApp回傳只代表接受寄信。額度不足排隊、已知製作失敗最多3次重試、可能已寄出的失敗停止重寄，待 Max 核對。資料要求刪除時只可先回覆已收到，完成實際刪除才可確認已刪除。

## 2026-12-05 報告標準版型

`Report.gs` 為唯一 PDF 版型來源，`Code.gs` 的 `lcPdfHtml_` 統一呼叫它；`Library.gs` 繼續從原私人 Google Sheet 取得已核可回覆。舊版內建文字也使用同一版型，不改變計分、核可狀態或寄送／共用規則。

- A4：個人摘要與六面向總覽、六項完整解讀、下一步與預約入口。
- 六個面向各自保留原文、反思問題與小行動；未作答面向維持留白，不產生推測。
- 一般長度為五頁，每頁最多兩個面向。較長的情境補充自動獨立分頁，頁碼依實際分組更新，不縮小文字或裁切內容。
- 沿用 Maxupport 文字 Logo、深藍與橘色；Google HTML 轉 PDF 可能省略底色，因此分隔、按鈕與重要文字也以線條和深色字呈現。
- HTML 文字一律跳脫；外連固定為既有 Google 日曆、公開測驗入口及服務信箱，不插入私人權杖或 Email 作答資料。

雲端現有單檔「程式碼.gs」應依序合併 `Code.gs`、`Library.gs`、`Report.gs`，並保留既有 `appsscript.json` 與 Script Properties。不要只貼上 Code.gs 而漏掉模板。先備份雲端程式碼並讀回比對，再執行 `previewLifeCheckReportDesign` 和 `previewLifeCheckLongReportDesign`，分別使用虛構的一般與長內容產出擁有者私人 PDF；這兩個函式不寄信、不新增受測者紀錄。檢查實際 Google PDF 後，更新既有 Web App 部署版本，沿用原執行帳號、權限及服務網址。

本次本機檢查涵蓋九個等級、略答、部分作答、情境落差、40 字稱呼與最長內容組合；30 項自動測試通過。修改內容庫後若大幅加長段落，應重新做 Google 原生 PDF 試排。既有已寄出的 PDF 保留原件，新產生的 PDF 使用新版型。

### 圓體與字重（2026-12-05）

報告改用 Google Fonts 的 Huninn（粉圓）繁體圓體，正文 10.5pt、500 字重，標題使用較粗字重。Maxupport 文字 Logo 保留原本 Arial 粗體。字型來源：https://github.com/justfont/Huninn ，OFL-1.1。CSS 由 Google Fonts 載入，不傳入姓名、作答或報告內容。

正式啟用前，以隔離的 owner-only 預覽測試 Google 轉檔，並在 PDF 字型資源中確認 `Huninn-Regular` 存在，避免只改 CSS 名稱而被替代。保留既有字型 fallback；外部字型載入異常時，仍能產生可讀報告。既有回覆文字與內容庫版本沒有變更。避免文字描邊：Google 轉 PDF 會將描邊與填色重複寫入文字層，影響複製與輔助閱讀。
