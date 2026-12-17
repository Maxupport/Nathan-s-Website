import {finishReviewed} from "@/lib/live/sung";
import {isOwner} from "@/lib/live/auth";
import {callBridge} from "@/lib/live/bridge";
import {readLiveBody,liveFailure,liveBridgeReply,privateHeaders,LiveRequestError} from "@/lib/live/private-request";
import {after} from "next/server";
import {drainNotifications} from "@/lib/live/mail";
export const runtime="nodejs";
export const maxDuration=120;
export async function POST(request:Request){
  if(!await isOwner())return Response.json({error:"登入已過期，請返回管理入口重新登入。"},{status:401,headers:privateHeaders});
  try{
    const data=JSON.parse((await readLiveBody(request,4000)).toString("utf8"));
    if(typeof data.showId!=="string"||!data.showId||data.showId.length>80||!["publish","start","finish","unpublish"].includes(data.action))throw new LiveRequestError("場次操作格式不正確。");
    const result=data.action==="finish"?await finishReviewed(data.showId,data.review,callBridge):await callBridge({operation:"showAction",showId:data.showId,action:data.action});
    if(result.ok===true&&data.action==="publish")after(()=>drainNotifications());
    return liveBridgeReply(result);
  }catch(error){return liveFailure(error instanceof SyntaxError?new LiveRequestError("操作資料不是有效 JSON。"):error);}
}
