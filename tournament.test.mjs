import test from 'node:test';
import assert from 'node:assert/strict';
import {schedule, rank} from './tournament.mjs';

const heads=Array.from({length:8},(_,id)=>({id,half:id<4?1:2,first:id%2?'rear':'front'}));
const lots=heads.map(h=>h.id);
test('two 96-pair sessions with independent roving and separate halves',()=>{
  for (const final of [false,true]) {
    const players=final?heads.slice(0,2):heads;
    const trials=schedule(players,final);
    assert.equal(trials.length,96);
    assert.ok(trials.every(t=>t.db.every(g=>g>=-3 && g<=3)));
    for (const h of players) {
      const own=trials.filter(t=>t.id===h.id);
      assert.equal(own.length,final?48:12);
      if (!final) {
        assert.equal(own[0].group,h.first);
        assert.equal(trials.indexOf(own[0])<48,h.half===1);
      }
      for (const g of ['front','rear','side'])
        assert.equal(own.filter(t=>t.group===g).length,final?16:g==='side'?0:6);
      for (const az of [90,-90]) assert.equal(own.filter(t=>t.az===az).length,final?8:0);
    }
  }
});
test('minimum beats total, Holm includes both tails and both heads',()=>{
  const trials=schedule(heads.slice(0,2),true);
  for (const id of [0,1]) for (const group of ['front','rear','side']) {
    const k=id===0?10:group==='rear'?0:16;
    trials.filter(t=>t.id===id && t.group===group).forEach((t,i)=>t.correct=i<k);
  }
  const [winner,other]=rank(trials,lots,true);
  assert.equal(winner.id,0);
  assert.equal(winner.scores.front.verdict,'open');
  assert.equal(other.scores.rear.verdict,'reversed');
  assert.equal(other.scores.front.holm,12/65536);
});
