# us-medbill-shield 專案規則

此為獨立的 GitHub Pages Web App。先讀全域指示指定的共用庫，或相鄰的 ../webapp-kit/AGENTS.md 及其共用章節。無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案的具體例外優先。用繁體中文溝通。

## 本專案定位與地區分類（(A) 類硬地區限定）

- **地區代碼（ISO 3166-1 alpha-2）**：`US`
- **分類依據**：**(A) 類硬法規／硬格式地區限定**（`data-region="US"`），綁定美國聯邦與醫療帳務制度：
  - **HHS Federal Poverty Guidelines（2026 & 2025）**：48 Contiguous States & D.C.、Alaska、Hawaii。
  - **IRC § 501(r) / 26 CFR § 1.501(r)**：非營利醫院 Financial Assistance Policy（FAP）、Amounts Generally Billed（AGB）、120 天 ECA 催收禁令與 240 天申請窗口。
  - **Federal No Surprises Act（45 CFR § 149）**：Out-of-Network Balance Billing 與 Uninsured/Self-Pay Good Faith Estimate ≥ $400 PPDR 門檻。
- **介面語系例外（Beta 期）**：`v001 · Beta` 僅提供目標地區美式英文（`en`）操作介面，免硬翻 18 語 UI；公開清單 `tools/directory-names.json` 已填齊 18 語系簡短名稱並註明美國適用地區，供 `webApps` 直接收錄並標記 `data-region="US"`。日後若拍板轉正並擴充多語，再依 `languages.md` 補齊。

## 開發與驗證指令

- 更新版號與建置單檔離線版：`node tools/prepare-preview.mjs`
- 單元與規格靜態驗收：`node --test tools/verify.mjs`
- 本機預覽：`node tools/preview.mjs`
- 發布：`node tools/publish.mjs`（或從 `../webapp-kit` 執行 `node tools/publish-app.mjs us-medbill-shield --publish --queue`）
