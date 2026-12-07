import {isOwner} from "@/lib/live/auth";
import {callBridge} from "@/lib/live/bridge";
import {validateStageWrite} from "@/lib/live/stage";
export const runtime="nodejs";
const headers={"Cache-Control":"no-store"};
export async function GET(request:Request){
  if(!(await isOwner()))return new Response(null,{status:401,headers});
  const showId=new URL(request.url).searchParams.get("show")||"";
  if(showId.length>80)return new Response(null,{status:400,headers});
  try{const r=await callBridge({operation:"stageRead",showId});if(r.ok!==true)throw new Error();return Response.json(r,{headers});}
  catch{return Response.json({error:"無法更新工作台，請重試；原畫面與草稿仍保留。"},{status:503,headers});}
}
export async function PUT(request:Request){
  if(!(await isOwner()))return new Response(null,{status:401,headers});
  if(request.headers.get("origin")!==new URL(request.url).origin)return new Response(null,{status:403,headers});
  const reader=request.body?.getReader();if(!reader)return new Response(null,{status:400,headers});
  const chunks:Uint8Array[]=[];let size=0;
  while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>24000){await reader.cancel();return new Response(null,{status:413,headers});}chunks.push(part.value);}
  let changes;
  try{changes=validateStageWrite(JSON.parse(Buffer.concat(chunks).toString("utf8")));}catch{return Response.json({error:"操作格式不正確，請檢查網址與欄位。"},{status:400,headers});}
  try{const r=await callBridge({operation:"stageSave",...changes});if(r.conflict)return Response.json({error:"資料已有變動，請重新整理後再操作。"},{status:409,headers});if(r.ok!==true)throw new Error();return Response.json(r,{headers});}
  catch{return Response.json({error:"尚未確認保存，畫面不會移除留言；請重試或重新整理確認。"},{status:503,headers});}
}
