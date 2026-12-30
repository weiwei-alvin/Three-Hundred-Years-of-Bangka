# 第二幕｜龍山寺傳說

[四幕索引](gpt_index.md) · [1B 研究報告](../notes/gpt_1B-narrative-inventory.md) · [來源與標記](../gpt_sources.md)

[notes] 1738 年，建築跨期示意。參照[開場畫面](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/docs/bangka-3d/bk01/act1-fix/matrix/1024x768/act2-opening.png)、[日間畫面](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/docs/bangka-3d/bk01/act1-fix/matrix/1024x768/act2-day.png)與[顯示詞卡](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/docs/bangka-3d/bk01/act1-fix/routes/390x844-40-1/cards.json)。

## 玩家經驗

- [notes] **看見**　夜色裡，樹下掛著一個發光的紅袋，後方可見香煙與廟門。天亮後，右前方供桌上的三盤供品變得清楚。
- [notes] **行動**　可以先點紅袋，也可以等待日光再探索廟埕。開啟詞卡時場景時間暫停。
- [notes] **回應**　可操作時間累計約四秒後開始起霧，隨後轉為日景。即使沒有點香火袋也會天亮。找到六張不同的卡即可換幕。
- [implied] **敘事切入點**　吸引注意的是發光的袋子。白天仍能看見的供品，則適合追問準備東西的人有哪些習慣。

## 資料邊界

[notes] 發光香火袋屬地方傳說。遊戲顯示的寺史補充區分 1738 年動工與 1740 年正殿落成。畫面不能當成初建樣貌的證據。

## B1　香火袋 · incense pouch

[notes] `act2-incense-pouch` · [模型與掛點](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/index.html#L710-L718) · [原始詞卡](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/index.html#L123) · [24 張樣本](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/docs/bangka-3d/bk01/act1-fix/routes/390x844-24-1/result.json)有收集此卡。

[notes] **模型已有**　紅色袋身掛在枝條下，正面有金色菱形，底下有兩條垂飾。暖光隨時間明暗變化，夜間其他標記較暗。

[notes] **玩家讀到的附註**　LEGEND · 傳說

> LEGEND: a traveler hung his pouch on the banyan tree, and it glowed at night.

[implied] **可以聯想到**　第一幕的提示在此有了對照。第二幕即使沒找到第一幕榕樹也能看見袋子，因此「認出來」取決於玩家自己的記憶。

[implied] **仍然看不見**　傳說提到旅人掛上香火袋，沒有說明他為何掛上、是否知道袋子發光。遊戲也沒有辨認前一幕收集狀態的專屬回應。

[new] **候選痕跡，尚未實作**　讓袋口繩結略歪，袋身留一道異色補線。這是虛構的生活細節，不能寫進傳說原文。

## B2　供桌 · offering table

[notes] `act2-altar-table` · [模型與掛點](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/index.html#L763-L765) · [原始詞卡](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/index.html#L123) · [24 張樣本](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/docs/bangka-3d/bk01/act1-fix/routes/390x844-24-1/result.json)未收集此卡。

[notes] **模型已有**　紅桌上並排三盤供品，兩側橘色、中央紅色。模型可辨認堆疊與顏色，詞卡另提到糕餅和花。

[notes] **玩家讀到的附註**　FIELD NOTE · 艋舺小記

> Fruit, cakes, and flowers express gratitude.

[implied] **可以聯想到**　供品擺放的方式可能透露準備者平常做事的習慣。

[implied] **仍然看不見**　現有畫面無法確認誰準備、選擇供品的理由，或這些食物與家人的關係。

[new] **候選痕跡，尚未實作**　最上面一顆水果略歪，底下塞一小片摺紙墊穩。這是個人的小動作，民俗與年代適切性仍待考證。

[notes] [夜轉日判斷](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/index.html#L967-L981)與[時間暫停條件](https://github.com/weiwei-alvin/Three-Hundred-Years-of-Bangka/blob/ed4c81db6c1a11d30e7a696950f0e576643fe3cf/index.html#L1125-L1128)均未將點選香火袋列為前提。
