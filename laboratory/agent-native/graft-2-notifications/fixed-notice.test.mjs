import {test} from 'node:test';
import assert from 'node:assert/strict';
import {discover, inspect, validate, resolve, preflight, compose, lookup, signal} from '../../../redown-mini/src/presentation.mjs';
const id='fixed-native-success';
test('fixed optional visual is separate from protected outcome',()=>{
 const {defaults}=discover();
 assert.equal(resolve(defaults,id,'open').eligible,false);
 const on=preflight(defaults,{action:'set',id,context:'open',value:true}).next;
 assert.equal(compose(on,id,'open').text,'File saved.');
 assert.equal(compose(on,id,'open').path,'redown-cluddy-outline-lab/originals/success-cloud-mascot.png');
 assert.equal(resolve(on,id,'closed').eligible,false);
 assert.equal(inspect('saved').status,'automation');
 assert.equal(lookup(signal({type:'save',kind:'native',state:'complete'})).id,'saved');
 assert.equal(lookup(signal({type:'save',kind:'native',state:'failed'})).id,'save-failed');
 assert.equal(preflight(on,{action:'mute'}).next.open[id],true);
 assert.equal(compose(preflight(on,{action:'mute'}).next,id,'open').reason,'master');
});
test('legacy preference migration retains explicit settings',()=>{
 const {defaults}=discover();const old=structuredClone(defaults);
 delete old.open[id];old.open.master=false;old.visual.palette='night';
 const next=validate(old);assert.equal(next.open[id],false);assert.equal(next.open.master,false);assert.equal(next.visual.palette,'night');
 assert.throws(()=>validate({...old,open:{...old.open,unexpected:true}}));
});
