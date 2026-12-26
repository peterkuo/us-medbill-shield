# us-medbill-shield 專案交接

## 目標與使用情境
- **產品名稱**：Hospital Bill 501(r) Shield（slug: `us-medbill-shield`）
- **版本狀態**：`v001 · Beta`
- **地區分類**：**(A) 類硬法規／硬格式地區限定**，地區代碼 `US`，公開清單標記 `data-region="US"`。
- **核心情境**：協助美國醫療帳單患者 100% 本機試算 **ACA §501(r)** 非營利醫院慈善減免（對照 2026 & 2025 HHS 聯邦貧窮線 FPL 級距與 120/240 天法定期限），並一鍵生成正式 **CPT 明細帳單／§501(r) 減免／No Surprises Act 異議信**（支援複製、下載 `.txt`、純信件列印、無個資分享與單檔離線使用）。

## 使用者已確認的偏好、專案例外及原因
- **方案 B 自動化批次產線**：使用者已全權授權自主完成建案、實作、自動化驗收、`v001 · Beta` 標記、本機 commit、GitHub 建倉推送與 `--publish --queue` 投遞。
- **介面語系例外（Beta）**：介面僅提供 `en`（US English），免硬翻 18 語 UI；`tools/directory-names.json` 仍完整提供 18 語系簡短名稱並標記美國適用地區。
- **美學與隱私**：依 `TASTE.md` 採無印良品式極簡低彩度配色、等寬數字防抖動、Zero CDN Drift、零上傳本機保存、Clear 附帶 Undo（R099）、Top Layer Toast `popover="manual"`（R098）。

## 檔案分工、資料保存、版本與快取機制
- `shield-core.js`：純邏輯模組（2026 & 2025 HHS FPL 常數表、§501(r) 120/240 天計算、No Surprises Act $400 GFE 判斷、3 類正式信件模板）。
- `app.js`：UI 狀態綁定、`localStorage`（key: `us-medbill-shield.state.v1`，`try/catch` 包裝與損毀降級）、Clear Undo、複製/下載/列印/分享。
- `index.html` / `style.css` / `locales.js` / `version.js` / `site.js` / `download.js` / `versions.js` / `sw.js`：遵循 `webapp-kit` 離線單檔與雙軌快取隔離規範。
- `tools/offline.mjs` 產出獨立單檔 `offline.html`（移除 SW 與歷史版本請求，保留授權全文與白名單回饋/目錄連結）。

## 公開清單投遞資訊
- Slug：`us-medbill-shield`
- 正式網址：`https://peterkuo.github.io/us-medbill-shield/`
- 分類標籤：`(A) 類硬地區限定`、`data-region="US"`、`Beta`
- 目錄 18 語系名稱：`tools/directory-names.json`

## 本機預覽、測試、建置及發布指令
- 產生圖示：`node tools/icons.mjs`
- 預覽建置：`node tools/prepare-preview.mjs`
- 單元與規格驗收：`node --test tools/verify.mjs`
- 靜態掃描（於 `../webapp-kit`）：`node tools/stability-lint.mjs us-medbill-shield`
- 煙霧測試（於 `../webapp-kit`）：`node tools/stability-smoke.mjs us-medbill-shield`
- 投遞佇列發布（於 `../webapp-kit`）：`node tools/publish-app.mjs us-medbill-shield --publish --queue`

## GitHub 儲存庫、分支、Pages 來源、正式網址
- GitHub Repo：`peterkuo/us-medbill-shield`（public，預設分支 `main`）
- Pages 來源：`main` / `/`
- 正式網址：`https://peterkuo.github.io/us-medbill-shield/`

## 已測項目與結果、實機待測項目
- **單元與規格靜態驗收**（`node --test tools/verify.mjs`）：19/19 PASS（含 `shield-core.js` 2026/2025 FPL 常數、120/240 天計算、No Surprises Act `$400` GFE PPDR 驗證、離線單檔一致性、SW 預快取、GoatCounter 隔離、`tools/directory-names.json` 18 語系驗證）。
- **跨專案靜態掃描**（`node tools/stability-lint.mjs us-medbill-shield --strict`）：PASS（0 errors, 0 warnings）。
- **無頭瀏覽器混沌煙霧測試**（`node tools/stability-smoke.mjs us-medbill-shield`）：5/5 gates PASS（clean-load、corrupt-storage、desktop/mobile/landscape 零水平溢位、offline-mode、rapid-clicks）。
- **雙視窗 Hit-Test 與 E2E 互動檢查**（Edge Headless CDP）：`1280×800` 桌面與 `390×844` 手機全部 32 個控件 Hit-Test 通過、零裁切、手機按鈕 ≥44px；`Load Sample`（168% FPL）→ `NSA GFE` → `Clear` + `Undo` → `Help (?)` → `file://offline.html` 實測全數通過。
- **實機待測項目**：iOS Safari / Android Chrome 主畫面安裝、實體印表機列印排版。

## 已知限制與下一步
- 本工具為參考試算與信件草稿工具，非正式法律／醫療帳務／稅務意見；各州州法（如 CA/NY/WA/IL 更寬鬆之 FPL 門檻）與各醫院 FAP 細則仍以醫院實際政策為準。
- 轉正（移除 `Beta`）前需補齊 5 角色黑盒假人驗貨（Persona QA）並依後續決策評估是否擴充 18 語 UI。
