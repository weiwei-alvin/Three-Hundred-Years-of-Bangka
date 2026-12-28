# 工單進度

2026-12-28（台北）｜[接管稽核與證據](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/4696bf6e16c3127e5faa8fd28674cd9f6c45de39/docs/bangka-3d/audit-20261228/README.md) · [交接](HANDOFF.md) · [分工](AI-ASSIGNMENTS.md) · [相依圖](04-dependencies.md)

[父規格 #1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1) 另計。37 張子議題均 open。以下依使用者裁決與具名交付記錄進度，前置以 BK 號表示。角色欄保留原工單紀錄，後續人選依使用者最新指派及 [#44 分包表](AI-ASSIGNMENTS.md) 核對。

**本輪只新增 BK-06 放行。** BK-03 維持限定放行，BK-01、02、04、05 有交付紀錄，本輪未裁決這四票。BK-07–37 共 31 張沿用未開工紀錄。包 B 與 G1 均未放行，詳見[決策](DECISIONS.md)。

| 工單 | Phase | 原工單主責 | 原工單審查 | 直接前置 | 狀態、阻礙與證據 |
|---|---:|---|---|---|---|
| [BK-01](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/2) 鎖定四幕教學與開場基線 | 0 | GPT-6.2 Sol | GPT-6 Luna | 無 | 舊版 [Luna 複驗](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/f430df76a055a1c522b1946b4218b7c70268da25) 的 A4 偏差已有後續[鏡位補正 #43](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/pull/43) 合併。[Antigravity 報告](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed1ab467c758459c18ab612d5cd1e8737e2adc0d/docs/bangka-3d/reviews/BK-01-review.md) 限定模擬重現與鏡位範圍。 |
| [BK-02](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/3) 用渡口證明換外觀仍能點對詞卡 | 0 | Claude | GPT-6.1 Terra | 01 | [前檢](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/4696bf6e16c3127e5faa8fd28674cd9f6c45de39/docs/bangka-3d/audit-20261228/README.md#bk-02) 後已有 agy 的[包 A 交付](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/4f80ed6d03e0a4fdd5644cccac03071e43b45771)。 |
| [BK-03](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/4) 讓一件自製陶罐通過零元審核與署名 | 0 | Gemini | Claude | 無 | 已驗收 · 使用者裁決 B 限定陶罐最小樣本。#4 仍 open。使用者回報 Claude 完成 B-2，Gemini 收件待確認。[保留事項](DECISIONS.md) · [版本及限制](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/4696bf6e16c3127e5faa8fd28674cd9f6c45de39/docs/bangka-3d/audit-20261228/README.md#bk-03) |
| [BK-04](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/5) 讓單檔輕量版離線走完四幕 | 0 | Claude | GPT-6.2 Sol | 01 | agy 已交[包 A 單檔](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/4f80ed6d03e0a4fdd5644cccac03071e43b45771/docs/bangka-3d/bk04/README.md)。BK-06 複驗所用版本仍缺 BK-04 implementation manifest，直接開檔與真機待驗。 |
| [BK-05](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/6) 同站載入渡口樣本並在故障時繼續探索 | 1 | GPT-6.3 Astra | Claude | 02 | [包 B 已交付](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/c74faf5b34239c6e9f58be8a8cf66e157494d57a)。已提供 Claude 審查指令，待回報。 |
| [BK-06](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/7) 重建一座能走到底的木棧道 | 1 | GPT-6.3 Astra | GPT-6.2 Astra | 03、05 | **使用者已放行** [bundle-b-astra @ c74faf5](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/commit/c74faf5b34239c6e9f58be8a8cf66e157494d57a)。[R1、R2 複驗通過](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/eb9a4a4a0f556258b99107d6a7ab1d9a1f140bfc/docs/bangka-3d/reviews/BK-06-review.md)。保留[跨票及裝置待辦](HANDOFF.md)。 |
| [BK-07](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/8) G1 在手機上驗證可授課的渡口 | 1 | GPT-6.1 Terra | GPT-6.2 Sol | 04、06 | 未啟動。06 已放行，仍須核對 04、包 A／B 交付及開工授權。G1 未放行。 |
| [BK-08](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/9) 讓左側榕樹能近看又不擋河景 | 2 | GPT-6.3 Astra | GPT-6.1 Terra | 07 | 未開工 · 等前置驗收 |
| [BK-09](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/10) 從棧道辨別帆船與獨木舟 | 2 | GPT-6.3 Astra | Gemini | 07 | 未開工 · 等前置驗收 |
| [BK-10](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/11) 沿蘆葦岸看見水紋、晨霧與岸線 | 2 | GPT-6.3 Astra | GPT-6.1 Terra | 07 | 未開工 · 等前置驗收 |
| [BK-11](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/12) 比較茅草屋與草寮的使用方式 | 2 | GPT-6.2 Astra | Gemini | 07 | 未開工 · 等前置驗收 |
| [BK-12](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/13) 在岸邊找到漁網、陶罐與扁擔 | 2 | GPT-6.2 Sol | GPT-6.1 Terra | 07 | 未開工 · 等前置驗收 |
| [BK-13](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/14) 讓河岸在低效能裝置上自動降級 | 2 | GPT-6.3 Astra | Claude | 07 | 未開工 · 等前置驗收 |
| [BK-14](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/15) G2 以完整河岸課堂決定能否擴幕 | 2 | GPT-6.2 Astra | GPT-6.1 Terra | 08、09、10、11、12、13 | 未開工 · 等前置驗收 |
| [BK-15](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/16) 跟著香火袋從夜色走到廟埕 | 3 | GPT-6.3 Astra | Gemini | 14 | 未開工 · 等前置驗收 |
| [BK-16](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/17) 從廟埕看懂初建與落成時序 | 3 | GPT-6.3 Astra | Gemini | 14 | 未開工 · 等前置驗收 |
| [BK-17](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/18) 從廟門分辨石獅與龍柱 | 3 | GPT-6.2 Astra | Gemini | 16 | 未開工 · 等前置驗收 |
| [BK-18](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/19) 在供桌前辨認香爐、籤與供桌 | 3 | Claude | GPT-6.1 Terra | 14 | 未開工 · 等前置驗收 |
| [BK-19](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/20) 走訪燈籠、青草攤和戲台 | 3 | Gemini | GPT-6.2 Sol | 14 | 未開工 · 等前置驗收 |
| [BK-20](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/21) 交付能分清傳說與史實的龍山寺導覽 | 3 | Claude | Gemini | 15、17、18、19 | 未開工 · 等前置驗收 |
| [BK-21](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/22) 沿清代街屋走過連續遮簷 | 4 | GPT-6.3 Astra | Gemini | 14 | 未開工 · 等前置驗收 |
| [BK-22](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/23) 在井邊比較磚、木和石板 | 4 | GPT-6.2 Astra | GPT-6.1 Terra | 14 | 未開工 · 等前置驗收 |
| [BK-23](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/24) 在茶行前讀懂店招 | 4 | Claude | GPT-6.1 Sol | 21 | 未開工 · 等前置驗收 |
| [BK-24](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/25) 用米袋和算盤完成米行辨物 | 4 | GPT-6.2 Sol | GPT-6.1 Terra | 21 | 未開工 · 等前置驗收 |
| [BK-25](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/26) 跟隨轎子找到油燈 | 4 | GPT-6.2 Sol | GPT-6.1 Terra | 14 | 未開工 · 等前置驗收 |
| [BK-26](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/27) 交付可走通的清領商街課程 | 4 | Claude | Gemini | 22、23、24、25 | 未開工 · 等前置驗收 |
| [BK-27](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/28) 從街角辨認八角樓入口 | 5 | GPT-6.3 Astra | Gemini | 14 | 未開工 · 等前置驗收 |
| [BK-28](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/29) 沿市場側路看見十字平面與攤位 | 5 | GPT-6.2 Astra | GPT-6.1 Terra | 14 | 未開工 · 等前置驗收 |
| [BK-29](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/30) 比較人力車和腳踏車的移動空間 | 5 | GPT-6.2 Astra | Gemini | 14 | 未開工 · 等前置驗收 |
| [BK-30](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/31) 沿著電燈找到郵筒 | 5 | GPT-6.2 Sol | Gemini | 14 | 未開工 · 等前置驗收 |
| [BK-31](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/32) 比較喫茶店與廣告塔的年代 | 5 | Gemini | Claude | 14 | 未開工 · 等前置驗收 |
| [BK-32](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/33) 把電車軌道變成未實現計畫的線索 | 5 | Gemini | GPT-6.2 Sol | 14 | 未開工 · 等前置驗收 |
| [BK-33](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/34) 完成市場街區與結算導覽 | 5 | Claude | GPT-6.1 Terra | 27、28、29、30、31、32 | 未開工 · 等前置驗收 |
| [BK-34](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/35) 驗證兩種製品都能上完整四幕課程 | 6 | GPT-6.2 Sol | GPT-6 Luna | 20、26、33 | 未開工 · 等前置驗收 |
| [BK-35](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/36) 連續五輪切幕仍可探索和複習 | 6 | GPT-6.2 Astra | Claude | 20、26、33 | 未開工 · 等前置驗收 |
| [BK-36](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/37) 從清單重建兩版並核對發行資格 | 6 | Claude | Gemini | 20、26、33 | 未開工 · 等前置驗收 |
| [BK-37](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/38) 用同一版號做最後課堂驗收與回復演練 | 6 | GPT-6.2 Sol Work | Claude | 34、35、36 | 未開工 · 等前置驗收 |
