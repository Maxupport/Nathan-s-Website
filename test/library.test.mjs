import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs/promises';
import {report} from '../src/lib/life-check/scoring.mjs';import {declarations,shareInfo} from '../src/lib/life-check/sharing.mjs';
const source=await fs.readFile(new URL('../integrations/life-check/Library.gs',import.meta.url),'utf8');
const gatewaySource=(await Promise.all(['Code.gs','Report.gs'].map(f=>fs.readFile(new URL('../integrations/life-check/'+f,import.meta.url),'utf8')))).join('\n');
const dims=['career','finance','health','family','intimacy','self'],grades=['C−','C','C+','B−','B','B+','A−','A','A+'],ver='2026-12-03.copy.v1';
const fixture=()=>({domains:dims.flatMap(d=>grades.map(g=>[`domain.${d}.${g}`,d,d,g,`${d}-${g}`,`reflection-${d}-${g}`,'question','action','invitation',ver,'已核可'])),options:Array.from({length:18},(_,q)=>Array.from({length:4},(_,a)=>[`option.q${q+1}.${a}`,`q${q+1}`,dims[Math.floor(q/3)],'question',['A','B','C','D'][a],a,'option',`reply-q${q+1}-${a}`,ver,'已核可'])).flat(),overall:grades.map(g=>[`overall.${g}`,g,g,`overall-${g}`,'action',ver,'已核可']),extras:dims.flatMap(d=>['important','partial','missing','spread'].map(c=>[`extra.${d}.${c}`,d,c,c,`extra-${d}-${c}`,50,ver,'已核可'])),shared:['open','scale','priority','health','invite','booking','booking_url','close','privacy'].map(k=>[`shared.${k}`,k,`${k} {name}`,ver,'已核可'])});
function context(data=fixture()){const c=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:()=> 'true'})},LC_NAMES:Object.fromEntries(dims.map(d=>[d,d]))});vm.runInContext(source,c);c.lcLibrary_=preview=>c.lcValidateLibrary_(data,preview);return c;}
test('private library resolves all nine grades and distinguishes same-grade answers',()=>{const c=context();const seen=new Set();for(const a of [[0,0,0],[0,0,2],[1,1,1],[1,1,2],[1,2,2],[2,2,2],[2,2,3],[2,3,3],[3,3,3]]){const ans=Array(6).fill(a).flat();const r=c.lcEnrich_(report(ans,['career','self']),ans);seen.add(r.summary);assert.match(r.dimensions[0].description,new RegExp('reflection-career-'+r.dimensions[0].grade.replace('+','\\+')));}assert.equal(seen.size,9);const a=[0,0,2,...Array(15).fill(2)],b=[1,1,0,...Array(15).fill(2)];assert.notEqual(c.lcEnrich_(report(a,['career','self']),a).dimensions[0].optionCopyId,c.lcEnrich_(report(b,['career','self']),b).dimensions[0].optionCopyId);});
test('missing/partial dimensions stay grounded and low career survives high overall',()=>{const c=context(),ans=[null,null,null,...Array(15).fill(3)];const r=c.lcEnrich_(report(ans,['career','self']),ans);assert.equal(r.dimensions[0].description,'extra-career-missing');assert.equal(r.dimensions[0].action,'');const partial=[0,null,null,...Array(15).fill(3)];const p=c.lcEnrich_(report(partial,['career','self']),partial);assert.match(p.dimensions[0].description,/extra-career-partial/);assert.equal(p.dimensions[0].grade,'C−');assert.ok(p.priority.includes('career'));});
test('partial releases, duplicate and missing IDs fail closed',()=>{for(const mutate of [d=>d.domains.pop(),d=>d.domains[0][10]='草稿',d=>d.domains[0][9]='wrong',d=>d.domains[0][5]='',d=>d.domains[0][0]=d.domains[1][0],d=>d.options[0][0]='wrong']){const d=fixture();mutate(d);assert.throws(()=>context(d).lcValidateLibrary_(d));}});
test('share links are fixed public declarations, never private result URLs',()=>{for(const id of Object.keys(declarations)){const r=shareInfo(id);assert.equal(new URL(r.url).origin,'https://www.maxupport.space');assert.equal(new URL(r.facebook).searchParams.get('u'),r.url);assert.ok(!/email|token|report#|grade|score/.test(r.url));}for(const bad of ['constructor','__proto__','https://evil.test','career?token=secret'])assert.throws(()=>shareInfo(bad));});

test("draft copy cannot activate itself",()=>{const d=fixture();for(const rows of Object.values(d))for(const r of rows)r[r.length-1]="草稿";const c=context(d);assert.throws(()=>c.lcEnrich_(report(Array(18).fill(2),["career","self"]),Array(18).fill(2)));assert.equal(c.lcEnrich_(report(Array(18).fill(2),["career","self"]),Array(18).fill(2),true).copyVersion,ver);c.PropertiesService={getScriptProperties:()=>({getProperty:()=>null})};const base=report(Array(18).fill(2),["career","self"]);assert.equal(c.lcEnrich_(base,Array(18).fill(2)),base);assert.equal(base.copyVersion,undefined);});

test('complete PDF includes all six dimensions and selected markers, including unanswered dimensions',()=>{
  for(const answers of [Array(18).fill(2),[null,null,null,...Array(15).fill(3)]]){
    const c=context();vm.runInContext(gatewaySource,c);
    const full=c.lcEnrich_(report(answers,['family','self']),answers);
    const html=c.lcPdfHtml_(full,'虛構測試','2026/12/04');
    assert.equal(full.dimensions.length,6);
    assert.equal((html.match(/<article>/g)||[]).length,6);
    for(const d of full.dimensions)assert.ok(html.includes(d.name));
    assert.equal((html.match(/目前重要面向/g)||[]).length,2);
    if(answers[0]===null)assert.ok(html.includes('暫時留白'));
  }
});
