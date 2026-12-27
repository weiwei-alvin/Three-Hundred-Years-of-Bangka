# BK-03 拒絕報告（Rejection Report · v1.1 複核修補版）

- 對應複核報告：`review/bk-03` @ `391a197`
- 受保護現行發布包：`bk03-qualified-selfmade-e66853c930b4`
- 負例執行前 `release/current` SHA-256：`f7405f2189929292342c23663040b2fd584c8b584bc18ed3de87119d814482d2`
- 全部負例執行後 `release/current` SHA-256：`f7405f2189929292342c23663040b2fd584c8b584bc18ed3de87119d814482d2`
- `release/history` 快照數：3 → 3（**零異動**）
- 位元組完全未變動：**是（100% 相同）**
- 暫存區殘留（`pipeline/processed/`）：無（失敗即立即清空）

| 測例 | 說明 | 單一缺陷 | Exit | 實際阻擋錯誤碼 | 替代 ID | 前版與歷史 | 原始報告 |
|---|---|---|---:|---|---|---|---|
| `neg-01-paid` | 負例 1（BK-03 必填）：付費素材 | 是 | `1` | `ERR_PAID_ASSET_OR_API` | `act1-prop-clay_pot-v0-procedural` | 相同（history=3） | [JSON](rejections/neg-01-paid.json) |
| `neg-02-nc` | 負例 2（BK-03 必填）：NC 非商用授權 | 是 | `1` | `ERR_NON_COMMERCIAL_LICENSE` | `act1-prop-clay_pot-v0-procedural` | 相同（history=3） | [JSON](rejections/neg-02-nc.json) |
| `neg-03-missing-author` | 負例 3（BK-03 必填）：缺作者署名 | 是 | `1` | `ERR_MISSING_AUTHOR` | `act1-prop-clay_pot-v0-procedural` | 相同（history=3） | [JSON](rejections/neg-03-missing-author.json) |
| `neg-04-unknown-license` | 負例 4（BK-03 必填）：未知授權（僅標免費標籤） | 是 | `1` | `ERR_UNKNOWN_OR_UNVERIFIED_LICENSE` | `act1-prop-clay_pot-v0-procedural` | 相同（history=3） | [JSON](rejections/neg-04-unknown-license.json) |
| `neg-05-unverified-texture` | 負例 5（BK-03 必填）：貼圖權利不明 | 是 | `1` | `ERR_UNVERIFIED_TEXTURE` | `act1-prop-clay_pot-v0-procedural` | 相同（history=3） | [JSON](rejections/neg-05-unverified-texture.json) |
| `neg-05b-glb-embedded-undeclared-image` | 負例 5b（二進位防線）：GLB 偷塞未登記內嵌 PNG 貼圖 | 是 | `1` | `ERR_UNVERIFIED_TEXTURE` | `act1-prop-clay_pot-v0-procedural` | 相同（history=3） | [JSON](rejections/neg-05b-glb-embedded-undeclared-image.json) |
| `neg-05c-texture-swap` | 負例 5c（P1-2 貼圖換圖）：宣告 1 張 CC0 貼圖，但 GLB 實際內嵌另一張雜湊不符之圖片 | 是 | `1` | `ERR_UNVERIFIED_TEXTURE` | `act1-prop-clay_pot-v0-procedural` | 相同（history=3） | [JSON](rejections/neg-05c-texture-swap.json) |
| `neg-06-unmarked-anachronism` | 負例 6（BK-03 必填）：跨期未標（1915–1930 器物放入第 1 幕 1700–1735） | 是 | `1` | `ERR_ANACHRONISM_UNMARKED` | `act1-prop-clay_pot-v0-procedural` | 相同（history=3） | [JSON](rejections/neg-06-unmarked-anachronism.json) |
| `neg-07-real-external-tanitxr` | 負例 7（真實外部退件候選）：強行將 Tanit XR CC BY-NC-SA 列入發布清單 | 多缺陷 | `1` | `ERR_ANACHRONISM_UNMARKED, ERR_HISTORICAL_INVALID, ERR_NON_COMMERCIAL_LICENSE, ERR_SHARE_ALIKE_QUARANTINED, ERR_STAGE_NOT_PUBLISHABLE, ERR_UNKNOWN_RIGHTS_CLAUSE` | `act1-prop-clay_pot-v1-lod0` | 相同（history=3） | [JSON](rejections/neg-07-real-external-tanitxr.json) |
| `neg-08-missing-fallback` | 負例 8（T2 延伸）：缺少替代／回退素材 ID | 是 | `1` | `ERR_MISSING_FALLBACK` | `` | 相同（history=3） | [JSON](rejections/neg-08-missing-fallback.json) |
| `neg-09-corrupt-glb` | 負例 9（T2 延伸）：損毀的 GLB 檔案 | 是 | `1` | `ERR_CORRUPT_GLB` | `act1-prop-clay_pot-v0-procedural` | 相同（history=3） | [JSON](rejections/neg-09-corrupt-glb.json) |
| `neg-10-over-budget` | 負例 10（T2 延伸）：超過 E1 低階單件三角形上限（> 12,000 tris） | 是 | `1` | `ERR_BUDGET_EXCEEDED` | `act1-prop-clay_pot-v0-procedural` | 相同（history=3） | [JSON](rejections/neg-10-over-budget.json) |
| `neg-11-duplicate-id` | 負例 11（T2 延伸）：重複的資產與詞卡識別名 | 是 | `1` | `ERR_DUPLICATE_ID` | `act1-prop-clay_pot-v0-procedural` | 相同（history=3） | [JSON](rejections/neg-11-duplicate-id.json) |
| `neg-12-unknown-clause` | 負例 12（AC1 未知資訊不自動放行）：AI 輔助處理條款為 null | 是 | `1` | `ERR_UNKNOWN_RIGHTS_CLAUSE` | `act1-prop-clay_pot-v0-procedural` | 相同（history=3） | [JSON](rejections/neg-12-unknown-clause.json) |
| `neg-13-ccby-url-nc-mismatch` | 負例 13（P2-1）：license_id 為 CC-BY-4.0 但 license_url 指向 by-nc 條款 | 是 | `1` | `ERR_NON_COMMERCIAL_LICENSE` | `act1-prop-clay_pot-v0-procedural` | 相同（history=3） | [JSON](rejections/neg-13-ccby-url-nc-mismatch.json) |
| `neg-14-author-unknown-artist` | 負例 14（P2-2）：佔位作者名「Unknown Artist」 | 是 | `1` | `ERR_MISSING_AUTHOR` | `act1-prop-clay_pot-v0-procedural` | 相同（history=3） | [JSON](rejections/neg-14-author-unknown-artist.json) |
| `neg-15-author-question-mark` | 負例 15（P2-2）：無字母／中日文字之佔位作者「?」 | 是 | `1` | `ERR_MISSING_AUTHOR` | `act1-prop-clay_pot-v0-procedural` | 相同（history=3） | [JSON](rejections/neg-15-author-question-mark.json) |
| `neg-16-era-null-disclosed` | 負例 16（P3-A）：年代為 [null, null] 但嘗試以跨期揭露繞過 | 是 | `1` | `ERR_ANACHRONISM_UNMARKED` | `act1-prop-clay_pot-v0-procedural` | 相同（history=3） | [JSON](rejections/neg-16-era-null-disclosed.json) |
| `neg-17-test-only-formal-release` | 負例 17（P3-B）：test_only 測試件（CC BY 4.0 虛擬署名）於正式發布模式遭拒收 | 是 | `1` | `ERR_TEST_ONLY_ASSET` | `act1-prop-clay_pot-v0-procedural` | 相同（history=3） | [JSON](rejections/neg-17-test-only-formal-release.json) |
| `neg-01-paid-with-clean` | 負例 1 + --clean（P1-1）：退件搭配 --clean 不得刪除 current/ 或 history/ | 是 | `1` | `ERR_PAID_ASSET_OR_API` | `act1-prop-clay_pot-v0-procedural` | 相同（history=3） | [JSON](rejections/neg-01-paid-with-clean.json) |

## 真實外部候選稽核（未下載原檔）

- 識別名：`act1-prop-clay_pot_ext_tanitxr-v1-raw`
- 作品：Large clay pot (Tanit XR building kit)
- 來源：https://sketchfab.com/3d-models/large-clay-pot-tanit-xr-building-kit-4f9ec8b90be94c0491f2494fdb9f8061
- 作者：Patrick Molen (uploaded by Tanit XR / @TanitXR)
- 頁面顯示授權：`CC-BY-NC-SA`（頁面未載明版本號與 deed URL，故 `license_version=null`、`license_url=null`）
- 是否下載原檔：否（頁面條款階段即退件，`sha256=null`）
- 替代資產：`act1-prop-clay_pot-v1-lod0`
- 是否出現在發布包或署名預覽：**否**
