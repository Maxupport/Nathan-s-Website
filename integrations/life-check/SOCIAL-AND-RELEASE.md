# 生活整理上線與社群試驗

## 2026-12-03 目前狀態

功能分支 `feature/life-check`，PR #2，正式發布準備中。Google WebApp 已更新 v4（2026-12-03 06:25 台北），維持 HMAC、私人 Sheet、私人 PDF 與七天撤銷。使用者已明確核可內容庫 v1，全部內容列已標記「已核可」，`LIFE_CHECK_COPY_ACTIVE=true` 已執行成功。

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

不曾替使用者發布 Facebook 貼文。正式網域尚未發布本功能，Facebook實際抓圖與跨App貼上/手機系統分享仍需正式公開網址後實測。

取得明確核准後：設定 production 三個 server-only 連線值 → 內容庫核可與 COPY_ACTIVE → 合併已測試分支 → 等正式部署成功 → 用授權虛構資料實寄並核對權限 → 檢查 www.maxupport.space/life-check 與OG。若任一關失敗，保持分享停用，修復或回復正式部署，不宣稱上線完成。

## 本次服務流程補齊

- 正式示範報告改由同一份已核可內容庫讀取，避免公開示範與寄出 PDF 文案不同。
- 寄信失敗三次轉人工處理時，介面明確顯示需 Max 協助，避免誤稱持續排隊。
- 開始前與寄送後說明須使用收件信箱完成 Google 驗證；信件提供直接回覆協助。
- Email 與 PDF 加入公開測驗邀請入口，讓讀完報告的人可邀朋友，不公開私人報告。
- 社群分享及分享解鎖仍停用；原型保留於受保護預覽，不會在正式路由出現。
