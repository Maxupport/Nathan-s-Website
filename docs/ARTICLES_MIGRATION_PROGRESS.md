# Maxupport 文章儲存搬移進度

更新日期：2026-12-07（Asia/Taipei）。這是接續工作的檢查點，不是完成報告。

## 最新架構決策（2026-12-08，優先於下方歷史紀錄）

- 2026-12-09 01:30：補上 owner 專用封面上傳 API 與後台檔案選擇。限制同源、JPG／PNG／WebP、4MB 與 4000 萬像素，經 sharp 重新編碼／移除 metadata 後存獨立 Blob；成功只更新本地草稿封面欄，明確提示仍須儲存文章。TypeScript 與修改範圍 ESLint 通過；尚未實測 owner 上傳或部署，需列為後續瀏覽器驗證。

- 2026-12-09 00:30 排程：文章系統程式已提交 `007775a` 並推送 `codex/migrate-notion-content`；私人備份、憑證與 outputs 沒有加入。已建立 Draft PR（後續查 GitHub 讀回編號），尚未合併或切換。工作台四個檔案仍為本機未提交差異，但其內容已核對與 origin/main 完全一致；後續整合時保留 main 的已發布版本。

- 2026-12-09 本次實際驗證：以獨立 runtime 與 ARTICLES_SOURCE=postgres 執行正式建置成功，產生全部 10 個既有文章路徑、首頁及 sitemap；TypeScript 與修改範圍 ESLint 通過。這是新來源的本機正式建置證據，尚非正式部署或瀏覽器 owner 完整流程。下一步優先做可部署 PR、預覽／登入正常讀寫驗證，再切正式來源。後台目前只有封面 URL 欄，檔案上傳 UI 尚待補齊。

- 2026-12-09 主動接續：`upload-article-covers.mjs` 已真實上傳並完成 **10/10 封面遠端 SHA256 校驗與獨立資料庫 URL 讀回**，記錄於私人 uploaded-covers.json。原始文章仍保留；上傳只更新 version=1 的來源文章封面，避免覆寫後續編輯。新增 source.ts 控制切換層，首頁／文章／sitemap 已改用此介面；只有 ARTICLES_SOURCE=postgres 才讀新資料庫，錯誤不靜默 fallback Notion。尚未設定正式切換旗標或部署。

- 2026-12-08 23:33：已建立全新獨立 Vercel Blob `maxupport-article-images`，store `store_R5jp9Tgond4nowRw`，iad1，public（僅存文章圖片，不放草稿內文或備份 JSON），只連接 maxupport.space。BLOB_READ_WRITE_TOKEN 已由平台建立於此專案，安全另存私人 `independent-blob-env.json`，沒有沿用 Museum token。圖片尚未上傳；下一步用官方 put 上傳校驗過的 10 張封面，再以獨立 runtime 將 URL 補入文章表，讀回並核對遠端圖片雜湊。不得重複建立 store。

- 2026-12-08 22:31：已真實連線新 Neon 專案 `dark-pond-21980301`，確認無既有 public 表，建立獨立文章 schema，匯入並逐篇讀回 **10 篇文章**成功。新受限角色亦已建立並確認限制，憑證另存 `independent-runtime-env.json`。正式 Vercel ARTICLES_DATABASE_URL 已安全替換成此新專案受限角色；目前公開路由仍未切換，所以網站文章仍由 Notion 提供。過渡 Museum 副本尚未清理。初始化腳本 `initialize-independent-articles.mjs` 不讀 Museum 設定。

- 2026-12-08 21:25：Vercel 敏感整合變數 API 不回傳 value，未將缺值當成密鑰使用。經已登入 UI 的新資源 Getting Started → 顯示／複製片段，已安全保存獨立 owner 設定於 `.local-archive/articles-migration-20261207/independent-owner-env.json`（600）；未將密鑰輸出到聊天，已清空瀏覽器剪貼簿並重新隱藏密鑰。新資源 store ID `store_AVGv0zBfiWDtHDPe`、Neon ID `dark-pond-21980301`。下一步須以此新 URL 連線核對／初始化／匯入，禁止讀取過渡 runtime-env.json。尚未完成匯入或切換。

- 2026-12-08 20:26 已於 Vercel 現有 Neon 整合建立 **全新獨立專案** `maxupport-articles`，Neon ID `dark-pond-21980301`，Free，iad1，未啟用 Better Auth 或 Realtime。UI 明確顯示 successfully created 與 Available，並確認 `maxupport.space` connected to Database。環境變數使用自訂前綴 `MAXUPPORT_ARTICLES`，Production／Preview；未顯示或複製 UI 密鑰。這是不同於 Museum 的新資源，不是 branch 或 schema。下一步透過 Vercel env connector 安全取得新 owner URL，核對新端點，執行 schema 與快照匯入，再建立新受限角色。不要再使用過渡 runtime-env.json（其仍指向 Museum）；應另存 independent-owner-env.json 與 independent-runtime-env.json，修改腳本預設路徑後才執行。

使用者明確要求 Maxupport 與 Museum 為完全獨立專案，只參考相同技術，不共用資料庫或運算資源。

- 必須使用獨立 Neon 專案、資料庫及專用連線帳號，不是 Museum 的另一個 schema 或 branch。
- 圖片儲存、環境設定亦獨立；不得複製 Museum Blob token 或資料庫密鑰作為正式設定。
- 目前正式 Vercel 已設定的 ARTICLES_DATABASE_URL 指向過渡共用資料庫，必須撤除或替換；尚未部署文章來源切換，因此正式文章仍使用 Notion。
- 先前 maxupport_content 中的文章及封存測試僅為過渡副本。完成獨立環境搬移與校驗後，保留私人備份，再精確清理該 schema 與 maxupport_articles_runtime 角色，不得影響 Museum 正式資料。
- 舊 provision 腳本不可再用 Museum .env 執行，下一步需加上獨立專案識別與防誤用檢查。
- 已清空正式 Vercel ARTICLES_DATABASE_URL 中的過渡共用連線（變數仍保留空值，來源不切換），並讓 provision 腳本強制要求 MAXUPPORT_ARTICLES_OWNER_URL 與獨立專案確認旗標，避免再次以 Museum .env 誤執行。此防護尚不能替代實際 Neon project ID 比對。
- 接續排程已同步這項決策。若需手動登入 Neon 或驗證，由使用者操作；不自行購買付費資源。

## 使用者授權與範圍

- 參考 Max's Museum 的雲端儲存和文字編輯後台，將本網站原本由 Notion 提供的文章搬至獨立的文章儲存與私人後台。
- 保留原件、發佈狀態、圖片、標籤、日期及既有文章網址。不得把 Maxupport 文章加入 Museum 既有作品表，不改動 Museum 的資料。
- 保留 LIVE 及既有服務；公開主站不新增通往 LIVE 的連結。
- Word／Google Docs 定期文章上傳是下一階段，尚未開始。
- 不購買額度或付費資源，不回顯密鑰；真正需要使用者操作的 Google 授權仍須由使用者完成。

## 已完成且有實際證據

- 已在 `codex/migrate-notion-content` 工作；開始時 main 為 `654ff092423ce67ae55343127ca8c1bb6ce99680`。執行前仍須重新確認 Git 狀態，保留其他修改及 `outputs/`。
- Museum 的實際專案位於 `/Users/max.yuo1238/Documents/Vibe Coding/個人履歷（作品集）網站`，目前僅唯讀參考。其儲存使用 Neon PostgreSQL、Vercel Blob，文字編輯為私人管理頁的標題／摘要／內文欄位。
- 本網站已安裝 `pg`、`@vercel/blob`、`@types/pg`。安裝成功不代表資料庫或儲存已設定；npm audit 回報 25 項風險，尚未判斷哪些是原有或新引入，不應直接執行破壞性升級。
- `.local-archive/` 已加入忽略清單，Notion 來源設定存於該私人目錄，檔案權限為 600；不得加入 Git。
- `scripts/export-notion-articles.mjs` 語法檢查通過，並已真實執行唯讀匯出。資料庫查詢不限定 Published；支援分頁及具有子區塊的遞迴匯出，保留原始 JSON、雜湊及 manifest。
- 這次 Notion API 可存取的網站資料庫共有 **10 篇文章，全部為 Published，共 247 個 paragraph 區塊**。來源未修改、未刪除。這個數量不代表整個 Notion 工作區或垃圾桶內容。
- 完整成功快照為 `.local-archive/articles-migration-20261207/snapshot-2026-12-07T07-37-16.720Z/`。同目錄下較早的失敗嘗試可能只有空資料夾；應以存在完整 `manifest.json` 且校驗通過的快照為準。

## 尚未完成

### 2026-12-07 接續實作

- 2026-12-08 19:27：實際使用已授權受限帳號執行 `scripts/test-articles-runtime.mjs`，載入正式 store 原始碼轉譯後測試，新增時即使要求 published 仍強制私人草稿、公開查詢看不到草稿、修改內文可讀回、舊版本覆寫遭 ArticleConflict 拒絕。測試文章 `afe4ae19-7c63-4a63-b06a-79d278339a81` 已於 finally 封存，未公開。這是實際儲存層驗證，尚非 owner 瀏覽器端到端或正式部署；原始 10 篇文章未變更。

- 2026-12-08 使用者已透過具體選項明確同意「共用並建立受限帳號」。已實際建立 runtime 角色並讀回 10 篇文章，確認不能 CREATE schema、DELETE 文章、UPDATE 修訂歷史，也不能 SELECT 抽樣 Museum public 表。密鑰存於私人 runtime-env.json，未回顯。已透過安全工具傳遞設定正式 Vercel 的加密 ARTICLES_DATABASE_URL；尚未部署切換來源，圖片上傳與 owner 正常儲存仍待驗證。

- 2026-12-08 18:23：新增並實際執行完整私人備份校驗 `scripts/verify-article-archive.mjs`。原資料庫 JSON、10 篇文章、247 區塊、10 張封面全部雜湊／長度／ID 關聯吻合，10 個前台 slug 無正規化衝突；結果另存私人快照 verification.json。沒有連線或修改 Museum 帳號設定，仍等待先前具體同意。此校驗不是正式部署或 owner 儲存成功證據。

- 2026-12-08 15:17：完成含文章後台的本機正式建置；首次因沙箱無法下載既有 Google Fonts 失敗，允許字型網路後建置成功。啟動僅本機驗證伺服器，實測未登入 GET／PUT `/api/articles/admin` 均為 401、no-store，管理頁顯示登入提示與 noindex。這只驗證未登入拒絕與建置，不涵蓋 owner 正常儲存、資料庫帳號或正式部署；沒有重試被拒絕的帳號建立。

- 2026-12-08 14:11：未收到共用 Museum 資料庫及新增帳號的具體回覆，沒有重試被拒絕的操作。接續不受影響的輸入安全工作：抽出 `validation.ts`，拒絕危險／帶登入資料的網址、路徑穿越、超長內文及不合法版本；新增兩項行為測試通過，TypeScript 檢查通過。尚未部署，不能視為資料庫權限或真實儲存驗證。

- 2026-12-08 13:06：新增 `scripts/provision-articles-runtime.mjs`，準備建立只有文章表 SELECT／INSERT／UPDATE、歷史表 SELECT／INSERT 的 runtime 角色，密鑰只寫私人檔案。**實際執行遭自動核准審查拒絕，未執行建立帳號**。審查理由：雖已授權文章搬遷，但共用 Museum 資料庫及新增持久登入角色未明確授權。不得換工具或間接執行繞過；需向使用者說明共享資源與新增登入主體的影響，取得具體同意後才可重試。其他後台與驗證工作可繼續。正式站仍用 Notion。

- 2026-12-08 12:04：補上新增文章草稿流程。新文章以瀏覽器隨機 UUID 與預設網址建立，儲存時伺服器強制 draft，避免首次誤發布；資料與初始版本同交易寫入，重複 ID／網址回衝突。新草稿未存離開時保留警告，儲存後加入文章清單。TypeScript 與修改範圍 ESLint 均通過；仍待 runtime 連線／真實資料庫及瀏覽器驗證，尚未上線。

- 2026-12-08 11:08：新增私人 `/studio/articles` 與文章編輯元件，包含選文、標題／摘要／封面／標籤／狀態、Markdown 預覽、儲存提示與未儲存離開警告；選文前會確認放棄變更，儲存失敗保留內文。入口由 owner 驗證保護且禁止索引，沒有加入公開導覽。尚未部署或完成瀏覽器實測，建立新文章／圖片上傳仍待補齊。

- 2026-12-08：依使用者插入授權，先獨立完成工作台發布 PR #13，正式 main 已為 `3a38d4eb41335c3b90b60f69d66284ad2668dd9c`，Vercel `dpl_47Jsq5RQR6AZ8U6kucdhVDdSnVox` READY 且已綁定兩個正式網域。本搬移工作區仍保留原先未提交內容；後續整合 main 時注意工作台四個檔案已在線上，不要重複覆蓋。此次發布不含搬移內容。
- 已接續新增 `src/lib/articles/public.ts`，準備將資料庫文章轉為既有前台介面，沿用網址比對規則；刻意尚未接上公開路由，待圖片、runtime 帳號及後台驗證完成再切換。

- 2026-12-08 10:05 接續：額度工具確認可正常執行。已新增私人 `/api/articles/admin` GET／PUT，沿用 owner 驗證、no-store、同源寫入檢查、欄位與網址驗證、版本衝突 409，以及不回傳資料庫錯誤或密鑰的失敗訊息。尚未部署、尚未連線 runtime 專用帳號，仍需正常 owner／拒絕路徑的實際測試。正式站與公開文章讀取尚未變更。

- 21:24 接續：新增 `src/lib/articles/store.ts`，server-only 延遲初始化 pg pool，僅使用未設定的專用 `ARTICLES_DATABASE_URL`。公開查詢預設限 published，私人查詢須由後續 API 先驗 owner。儲存採版本比對與交易內建立修訂，衝突拒絕覆蓋。`npx tsc --noEmit` 與該檔 ESLint 均通過；尚未接上正式頁面或 API，也尚未做該儲存層的實際權限／交易整合測試。不可將這些靜態檢查視為端到端完成。

- 20:15 接續：已新增並實際執行 `scripts/import-article-snapshot.mjs`，將 **10 篇文章**匯入獨立雲端 schema，含原網址 slug、標題、摘要、247 段內文、標籤、來源狀態、建立日期、來源 JSON／雜湊及初始版本紀錄。交易內逐篇讀回來源雜湊與內文，結果 verified=10、inserted=10。先前 UUID 推導失敗交易已回滾，修正明確型別後成功。
- 匯入採 source_id 衝突略過，後續若已有編輯版本不覆寫正文。此批實際來源皆為無子區塊 paragraph；遇其他結構會停止，不靜默丟棄。封面尚未上傳及補入 cover_url，runtime 受限帳號、私人後台、正式來源切換仍待完成。正式站仍使用 Notion。

- 19:07 接續：額度工具確認仍允許一般執行。全量重新匯出在第 7 篇後因網路逾時中斷，該不完整快照不可用於搬移。
- 已修正媒體備份流程，直接逐篇唯讀更新圖片簽章網址，不再為圖片重抓全部內文。原完整快照的 `media/` 已成功封存 **10 張封面，共 4,258,088 bytes**，並逐檔讀回核對 SHA256 與檔案長度；原始文章 JSON 未改動。圖片目前只在私人備份，尚未上傳正式媒體儲存。

- 16:37 排程查詢確認 `ordinaryUsageAllowed=true`，未宣稱額度重置。新增 `scripts/archive-article-images.mjs`，核對原始快照雜湊後下載封面並記錄圖片 SHA256。盤點共有 10 張封面。
- 首次下載原快照封面收到 HTTP 403，尚未成功完成媒體備份；已發出重新執行唯讀匯出的請求，以取得新的圖片簽章網址。下次先確認最新快照是否有完整 manifest，再對該快照執行媒體備份；不要直接重複發起相同工作。原始快照仍保留。

- 已實際連線既有 Neon 並確認可建立獨立 schema。
- 已執行 `scripts/articles-schema.sql`，建立 `maxupport_content.articles` 與 `maxupport_content.article_revisions`；沒有修改 Museum 的 public 資料表。
- 這只是雲端資料結構；尚未匯入文章、設定受限 runtime 帳號、接上 Vercel 環境或完成編輯後台。正式站目前仍使用 Notion，不得宣稱已切換。

1. 讀回快照並逐檔驗證雜湊，盤點封面與內文媒體。圖片尚未下載或搬移，Notion 檔案網址可能到期。
2. 確認可用的免費儲存及隔離方式。Museum 連線設定僅能本機安全讀取；不可輸出或提交。不得任意修改 Museum 既有資料表。若共用既有資料庫，須使用獨立 schema 與受限 runtime 帳號，先比對既有資料基線。
3. 新增文章資料表、版本紀錄及可重複執行的匯入。完成逐篇資料與媒體讀回比對；不要覆蓋日後由編輯器修改的內容。
4. 建立私人文字後台，沿用現有 owner 身分驗證，支援草稿、發佈、摘要、封面、標籤、預覽與儲存衝突處理。保留既有登入安全性，不新增公開管理入口。
5. 切換公開文章讀取來源，保留原有網址與首頁返回連結修正。不得讓草稿公開；資料庫故障時應清楚處理，不能靜默退回 Notion 而掩蓋搬移失敗。
6. 完成實際資料讀回、未授權拒絕與 owner 正常讀寫、原有 10 個文章網址、LIVE 與主要服務導覽回歸測試，再完成部署與線上驗證。
7. 交付確實結果，明列未驗證項目；以上完成後停用本階段接續排程。定期文章上傳另依使用者後續指令處理。

## 接續排程

- 本聊天已建立並讀回確認啟用的每小時 heartbeat：`44be8e3e-f1ff-4904-940c-7c37acd2f6ea`，名稱「接續 Maxupport 文章搬移與後台建置」。
- 每次先查最新對話、Git 與本文件；有額度則繼續尚未完成的工作。可用時以帳號額度工具判斷；欄位缺失代表無法得知，不代表額度為零，也不得宣稱已偵測重置。
- 沒有建立 OS 層級的開機或網路恢復觸發器；目前提供的是 Codex 本機每小時排程，電腦、網路與應用程式需可運作。不能保證開機或重新連網當下立刻執行。
- 原 `maxupport-live` 排程現為一次性的兩個月後多人版評估提醒，必須保留。另一生活滿足度專案的 `maxupport` 排程目前 PAUSED，不屬於本任務，不應更改。

## 接續工作注意事項

本網站的 `AGENTS.md` 要求：修改 Next.js 程式碼前先讀 `node_modules/next/dist/docs/` 相關版本指南。不要根據舊版習慣實作。沒有任何文章搬移、後台或資料庫部署可在本檢查點宣稱完成。
