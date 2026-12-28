# 共時日誌｜Synchronicity Journal — V1

React + Vite + Supabase 的手機／桌面瀏覽器版本。此版本包含 Google OAuth 登入入口、每日心情與生活紀錄、數位／實體塔羅抽牌與雲端儲存。

## Supabase 設定
1. 建立 Supabase 專案。
2. 在 SQL Editor 執行 `supabase/migrations/001_initial_schema.sql`。
3. 複製 Project URL 與 anon/public key，設定 Vercel 環境變數 `VITE_SUPABASE_URL`、`VITE_SUPABASE_ANON_KEY`。
4. Authentication → Providers → Google 啟用 Google，填入 OAuth Client ID/Secret。
5. Supabase URL Configuration 加入正式網站網址與 redirect URL；Google OAuth redirect URI 使用 Supabase 顯示的 callback URL。

## Vercel
Framework 選 Vite，Build Command `npm run build`，Output Directory `dist`。部署後將正式網域加入 Supabase Auth URL Configuration。

## 範圍
此為 V1 starter：牌組資料提供 78 張名稱與簡要關鍵字，牌面使用文字呈現。完整牌義、授權牌圖、週回顧、統計、匯出與占星功能尚未完成。正式上線前需補上帳號刪除流程與隱私頁。

## 安全
前端僅使用 anon/public key；絕不可將 Supabase service_role key 或 Google Client Secret 放入前端或 Git。資料表啟用 RLS，依 auth.uid() 隔離使用者資料。
