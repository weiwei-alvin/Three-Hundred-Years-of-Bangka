# BK-05 獨立審查報告｜同站載入渡口樣本並在故障時繼續探索

- **工單**：BK-05 [#6](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/6)（父規格 [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)，前置 BK-02 [#3](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/3)）
- **角色**：Claude，獨立審查者。主責 GPT-6.3 Astra。
- **裁決**：BK-05 程式本身在模擬環境**有條件通過**，沒有 P0、P1 程式缺陷。**整包暫不放行**，原因是包 A 缺少 BK-04 implementation manifest（F-01，外部阻斷）、真機 E2/E4/E5 待驗。
- **補正負責人**：GPT-6.3 Astra 負責 F-02、F-03、F-04、F-05（都不阻斷）。F-01 由包 A 主責補交 BK-04 證據（AI-ASSIGNMENTS 記載 BK-04 主責為 Claude，包 A 執行者 agy／bk04-worker，以使用者最新指派為準）。
- **複驗負責人**：Claude
- **下一個動作**：包 A 主責補交 BK-04 manifest，主責 Astra 依需要補 F-02 至 F-05，再由 Claude 複驗。是否推送本審查分支由戴良維核准。

## 1. 受審版本與基準

| 項目 | 值 |
|---|---|
| 受審分支 | `bundle-b-astra` |
| 受審完整 SHA | `3261003a96019093212b5b2bd57d451eb2e7df29` |
| 基準 | `bundle-a-agy` @ `4f80ed6d03e0a4fdd5644cccac03071e43b45771` |
| BK-05 實作提交 | `3e80eea`（實作）、`f86a7e1`（證據）。主責證據 source 為 `971933c60342ce31df920d836093f3ffd20ba4ca`，與受審 HEAD 之間只差紀錄檔，驗證器接受 |
| 審查分支 | `review/bk-05-claude`，從受審 SHA 建立 |
| 遠端 SHA | 使用者已核對 `bundle-b-astra` 遠端 SHA 一致，本機 HEAD 開工時為 `3261003…` |

## 2. 環境與工具版本

- Linux x86_64，Node v24.22.1，npm ci 新增 30 套件
- git 2.43.0，Playwright 1.52.0（`node_modules/.bin`），gltf-validator 2.0.0-dev.3.10
- 瀏覽器：Google Chrome 159.0.8154.58，參數 `--enable-unsafe-swiftshader --use-angle=swiftshader`，屬 SwiftShader 軟體模擬，**不是真機**
- `bash scripts/verify-environment.sh BK-05`：PATH 不含 `node_modules/.bin` 時判定 `BLOCKED playwright`，exit 1（raw/verify-environment.txt）。把 `node_modules/.bin` 加入 PATH 後 exit 0（raw/verify-environment-localbin.txt）

## 3. 執行指令與結果

全部從庫根執行。原始輸出在 `docs/bangka-3d/evidence/BK-05/review/raw/`，其中本機路徑已改寫為 `<repo>`、`$CHROME_PATH`。

| # | 指令 | 結果 | 原始輸出 |
|---|---|---|---|
| 1 | `bash scripts/verify-environment.sh BK-05` | PATH 含 `.bin` 時通過，預設 PATH 下 BLOCKED playwright | raw/verify-environment*.txt |
| 2 | `npm ci` | 通過 | raw/npm-ci.txt |
| 3 | `node tests/bundle-b/validate.mjs assets/ferry.glb assets/pier/high.glb assets/pier/low.glb` | 通過。三檔皆 0 錯 0 警，分別為 12、9024、4860 面 | raw/validate.txt、gltf-validator.json |
| 4 | `node tests/bundle-b/delivery.mjs` | 預設路徑 `/usr/bin/chromium` 不存在，exit 1（F-03）。設定 `CHROME_PATH` 後通過，exit 0，耗時 91 秒 | raw/delivery-default-path-FAIL.txt、raw/delivery.txt |
| 5 | `node scripts/build-bk04.mjs --check` | 通過。763089 B，htmlSha256 `6b0eb4ed…`，dataMatchesIndex=true | raw/build-bk04-check.txt |
| 6 | `node scripts/verify-tool-evidence.mjs f86a7e1 'BK-05 BK-06'` | 通過：`verified BK-05, BK-06` | raw/verify-tool-evidence-f86a7e1.txt |
| 7 | `node scripts/verify-tool-evidence.mjs 4f80ed6d… 'BK-05 BK-06'`（另加 BK-04 標籤；另以 `c4d770d` 為基準） | **失敗**。以包 A 為基準時缺 `docs/bangka-3d/evidence/BK-04/implementation/manifest.json`；以 main `c4d770d` 為基準時先報缺 BK-02 manifest。保留缺件結果（F-01） | raw/verify-tool-evidence-bundle-a-base.txt |
| 8 | 暫存目錄 `git archive 3261003` 後執行 `node scripts/build-delivery.mjs` | `gltf.js`、`ferry.glb` 重建後位元組一致。`vendor/three.min.js` 與 npm `three@0.160.0` 的 sha256 相同（`170c6789…`） | raw/rebuild-delivery.txt |
| 9 | `CHROME_PATH=… node docs/bangka-3d/evidence/BK-05/review/bk05-review.mjs`（審查者自寫，經 `--record` 執行） | **8/8 通過** | playwright.json、review-results.json、raw/review-run3.txt、screens/ |

審查腳本修正紀錄：第 1 輪因我自己的正規式未忽略大小寫，誤判 7 案（raw/review-run1.txt）。第 2 輪 R1 以 Node 端輪詢時間比較請求時序，量法本身有誤（raw/review-run2.txt），改為頁內同步判斷後通過。兩次都是審查腳本的問題，與受審實作無關。

## 4. 逐條驗收

模擬結果、真機與直接開檔分開列。凡標「通過」的項目，都只代表在 Chrome 159 SwiftShader 模擬環境的結果。

### 4.1 Acceptance Criteria（Issue #6）

| AC | 檢查 | 判定 | 證據 |
|---|---|---|---|
| AC1 先顯示可點簡模 | R1 扣住 GLB 回應，`data-ferry=loading` 時點 (320,215)，開出 `ferry pier` 卡，計分 1/10 | 通過（模擬） | screens/R1-loading-simple.png |
| AC1 僅請求當幕 | 進場只請求 `/`、`three.min.js`。幕卡退場時 `#curtain.hidden=true` 後才 fetch GLB（頁內同步記錄）。第 2 幕 0 個新請求（R4） | 通過（模擬） | review-results.json R1、R4 |
| AC1 不重複載入核心 | 全程 `three.min.js` 只請求 1 次。`gltf.js` 由 esbuild 以 `window.THREE` 取代 `three`，沒有第二份核心。重試時不重抓 loader，只有 loader 自身 404 時才重抓（R3 共 2 次） | 通過 | R1、R2、R3、raw/rebuild-delivery.txt |
| AC2 404 | R2、主責 delivery | 通過（模擬） | R2 steps |
| AC2 損毀 | 四種壞檔：非 GLB（`bad`）、標頭正確但 JSON 斷裂、JSON 正確但 BIN 截短（r160 拋 `Invalid typed array length`）、主責的 3 B 案例 | 通過（模擬） | R2 steps |
| AC2 解碼器缺失 | **真實** Draco 必需 GLB（`extensionsRequired: KHR_draco_mesh_compression`），r160 拋 `No DRACOLoader instance provided.` 後回退 | 通過（模擬） | R2 steps |
| AC2 逾時 | 扣住回應，量得 12,373 ms 轉 fallback。之後放行晚到回應，狀態仍是 fallback，`parseAsync` 呼叫數不變 | 通過（模擬） | R2 `timeout+late` |
| AC2 重試不重計分 | 每次故障後與重試成功後都點同一處，皆為 `ferry pier`、`FIELD NOTES`、1/10（F3：同 ID 重複點擊不累加） | 通過（模擬） | R2、R3 |
| AC3 切幕後舊回應不出現 | R4：**網路層**扣住 GLB，到 6/10 後切第 2 幕再放行，狀態 `simple`、0/10、無新請求、無頁面錯誤、未進入解析。主責另測解碼層延遲，本輪重跑也通過 | 通過（模擬） | R4、screens/R4-act2-after-late.png、raw/delivery.txt |
| AC3 回收資源 | R5：已顯示的 high.glb 在離開第 1 幕時，3/3 幾何、3/3 材質、1/1 紋理都觸發 dispose。R2：WebGL 中斷後同樣全數釋放 | 通過（模擬） | R5、R2 probe |
| AC3 WebGL 中斷開原卡 | `WEBGL_lose_context` 後 `data-ferry=canvas`，Canvas 點 (320,215) 開出 `ferry pier`，1/10 | 通過（模擬） | screens/R2-canvas-after-loss.png |
| AC4 版本、環境、步驟、結果，未測標待驗，無付費 | PROGRESS 與 Prompt-Use 有寫，主責 manifest 可驗。素材為自製，無付費相依 | 通過（文件） | evidence/BK-05/implementation |

### 4.2 規格對照（C4、E2、E4、E5、F2、F3）

| 條款 | 判定 | 說明 |
|---|---|---|
| C4 同站 r160 核心＋GLTFLoader | 通過 | 改由 `vendor/three-0.160.0/` 同站提供，不再走 CDN。未附 Draco／KTX2 解碼器，目前 GLB 也不需要。缺解碼器時的回退已驗證 |
| E2 首屏 | **待驗** | 初始必要資源 index.html 91,301 B 加 three.min.js 669,884 B，約 761 KB，低於 1.5 MB 上限（raw/sizes.txt）。10/2 Mbps、80 ms 的五次量測、增強版 ≤15 秒、真機都沒有測 |
| E4 回退、重試、不離開進度 | 通過（模擬） | Canvas ≥15 FPS、輸入 p95 ≤200 ms 待真機 |
| E5 撤銷、遲到不掛回、按所有權釋放 | 通過（模擬） | 連走五輪的記憶體比較屬 BK-35，待驗 |
| F2 選取代理獨立於視覺 LOD | 通過 | 舊網格隱藏後仍在 `objects` 參與射線。r160 Raycaster 不檢查 visible。截圖顯示 GLB 與簡模位置大致相符 |
| F3 同 ID 不累加 | 通過（模擬） | 見 AC2 |

### 4.3 入口與離線建置器差異

- `index.html`：`loadThree()` 改為同站單一來源，失敗時顯示 `無法載入站內 Three.js`。原本 CDN 主備援的網路相依已移除。`start(T,enhanced)` 只在同站入口傳入 `true`。
- `scripts/build-bk04.mjs`：原本逐字比對 CDN 版 `loadThree`，改為以正規式辨認 `function loadThree(){…\n}` 邊界再替換成內嵌版。`--check` 通過，單檔仍呼叫 `start(THREE)`，`enhanced` 為 undefined，不會啟動增強載入（R7：`data-ferry=simple`、0 個請求、重試鈕隱藏）。正規式依賴 `\n}` 結尾。日後若 `loadThree` 內出現行首 `}`，可能誤切，但會被 `--check` 擋下（P3 觀察，不列 finding）。
- `dist/bangka-lite.html`：與 index 同步，764 KB，低於 2 MB 上限。

### 4.4 分列：模擬／真機／直接開檔

| 類別 | 項目 | 狀態 |
|---|---|---|
| 模擬（Chrome 159 SwiftShader，640×360；R6 為 844×390 粗指標） | R1–R7 | 通過 |
| 直接開檔（桌面 Chrome 159，`file://dist/bangka-lite.html`） | R8 開出 `ferry pier`，非 file 請求為 0 | 通過（桌面模擬）。主責記載「Chromium 政策拒絕 file://」，與本機結果不同，可能是環境差異（F-05） |
| 真機 iPhone／iPad Safari、Android Chrome | 觸控點選、E2 首屏、E4 Canvas FPS、E5 | **待驗**，未取得真機證據 |
| 遠端 CI（Bangka tool evidence） | — | **待驗**。本機以包 A 為基準時失敗（F-01） |

## 5. Findings

沒有 P0、P1 程式缺陷。

### F-01｜P1｜外部阻斷（非 BK-05 程式缺陷）｜包 A 缺 BK-04 implementation manifest

- **責任人**：包 A 主責（BK-04）。不是 Astra 的補正項目，也不得由包 B 代簽
- **規格依據**：TOOL-EVIDENCE §3，CI 逐票要求 `evidence/BK-XX/角色/manifest.json`
- **位置**：`docs/bangka-3d/evidence/BK-04/implementation/manifest.json` 不存在。包 B 修改了 `scripts/build-bk04.mjs` 與 `dist/bangka-lite.*`，觸發 BK-04 證據要求
- **重現**：`node scripts/verify-tool-evidence.mjs 4f80ed6d03e0a4fdd5644cccac03071e43b45771 'BK-05 BK-06'` 的結果為 `AssertionError: missing new docs/bangka-3d/evidence/BK-04/implementation/manifest.json`。以 `c4d770d` 為基準時另缺 BK-02 manifest
- **影響**：包 A、包 B 合流進 main 的 PR 會被 Bangka tool evidence 擋下
- **建議**：包 A 主責在包含新版 build-bk04.mjs 的 HEAD 上，重跑 BK-04 的 Playwright 離線路線並 `--record`。BK-02 同樣需要補
- **驗收證據**：上述指令 exit 0

### F-02｜P2｜測試缺漏，不阻斷｜主責回歸測試沒有涵蓋真實解碼器缺失、網路層晚到與逾時時長

- **責任人**：GPT-6.3 Astra
- **規格依據**：Issue #6 驗證方式（「延遲回應到切幕後」「解碼器缺失」）、TOOLS ①故障段
- **位置**：`tests/bundle-b/delivery.mjs`
  - 第 35、39 行的 `decoder` 案例以 monkeypatch 讓 `parseAsync` 拋錯，沒有用真正需要解碼器的資產
  - 第 19 行定義了 `fault==='late'`，但全檔沒有使用。跨幕案例只測解碼層延遲（`decode-delay`），沒有測網路回應晚到
  - `timeout` 案例只等 `fallback`（上限 30 秒），沒有斷言約 12 秒，也沒有斷言逾時後晚到的回應不會掛回
- **重現**：閱讀上述行號。本審查以 R2（Draco 必需 GLB、12,373 ms、晚到不解析）與 R4（網路層晚到）補測，全部通過
- **影響**：目前實作正確，但回歸套件無法防止日後改動破壞這三條路徑
- **建議**：把上述三種案例移入 `tests/bundle-b/delivery.mjs`，或在可提交範圍內沿用審查腳本的做法
- **驗收證據**：新版 delivery.mjs 輸出含三案 PASS，並重新 `--record` playwright

### F-03｜P3｜測試可攜性｜delivery.mjs 寫死 `/usr/bin/chromium`

- **責任人**：GPT-6.3 Astra
- **位置**：`tests/bundle-b/delivery.mjs:4`
- **重現**：未設定 `CHROME_PATH` 時直接執行，出現 `Executable doesn't exist at /usr/bin/chromium`，exit 1（raw/delivery-default-path-FAIL.txt）
- **建議**：未設定 `CHROME_PATH` 時退回 Playwright 內建 chromium，或在錯誤訊息中提示要設定 `CHROME_PATH`。另外 `verify-environment.sh` 只用 PATH 上的 `playwright` 探測，需要 `npx` 或把 `node_modules/.bin` 加入 PATH。後者屬驗證工具範圍，只記錄不要求 Astra 修改
- **驗收證據**：未設定 `CHROME_PATH` 的乾淨環境也能跑，或得到明確的設定提示

### F-04｜P3｜可用性 nit｜重試鈕只有中文，載入狀態沒有輔助技術提示

- **責任人**：GPT-6.3 Astra
- **位置**：`index.html:116`（`#retry-ferry`），`ferryStatus()`
- **說明**：其他按鈕採雙語（例如 `Retry · 重試`），`重試載入渡口` 只有中文。`data-ferry` 狀態變化沒有 `aria-live` 公告。可點區已達 44 px 高
- **建議**：改為 `Retry ferry · 重試載入渡口`，回退時以 `aria-live="polite"` 提示
- **驗收證據**：截圖與 DOM 快照

### F-05｜P3｜文件不一致｜file:// 直接開檔結論

- **責任人**：GPT-6.3 Astra
- **位置**：`PROGRESS.md` BK-06 段落「Chromium 政策拒絕 file://」
- **重現**：R8 在 Chrome 159 以 `file://` 開啟 `dist/bangka-lite.html` 並開出渡口卡
- **建議**：註明是哪個瀏覽器、版本與政策下被拒，並保留「實際檔案開啟／真機待驗」。不得因本機桌面結果改填真機通過
- **驗收證據**：PROGRESS 修正文字

## 6. 具名補正指令

### 給 GPT-6.3 Astra（BK-05 主責，本輪沒有阻斷補正）

```text
GPT-6.3 Astra，你是 BK-05（https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/6）原主責，複驗者為 Claude。
Claude 獨立審查受審 bundle-b-astra @ 3261003a96019093212b5b2bd57d451eb2e7df29，判定 BK-05 程式在 Chrome 159 SwiftShader 模擬下有條件通過，無 P0/P1 程式缺陷。報告：docs/bangka-3d/reviews/BK-05-review.md；證據：docs/bangka-3d/evidence/BK-05/review/（審查分支 review/bk-05-claude）。
本輪無必要阻斷補正。可選補正（不得改動 index.html 已驗證的載入、取消、釋放與 Canvas 行為，不得降低 12 秒門檻或刪除反例）：
1. F-02（P2）在 tests/bundle-b/delivery.mjs 新增：(a) 真實 Draco 必需 GLB（extensionsRequired KHR_draco_mesh_compression）回退並點開 act1-ferry 1/10；(b) 網路層扣住 GLB → 6/10 → 切第二幕 → 放行，斷言 data-ferry=simple、0/10、無新請求、parseAsync 未呼叫；(c) 逾時斷言 11.5–14.5 秒轉 fallback，晚到回應不改狀態且不解析。通過標準：三案 PASS 並重新 --record playwright。
2. F-03（P3）delivery.mjs 在未設 CHROME_PATH 時退回 Playwright 內建瀏覽器或給出明確提示。
3. F-04（P3）#retry-ferry 改雙語並加 aria-live 狀態公告，附截圖。
4. F-05（P3）修正 PROGRESS.md 的 file:// 敘述，寫明瀏覽器、版本與政策；真機仍標待驗。
外部待驗（不可代簽）：iPhone/iPad Safari 與 Android Chrome 觸控點選、E2 首屏五次量測、E4 Canvas ≥15 FPS／p95 ≤200 ms、E5 五輪、遠端 CI。
若有補正：重跑 npm ci、node tests/bundle-b/validate.mjs assets/ferry.glb assets/pier/high.glb assets/pier/low.glb、node tests/bundle-b/delivery.mjs、node scripts/build-bk04.mjs --check、node scripts/verify-tool-evidence.mjs f86a7e1 'BK-05 BK-06'，檢查差異，在 bundle-b-astra commit 並 push（依使用者授權），核對遠端，回傳完整 SHA、提交連結、逐項結果與給 Claude 的複驗指令。不得強推、合併、關票或部署。
```

### 給包 A 主責（BK-04 證據缺件，F-01）

```text
包 A 主責（BK-04 https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/5 ；依 AI-ASSIGNMENTS 主責為 Claude、包 A 執行者 agy，以使用者最新指派為準），BK-04 複驗者依分工表為 GPT-6.2 Sol。
Claude 於 BK-05 審查發現：從包 A 基底 bundle-a-agy @ 4f80ed6d03e0a4fdd5644cccac03071e43b45771 驗證 bundle-b-astra @ 3261003a96019093212b5b2bd57d451eb2e7df29 時，
node scripts/verify-tool-evidence.mjs 4f80ed6d03e0a4fdd5644cccac03071e43b45771 'BK-05 BK-06' 失敗：missing new docs/bangka-3d/evidence/BK-04/implementation/manifest.json；以 main c4d770d 為基準另缺 BK-02 manifest。原始輸出：docs/bangka-3d/evidence/BK-05/review/raw/verify-tool-evidence-bundle-a-base.txt（review/bk-05-claude）。
請在含包 B 新版 scripts/build-bk04.mjs 的 HEAD 上，依 docs/bangka-3d/TOOL-EVIDENCE.md 重跑 BK-04（及 BK-02）Playwright 測試並以 --record 產生 implementation manifest，補 Prompt-Use.md 條目，不得改驗證器、改票號或代簽。通過標準：上述指令 exit 0。完成後 commit、push 自己的工作分支、核對遠端，回傳完整 SHA 與複驗指令。
```

## 7. 放行建議

- **BK-05 程式**：建議接受，限模擬範圍。F-02 至 F-05 不阻斷。
- **整包合流**：暫不放行。等 F-01 解除、遠端 CI 綠燈、真機待驗項有證據後，由使用者裁決。
- 本審查分支只在本機 commit，**尚未推送**，等戴良維核准。
