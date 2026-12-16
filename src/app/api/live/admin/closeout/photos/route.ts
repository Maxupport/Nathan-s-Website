import {isOwner} from "@/lib/live/auth";
import {callBridge} from "@/lib/live/bridge";
import {readLiveBody,liveFailure,liveBridgeReply,privateHeaders,LiveRequestError} from "@/lib/live/private-request";
import sharp from "sharp";
export const runtime="nodejs";
export const maxDuration=120;
export async function POST(request:Request){
  if(!await isOwner())return Response.json({error:"登入已過期，請重新登入。"},{status:401,headers:privateHeaders});
  try{
    const showId=request.headers.get("x-live-show-id")||"",photoId=request.headers.get("x-live-photo-id")||"",revision=request.headers.get("x-live-revision")||"";
    if(!showId||showId.length>80||!/^[a-f0-9-]{36}$/.test(photoId)||!/^[a-f0-9]{64}$/.test(revision))throw new LiveRequestError("請重新載入結案紀錄後再上傳照片。");
    if(!["image/jpeg","image/png","image/webp"].includes(request.headers.get("content-type")||""))throw new LiveRequestError("請選擇 JPG、PNG 或 WebP 照片。",415);
    const bytes=await readLiveBody(request,4*1024*1024);
    let image:Buffer;
    try{image=await sharp(bytes,{limitInputPixels:50000000}).rotate().resize({width:2400,height:2400,fit:"inside",withoutEnlargement:true}).jpeg({quality:88}).toBuffer();}catch{throw new LiveRequestError("無法辨識這張照片，請改用 JPG 或 PNG。",415);}
    if(image.length>2500000)throw new LiveRequestError("照片仍太大，請縮小後再上傳。",413);
    return liveBridgeReply(await callBridge({operation:"closeoutPhoto",showId,photoId,revision,base64:image.toString("base64")}));
  }catch(error){return liveFailure(error);}
}
