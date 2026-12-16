import {isOwner} from "@/lib/live/auth";
import {callBridge} from "@/lib/live/bridge";
import {validateCloseout} from "@/lib/live/closeout";
import {readLiveBody,liveFailure,liveBridgeReply,privateHeaders,LiveRequestError} from "@/lib/live/private-request";
export const runtime="nodejs";
export const maxDuration=120;
export async function GET(request:Request){
  if(!await isOwner())return Response.json({error:"請先登入管理帳號。"},{status:401,headers:privateHeaders});
  const showId=new URL(request.url).searchParams.get("show")||"";
  if(!showId||showId.length>80)return Response.json({error:"請先選擇場次。"},{status:400,headers:privateHeaders});
  try{return liveBridgeReply(await callBridge({operation:"closeoutRead",showId}));}catch(error){return liveFailure(error);}
}
export async function PUT(request:Request){
  if(!await isOwner())return Response.json({error:"登入已過期，請重新登入。"},{status:401,headers:privateHeaders});
  try{
    let value;try{value=validateCloseout(JSON.parse((await readLiveBody(request,100000)).toString("utf8")));}catch(error){if(error instanceof LiveRequestError)throw error;throw new LiveRequestError(error instanceof Error?error.message:"結案資料格式不正確。");}
    return liveBridgeReply(await callBridge({operation:"closeoutSave",...value}));
  }catch(error){return liveFailure(error);}
}
