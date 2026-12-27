# 09: 從棧道辨別帆船與獨木舟

**Ticket ID**　BK-09　 **GitHub Issue**　[#10](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/10)

**Parent Spec**　[BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級](../02-spec.md) · [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)

**Phase**　2　 **Priority**　P0

**Status:** ready-for-agent

> 工票已發布。實作另行啟動，有前置工票時須等其驗收完成。

**What to build:** 學生由岸邊辨別近岸獨木舟與遠帆，移動時仍能各取一張卡。

**Blocked by:** [BK-07｜G1 在手機上驗證可授課的渡口](07-gate-one.md) [#8](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/8)

**規格對照**　A3、A4、C1、D1、F2、T1　｜　使用者故事 1、4、31、36

**本票主要詞卡**　帆船（act1-sailboat）、獨木舟（act1-canoe）

## Acceptance Criteria

- [ ] 兩者輪廓、船體、帆具及水線不同，船型有根據或明標推定。
- [ ] 主帆可點、其餘背景船不多計分，獨木舟有獨立錨點。
- [ ] 擺動及換 LOD 時無漂離徽記或水面穿透，取得兩個不同 ID。
- [ ] 每個列出的 ID 在正式版及輕量版均可由合法位置取得，複習不重計。新資產符合 NT$0、B1–B3 及 T2，按裝置核 E1，舊版簡模仍可用。

## 驗證方式

在岸邊及棧道各點兩船，觀察完整擺動週期及無增強包時的結果。從網站入口驗證，不以直接操作內部計分狀態代替。從輸入清單重新產生製品，核對該票範圍的合格與不合格輸入。

## 預期交付成果

雙船場景、船型判讀及導航紀錄。範圍限上述行為，沿用已驗收的其他場景及替代素材。
