# BK-01 基線鎖定報告（四幕教學與開場）

本目錄保存 **BK-01**（Issue #2）以現行未修改 `index.html` 產出的原創、可重現基線證據。

## 執行環境摘要

- Git commit：`fca16f2acb8100499cc2109358021f67dbd8a2f8`
- `index.html` SHA-256：`20b601bd2107a33dd9b2de900d412dfb1e8f604a66c0a39faa3511afbb32b555`
- Node.js：`v24.22.1`
- Playwright：`1.52.0`
- Chrome：`Google Chrome 159.0.8154.58`（SwiftShader ANGLE 軟體 WebGL）
- 是否為實體裝置：`false`（`pending_physical_device`：iPhone Safari、iPad Safari、Android Chrome 均待驗）
- 外部網路依賴：零（Three.js r160 經 Playwright route 攔截改由本機 `vendor/three-0.160.0/three.min.js` 提供）

## 驗證結果總覽

| 項目 | 結果 | 證據檔案 |
| --- | --- | --- |
| 40 張詞卡 DOM 清冊 | 40 張（每幕 10 張） | `inventory-40-cards.json` |
| 史實覆寫標記 | 恰好 2 處：`act2-temple`, `act4-tram-track` | `inventory-40-cards.json` |
| 24 分路線重跑（r1 vs r2） | ID=true, 分數=true, DOM欄位=true, 靜態地標一致（動態差異：act1-sailboat, act3-sedan-chair） | `routes-compare.json` |
| 40 分路線重跑（r1 vs r2） | ID=true, 分數=true, DOM欄位=true, 靜態地標一致（動態差異：act1-sailboat, act3-sedan-chair） | `routes-compare.json` |
| 12 視窗 × 5 開場截圖矩陣 | 共 60 張 PNG（含 `act2-night` 12/12 通過 `night>=0.99` 與 `act2-day`） | `matrix-summary.json`, `matrix/` |
| A4 Act 1 正常開場（390×844） | `fullFrameRatio=0.137875`, `center40Ratio=0.272607`, `passA4=false` | `a4-occlusion.json`, `act1-tree-normal*.png` |
| A4 過近樹冠反例（390×844） | `fullFrameRatio=0.746758`, `center40Ratio=0.989436`, `passA4=false`（已成功捕獲） | `act1-tree-near-counterexample*.png` |
| Act 2 正常夜景香火袋 | `pass=true`, `pouchInViewport=true`, `softwareFallback=false` | `act2-night-normal.png` |

## 兩處史實覆寫

- `act2-temple`（廟宇）：
  - 原始 `DATA.cards[].note`：FACT: Lungshan Temple was built in 1738, funded by local residents.
  - 實際畫面 DOM `note_body`：Work began in 1738. The main hall was completed in 1740. 龍山寺於 1738 年動工，1740 年正殿落成。
- `act4-tram-track`（電車軌道）：
  - 原始 `DATA.cards[].note`：Trams soon connected Ximending to the whole city.
  - 實際畫面 DOM `note_body`：Imagined scene. Taipei’s 1928 tram proposal was never built. 此處軌道為情境想像，臺北 1928 年市電計畫並未實現。

## 已知偏差與待驗項目

| 項目 | 實測／狀況 | 說明 |
| --- | --- | --- |
| A4 樹遮蔽（Act 1 開場 390×844） | fullFrameRatio=0.137875 (門檻 ≤ 0.30)，center40Ratio=0.272607 (門檻 ≤ 0.10) | 現行未修改 `index.html` 的真實量測值；未放寬門檻 |
| 史實覆寫差異 | `act2-temple` 與 `act4-tram-track` 畫面文案覆寫原始 `DATA.cards[].note` | 既有 `corrections` 對照表行為，後續需納入單一資料源 |
| 動態地標微差（雙路線 r1 vs r2） | 24 分路線 僅動態物件（`act1-sailboat`、`act3-sedan-chair`）隨動畫時間軸微移，其餘靜態地標完全一致；40 分路線 僅動態物件（`act1-sailboat`、`act3-sedan-chair`）隨動畫時間軸微移，其餘靜態地標完全一致 | 帆船隨波浪起伏、轎子沿街移動，屬 `index.html` 預期動畫行為 |
| 實機與網路條件 | 所有 FPS、幀時間與截圖均來自無頭 Chrome + SwiftShader 軟體 WebGL | `is_physical_device: false`，iPhone/iPad Safari 與 Android Chrome 均列待驗 |

## 40 項詞卡清冊

| Act | ID | English (pos) | 日本語 | 繁體中文 | 史實覆寫 |
| --- | --- | --- | --- | --- | --- |
| 1 | `act1-sailboat` | sailboat (n.) | 帆船（はんせん） | 帆船 | 同原文 |
| 1 | `act1-ferry` | ferry pier (n.) | 渡し場（わたしば） | 渡口 | 同原文 |
| 1 | `act1-banyan` | banyan tree (n.) | ガジュマル | 榕樹 | 同原文 |
| 1 | `act1-thatched-hut` | thatched hut (n.) | 茅葺き小屋（かやぶきごや） | 茅草屋 | 同原文 |
| 1 | `act1-straw-shed` | straw shed (n.) | 藁小屋（わらごや） | 草寮 | 同原文 |
| 1 | `act1-fishing-net` | fishing net (n.) | 漁網（ぎょもう） | 漁網 | 同原文 |
| 1 | `act1-clay-pot` | clay pot (n.) | 土器（どき） | 陶罐 | 同原文 |
| 1 | `act1-canoe` | canoe (n.) | カヌー | 獨木舟 | 同原文 |
| 1 | `act1-reeds` | reeds (n.) | 葦（あし） | 蘆葦 | 同原文 |
| 1 | `act1-carrying-pole` | carrying pole (n.) | 天秤棒（てんびんぼう） | 扁擔 | 同原文 |
| 2 | `act2-incense-pouch` | incense pouch (n.) | 香り袋（かおりぶくろ） | 香火袋 | 同原文 |
| 2 | `act2-temple` | temple (n.) | お寺（おてら） | 廟宇 | **覆寫** |
| 2 | `act2-stone-lion` | stone lion (n.) | 石獅子（いしじし） | 石獅 | 同原文 |
| 2 | `act2-dragon-pillar` | dragon pillar (n.) | 龍柱（りゅうばしら） | 龍柱 | 同原文 |
| 2 | `act2-incense-burner` | incense burner (n.) | 香炉（こうろ） | 香爐 | 同原文 |
| 2 | `act2-fortune-sticks` | fortune sticks (n.) | おみくじ | 籤 | 同原文 |
| 2 | `act2-lantern` | lantern (n.) | 提灯（ちょうちん） | 燈籠 | 同原文 |
| 2 | `act2-herb-stall` | herb stall (n.) | 薬草店（やくそうてん） | 青草攤 | 同原文 |
| 2 | `act2-stage` | temple stage (n.) | 野外舞台（やがいぶたい） | 戲台 | 同原文 |
| 2 | `act2-altar-table` | offering table (n.) | 供物台（くもつだい） | 供桌 | 同原文 |
| 3 | `act3-arcade` | arcade (n.) | アーケード | 騎樓 | 同原文 |
| 3 | `act3-red-brick` | red brick (n.) | 赤レンガ（あかレンガ） | 紅磚 | 同原文 |
| 3 | `act3-shophouse` | shophouse (n.) | 店舗兼住宅（てんぽけんじゅうたく） | 街屋 | 同原文 |
| 3 | `act3-tea-shop` | tea shop (n.) | 茶屋（ちゃや） | 茶行 | 同原文 |
| 3 | `act3-rice-sack` | rice sack (n.) | 米袋（こめぶくろ） | 米袋 | 同原文 |
| 3 | `act3-abacus` | abacus (n.) | そろばん | 算盤 | 同原文 |
| 3 | `act3-sedan-chair` | sedan chair (n.) | 駕籠（かご） | 轎子 | 同原文 |
| 3 | `act3-oil-lamp` | oil lamp (n.) | 油灯（ゆとう） | 油燈 | 同原文 |
| 3 | `act3-well` | well (n.) | 井戸（いど） | 水井 | 同原文 |
| 3 | `act3-signboard` | signboard (n.) | 看板（かんばん） | 招牌 | 同原文 |
| 4 | `act4-red-house` | octagonal tower (n.) | 八角塔（はっかくとう） | 八角樓 | 同原文 |
| 4 | `act4-market` | market (n.) | 市場（いちば） | 市場 | 同原文 |
| 4 | `act4-rickshaw` | rickshaw (n.) | 人力車（じんりきしゃ） | 人力車 | 同原文 |
| 4 | `act4-bicycle` | bicycle (n.) | 自転車（じてんしゃ） | 腳踏車 | 同原文 |
| 4 | `act4-cafe` | café (n.) | 喫茶店（きっさてん） | 喫茶店 | 同原文 |
| 4 | `act4-street-lamp` | electric street lamp (n.) | 電灯（でんとう） | 電燈 | 同原文 |
| 4 | `act4-postbox` | postbox (n.) | 郵便ポスト（ゆうびんポスト） | 郵筒 | 同原文 |
| 4 | `act4-stall` | market stall (n.) | 屋台（やたい） | 攤位 | 同原文 |
| 4 | `act4-advertising-tower` | advertising tower (n.) | 広告塔（こうこくとう） | 廣告塔 | 同原文 |
| 4 | `act4-tram-track` | tram track (n.) | 路面電車の線路（ろめんでんしゃのせんろ） | 電車軌道 | **覆寫** |

## 重跑方式

```bash
# 快速確定性檢查（輸出到暫存目錄，不更動 git 工作區）
node tests/bk01/verify-bk01.mjs --check

# 完整重產本目錄基線製品
node tests/bk01/verify-bk01.mjs
```
