import test from 'node:test';import assert from 'node:assert/strict';import {ProbeCache} from '../src/probe-cache.ts'
test('only two cube probes survive toggling; evictions and context loss dispose each once',()=>{const c=new ProbeCache(2),disposed=[],built=[];const get=k=>c.get(k,()=>{built.push(k);return {dispose:()=>disposed.push(k)}})
get(1);get(0);get(1);get(2);get(2);assert.deepEqual(built,[1,0,2]);assert.deepEqual(disposed,[0]);c.clear();assert.deepEqual(disposed,[0,1,2]);get(1);assert.equal(built.length,4)})
