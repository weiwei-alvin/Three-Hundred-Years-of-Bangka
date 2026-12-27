# 25: 跟隨轎子找到油燈

**Ticket ID**　BK-25　 **GitHub Issue**　[#26](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/26)

**Parent Spec**　[BKG-3D｜《艋舺三百年》四幕半寫實視覺與行動探索升級](../02-spec.md) · [#1](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/1)

**Phase**　4　 **Priority**　P1

**Status:** ready-for-agent

> 工票已發布。實作另行啟動，有前置工票時須等其驗收完成。

**What to build:** 學生在行進路線辨識轎子，再找到固定的油燈。

**Blocked by:** [BK-14｜G2 以完整河岸課堂決定能否擴幕](14-gate-bank.md) [#15](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/issues/15)

**規格對照**　A2、C4、D3、F2、T1　｜　使用者故事 15、23、37

**本票主要詞卡**　轎子（act3-sedan-chair）、油燈（act3-oil-lamp）

## Acceptance Criteria

- [ ] 轎子在街道內移動，起中末三位置的徽記與選取體同步。
- [ ] 油燈在關閉發光效果時仍可辨，兩物可各取一次。
- [ ] 跟隨移動未穿牆或困住學生，關卡片後可續行。
- [ ] 每個列出的 ID 在正式版及輕量版均可由合法位置取得，複習不重計。新資產符合 NT$0、B1–B3 及 T2，按裝置核 E1，舊版簡模仍可用。

## 驗證方式

在三時點點轎子並沿路前往油燈，核日誌與兩次得分。從網站入口驗證，不以直接操作內部計分狀態代替。從輸入清單重新產生製品，核對該票範圍的合格與不合格輸入。

## 預期交付成果

可跟隨的街景路線與動件命中紀錄。範圍限上述行為，沿用已驗收的其他場景及替代素材。
