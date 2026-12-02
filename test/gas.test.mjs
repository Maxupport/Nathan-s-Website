import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { createHmac } from 'node:crypto';
import { report } from '../src/lib/life-check/scoring.mjs';

const source=await readFile(new URL('../integrations/life-check/Code.gs',import.meta.url),'utf8');
function fixture({shared=false,failMail=false}={}) {
  const secret='fixture-only-'.repeat(4),sent=[],rows=[];
  const props={SHEET_ID:'fixture',LIFE_CHECK_SECRET:secret,LIFE_CHECK_ORIGIN:'https://www.maxupport.space'};
  let context;
  const sheet={getLastRow:()=>rows.length+1,getRange:(r,c,h=1,w=1)=>({
    getValues:()=>r===1?[Array.from(context.LC_HEADERS)]:rows.slice(r-2,r-2+h).map(row=>row.slice(c-1,c-1+w)),
    setValues:values=>{for(let i=0;i<values.length;i++){rows[r-2+i]??=[];values[i].forEach((v,j)=>{rows[r-2+i][c-1+j]=v;});}},
    setValue:value=>{rows[r-2][c-1]=value;}
  }),deleteRow:r=>rows.splice(r-2,1)};
  context=vm.createContext({
    ContentService:{createTextOutput:text=>({setMimeType:()=>JSON.parse(text)}),MimeType:{JSON:'json'}},
    PropertiesService:{getScriptProperties:()=>({getProperty:key=>props[key]})},
    Session:{getEffectiveUser:()=>({getEmail:()=>'maxupport@gmail.com'})},
    DriveApp:{Access:{PRIVATE:'private'},getFileById:()=>({getId:()=>'fixture',getOwner:()=>({getEmail:()=>'maxupport@gmail.com'}),getSharingAccess:()=>shared?'anyone':'private',getEditors:()=>[],getViewers:()=>[]})},
    SpreadsheetApp:{openById:()=>({getSheetByName:()=>sheet}),flush:()=>{}},
    LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{},waitLock:()=>{}})},
    Utilities:{Charset:{UTF_8:'utf8'},computeHmacSha256Signature:(text,key)=>Array.from(createHmac('sha256',key).update(text).digest())},
    MailApp:{getRemainingDailyQuota:()=>50,sendEmail:mail=>{if(failMail)throw new Error('delivery uncertain');sent.push(mail);}},
  });
  vm.runInContext(source,context);
  function request(action,data,{timestamp=Date.now(),signature}={}){
    const payload=JSON.stringify({action,data,timestamp});
    return context.doPost({postData:{contents:JSON.stringify({payload,signature:signature||createHmac('sha256',secret).update(payload).digest('hex')})}});
  }
  return {request,rows,sent,context};
}
const submission={id:'a'.repeat(64),email:'fixture@example.com',answers:Array(12).fill(2),important:['career','self'],report:report(Array(12).fill(2),['career','self']),version:'v1',consentVersion:'v1',tokenHash:'b'.repeat(64),url:`https://www.maxupport.space/life-check/report#${'c'.repeat(64)}`,sourceHash:'d'.repeat(64)};
test('GAS stores a result once, uses owner MailApp and resolves only matching private token',()=>{
  const f=fixture();assert.equal(f.request('submit',submission).ok,true);
  assert.equal(f.rows.length,1);assert.equal(f.rows[0].length,35);assert.equal(f.rows[0][3],'已寄送');assert.equal(f.rows[0][4],'B+');
  assert.equal(f.request('submit',submission).ok,true);assert.equal(f.sent.length,1);
  assert.equal(f.request('report',{tokenHash:'b'.repeat(64)}).data.overall.grade,'B+');
  assert.equal(f.request('report',{tokenHash:'e'.repeat(64)}).ok,false);
  f.rows[0][29]=new Date(0);assert.equal(f.request('report',{tokenHash:'b'.repeat(64)}).ok,false);
});
test('GAS refuses unsigned, stale and publicly shared sheet requests',()=>{
  const f=fixture();assert.equal(f.request('submit',submission,{signature:'invalid'}).ok,false);assert.equal(f.request('submit',submission,{timestamp:0}).ok,false);assert.equal(f.rows.length,0);
  const shared=fixture({shared:true});assert.equal(shared.request('submit',submission).ok,false);assert.equal(shared.rows.length,0);
});
test('ambiguous MailApp failures remain locked against automatic duplicate sends',()=>{
  const f=fixture({failMail:true});assert.equal(f.request('submit',submission).ok,false);assert.equal(f.rows[0][3],'寄送待確認');assert.equal(f.request('submit',submission).ok,false);assert.equal(f.rows.length,1);assert.equal(f.request('report',{tokenHash:'b'.repeat(64)}).ok,false);
});
test('GAS enforces recipient limits and escapes spreadsheet formula input',()=>{
  const f=fixture();for(let i=0;i<3;i++)assert.equal(f.request('submit',{...submission,id:String(i).repeat(64)}).ok,true);
  assert.equal(f.request('submit',{...submission,id:'9'.repeat(64)}).ok,false);
  assert.equal(f.context.lcSafe_('=IMPORTDATA("https://example.test")'),'\'=IMPORTDATA("https://example.test")');
});
test('connection initialization preserves an existing key',()=>{
  const f=fixture();let key;let setupCalls=0;
  f.context.PropertiesService={getScriptProperties:()=>({getProperty:()=>key,setProperty:(_name,value)=>{key=value;}})};
  f.context.Utilities.getUuid=()=> '12345678-1234-4234-8234-123456789abc';
  f.context.setupLifeCheck=()=>setupCalls++;
  f.context.initializeLifeCheckSecret();assert.equal(key.length,64);
  key='existing-key-must-not-change';f.context.initializeLifeCheckSecret();
  assert.equal(key,'existing-key-must-not-change');assert.equal(setupCalls,2);
});
