# Cloudflare Pages 部署說明

> 本次開發**沒有**進行任何公開部署，也沒有建立任何付費服務。以下步驟由 Jess 自行決定是否執行。Cloudflare Pages 免費方案即可支援本專案（純靜態網站）。

## 方式 0：Cloudflare 新版「Workers」匯入流程（目前預設畫面）

儲存庫根目錄已附 `wrangler.jsonc`（靜態網站設定，指向 `dist`）。在匯入畫面填：
- Build command：`npm run build`
- Deploy command：`npx wrangler deploy`
直接按 Deploy 即可，不需要其他設定。

## 方式 A：連結 GitHub（舊版 Pages 流程）

1. 把專案推到你自己的 GitHub 私人儲存庫。
2. 登入 Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**，選擇該儲存庫。
3. 建置設定：
   - Framework preset：`Vite`（或 None）
   - Build command：`npm run build`
   - Build output directory：`dist`
   - 環境變數：`NODE_VERSION = 20`（或 22）
4. 按 **Save and Deploy**。之後每次推送到主分支都會自動部署；其他分支會產生預覽網址。

## 方式 B：命令列直接上傳

```bash
npm install
npm run build
npx wrangler login                 # 會開瀏覽器登入 Cloudflare
npx wrangler pages project create project001-ifthen --production-branch main
npx wrangler pages deploy dist --project-name project001-ifthen
```

## 已內建的設定

- `public/_headers`：基本安全標頭（nosniff、Referrer-Policy、Permissions-Policy）與 `/assets/*` 長效快取。
- 單頁應用沒有前端路由，不需要 `_redirects`。
- 建置產物約 300 KB（gzip 後約 116 KB JS + 3 KB CSS），無外部字體、無圖片、無追蹤程式。

## 部署前檢查清單

- [ ] `npm test` 通過
- [ ] `npm run sim -- 1000` 無當機、無數值超出範圍（並更新 `src/data/ending_frequency.json`）
- [ ] `npm run build` 成功
- [ ] 手機實機開啟、玩完一局、下載分享卡
- [ ] 若要使用自訂網域：Pages 專案 → Custom domains

## 隱私

遊戲沒有後端、不收集任何資料；存檔只在玩家瀏覽器的 localStorage。若未來加入分析工具或雲端存檔，需要另外撰寫隱私權政策並取得同意。
