# pipeline/raw/ — B3 原始素材隔離區（僅登錄中繼資料）

依據《艋舺三百年》核准規格 **B1 / B2 / B3**，本目錄代表三層分級的第一層（原始隔離區），用來記錄外部候選素材與自製來源的稽核線索：

1. **禁止存放未獲准原檔**：任何尚未通過商用授權、改作權、再散布權、附屬貼圖與年代查核的外部模型或照片，不得下載至此處，也不得公開發布。
2. **本票實際案例**：外部候選 `act1-prop-clay_pot_ext_tanitxr-v1-raw`（Sketchfab *Large clay pot (Tanit XR building kit)*）在頁面條款階段即因 `CC BY-NC-SA`（不可商用＋相同方式分享隔離）及地域／年代不符退件，**未下載原檔**，僅於 `pipeline/inputs/registry.json` 保留可追溯紀錄。
3. **三層分流**：
   - `pipeline/raw/`：原始來源說明與隔離區（不進入公開發布包）
   - `pipeline/processed/`：重建與檢查用暫存區（驗證失敗即立即清空，不殘留不合格檔案）
   - `pipeline/release/current/`：通過全部閘門的現行可發布樣本包（含署名預覽與清單）
   - `pipeline/release/history/`：歷次合格版本快照，供回復與追溯比對
