# 10: 沿蘆葦岸看見水紋、晨霧與岸線

**Ticket ID**　BK-10　 **GitHub Issue**　[#11](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/11)

**Parent Spec**　[BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級](../02-spec.md) · [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)

**Phase**　2　 **Priority**　P0

**Status:** ready-for-agent

> 工票已發布。實作另行啟動，有前置工票時須等其驗收完成。

**What to build:** 走到岸邊能分辨水、濕泥、草岸與遠景，也能找到蘆葦。

**Blocked by:** [BK-07｜G1 在手機上驗證可授課的渡口](07-gate-one.md) [#8](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/8)

**規格對照**　A1、A2、A4、C2、D1、E3、F2、T1　｜　使用者故事 1、5、32、37

**本票主要詞卡**　蘆葦（act1-reeds）

## Acceptance Criteria

- [ ] 水紋不遮沒棧道或帆影，晨霧在低階關閉後焦點不變。
- [ ] 草叢重複使用幾何或實例，僅指定蘆葦可計分。
- [ ] 岸線不能踏入水面，沿棧道仍能前進，退回 Canvas 可辨認目標。
- [ ] 每個列出的 ID 在正式版及輕量版均可由合法位置取得，複習不重計。新資產符合 NT$0、B1–B3 及 T2，按裝置核 E1，舊版簡模仍可用。

## 驗證方式

沿兩側岸線嘗試越界，在高低畫質各旋轉並點蘆葦，比對繪製量。從網站入口驗證，不以直接操作內部計分狀態代替。從輸入清單重新產生製品，核對該票範圍的合格與不合格輸入。

## 預期交付成果

可走的河岸、蘆葦詞卡路徑與兩級水景對照。範圍限上述行為，沿用已驗收的其他場景及替代素材。
