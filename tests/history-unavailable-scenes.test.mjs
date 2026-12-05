import test from 'node:test';
import assert from 'node:assert/strict';
import {selectUnavailableSceneWindow} from '../extension/history-preview-unavailable.mjs';
test('unavailable scene budget chooses center and neighboring visible cards',()=>{
 const entries=Array.from({length:25},(_,i)=>({art:i,center:100+i*100}));
 assert.deepEqual(selectUnavailableSceneWindow(entries,1300),[11,12,13]);
 assert.deepEqual(selectUnavailableSceneWindow(entries,100),[0,1]);
 assert.deepEqual(selectUnavailableSceneWindow(entries,2500),[23,24]);
 assert.deepEqual(selectUnavailableSceneWindow([],500),[]);
 for(let y=0;y<3000;y+=17)assert.ok(selectUnavailableSceneWindow(entries,y).length<=3);
});
