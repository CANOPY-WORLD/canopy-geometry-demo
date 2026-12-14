import test from 'node:test';
import assert from 'node:assert/strict';
import {visibleCells} from '../london/viewport.js';

const grid = Array.from({length:81}, (_,i) => ({x:1+i%9,y:1+Math.floor(i/9)}));
function square(radius) {
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(pair => pair.map(v => 1500+v*radius));
}

test('the selected cell grows to its neighbours when zooming out', () => {
  assert.deepEqual(visibleCells(grid,square(500)),[{x:5,y:5}]);
  assert.equal(visibleCells(grid,square(501)).length,9);
  assert.equal(visibleCells(grid,square(1600)).length,25);
});
test('rotation skips the four corners outside a diamond', () => {
  const cells = visibleCells(grid,[[1500,600],[2400,1500],[1500,2400],[600,1500]]);
  assert.equal(cells.length,5);
  assert.ok(cells.every(c => c.x===5 || c.y===5));
});

import {sheetKeys} from '../london/sheets.js';
import {readdirSync} from 'node:fs';

test('intermediate sheets use floor division across zero and match the published files', () => {
  const keys = sheetKeys([{x:-1,y:0},{x:-4,y:3},{x:0,y:-1},{x:17,y:2}]);
  assert.deepEqual([...keys],['-1_0','0_-1','4_0']);
  const files = readdirSync(new URL('../london/districts/',import.meta.url));
  for (const key of keys) assert.ok(files.includes(key+'.webp'));
});
