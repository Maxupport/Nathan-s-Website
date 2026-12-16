export class LiveRequestError extends Error { status:number; constructor(message:string,status=400){super(message);this.status=status;} }
export const privateHeaders={"Cache-Control":"no-store"};
export async function readLiveBody(request:Request,limit:number){
  if(request.headers.get("origin")!==new URL(request.url).origin)throw new LiveRequestError("請從管理頁面操作。",403);
  const reader=request.body?.getReader();if(!reader)throw new LiveRequestError("沒有收到操作資料。");
  const chunks:Uint8Array[]=[];let size=0;
  while(true){const p=await reader.read();if(p.done)break;size+=p.value.length;if(size>limit){await reader.cancel();throw new LiveRequestError("資料過大，請減少照片大小或文字長度。",413);}chunks.push(p.value);}
  return Buffer.concat(chunks);
}
export function liveFailure(error:unknown){return Response.json({error:error instanceof LiveRequestError?error.message:"資料服務尚未確認回應。請保留畫面，重新載入檢查實際狀態後再試。"},{status:error instanceof LiveRequestError?error.status:503,headers:privateHeaders});}
export function liveBridgeReply(result:Record<string,unknown>){
  const body=result.ok===true?result:{...result,error:typeof result.error==="string"?result.error:"Google 尚未確認保存。請重新載入確認；不要重複建立活動。"};
  return Response.json(body,{status:result.ok===true?200:result.conflict||result.blockingShowId?409:400,headers:privateHeaders});
}
