import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {createHmac} from 'node:crypto';
import {report} from '../src/lib/life-check/scoring.mjs';
const source=(await Promise.all(['Code.gs','Report.gs'].map(f=>readFile(new URL('../integrations/life-check/'+f,import.meta.url),'utf8')))).join('\n');
function fixture({shared=false,failMail=false,quota=50,nativeExpiry=true,failPdf=false}={}){
 const secret='fixture-only-'.repeat(4),sent=[],rows=[],permissions=[],removed=[],files=[],logs=[];
 const props={SHEET_ID:'fixture',REPORT_FOLDER_ID:'folder',LIFE_CHECK_SECRET:secret};let context;
 const owner={getEmail:()=>'maxupport@gmail.com'};
 const privateFile={getId:()=>'fixture',getOwner:()=>owner,getSharingAccess:()=>shared?'anyone':'private',getEditors:()=>[],getViewers:()=>[]};
 const file={...privateFile,getId:()=>'pdf1',setName:()=>file};
 const folder={...privateFile,createFile:()=>{if(failPdf)throw Error('conversion unavailable');files.push(file);return file;}};
 const sheet={getMaxColumns:()=>50,getLastRow:()=>rows.length+1,getRange:(r,c,h=1,w=1)=>({getValues:()=>r===1?[Array.from(context.LC_HEADERS)]:rows.slice(r-2,r-2+h).map(row=>row.slice(c-1,c-1+w)),setValues:values=>{values.forEach((v,i)=>{rows[r-2+i]??=[];v.forEach((cell,j)=>rows[r-2+i][c-1+j]=cell);});},setValue:v=>rows[r-2][c-1]=v}),deleteRow:()=>{throw Error('must never delete');}};
 context=vm.createContext({ContentService:{createTextOutput:t=>({setMimeType:()=>JSON.parse(t)}),MimeType:{JSON:'json'}},MimeType:{PDF:'pdf'},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k],setProperty:(k,v)=>props[k]=v})},Session:{getEffectiveUser:()=>owner},DriveApp:{Access:{PRIVATE:'private'},getFileById:id=>id==='pdf1'?file:privateFile,getFolderById:()=>folder},Drive:{Permissions:{create:(p,id)=>{permissions.push({...p,id:'perm1',file:id});return {id:'perm1'};},update:(p)=>{if(!nativeExpiry)throw Error('not supported');permissions[0].expirationTime=p.expirationTime;return p;},list:()=>({permissions:[{id:'owner',role:'owner'},...permissions]}),remove:(id,p)=>removed.push(p)}},SpreadsheetApp:{openById:()=>({getSheetByName:name=>name==='測驗結果'?sheet:{appendRow:r=>logs.push(r)}}),flush:()=>{}},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{},waitLock:()=>{}})},Utilities:{Charset:{UTF_8:'utf8'},computeHmacSha256Signature:(t,k)=>Array.from(createHmac('sha256',k).update(t).digest()),formatDate:()=> '20261203_120000',newBlob:()=>({getAs:()=>({setName:()=>({})})})},MailApp:{getRemainingDailyQuota:()=>quota,sendEmail:m=>{if(failMail&&m.to!=='maxupport@gmail.com')throw Error('delivery uncertain');sent.push(m);}}});
 vm.runInContext(source,context);context.lcEnrich_=r=>r;
 function request(action,data,{timestamp=Date.now(),signature}={}){const payload=JSON.stringify({action,data,timestamp});return context.doPost({postData:{contents:JSON.stringify({payload,signature:signature||createHmac('sha256',secret).update(payload).digest('hex')})}});}
 return {request,rows,sent,context,permissions,removed,files,logs,props};
}
const submission={id:'a'.repeat(64),email:'fixture@example.com',displayName:'測試名字',answers:Array(18).fill(2),important:['career','self'],report:report(Array(18).fill(2),['career','self']),version:'2026-12-02.v2',consentVersion:'indefinite.v2',tokenHash:'b'.repeat(64),sourceHash:'d'.repeat(64)};
test('recipient-only PDF, 18 answers, indefinite retention and idempotent delivery',()=>{
 const f=fixture();const result=f.request('submit',submission);assert.equal(result.ok,true);assert.equal(result.data.status,'sent');assert.equal(f.rows[0].length,50);assert.equal(f.rows[0][3],'已寄送');assert.equal(f.rows[0][4],'B+');assert.equal(f.rows[0][35],'C');assert.equal(f.rows[0][40],'C');assert.equal(f.rows[0][30],'不自動到期');assert.equal(f.rows[0][41],'測試名字');assert.equal(f.files.length,1);assert.equal(f.permissions[0].emailAddress,submission.email);assert.equal(f.permissions[0].type,'user');assert.equal(f.permissions[0].role,'reader');assert.ok(Math.abs(new Date(f.permissions[0].expirationTime)-new Date(f.rows[0][33])-7*86400000)<1000);assert.match(f.sent[0].body,/drive.google.com\/file\/d\/pdf1/);assert.match(f.sent[0].body,/https:\/\/www.maxupport.space\/life-check/);assert.match(f.sent[0].body,/回覆這封信/);assert.equal(f.request('submit',submission).data.status,'sent');assert.equal(f.sent.length,1);
 // New PDF reports cannot be opened through the old unverified bearer-report path.
 assert.equal(f.request('report',{tokenHash:submission.tokenHash}).ok,false);
});
test('unsigned, stale, publicly shared, invalid name and old 12-answer submissions are rejected',()=>{
 const f=fixture();assert.equal(f.request('submit',submission,{signature:'invalid'}).ok,false);assert.equal(f.request('submit',submission,{timestamp:0}).ok,false);assert.equal(fixture({shared:true}).request('submit',submission).ok,false);assert.equal(f.request('submit',{...submission,displayName:''}).ok,false);assert.equal(f.request('submit',{...submission,answers:Array(12).fill(2)}).ok,false);assert.equal(f.rows.length,0);
});
test('ambiguous mail attempt is preserved and never automatically resent',()=>{
 const f=fixture({failMail:true});assert.equal(f.request('submit',submission).data.status,'uncertain');assert.equal(f.rows[0][3],'寄送待確認');assert.equal(f.request('submit',submission).data.status,'uncertain');f.context.maintainLifeCheck();assert.equal(f.rows[0][46],1);assert.equal(f.files.length,1);assert.equal(f.sent.filter(m=>m.to===submission.email).length,0);
});
test('quota queues without creating a PDF or making a mail attempt',()=>{
 const f=fixture({quota:0});assert.equal(f.request('submit',submission).data.status,'queued');assert.equal(f.rows[0][3],'等待寄送');assert.equal(f.rows[0][46],0);assert.equal(f.files.length,0);assert.equal(f.sent.length,0);assert.ok(f.rows[0][48]);
});
test('known preparation failures retry at most three times',()=>{
 const f=fixture({failPdf:true});f.request('submit',submission);for(let i=0;i<4;i++){f.rows[0][48]=new Date(0);f.context.maintainLifeCheck();}assert.equal(f.rows[0][46],3);assert.equal(f.rows[0][3],'待人工處理');assert.equal(f.request('submit',submission).data.status,'attention');assert.equal(f.sent.filter(m=>m.to===submission.email).length,0);
});
test('scheduled expiry removes all external permissions, keeps owner and all records',()=>{
 const f=fixture({nativeExpiry:false});f.request('submit',submission);assert.equal(f.rows[0][45],'排程撤銷');f.context.maintainLifeCheck();assert.equal(f.removed.length,0);f.rows[0][44]=new Date(0);f.context.maintainLifeCheck();assert.deepEqual(f.removed,['perm1']);assert.equal(f.rows[0][45],'已撤銷');assert.equal(f.rows.length,1);f.context.cleanupLifeCheck();assert.equal(f.rows.length,1);
});
test('owner keeps ownership rather than creating revocable reader permission',()=>{const f=fixture();f.request('submit',{...submission,email:'maxupport@gmail.com'});assert.equal(f.permissions.length,0);assert.equal(f.rows[0][45],'擁有者本人');});
test('private legacy report remains readable only until its original expiry',()=>{const f=fixture();f.request('submit',submission);f.rows[0][42]='';assert.equal(f.request('report',{tokenHash:submission.tokenHash}).data.overall.grade,'B+');f.rows[0][29]=new Date(0);assert.equal(f.request('report',{tokenHash:submission.tokenHash}).ok,false);});
test('recipient limits, spreadsheet and PDF HTML injection defenses',()=>{const f=fixture();for(let i=0;i<3;i++)assert.equal(f.request('submit',{...submission,id:String(i).repeat(64)}).ok,true);assert.equal(f.request('submit',{...submission,id:'9'.repeat(64)}).ok,false);assert.match(f.context.lcSafe_('=IMPORTDATA("x")'),/^'/);const html=f.context.lcPdfHtml_(submission.report,'<script>alert(1)</script>','time');assert.ok(!html.includes('<script>'));assert.match(html,/&lt;script&gt;/);});
