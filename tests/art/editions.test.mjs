import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

// JSON.stringify(DATA.cards) from f521fbb, also usable in a shallow checkout.
const base='f7ab3ba735a0224414853e4a64ef2ee19372f4ba3ebd2c0cd7c15bb84ece3abd';
const cards=html=>JSON.parse(html.match(/^const DATA=(.*);$/m)[1]).cards;
for(const file of ['index.html','dist/bangka-lite.html']){
  const html=readFileSync(file,'utf8');
  test(file+' keeps all 40 cards and labels the temple legend and completion separately',()=>{
    assert.equal(cards(html).length,40);
    assert.equal(createHash('sha256').update(JSON.stringify(cards(html))).digest('hex'),base);
    assert.ok(html.includes('1738 動工')&&html.includes('1740 本殿落成'),'missing construction interval');
  });
}
