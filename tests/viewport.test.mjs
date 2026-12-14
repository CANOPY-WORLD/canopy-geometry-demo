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
