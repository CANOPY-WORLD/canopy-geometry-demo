import test from 'node:test';
import assert from 'node:assert/strict';
import {groupDots} from '../london/map-dots.js';
import {readFile} from 'node:fs/promises';

test('the landmark pivot uses the grid origin and north-up row order',()=>{
  const [dot] = groupDots([{x:-4500,y:1500}],-2,8,.5);
  assert.equal(dot.x,1.5);
  assert.equal(dot.y,2.5);
});
test('overlapping dots split with zoom and keep each landmark selectable',()=>{
  const marks = ['a','tower_bridge','b'].map((id,i)=>({id,x:i*60,y:0}));
  const scaled = groupDots(marks,0,8,.1);
  assert.equal(scaled.length,1);
  assert.equal(scaled[0].marks[0].id,'tower_bridge');
  assert.deepEqual(marks.map(m=>m.id),['a','tower_bridge','b']);
  assert.equal(groupDots(marks,0,8,.05).length,3);
});
test('all local landmarks occur exactly once at every marker scale',async()=>{
  const data = JSON.parse(await readFile(new URL('../london/landmarks.json',import.meta.url)));
  const marks = data.landmarks.map(({key:id,worldPose:[x,y]})=>({id,x,y}));
  for (const spacing of [1.5,.5,.1,.04]) {
    const dots = groupDots(marks,-18,25,spacing);
    assert.deepEqual(dots.flatMap(d=>d.marks.map(m=>m.id)).sort(),marks.map(m=>m.id).sort());
  }
});

test('expanded maps draw each pivot separately, including identical coordinates',()=>{
  const marks = ['first','second','third'].map((id,i)=>({id,x:i===2?1:0,y:0}));
  const points = groupDots(marks,0,8,0);
  assert.deepEqual(points.map(p=>p.marks),marks.map(mark=>[mark]));
  assert.deepEqual(points.map(p=>p.x),[4,4,4.001]);
  assert.equal(groupDots(marks,0,8,.5).length,1);
});
