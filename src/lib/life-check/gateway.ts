import 'server-only';
import { createHmac } from 'node:crypto';

export function isConfigured() {
  return Boolean(process.env.LIFE_CHECK_GAS_URL && (process.env.LIFE_CHECK_SECRET?.length || 0) >= 32);
}
export function digest(value:string) {
  return createHmac('sha256',process.env.LIFE_CHECK_SECRET!).update(value).digest('hex');
}
export async function gateway(action:string,data:unknown) {
  if(!isConfigured())throw new Error('寄信與私人彙整尚未設定，預覽期間不收集 Email。');
  const url=process.env.LIFE_CHECK_GAS_URL!;
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(url))throw new Error('服務設定尚未完成。');
  const payload=JSON.stringify({action,data,timestamp:Date.now()});
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({payload,signature:digest(payload)}),cache:'no-store',signal:AbortSignal.timeout(25000)});
  const result=await response.json();
  if(!response.ok||!result.ok)throw new Error(result.error||'目前無法確認寄送成功，請稍後再試。');
  return result.data;
}
