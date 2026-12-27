# 05: 同站載入渡口樣本並在故障時繼續探索

**Ticket ID**　BK-05　 **GitHub Issue**　[#6](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/6)

**Parent Spec**　[BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級](../02-spec.md) · [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)

**Phase**　1　 **Priority**　P0

**Status:** ready-for-agent

> 工票已發布。實作另行啟動，有前置工票時須等其驗收完成。

**What to build:** 學生一進場就能走，以自製極簡 GLB 切換渡口，驗證故障及切幕時的安全性。

**Blocked by:** [BK-02｜用渡口證明換外觀仍能點對詞卡](02-binding.md) [#3](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/3)

**規格對照**　C4、E2、E4、E5、F2、F3、T1　｜　使用者故事 3、27、28、37

## Acceptance Criteria

- [ ] 先顯示可點簡模，僅請求當幕，相容的引擎與載入器不重複載入核心。
- [ ] 404、損毀、解碼器缺失及超時均可繼續操作，重試成功不重計分。
- [ ] 切幕後舊回應不再出現，回收其資源。WebGL 中斷仍能在 Canvas 打開原卡。
- [ ] 交付版本、測試環境、可重跑步驟及實際結果。未測項標待驗，無新增付費需求。

## 驗證方式

延遲回應到切幕後，分別注入四種故障與 context loss，對照詞卡和分數。從網站入口驗證，不以直接操作內部計分狀態代替。

## 預期交付成果

可互動的同站渡口樣本、載入時序及故障回放。範圍限上述行為，沿用已驗收的其他場景及替代素材。
