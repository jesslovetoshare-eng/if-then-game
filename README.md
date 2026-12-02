## v1 垂直切片（目前上線版本）

《如果，那時候》改成手寫劇情導演制：4 位有自己人生的角色、31 個事件、8 種結局。

- 程式：`src/v1/`（engine / cast / events / endings / ui）。舊版程式保留在 `src/engine`、`src/ui`，目前沒有被載入。
- 品牌名稱集中在 `src/v1/brand.ts`，改一個檔就能換。
- 隱藏維度：心動、信任、契合、消耗、投入。玩家只看得到文字線索。
- 延遲效果：吞下去的話會累積，三次以上會在之後爆發；沒說出口的告白會在幾個月後回來。
- 回溯與重玩：人生 = 種子 + 開局 + 選擇，所以可以回到任何岔路，也可以用同一個開頭再活一次。
- 存檔只存種子與選擇，存在瀏覽器 localStorage，不存任何個資。

驗證：
- `npm run sim:v1`：1,000 段人生 × 4 種玩法。
- `npm run build && npx vite preview --port 4173`，再 `npm run e2e`：用真實 Chrome 在手機與桌機尺寸各玩完整局。

部署（Cloudflare Workers）：推到 `main` 會自動建置（`npm run build`，再 `npx wrangler deploy`）。

# 如果，那時候｜PROJECT 001

> Jess Innovation Lab 的原創愛情人生模擬遊戲 MVP。
> 「如果當初遇見的是另一個人，如果那天說的是另一句話，我的人生會不會完全不同？」

一款以愛情、親密關係與人生選擇為核心的網頁遊戲。你從某個年紀出發，一路活到老：遇見不同的人、做出選擇、說出（或沒說出）某句話。每個角色都有自己的個性、價值觀、記憶與「解讀別人說話的方式」，會主動靠近、拒絕、改變心意、提分手或求婚。人生結束後，你會看到這一生的形狀、對方的版本、沒有選擇的那條路，然後忍不住想再活一次。

- 繁體中文、手機優先、純前端（不需登入、不需資料庫、不需付費 AI API）
- 進度只存在玩家自己的瀏覽器（localStorage）
- 可重現的世界代碼：同一組代碼 + 同一串選擇 = 同一段人生

## 快速開始

```bash
npm install
npm run dev          # 開發模式，開啟 http://localhost:5173
npm run build        # 建置到 dist/（可直接部署到 Cloudflare Pages）
npm run preview      # 本機預覽建置結果（http://localhost:4173）
```

需要 Node.js 18 以上（開發時使用 Node 22）。

## 測試

```bash
npm test             # 單元測試（重播一致性、回溯、數值範圍、事件與研究引用完整性）
npm run sim -- 1000  # 1,000 局自動模擬 → test-artifacts/sim_report.json、src/data/ending_frequency.json
npx tsx scripts/balanceReport.ts   # 由模擬結果產生 docs/BALANCE_REPORT.md
npm run export-events              # 匯出事件目錄 data/events_catalog.json
# 端到端遊玩（需要 Chrome；預設路徑 /usr/bin/google-chrome）
npm run build && npx vite preview --port 4173 &
npm run e2e                        # → test-artifacts/e2e/ 截圖與紀錄
```

## 目前內容（第一版）

| 項目 | 數量／狀態 |
|---|---|
| 事件模板 | 104 個（87 個可隨機觸發、17 個由角色決策或延遲效果觸發），10 個類別 |
| 結局原型 | 17 種 |
| 每局場景數 | 平均約 44 個（約 10–15 分鐘） |
| 關係數值 | 雙方各 10 項主觀感受 + 5 項共享狀態（共 25 項，大多隱藏） |
| 角色解讀濾鏡 | 8 種（同一句話，不同人聽見不同的意思） |
| 人生圖鑑 | 54 項（相遇、罕見時刻、關係經歷、隱藏人物、人生轉折、結局） |
| 重玩方式 | 保留自己換世界、帶著某人進入新人生、回到任一岔路、完全隨機、平行宇宙並排比較 |
| 研究來源 | 71 筆（research_sources.json，其中 15 筆在本次開發中上網核對） |

## 專案結構

```
src/
  engine/            遊戲引擎（與 UI 完全分離，可在 Node 中執行）
    rng.ts           可重現的隨機數（mulberry32）
    types.ts         所有型別
    character.ts     程序化角色生成、解讀濾鏡
    relationship.ts  多維度關係數值、反應系統、時間流逝
    game.ts          世界狀態、時間軸、事件挑選、角色自主行為、重播與回溯
    actions.ts       事件可用的狀態變更工具
    endings.ts       結局原型與人生摘要
    pov.ts           伴侶視角（對方的版本）
    counterfactual.ts 沒有選擇的那條路、你不知道的事
    collection.ts    人生圖鑑
  data/
    events/*.ts      事件資料庫（依類別分檔）
    pools.ts         姓名、職業、城市等素材池（原創組合）
    lines.ts         預設反應句庫
    ending_frequency.json  由模擬產生的遊戲內結局機率
  ui/                React 介面（首頁、設定、遊玩、結局、平行宇宙比較）
scripts/             模擬測試、端到端測試、報告與事件目錄匯出
tests/               單元測試
docs/                設計、研究、平衡、試玩、部署、擴充文件
research_sources.json
data/events_catalog.json
```

## 文件

- [GAME_DESIGN.md](GAME_DESIGN.md)：遊戲設計（核心循環、節奏、機制、結局、重玩）
- [CHARACTER_MODEL.md](CHARACTER_MODEL.md)：角色與關係模型
- [RESEARCH.md](RESEARCH.md)：研究知識庫與參考作品研究
- [docs/BALANCE_REPORT.md](docs/BALANCE_REPORT.md)：1,000 局平衡測試報告
- [docs/PLAYTEST.md](docs/PLAYTEST.md)：端到端遊玩測試紀錄
- [docs/DEPLOY_CLOUDFLARE.md](docs/DEPLOY_CLOUDFLARE.md)：Cloudflare Pages 部署說明
- [docs/ROADMAP.md](docs/ROADMAP.md)：後續擴充計畫
- [docs/SAMPLE_LIFE.md](docs/SAMPLE_LIFE.md)：一段自動遊玩的人生範例

## 原則

- 這是虛構的人生探索，不是心理測驗、真實未來預測、心理診斷或伴侶適配鑑定。所有數值都是遊戲參數。
- 結婚、生育、維持關係都不是唯一的好結局；單身、分手、離婚、重新開始都可能是好的人生。
- 忍受控制或暴力永遠不是「得到愛」的策略；相關情節有內容提醒、略過選項與求助資訊。
- 性別、收入、年齡、婚姻經歷不作為人格優劣或擇偶偏好的輸入。
- 本專案為獨立原創作品：不含任何任職公司的品牌、程式碼、題庫或資料；參考作品僅研究其公開的玩法，未複製其文字、美術或品牌。

## v0.2（開場重做）

- 首頁一鍵「開始」→ 隨機身份揭曉（名字、家庭、個性、愛情裡的你、心願、小秘密），可以「換一個人生」。
- 第一幕固定是 6 個開場瞬間之一（末班車、颱風夜、捧花、搬家、走錯包廂、最後一台計程車），選擇會立刻有後果，對方很快會回來找你。
- 每一幕都有程序化場景插圖、人物頭像與「兩年後」的時間轉場；前幾幕節奏加快。

## v0.3（身份抽籤＋鏡子）

- 身份抽籤：年紀（18–65）、性別、心動對象、城市、職業以拉霸方式抽出；每項可鎖定或自選，再抽時保留。
- 鏡子（核心）：遊戲把每個選擇歸類為「處境 × 反應」（例如：對方安靜下來時 × 先退一步）。
  - 遊戲中：同一模式第三次出現時，輕輕映照一句（每局最多兩次）。
  - 結局：用你自己的那幾個瞬間說出模式，標出你唯一一次打破它的時刻，並可「回到那一刻，換一句話」。
  - 跨局：記住前幾世的模式（只存模式代號與名字），告訴你「這是你第 N 次活成這樣」或「這一次，你沒有退」。
- 程式：`src/engine/mirror.ts`

## v0.4（故事線）

- 每個角色都有自己的故事：傷口、習慣、喜歡的東西、口頭禪、夢想（`src/engine/kit.ts`），隨關係慢慢揭露，人物頁會列出「你知道的事」。
- 故事線（`src/data/events/arc.ts`）：心動之後，連續 10 幕都和同一個人有關，節奏是幾天、幾週：第二則訊息 → 凌晨一點 → 你不知道的角落 → 沒說完的那件事 → 雨傘底下（岔路）→「沒關係」→ 熱炒店 → 星期天下午 → 考驗 → 一把鑰匙（岔路）。冷掉太多次，會走向「慢慢變少的訊息」，好好說再見。
- 故事線進行中，對方不會被系統隨機帶走；後面的幕會回扣你之前說過的話與對方的傷口。
- 文字分層：敘事、對白、內心獨白分開呈現；時間轉場細到「幾天後」「兩週後」。
- 模擬：每人平均出場幕數由 3.8 提高到約 5.2；交往過的人平均約 11 幕；只出現一幕就結束的交往由 153 段降到 32 段（300 局隨機遊玩）。
