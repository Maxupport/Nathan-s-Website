# 人生滿足度測驗上線與社群試驗

名稱更新：使用者於2026-12-03指定全稱「現在的生活是你想要的嗎？」人生滿足度測驗，導覽及測驗分頁標題為「人生滿足度測驗」。首頁入口、測驗介紹、SEO/OG/Twitter、分享卡、Email與新PDF同步更新；內容庫與私人彙整的檔案ID、題目、計分、權限、保存期限及社群開關均沿用既有設定。

## 2026-12-04 兩項預覽與完整六項 PDF

- 使用者核可完成頁只顯示自己選的兩個重要面向，其他四項僅列名稱；同頁留下稱呼、Email與同意後索取完整 PDF。寄送後保留兩項結果，表單改為寄送狀態。
- API 回傳前在伺服器投影兩項白名單欄位，不回傳整體等級、低分排序及其他四項解析。題目面向標籤與報告行動文字分開，通用報告行動不打包到瀏覽器。
- 送出 Email 時仍以十八題完整作答重新產生六項報告，沿用既有私人 PDF、七天共用與收件人驗證，不變更 Apps Script 或授權。
- 24項測試通過，涵蓋15種重要面向組合、選擇與低分排序不同、缺答、其他四項不外洩、完整PDF六個article與兩個重要標記；正式建置通過。
- 本機真實API確認僅回 family/self 與內容庫版本，React元件渲染為兩個結果article與四項名稱。此環境目前沒有可用互動瀏覽器，未把元件渲染當作手機／桌面實機視覺測試。
- 虛構完整報告已實寄至先前授權的測試信箱，Gmail SENT `1a2400858bd69c11`；PDF `1M5jHpnNd1epHvhgK9q8yMlFX_vDrhC19` 已下載核對五頁、全部六個面向、恰好兩個重要標記。權限僅 Max owner 與測試收件人 reader，未公開。

## 2026-12-03 目前狀態

PR #2 與等待逾時修正 PR #3 已合併。正式功能提交 `cdc1e903316e501f05f7900e4f2747d7a58b3f7e`，Vercel production `dpl_DgWbp6BTFcQ2LjKZgedQQFAjoBeY` 已 READY。正式入口 https://www.maxupport.space/life-check 。Google WebApp 已更新 v4（2026-12-03 06:25 台北），維持 HMAC、私人 Sheet、私人 PDF 與七天撤銷。使用者已明確核可內容庫 v1，全部內容列已標記「已核可」，`LIFE_CHECK_COPY_ACTIVE=true` 已執行成功。

預覽：https://maxupportspace-git-feature-life-check-maxupports-projects.vercel.app/life-check

社群試用：https://maxupportspace-git-feature-life-check-maxupports-projects.vercel.app/life-check/share-lab

私人新版 PDF 試讀：https://drive.google.com/file/d/1TFfI_eA0PqhVeJbsuVx7it5sBhxsj62t/view

## 正式授權與設定

2026-12-03 使用者明確同意 production 金鑰設定與部署，並核可啟用內容庫 v1。先前兩項審查阻擋已依明確授權解決：Vercel production 已存入 server-only GAS URL、SECRET、ORIGIN；內容庫核可與 Apps Script 啟用均完成。沒有新增 Google OAuth 權限，既有 Drive 與 Sheet 授權足夠。

啟用檢查顯示寄信剩餘額度97封，最近維運執行為 2026-12-03 06:21 台北。額度會變動，低額度時保留佇列並通知 Max。

## 回覆內容與正式開關

內容庫：`1dx-BesvQKWSD0CzBHMvqJ0ESZxiZur9jDmQe2oSTPbQ`，仍僅 Max owner，v1 已核可並啟用。

- `Library.gs` 驗證 54 組面向、72 則選項、9 組整體、24 則補充及9則共用段落的數量、ID、必要欄、版本與核可狀態。
- 草稿預覽使用獨立快取與獨立私人備份，不能成為正式備份。每5分鐘更新一次。正式編輯後可由 owner 執行 `refreshLifeCheckCopy` 立即更新完整核可版本。
- `LIFE_CHECK_COPY_ACTIVE` 是 Apps Script property，缺省為停用。啟用仍要求所有內容列狀態為「已核可」。不可只靠切開關略過核可。
- Vercel `LIFE_CHECK_COPY_PREVIEW=true` 僅 feature/life-check preview，正式環境程式另外禁止草稿 sample。
- 私人報告會保留產生當時的內容快照及版本，之後改 Sheet 不會改寫已發出的 PDF。

## 社群擴散體驗

完成測驗、取得報告後，自願選一句生活宣言，分享到 Facebook、用系統分享、複製邀請網址或下載1200×630圖片。七種宣言為一般邀請與六生活面向。分享連結導向對應公開邀請頁，再邀請朋友做18題測驗。

公開卡片僅含使用者主動選的宣言，不含姓名、Email、個人等級、原始答案、報告憑證或 Drive PDF URL。私人 PDF 不改公開。

每個邀請頁有獨立標題、說明、OG圖片與開始測驗入口；UTM只標示 community/share/life_check，不含個人追蹤碼。尚未安裝第三方分析工具，也不把開啟對話框算成成功發布。

## 分享換完整報告的可行性

Meta 2025-02-03 生效的 App Development Guidelines 允許不造成平台負面影響的分享激勵。較舊的 policy 3.2 範例頁仍有相反文字，應以更新文件為主要依據，不宣稱一律禁止。

- 新指引：https://developers.facebook.com/docs/development/terms-and-policies/app-dev-guidelines/
- Share Dialog：https://developers.facebook.com/documentation/sharing/reference/share-dialog

目前免登入、無 Facebook App 的 sharer 流程，無法可靠驗證貼文真的發布；新版官方 Share Dialog 回應也要求使用者登入該 Facebook App。關閉視窗、複製連結、呼叫系統分享成功，都不可直接當成 Facebook 發布證據。

試用頁包含「模擬選擇分享 → 自行確認 → 展開完整虛構報告」流程，明確標示未驗證、無須真的發文。這是 UI 原型，資料本來已在客戶端，**不構成安全的內容存取限制**。正式版若要採自行確認，需接受可略過的限制，另實作後端狀態；若要精確驗證，需另評估 Facebook App、登入、審查與可取得的權限，不能承諾一定可行。

建議先測自願分享：保留 Email 取得完整私人報告，不要求公開生活困擾或強迫邀請。之後再比較社群入口訪客、完成測驗及索取報告的數量；這些不等於實際發文次數。

## 正式啟用與回復

- 正式 `LIFE_CHECK_SHARE_ENABLED=false`，完成頁不會出現社群模組。
- `LIFE_CHECK_SHARE_LAB=true` 僅功能分支預覽；正式環境即使誤設為 true，試用路由仍回404。
- 使用者選擇啟用自願分享後，才把正式 SHARE_ENABLED 改 true 並重新部署。
- 關閉相同 flag 即隱藏分享入口；不影響 Email/PDF。分享後解鎖原型不能靠此 flag 變成正式機制。

## 已驗證與待驗證

19項測試及正式建置通過。實際 Google Sheet 低、中、高分各取到不同回覆。新版5頁虛構 PDF 已下載逐頁檢查，中文、分頁、行動建議與預約連結可讀，Drive仍只限擁有者。

預覽已驗證宣言切換、分享 URL 不含個資、複製成功提示、獨立邀請頁與OG標籤、網站示範報告從私人Sheet取文。分享解鎖原型已線上實測鎖定、模擬選擇、自行確認、六面向展開與重設回鎖。自動瀏覽器的剪貼簿讀回未反映網站 Clipboard API，未據此宣稱跨App貼上已驗證；頁面保留可手動選取複製的連結欄。

不曾替使用者發布 Facebook 貼文。正式網域已發布；七種邀請頁與1200×630圖片均公開回200，並以 facebookexternalhit User-Agent 驗證 OG HTML 可讀。Facebook實際貼文預覽、跨App貼上及實機系統分享尚未驗證。

正式連線值、核可內容庫、COPY_ACTIVE、PR合併、production READY、虛構資料實寄及正式邀請頁檢查均已完成。社群分享模組與分享解鎖仍停用。

## 本次服務流程補齊

- 正式示範報告改由同一份已核可內容庫讀取，避免公開示範與寄出 PDF 文案不同。
- 寄信失敗三次轉人工處理時，介面明確顯示需 Max 協助，避免誤稱持續排隊。
- 開始前與寄送後說明須使用收件信箱完成 Google 驗證；信件提供直接回覆協助。
- Email 與 PDF 加入公開測驗邀請入口，讓讀完報告的人可邀朋友，不公開私人報告。
- 社群分享及分享解鎖仍停用；原型保留於受保護預覽，不會在正式路由出現。

## 正式流程實測（2026-12-03 06:30–06:36 台北）

- 原站首頁導覽及生活整理區塊可進入測驗。18題正式站分段在1024×600、375×667、1366×768量測均不需捲動；先前全18題×三尺寸54筆也通過。
- 混合作答結果 B、職涯 C；全高作答 A+。正式內容庫版本均為 `2026-12-03.copy.v1`，摘要與六面向文字依答案不同。
- 使用者已授權的測試信箱收到兩筆虛構資料的 Gmail SENT 記錄，結果 Sheet 各僅一筆。這只確認寄件與權限，未以收件人身分確認收件匣或Google驗證。
- 混合結果五頁PDF：`1-XLzSr2_YBJUFlU0yxeioDXLRcOMIN9Z`，檔名含虛構稱呼與寄出時間，逐頁檢查未截斷；預約、公開測驗邀請及聯絡連結均存在。高分PDF：`14R-shS6Tc085imXtxXY4OoGaNiq_I5wC`。兩份皆只有 Max owner 與指定收件人 reader，沒有 anyone/domain。
- 首次五頁PDF已寄出但網站25秒先逾時。PR #3 將提交等待改90秒、函式上限120秒並改中文提示。原頁重試讀回已寄送，未產生第二筆或重寄；新的完整填答於約23秒內觀察到寄送完成畫面。
- 公開示範報告讀到已核可內容庫；缺少報告憑證回404、正式 share-lab 回404、無效索取資料回400、外站Origin回403。
- 本次正式部署的 error/fatal runtime logs 查詢沒有記錄；這不是持續監控或對未來的保證。

## 尚需決定或人工確認

1. **日曆時長不一致**：實際日曆「MaXupport 線上免費諮詢」顯示45分鐘，網站、Email與PDF為30分鐘。已詢問使用者另建測驗專用30分鐘、將既有日曆改30分鐘，或全部統一45分鐘。未擅自更改全站既有日曆。日曆有可約時段，未建立真實預約。
2. **收件端**：由使用者在測試信箱開啟報告，確認實際收件及指定帳號Google驗證。
3. **社群**：自願分享與分享解鎖尚未核可啟用；真正FB發文尚未驗證。公開測驗連結仍可手動轉貼。沒有啟用轉換追蹤，不能推算分享成效。
4. **刪除請求**：沒有建立自動宣稱已刪除的回覆。若提出要求，須在實際處理後確認；現有協助信箱可接收來信，真實刪除流程尚未自動化。
5. 七天到期以每五分鐘觸發器的下一次成功執行撤銷；平台失敗會延後，已下載的副本無法撤回。維運異常及寄信額度不足會通知 Max。
