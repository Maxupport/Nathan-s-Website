import test from 'node:test';
import assert from 'node:assert/strict';
import {report} from '../src/lib/life-check/scoring.mjs';
import {importantPreview} from '../src/lib/life-check/preview.mjs';

test('preview reveals the two user choices even when different dimensions score lower',()=>{
  const important=['family','self'];
  const full=report([0,0,0,...Array(15).fill(3)],important);
  assert.ok(full.priority.includes('career'));
  const preview=importantPreview(full,important);
  assert.deepEqual(preview.dimensions.map(d=>d.id),important);
  assert.ok(preview.dimensions.every(d=>d.grade==='A+'));
  assert.equal(preview.overall,undefined);
  assert.equal(preview.summary,undefined);
  assert.equal(preview.priority,undefined);
  assert.equal(preview.careerInvitation,undefined);
});

test('all 15 pairs withhold other interpretations and preserve the complete six-dimension report',()=>{
  const ids=['career','finance','health','family','intimacy','self'];
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
    const chosen=[ids[j],ids[i]],full=report(Array(18).fill(2),chosen);
    full.privateMetadata='do-not-send';
    full.dimensions.forEach(d=>{d.description=`private-${d.id}\n\nextra-${d.id}`;d.action=`action-${d.id}`;d.privateNote='do-not-send';});
    const before=JSON.stringify(full),preview=importantPreview(full,chosen),serialized=JSON.stringify(preview);
    assert.equal(preview.dimensions.length,2);
    assert.deepEqual(preview.dimensions.map(d=>d.id),chosen);
    assert.ok(!serialized.includes('do-not-send'));
    assert.ok(!serialized.includes('extra-'));
    for(const id of ids.filter(id=>!chosen.includes(id))){assert.ok(!serialized.includes(`private-${id}`));assert.ok(!serialized.includes(`action-${id}`));}
    assert.equal(JSON.stringify(full),before);
    assert.equal(full.dimensions.length,6);
    assert.ok(!/"(?:score|total|weight|answers)":/.test(serialized));
  }
});

test('preview preserves skipped and partially answered selected dimensions without inventing results',()=>{
  const answers=[null,null,null,3,null,null,...Array(12).fill(3)];
  const selected=importantPreview(report(answers,['career','finance']),['career','finance']);
  assert.equal(selected.dimensions[0].grade,'—');
  assert.equal(selected.dimensions[0].answeredCount,0);
  assert.equal(selected.dimensions[1].estimated,true);
  assert.equal(selected.dimensions[1].answeredCount,1);
});

test('invalid, duplicate and missing preview choices fail closed',()=>{
  const full=report(Array(18).fill(2),['career','self']);
  for(const selected of [[],['career'],['career','career'],['career','fake']])assert.throws(()=>importantPreview(full,selected));
});
