import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { report } from '@/lib/life-check/scoring.mjs';
import { importantPreview } from '@/lib/life-check/preview.mjs';
import { recipientEmailError } from '@/lib/life-check/email.mjs';
import { VERSION } from '@/lib/life-check/content.mjs';
import { digest, gateway, isConfigured } from '@/lib/life-check/gateway';

export const runtime='nodejs';
export const maxDuration=120;
export const dynamic='force-dynamic';
const security={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:security});
type Context={params:Promise<{action:string}>};
export async function GET(request:NextRequest,context:Context) {
  const {action}=await context.params;
  if(action==='sample'){
    const answers=[1,1,2,1,2,2,2,2,2,3,2,3,2,3,2,1,2,2];
    const sample={...report(answers,['career','self']),sample:true};
    if(isConfigured()){const action=process.env.LIFE_CHECK_COPY_PREVIEW==='true'&&process.env.VERCEL_ENV!=='production'?'copy-sample':'copy-approved-sample';try{return json(await gateway(action,{report:sample,answers}));}catch{return json({error:'示範報告暫時無法讀取，請稍後再試。'},503);}}
    return json(sample);
  }
  if(action==='report') {
    const token=request.headers.get('authorization')?.replace(/^Bearer /,'')||'';
    if(!/^[a-f0-9]{64}$/.test(token))return json({error:'私人連結無效或已過期。'},404);
    try{return json(await gateway('report',{tokenHash:createHash('sha256').update(token).digest('hex')}));}
    catch{return json({error:'目前無法開啟私人報告，連結可能已過期或服務暫時無法使用。'},404);}
  }
  return json({error:'找不到這個服務。'},404);
}
export async function POST(request:NextRequest,context:Context) {
  const {action}=await context.params;
  if(!['summary','submit'].includes(action))return json({error:'找不到這個服務。'},404);
  const expectedOrigin=process.env.LIFE_CHECK_ORIGIN || new URL(request.url).origin;
  if(request.headers.get('origin')!==expectedOrigin)return json({error:'請從本站重新操作。'},403);
  if(!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'不支援的資料格式。'},415);
  const declared=Number(request.headers.get('content-length')||0);
  if(declared>8192)return json({error:'資料過大。'},413);
  // Bound streamed bodies too: Content-Length is optional and untrusted.
  const reader=request.body?.getReader();let size=0;let raw='';
  if(!reader)return json({error:'缺少資料。'},400);
  const decoder=new TextDecoder();
  while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>8192){await reader.cancel();return json({error:'資料過大。'},413);}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();
  let input;try{input=JSON.parse(raw);}catch{return json({error:'資料格式不正確。'},400);}
  let fullReport;try{fullReport=report(input?.answers,input?.important);}catch(e){return json({error:e instanceof Error?e.message:'作答資料不正確。'},400);}
  if(action==='summary'){
    try{
      // The existing signed copy endpoint only reads approved editorial text;
      // it does not save anonymous answers or issue a PDF. Keep its full result
      // on the server and return an explicit two-dimension projection.
      const enriched=isConfigured()?await gateway('copy-approved-sample',{report:fullReport,answers:input.answers}):fullReport;
      return json(importantPreview(enriched,input.important));
    }catch{return json({error:'暫時無法讀取你選擇的兩個面向，請保留作答並再試一次。'},503);}
  }
  if(!isConfigured())return json({error:'寄信與私人彙整尚未設定，預覽期間不收集 Email。'},503);
  const displayName=typeof input.displayName==='string'?input.displayName.trim():'';
  if(!displayName||displayName.length>40||/[\u0000-\u001f\u007f]/.test(displayName))return json({error:'請填寫 40 字以內的名字或暱稱。'},400);
  const email=typeof input.email==='string'?input.email.trim().toLowerCase():'';
  const emailError=recipientEmailError(email);
  if(emailError)return json({error:emailError,field:'email'},400);
  if(input.consent!==true||input.website)return json({error:'請確認 Email 與資料使用同意。'},400);
  if(typeof input.requestId!=='string'||!/^[a-f0-9-]{36}$/.test(input.requestId))return json({error:'請重新送出表單。'},400);
  // Derive a stable report token for retries; never store it in Sheets.
  const fingerprint=digest(JSON.stringify([input.requestId,email,displayName,input.answers,input.important,VERSION]));
  const token=digest(`report:${fingerprint}`);
  const origin=new URL(expectedOrigin);
  if(origin.protocol!=='https:'&&origin.hostname!=='localhost')return json({error:'服務網址設定尚未完成。'},503);
  const source=request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() || (process.env.NODE_ENV==='development'?'local-preview':'unavailable');
  try {
    // Submit the complete six-dimension report, never the browser preview.
    const receipt=await gateway('submit',{id:fingerprint,email,displayName,answers:input.answers,important:input.important,report:fullReport,version:VERSION,consentVersion:'2026-12-02.indefinite.v2',tokenHash:createHash('sha256').update(token).digest('hex'),url:`${origin.origin}/life-check/report#${token}`,sourceHash:digest(`source:${source}`)});
    return json(receipt);
  }catch(e){return json({error:e instanceof Error?e.message:'目前無法確認寄送成功，請稍後重試。'},502);}
}
