# 生活滿足度測驗整合

## 已完成

- `/life-check` 與 `/life-check/report`，使用既有 Navbar、Logo 文字、SiteFooter、字體與深色橘色品牌。
- 原站首頁與桌面／手機導覽加入測驗入口。
- 十二題情境、略過、返回修改、選兩個重要面向加權，對外只有字母等級。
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
3. 使用 maxupport@gmail.com 執行 `initializeLifeCheckSecret`，確認新增權限後授權。它只在金鑰不存在時產生連線金鑰，並檢查私有權限與建立每日清理觸發器，不寄信。首次授權、初始化與清理觸發器已完成。
4. 部署 Web App，執行身分為 maxupport@gmail.com；HTTP 入口供網站後端呼叫，所有操作仍必須通過 HMAC 與五分鐘時效驗證。不要公開 Sheet。
5. 已將 `/exec` URL、相同 secret、預覽 origin 填入該分支的 server-only 環境變數；正式環境尚未設定。原站沒有可直接重用的報告寄信 endpoint，這裡沿用其 Apps Script／MailApp 技術，透過擁有者帳號寄件。
6. 在隔離測試部署，以經授權的信箱驗證：實際收信、原寄件地址、私有連結、Sheet 寫入、重試、到期與權限拒絕。
7. 更新 Sheet「欄位與分級」C11 的服務狀態，再上線正式網站。

寄件地址由 Apps Script 實際執行帳號決定；程式檢查必須為 maxupport@gmail.com，不能只修改顯示名稱或 Reply-To 來冒充寄件地址。

## 資料與失敗處理

- 表格從第 2 列開始追加；35 欄契約在 `Code.gs` 的 `LC_HEADERS`。
- 私人連結七天有效。彙整紀錄暫設 90 天，啟用前需要確認保留期限；每日清理依刪除日期處理。
- 連結到期僅阻止存取，彙整資料可留至其刪除日期。Spreadsheet 版本記錄或 Google 備份不保證同步立即抹除。
- 不自動訂閱每週一信，不把原有公開好評資料表當作結果表。
- 簽名、來源檢查、鎖、持續紀錄限流與去重由後端執行。
- MailApp 與 Sheets 無跨服務交易，若寄送後中斷，狀態可能停在「寄送待確認」。自動重試不會再次寄送，需要 Max 先確認實際投遞，再處理該筆。不能宣稱嚴格 exactly-once。
- 來源限流使用 Vercel 可信轉送標頭；部署到其他平台需明確設定可信代理，不能信任訪客自帶的任意 IP 標頭。
- 若 Sheet 被新增其他檢視者或公開分享，腳本拒絕讀寫報告。Google 本身的平台處理不等於第三方共用權限。

## 驗證

- `npm run build` 在本 checkout 執行。
- 本 checkout 的 `npm test` 十項通過；模擬測試不會寄出真實郵件。
- 本機整合預覽：`npm run dev -- --port 4174`。
- 實測每題於 1366×768、1024×600、375×667 的一般字級均無頁面溢出，四個選項與略過控制皆在視窗內。放大文字或極小視窗仍允許捲動以保持可讀性。

Google 授權、預覽連線與真實郵件端到端驗證已完成。未設定服務的其他環境仍停用收件表單。Vercel 預覽保持帳戶登入保護，未建立公開分享連結；Sheet 共用狀態於實寄後再次核對，仍只有 Max 的 owner 權限。
