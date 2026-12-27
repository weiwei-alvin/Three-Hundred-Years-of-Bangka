# BK-01 獨立複核報告

- 日期：2026-12-27
- 審查者：GPT-6 Luna（獨立複核）
- 受審工單：[BK-01 #2](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2)
- 父規格：[BKG-3D #1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)
- 審查基準：main `165724ea394aa14d67501df61a4ba2aa7782e23b`
- 主責提供差異：`BK-01.patch` SHA-256 `344b04ee25fde80e34dd9345af9a8ce512349794344a58bde1445739d358bcfa`
- 交接 ZIP SHA-256：`a4a92bb9669b0cab983c9fc333e6f6c490dbbb18c91446b08533671360b6ebb7`

## 結論

**建議退回補正後重測。** 40 個 ID、卡面欄位、兩處覆寫及 24/40 計分差異核對成立。正常河岸遮蔽超標；24 分路線缺同尺寸第二輪；T1 的 12 種視窗尺寸、每版至少 60 張截圖未完成。真機與效能仍待驗。

此報告是唯讀複核。沒有修改主責程式碼，也沒有把模擬結果當作真機證據。

## 遠端及資料盤點

- GitHub 預設分支為 main；最新可查提交仍是 `165724ea394aa14d67501df61a4ba2aa7782e23b`。
- 遠端分支有 main 與 `bk-03-rights-clay-pot`；沒有 BK-01 工作分支。未找到 BK-01 標題的 PR；目前搜尋到的開放 PR #39 是 BK-03，與本票無關。
- Repo 根目錄、`docs/`、`docs/bangka-3d/`、`tests/` 的 AGENTS.md 查詢均回 404。沒有既有 `docs/bangka-3d/reviews/BK-01-review.md`。
- 已讀 Issue #2、父規格 #1、`docs/bangka-3d/README.md`、`02-spec.md` 及 `08-traceability.md`，並讀附件 ZIP 內 `Tickets/BK-01.md` 與 `Bangka-AI-Assignments.md`。
- 主責 patch 與原始輸出只在交接 ZIP，沒有推到遠端，因此無法從遠端 checkout 主責 runner 或正式工作分支。本次不能聲稱已重跑瀏覽器測試。

## 審查者可重現的資料核對

在附件解壓目錄執行以下 Python。此核對只讀原始證據，不會操作或修改網站：

```bash
python - <<'PY'
import hashlib, json, pathlib
b = pathlib.Path(".")
r24 = json.load(open(b/"raw-landscape/844x390-24-1/result.json"))
r40a = json.load(open(b/"raw-revised/390x844-40-1/result.json"))
r40b = json.load(open(b/"raw-revised/390x844-40-2/result.json"))
assert len(r24["ids"]) == len(set(r24["ids"])) == 24
assert len(r40a["ids"]) == len(set(r40a["ids"])) == 40
assert r40a["ids"] == r40b["ids"]
assert r40a["settlement"] == r40b["settlement"] == "40 / 40 found"
assert set(r24["ids"]) < set(r40a["ids"])
assert len(set(r40a["ids"]) - set(r24["ids"])) == 16
inv = json.load(open(b/"raw-revised/observed-inventory.json"))
cards = json.load(open(b/"raw-revised/390x844-40-1/cards.json"))
fields = ["en","pos","ja","zh","def_en","def_zh","display_label","display_note"]
assert len(inv["cards"]) == len(cards) == 40
assert all(all(a["actual"][k] == c["actual"][k] for k in fields)
           for a,c in zip(inv["cards"], cards))
print("24/40 sets and score delta verified; 40 DOM card records match inventory")
PY
```

## 40 個 ID 與兩路線差異

以下以完整 ID 列示。每幕 24 分路線取前 6 個；40 分路線再收後 4 個。

| 幕 | 24 分路線 ID | 40 分額外 ID |
|---|---|---|
| Act 1 | `act1-sailboat`, `act1-ferry`, `act1-banyan`, `act1-thatched-hut`, `act1-straw-shed`, `act1-fishing-net` | `act1-clay-pot`, `act1-canoe`, `act1-reeds`, `act1-carrying-pole` |
| Act 2 | `act2-incense-pouch`, `act2-temple`, `act2-stone-lion`, `act2-dragon-pillar`, `act2-incense-burner`, `act2-fortune-sticks` | `act2-lantern`, `act2-herb-stall`, `act2-stage`, `act2-altar-table` |
| Act 3 | `act3-arcade`, `act3-red-brick`, `act3-shophouse`, `act3-tea-shop`, `act3-rice-sack`, `act3-abacus` | `act3-sedan-chair`, `act3-oil-lamp`, `act3-well`, `act3-signboard` |
| Act 4 | `act4-red-house`, `act4-market`, `act4-rickshaw`, `act4-bicycle`, `act4-cafe`, `act4-street-lamp` | `act4-postbox`, `act4-stall`, `act4-advertising-tower`, `act4-tram-track` |

附件環境紀錄為 Linux、Python 3.12.16、Chromium 131.0.6778.0、SwiftShader、DPR 1、Three.js r160。環境及輸入 hash 在 `raw-revised/environment.json`。交接 ZIP 內 SHA256SUMS 共 127 項，本次全部比對相符。

## Findings

### P1 — 正常河岸 A4 中央遮蔽超標

- **證據位置：** `raw-revised/390x844-40-1/tree-normal.json`、`raw-landscape/844x390-24-1/tree-normal.json`；相應 PNG 同目錄。
- **重現：** 390×844 與 844×390 的 Act 1 開場遮罩。
- **預期：** 全畫面 ≤30%，中央 40%×40% ≤10%。
- **實際：** 直向 13.755%／27.253%；橫向 25.177%／13.854%。中央均超標。
- **影響：** A4 正常河岸條件失敗，基線不可標記整體通過。
- **修正建議：** 保留此失敗基線，不改本票正式畫面；場景調整後重跑同視點遮罩及截圖，正常場景需通過且負例仍失敗。

### P1 — T1 開場截圖矩陣未完成

- **證據位置：** ZIP 的四個成功 run 目錄各有 5 張開場／日夜截圖；環境紀錄與交接摘要。
- **重現：** 列出 `act1-opening.png`、`act2-opening.png`、`act2-day.png`、`act3-opening.png`、`act4-opening.png`，再比對各 run viewport。
- **預期：** T1 指定 12 種視窗尺寸及方向，每版至少 60 張開場截圖。
- **實際：** 只有 390×844 和 844×390 兩種尺寸；四個成功 run 共 20 張截圖，無 12 尺寸完整矩陣。沒有離線單檔製品可供第二版驗證。
- **影響：** T1 視窗矩陣及雙製品符合性未驗。
- **修正建議：** 主責分支可取得後跑完整 `--matrix`，分開保存正式及離線製品結果；不可把 CDN 攔截當離線版。

### P2 — 24 分路線缺同尺寸第二輪

- **證據位置：** `raw-portrait24/390x844-24-1/result.json`、`raw-landscape/844x390-24-1/result.json`。
- **重現：** 比較兩份 result 的 viewport。
- **預期：** 同版、同尺寸各重播兩次，比較 ID、結算與地標。
- **實際：** 一次直向、一次橫向，不能驗同尺寸重跑穩定性。
- **影響：** 24 分路線重播一致性尚未證明。
- **修正建議：** 任選現有尺寸補第二輪並執行 compare，保留原始輸出。

### P2 — 主責 patch、測試程式與基準證據未在遠端 repo

- **證據位置：** 遠端分支清單無 BK-01 分支，無 BK-01 PR；主責 patch 只在交接 ZIP。
- **重現：** 查 repo branch/PR；從 main 取不到 `tests/bk01/` 與 `docs/bangka-3d/bk01/`。
- **預期：** 維護者可以從 repo 取得可重跑入口、清冊、偏差表及基準證據。
- **實際：** 只有對話附件可檢視，無法由 repo 固定版本重建。
- **影響：** 審查者無法 checkout 主責變更，也無法在隔離工作樹重跑 browser runner。
- **修正建議：** 主責按全域流程將必要 patch 與報告推至獨立工作分支，提供 commit SHA；此建議不代表本審查者代推主責變更。

### P3 — 夜景只有窄義 guard 證據

- **證據位置：** 各 run 的 `night-pouch.json`、`act2-opening.png` 與 `act2-day.png`。
- **預期：** 正常夜景香火袋可辨且不誤報，完整 A4 安全區與焦點輪廓可讀。
- **實際：** 暖色及遮罩 guard 通過；完整安全區、主焦點 50% 輪廓及真機可讀性未驗。
- **影響：** 只能確認窄義 guard，不可宣稱完整夜景 A4 通過。
- **修正建議：** 後續按 T1 補安全區判讀與真機截圖；保留目前資料為模擬。

## 逐項驗收

| 條件 | 判定 | 證據 |
|---|---|---|
| 四幕 40 ID | 通過（資料核對） | `observed-inventory.json`、40 張 `cards.json` |
| 實際詞卡欄位 | 通過（資料核對） | 8 欄：`en`, `pos`, `ja`, `zh`, `def_en`, `def_zh`, `display_label`, `display_note` |
| 史實覆寫 | 通過（資料核對） | `act2-temple`：1738 動工／1740 正殿落成；`act4-tram-track`：1928 市電提案未實現 |
| 24 與 40 路線計分差 | 通過（資料核對） | 24 為 40 子集，差集 16；每幕 4；結算 24/40、40/40 |
| 同版兩次重跑 | 部分通過 | 40 分直向同尺寸兩次一致；24 分缺同尺寸第二次 |
| 五種開場 | 部分通過（模擬） | 每個既有 run 保存 Act 1、Act 2 夜／日、Act 3、Act 4 |
| 12 尺寸、每版 ≥60 張截圖 | 失敗／未完成 | 兩種尺寸，附件共 20 張 |
| 幀、繪製及資源紀錄 | 部分通過（模擬） | frames、draw calls、triangles、geometry、textures 已存；活動 p95、真實傳輸與 GPU bytes 待驗 |
| 過近樹冠反例 | 通過反例偵測（模擬） | 負例遮罩中央 100%，全畫面約 100%，`pass:false` |
| 正常河岸 | 失敗 | 中央遮蔽超標 |
| 正常夜景 | 部分通過（窄義模擬 guard） | 暖光／可見遮罩通過；完整 A4 待驗 |
| 真機、觸控、裝置矩陣、離線製品 | 待驗 | 沒有真機／離線版證據 |

## 重跑條件

由主責推送 BK-01 分支後，複核者先 checkout 該分支及確認 SHA，安裝所需 Playwright／Chromium 與 hash 固定的 Three.js r160，再從 README 指定的網站入口執行 24、40 雙路線與矩陣。至少保存同 viewport 的 24 分第二輪及完整 12 尺寸截圖；輸出 result、cards、openings、frames、requests、events、console、遮罩及 compare 結果。未有真機時仍標待驗。

## 建議處理順序

1. 主責推送 patch 與基準文件至獨立分支，確定 review 可 checkout 的 SHA。
2. 補同尺寸 24 分第二輪及 T1 完整視窗矩陣／截圖。
3. 保留正常河岸 A4 失敗；待後續場景調整後重測，不可為通過而改本票產品行為。
4. 真機及離線製品取得證據後再標記相應條件。

BK-02 #3 與 BK-04 #5 以 BK-01 #2 為前置；在 BK-01 缺漏補齊並由產品負責人裁決前，不建議宣稱前置已通過。
