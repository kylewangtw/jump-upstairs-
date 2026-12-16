# 小朋友上樓梯

一鍵操作的爬樓梯小遊戲，純靜態網頁（無建置步驟），三個畫風：

| 版本 | 檔案 | 特色 |
|------|------|------|
| 復古版 | `retro.html` | 8-bit 像素、重力大、無二段跳 |
| 現代版 | `modern.html` | 柔和向量風、二段跳、擠壓伸展動畫 |
| 未來復古版 | `future.html` | Synthwave 霓虹、低重力、下落時按住可滑翔 |

## 玩法
- 小朋友自動往右跑，按空白鍵／↑／W／點螢幕跳躍。輕點跳一階，長按跳得更高。
- 左邊的崩塌線會持續逼近；球會從樓梯上滾下來，可以踩它得分。
- 3 顆愛心：被球撞、掉進縫隙、被崩塌線追上都會扣一顆。

## 手機 / PWA / 離線
- 可安裝成 App：Android Chrome 按入口頁的「安裝到主畫面」；iPhone 用 Safari「分享 → 加入主畫面」。
- 離線可玩：第一次連網打開後，所有檔案會存進 Service Worker 快取（`sw.js`），之後沒網路也能玩。改版時調高 `sw.js` 的 `VERSION`。
- 陀螺儀：遊戲畫面右側的 📱 按鈕。左傾減速、右傾加速（速度約 0.35× ～ 1.4×），每次開始遊戲或暫停後繼續時，以當下姿勢為中立。iOS 會跳出動作感應權限詢問。電腦用 ←/→（或 A/D）模擬。

## 計分
- 每新踏上一階 +10，一次跳過多階每多一階 +25。
- 貼近階梯邊緣起跳並成功登階：PERFECT +10。
- 1.15 秒內連續登階累積連擊，每 3 連擊倍率 +1（最高 ×5）。
- 踩球 +100、金幣 +20（乘以倍率）、每 25 階 +250 並換場景。

## 結構
```
index.html            版本選單
retro|modern|future.html
js/engine.js          共用引擎：物理、關卡生成、計分、音效、輸入
js/skin-*.js          各版本的參數、繪圖、音效、配樂
css/                  版面與各版本主題
sw.js, manifest.webmanifest, js/pwa.js, icons/   PWA
```
物理參數（重力、跳躍力、二段跳、滑翔）都在各 `skin-*.js` 的 `config`，關卡縫隙寬度會依該參數的跳躍距離自動計算，確保可以通過。

## 本機執行
```
python3 -m http.server 8000
```
然後開 http://localhost:8000 。

## 部署（GitHub Pages）
純靜態檔案，不需要建置。到 repo 的 **Settings → Pages**，Source 選 **Deploy from a branch**，
Branch 選 `main`、資料夾選 `/ (root)`，儲存後約一分鐘上線：

https://kylewangtw.github.io/jump-upstairs-/
