# 決策紀錄

## 2026-12-28｜雲端協作

- 依使用者專案指令及 [工作守則](WORK-RULES.md)，實作與審查各自提交及推送獨立分支，舊工單禁止推送條款撤銷。禁止直接推送 main、強推、合併、關票與正式部署。
- 依本輪遷移要求，設置總主責管理文件，保留既有分工。本次未任命特定對話、變更工單負責人或核准階段放行。

後續逐筆追加日期、裁決者、來源、決定、受影響工單與取代的舊決定。未定案事項留在交接紀錄。

## 2026-12-28｜派工方式

使用者指定總主責直接以子代理調度已授權的 Codex 工作，Claude、Gemini 角色保留外部交接。適用實作、審查、補正及複驗。保留既有角色、工單授權範圍與最終放行權。

## 2026-12-28｜首次接管（台北時間）

- 來源為使用者《專案總主責正式任命與首次接管指令》§1、4–13。本對話 Codex 獲任命為總主責，至完成、解除或正式交接。取代「尚未任命」的初始狀態。使用者保有放行與最終裁決權。
- 適用全部 37 票。本輪僅核准唯讀稽核、環境檢查與獨立管理分支更新。未授權恢復補正、開新票、合併、關票、部署或調整門檻。未對 BK-01、BK-03、G1 或 G2 作放行決定。
- 後續獲授權時由總主責直接調度 Codex，保留原主責補正及原審查者鎖定新 SHA 複驗。Claude、Gemini 由使用者轉交，未送達不記派工。分工表的替代人選須先經使用者裁決。詳見[接管證據](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/4696bf6e16c3127e5faa8fd28674cd9f6c45de39/docs/bangka-3d/audit-20261228/README.md)。

## 2026-12-28｜使用者裁決 A、B（台北時間）

來源為首次接管回報後的使用者回覆「A核准、B照建議」。以下取代首次接管時相應的待決狀態。

- A 核准恢復 BK-01。原主責 GPT-6.2 Sol 找回或重建測試、清冊與證據，原審查 GPT-6 Luna 鎖定主責遠端 SHA 獨立複驗。准許同票正常補正、複驗與各自工作分支提交。不得改遊戲或驗收門檻。未放行 BK-01、02 或 04。
- B 接受 BK-03 [陶罐最小樣本](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/4696bf6e16c3127e5faa8fd28674cd9f6c45de39/docs/bangka-3d/audit-20261228/README.md#bk-03)，僅此範圍驗收完成。受審 3c62bf79be85e90b606ec8af0dc960229198811c，Claude 二審 76c44c3c801e5b267715db3a37f4262537dbc98f，合併 f96baa8123c47880435909c830fdd5be7b6ddd2c。解除 06 的 03 前置，05 及開工授權仍缺。保留直接開檔、真機、外部作者與權利、兩份史料查證及二審 P3-A/B/C。外部候選仍拒絕，陶罐仍標推定。未核准完整素材發布、各階段放行、合併、關票或部署。

## 2026-12-28｜基準分支更新

BK-01 補正期間 main 合併 [#41](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/pull/41) 及 [#42](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/pull/42)，新增工具證據及公開摘要要求。相對 7b2ac29，遊戲和 pipeline 零差異。後續採 [c4d770dd991a9c7c8938644759df6dde0b5cfd12](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/c4d770dd991a9c7c8938644759df6dde0b5cfd12) 的 [取證規則](TOOL-EVIDENCE.md)，保留原始稽核分支供核查，新管理分支只更新三份行政文件。BK-01 兩角色各自補證。依使用者偏好，完整外部指令直接貼於對話，公開選集只收錄實際工作摘要。未追溯宣稱 BK-03 已執行新增 CI。

## 2026-12-28｜總主責與工單代理的分工

使用者最新指示「總主責只負責派工，不是自己的工單不驗收、不寫程式，只看結果說話」適用全部工單，取代首次任命中涉及總主責親自執行他人工單的部分。總主責負責派工、追蹤交付與回報結果。對其他代理承辦的工單，總主責不寫程式、不代測、不代驗收。原主責實作、自測及補正，原獨立審查者鎖定版本複驗。行政紀錄依兩方交付及 CI 結果更新，缺件交回責任人。最終放行由使用者裁決。既有分工、A 與 B 的授權範圍及所有驗收門檻不變。

## 2026-12-28｜使用者放行 BK-06 木棧道

使用者明確裁決「BK-06放行」。本次只放行 [BK-06 #7](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/7) 的受審版本。原主責 GPT-6.3 Astra 在 `bundle-b-astra` 完成補正，版本 [c74faf5b34239c6e9f58be8a8cf66e157494d57a](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/c74faf5b34239c6e9f58be8a8cf66e157494d57a)。

- GPT-6.2 Astra 在 `review/bk-06-astra` 的[初審 0e3e4452f817c73c28b51f15f8f473fbb0ecb74d](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/0e3e4452f817c73c28b51f15f8f473fbb0ecb74d/docs/bangka-3d/reviews/BK-06-review.md) 指出 R1 與 R2。原審查者在 `review/bk-06-astra-recheck` 的[複驗 eb9a4a4a0f556258b99107d6a7ab1d9a1f140bfc](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/eb9a4a4a0f556258b99107d6a7ab1d9a1f140bfc/docs/bangka-3d/reviews/BK-06-review.md) 確認兩項通過，涵蓋發布失敗時保留舊包及退件診斷。本票無須再補正。
- BK-03 維持限定放行。BK-05 的 Claude 審查指令已提供，待回報。保留 BK-04 工具證據缺件、直接開啟離線檔、真機觸控與 E1／E2／E5 待驗。詳見[交接](HANDOFF.md)。
- 本次裁決只解除 BK-07 的 BK-06 前置。包 B 與 G1 均未放行，BK-07 未啟動。未變更其他工單的分工、相依或放行條件，未授權合併、關票或部署。

## 2026-12-28｜包 D 有條件通過，包 E 可派

使用者裁決「包D有條件通過，包E可派」。依本輪調度紀錄，包 C（BK-07）由小卡進行中，進度不擋包 D。這次准許包 E 接續，取代先前等待 C 完成才安排 D、E 的開工順序。G1、G2 仍須分別取得證據與裁決。

- **包 D** 包含 BK-08、09、10、13。GPT-6.3 Astra 交付 `bundle-d-astra` [3327d02fe9b79e97c86f14f58f2b87aeec42a0bc](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/3327d02fe9b79e97c86f14f58f2b87aeec42a0bc)。依[主責取證紀錄](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/3327d02fe9b79e97c86f14f58f2b87aeec42a0bc/docs/bangka-3d/evidence/BK-13/implementation/README.md)，保留裝置、直接離線開檔、完整 T1、E2 冷載及 E5 五輪待驗。未將有條件通過列為四票全面驗收或遠端 CI 通過。
- **包 E** 包含 BK-11、12。依 [#44 分工](AI-ASSIGNMENTS.md)，agy 主責，以 Orchestrator Neon 開 swarm。由 GPT-6.3 Astra 整合 `index.html`，小卡獨立審查。指令備妥待使用者轉交，尚未確認送達。
- **前次待辦更新** 包 A 的 agy 已在 [1eacd49](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/1eacd499a6686b65c4d1a1bc5b84b3146ff88727) 補交 BK-01、02、04 工具清單。包 B 的 BK-05 已收到 [Claude 限模擬範圍接受的報告](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/b5d4760cc81b8edf784c13972d7bce5d30b2d74d/docs/bangka-3d/reviews/BK-05-review.md)，BK-06 維持使用者放行。各分支取證適用版本見[交接](HANDOFF.md)。未據此代簽整包驗收、核准合併或啟動包 F。
