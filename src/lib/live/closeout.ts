export type CloseoutPhoto = {id:string;fileId:string;name:string;url:string};
export type CloseoutRecord = {attendance:number|null;revenue:number|null;reflection:string;photos:CloseoutPhoto[];folderUrl:string;status:string;closedAt:string;prefix:string};
export function validateCloseout(input:unknown) {
  if(!input || typeof input!=="object")throw new Error("結案資料格式不正確。");
  const r=input as Record<string,unknown>;
  if(typeof r.showId!=="string"||!r.showId||r.showId.length>80||typeof r.revision!=="string"||!/^[a-f0-9]{64}$/.test(r.revision))throw new Error("請先載入這場結案紀錄。");
  if(!r.record||typeof r.record!=="object")throw new Error("請填寫結案資料。");
  const c=r.record as Record<string,unknown>;
  if(c.attendance!==null&&(!Number.isSafeInteger(c.attendance)||Number(c.attendance)<0||Number(c.attendance)>1000000))throw new Error("估計人數請填非負整數，未估計可留白。");
  if(c.revenue!==null&&(typeof c.revenue!=="number"||!Number.isFinite(c.revenue)||c.revenue<0||c.revenue>100000000||Math.abs(c.revenue*100-Math.round(c.revenue*100))>0.000001))throw new Error("收入請填非負金額，最多小數兩位；未統計可留白。");
  if(typeof c.reflection!=="string"||c.reflection.length>20000)throw new Error("心得最多 20,000 字。");
  if(r.finalize!==undefined&&typeof r.finalize!=="boolean")throw new Error("結案狀態格式不正確。");
  if(typeof r.operationId!=="string"||! /^[a-f0-9-]{36}$/.test(r.operationId))throw new Error("請重新載入結案紀錄後再操作。");
  return {showId:r.showId,operationId:r.operationId,revision:r.revision,record:{attendance:c.attendance,revenue:c.revenue,reflection:c.reflection},finalize:r.finalize===true};
}
export function showActionIssues(show:{id:string;date:string;location:string},shows:{id:string;sequence:number;status:string}[],action:string){
  const issues:{message:string;showId?:string;field?:string}[]=[];
  if(action!=="publish"&&action!=="start")return issues;
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(show.date)||!Number.isFinite(Date.parse(show.date+"+08:00")))issues.push({message:"請補上演出日期與時間。",field:"live-show-date"});
  if(!show.location.trim())issues.push({message:"請補上演出地點。",field:"live-show-location"});
  const next=shows.find(s=>s.id!==show.id&&s.status==="next");
  if(next)issues.push({message:`第 ${next.sequence} 場仍是下一場預告；請先開始該場，或將該場取消預告、回到草稿。`,showId:next.id});
  const current=shows.find(s=>s.id!==show.id&&s.status==="current");
  if(action==="start"&&current)issues.push({message:`第 ${current.sequence} 場仍在演出中；請先結束該場。`,showId:current.id});
  return issues;
}
