# 06: 重建一座能走到底的木棧道

**Ticket ID**　BK-06　 **GitHub Issue**　[#7](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/7)

**Parent Spec**　[BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級](../02-spec.md) · [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)

**Phase**　1　 **Priority**　P0

**Status:** ready-for-agent

> 工票已發布。實作另行啟動，有前置工票時須等其驗收完成。

**What to build:** 用參數化木樁、繩結和濕木板替代樣本，從來源重建到網站上點中渡口。

**Blocked by:** [BK-03｜讓一件自製陶罐通過零元審核與署名](03-rights.md) [#4](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/4)、[BK-05｜同站載入渡口樣本並在故障時繼續探索](05-delivery.md) [#6](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/6)

**規格對照**　A1、A2、B2、B3、C1、C2、C3、C4、D1、F2、T1、T2　｜　使用者故事 3、32、34、35、36、37、38

**本票主要詞卡**　渡口（act1-ferry）

## Acceptance Criteria

- [ ] 固定種子重建兩次，GLB 無驗證錯誤，尺寸、錨點、授權及面數一致，符合 E1 單件預算。
- [ ] 用獲准測試件演練外模改向、清理、減面與貼圖壓縮，保留父版本。無授權件不得混入。
- [ ] 從板頭到末端無穿模，濕木、繩結和接觸陰影可辨，點選只開渡口。
- [ ] 每個列出的 ID 在正式版及輕量版均可由合法位置取得，複習不重計。新資產符合 NT$0、B1–B3 及 T2，按裝置核 E1，舊版簡模仍可用。

## 驗證方式

重建並切換兩種 LOD，對照近景、碰撞、詞卡及公開署名。從網站入口驗證，不以直接操作內部計分狀態代替。從輸入清單重新產生製品，核對該票範圍的合格與不合格輸入。

## 預期交付成果

渡口建模參數、最佳化場景包、製品預覽及重建比對。範圍限上述行為，沿用已驗收的其他場景及替代素材。
