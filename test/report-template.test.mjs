import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {report} from '../src/lib/life-check/scoring.mjs';

const source=(await Promise.all(['Code.gs','Report.gs'].map(f=>readFile(new URL('../integrations/life-check/'+f,import.meta.url),'utf8')))).join('\n');
function render(r,name='虛構測試'){const c=vm.createContext({});vm.runInContext(source,c);return c.lcPdfHtml_(r,name,'2026/12/05 12:00');}

test('standard report keeps all six readings, prompts and actions in both curated and fallback paths',()=>{
  for(const copy of [false,true]){
    const r=report(Array(18).fill(2),['career','self']);
    if(copy)r.copyVersion='fixture';
    for(const [i,d] of r.dimensions.entries()){
      d.description=`unique-reading-${i}`;d.prompt=`unique-prompt-${i}`;d.action=`unique-action-${i}`;
    }
    const html=render(r);
    for(const d of r.dimensions)for(const field of ['description','prompt','action'])assert.ok(html.includes(d[field]));
    assert.equal((html.match(/<article>/g)||[]).length,6);
    assert.equal((html.match(/data-page=/g)||[]).length,5);
    assert.equal((html.match(/目前重要面向/g)||[]).length,2);
    assert.match(html,/calendar\.app\.google\/Vr5jfcaB2aAD35rN9/);
    assert.match(html,/https:\/\/www.maxupport.space\/life-check/);
    assert.ok(!html.includes('score'));
  }
});

test('template escapes all editorial and recipient text and preserves skipped dimensions without invented actions',()=>{
  const r=report([null,null,null,...Array(15).fill(2)],['career','self']);
  r.opening='Hi {name}';r.summary='<script>bad()</script>';r.dimensions[1].prompt='<img src=x onerror=bad()>';
  const html=render(r,'<b>$&</b>');
  assert.ok(!/<script>|<img|<b>\$&/.test(html));
  assert.match(html,/&lt;script&gt;/);assert.match(html,/Hi &lt;b&gt;\$&amp;&lt;\/b&gt;/);
  const first=html.slice(html.indexOf('<article>'),html.indexOf('</article>'));
  assert.match(first,/尚未作答/);assert.ok(!first.includes('這週可以試'));
});


test('long editorial combinations get extra numbered pages without removing a dimension',()=>{
  const r=report(Array(18).fill(2),['health','family']);
  for(const d of r.dimensions)d.description='這是一段較長的虛構回覆。'.repeat(25);
  const html=render(r);
  assert.equal((html.match(/<article>/g)||[]).length,6);
  assert.equal((html.match(/data-page=/g)||[]).length,8);
  assert.match(html,/08 \/ 08/);
  for(const d of r.dimensions)assert.ok(html.includes(d.name));
});
