# BK-38 人物接入契約

本票只放置場景接點。人物資產由 agy 提交。五個位置皆為教學示意，不能作為特定年代有人在該處活動的史證。第四幕仍是 1908 年紅樓，現代對照不加入人物。

|幕|位置 ID|角色|腳底世界座標（m）|Y 軸旋轉（rad）|動線|
|---|---|---|---|---:|---|
|河岸|bank-fisher|漁夫|7.35, 0, -1.45|-2.74|獨木舟右岸，避開棧道|
|河岸|bank-porter|挑夫|-8.15, 0, 6.2|1.92|西側住屋外，面向渡口|
|廟埕|court-pilgrim|香客|1.7, 0, 0.32|-2.82|香爐右前側，朝向正殿|
|商街|tea-merchant|商人|-4.1, 0, -1.25|1.25|茶行外側，避開井與轎子軸線|
|市場|market-merchant|商人|8.15, 0, 6.2|-1.30|東側攤位前方，朝向廣場|

## agy 交付

- 以 `assets/people/manifest.json` 的 slots 為準。單位公尺、+Y 朝上、人物面向 +Z、雙腳中心在原點，建議身高 1.65–1.75 m。靜態個體含負載局部包圍盒須在 X ±0.95、Y −0.02 至 2.10、Z ±0.55 m 內。站位與尺寸為估值，優先縮小負載，勿修改教學物件。
- 目前 publishedAssets 為空，asset 一律 null。正式模型另交來源、作者、年代依據及不確定性、商用和重散布權、零素材費、SHA-256、本機路徑、三角形與貼圖預算及可重建證據。審查前不得標示為已發布。
- 在正式頁完成啟動前提供 `window.bangkaResidents` 函式。僅非低階的正式 WebGL 在退幕後邀請。未接供應者時不請求人物模組、清單或模型。使用同站、可取消的載入器，逐項交付獨立所有權的靜態模型。未完成載入與解析由供應方依 signal 收尾。

```js
window.bangkaResidents = async ({act, slots, mount, signal}) => {
  for (const slot of slots) {
    if (!slot.asset || signal.aborted) continue;
    const root = await loadApprovedCopy(slot.asset, signal);
    mount(slot.id, root);
  }
};
```

`loadApprovedCopy` 代表 agy 待交的載入器。不要傳共用幾何、材質、骨架、貼圖或已掛載節點。未掛載的有效 Object3D 一經交付，場景負責釋放，包括重複、尺寸錯誤、切幕後遲到的模型。切幕、相容模式與 effects 降級會取消供應。接點不加入射線、碰撞、單字簿或計分，進入視線保護區會暫時隱藏。實際模型仍須在四幕直橫向手動檢查接地、遮蔽與動線。
