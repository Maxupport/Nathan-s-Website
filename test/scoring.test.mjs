import test from 'node:test';
import assert from 'node:assert/strict';
import { grade, evaluate, report } from '../src/lib/life-check/scoring.mjs';

test('letter boundaries use unrounded internal scores', () => {
  for (const [score, letter] of [[0,'C−'],[19.99,'C−'],[20,'C'],[30,'C+'],[40,'B−'],[50,'B'],[60,'B+'],[69.99,'B+'],[70,'A−'],[80,'A'],[90,'A+'],[100,'A+']]) assert.equal(grade(score).grade,letter);
  for (const invalid of [-1,101,NaN,Infinity]) assert.throws(() => grade(invalid));
});
test('weights reflect selected priorities and cannot hide a low career result', () => {
  const answers = [0,0,0,...Array(15).fill(3)];
  const weighted = evaluate(answers,['career','self']);
  const other = evaluate(answers,['family','self']);
  assert.ok(weighted.total < other.total);
  assert.equal(weighted.careerInvitation,true);
  assert.deepEqual(weighted.priority.map(d=>d.id),['career']);
});
test('skipped answers are excluded, partial dimensions are identified', () => {
  const answers = [null,null,null,3,null,null,...Array(12).fill(3)];
  const result = report(answers,['career','finance']);
  assert.equal(result.overall.grade,'A+');
  assert.equal(result.dimensions[0].grade,'—');
  assert.equal(result.dimensions[1].estimated,true);
  assert.throws(() => evaluate([...Array(6).fill(3),...Array(12).fill(null)],['career','finance']),/至少回答四個/);
});
test('malformed answers and priorities are rejected', () => {
  for (const invalid of [[],Array(18).fill(-1),Array(18).fill('3'),Array(18).fill(4),Array(18).fill(1.2)]) assert.throws(() => evaluate(invalid,['career','self']));
  for (const invalid of [[],['career'],['career','career'],['fake','self']]) assert.throws(() => evaluate(Array(18).fill(2),invalid));
});
test('public report never contains numeric satisfaction scores', () => {
  const result = report(Array(18).fill(1),['career','self']);
  const serialized = JSON.stringify(result);
  assert.ok(!/"(?:score|total|weight|answers)":/.test(serialized));
  assert.ok(result.dimensions.every(d=>typeof d.grade==='string'));
  assert.equal(report(Array(18).fill(3),['career','self']).priority.length,0);
  assert.equal(report(Array(18).fill(0),['career','self']).strength.length,0);
});
