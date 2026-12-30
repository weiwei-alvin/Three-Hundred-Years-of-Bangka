# 第四幕｜日治西門紅樓

[四幕索引](gpt_index.md) · [1B 研究報告](../notes/gpt_1B-narrative-inventory.md) · [來源與標記](../gpt_sources.md)

[notes] 1908 年，含跨年代教學想像。參照[開場畫面](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/docs/bangka-3d/bk01/act1-fix/matrix/1024x768/act4-opening.png)與[顯示詞卡](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/docs/bangka-3d/bk01/act1-fix/routes/390x844-40-1/cards.json)。

## 玩家經驗

- [notes] **看見**　暮色中，八角樓的拱窗透出暖光。畫面左前方立著紅郵筒，地面兩條軌道橫過街道。
- [notes] **行動**　玩家可以查看市場外圍與攤位、點選街道設施。郵筒沒有投信操作，軌道沒有乘車操作。
- [notes] **回應**　路燈隨場景時間依序亮起。收集六至九張時可按 Finish journey。第十張詞卡關閉後自動結算，整輪總數可為 24 至 40 張。
- [implied] **敘事切入點**　郵筒使人想到遠方的收件人。軌道則提醒玩家，城市的過去也包括人們想過、卻沒有實現的事。

## 資料邊界

[notes] 現行遊戲把 1928 年未實現的市電計畫放進 1908 年街景。原作明示為想像情境，核准規格 D4 要求未來改用計畫圖。

## D1　郵筒 · postbox

[notes] `act4-postbox` · [模型與掛點](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/index.html#L911-L914) · [原始詞卡](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/index.html#L123) · [24 張樣本](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/docs/bangka-3d/bk01/act1-fix/routes/390x844-24-1/result.json)未收集此卡。

[notes] **模型已有**　紅色圓筒有較寬的頂蓋、黑色投信口與淺色牌面。開場從左前方即可辨認。

[notes] **玩家讀到的附註**　FIELD NOTE · 艋舺小記

> The round red postbox is a Japanese-era design.

[implied] **可以聯想到**　投信這個用途自然指向一個不在場的收件人。它也很容易引出遺書或失聯的熟悉套路。

[implied] **仍然看不見**　場景未提供寄件人、信件、收件人或投遞結果。詞卡描述日治風格，不能證實這一型郵筒當年就在此處。

[new] **候選痕跡，尚未實作**　投信口下緣磨白，告示一角微翹。先留下經常有人來用的痕跡，暫不賦予任何特定的信件情節。

## D2　電車軌道 · tram track

[notes] `act4-tram-track` · [模型與掛點](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/index.html#L921-L923) · [原始詞卡](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/index.html#L123) · [24 張樣本](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/docs/bangka-3d/bk01/act1-fix/routes/390x844-24-1/result.json)未收集此卡。

[notes] **模型已有**　兩條平行金屬軌道橫過紅樓前方。點卡時，顯示端會覆寫原始資料中誤導性的通車描述。

[notes] **玩家讀到的附註**　HISTORICAL CONTEXT · 史實補充

> Imagined scene. Taipei’s 1928 tram proposal was never built. 此處軌道為情境想像，臺北 1928 年市電計畫並未實現。

[implied] **可以聯想到**　玩家可能在讀卡前把地面軌道當成當時確有通車的證據。如果錯過這張卡，也可能錯過英文更正。

[implied] **仍然看不見**　目前從軌道外觀本身看不出計畫未實現。操作說明有中文警語，但無法保證不讀中文的玩家能理解。

[new] **候選痕跡，尚未實作**　沿用 D4 已核准的計畫圖方向，可加折痕、鉛筆修改線和重疊草案，並明標為示意。勿冒充歷史原件或編造等車者的悲劇。

[notes] [詞卡覆寫](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/index.html#L1016-L1023)與[規格 D4](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/docs/bangka-3d/02-spec.md#L90)分別記錄玩家目前讀到的內容與未來顯示方式。
