export const stageActions = ["new", "later", "followup", "answered"] as const;
export type StageAction = (typeof stageActions)[number];
export const stageLabels: Record<StageAction, string> = {new:"待處理", later:"稍後再看", followup:"演出後聯絡", answered:"已致謝／現場已回答"};
export type StageMessage = {id:string; showId:string; nickname:string; kind:string; topic:string; message:string; title:string; artist:string; createdAt:string; hasContact:boolean; action:StageAction; revision:string};
export type StageSong = {id:string; title:string; artist:string; urls:string[]; backingRevision:string};
export function stageSongOrder<T extends {id:string}>(songs:readonly T[],doneIds:readonly string[]):T[]{
  const done=new Set(doneIds);
  return [...songs.filter(s=>!done.has(s.id)),...songs.filter(s=>done.has(s.id))];
}
export type StageData = {shows:{id:string;sequence:number;status:string}[]; show:{theme?:import("./modules.ts").Theme;id:string;sequence:number;date:string;location:string;status:string; songs:StageSong[]}; state:{songId:string;doneIds:string[];overrides:Record<string,string>;capturing:boolean}; revision:string; captureShowId:string; messages:StageMessage[]; serverTime:string};
export function stageUrl(value: unknown): string {
  if(typeof value!=="string" || value.length>2000)return "";
  try{const u=new URL(value.trim());return u.protocol==="https:"&&!u.username&&!u.password?u.href:"";}catch{return "";}
}
export function stageQueue(messages:StageMessage[], showId:string, scope:string, filter:string){
  return messages.filter(m=>(scope==="current"?m.showId===showId:m.showId!==showId)&&(filter==="pending"?m.action==="new"||m.action==="later":filter==="all"||m.action===filter));
}
export function validateStageWrite(v: unknown): Record<string,unknown> {
  if(!v || typeof v!=="object")throw new Error();
  const r=v as Record<string,unknown>;
  if(typeof r.showId!=="string"||!r.showId||r.showId.length>80||typeof r.revision!=="string"||!/^[a-f0-9]{64}$/.test(r.revision))throw new Error();
  if(r.action==="message"){
    if(typeof r.id!=="string"||r.id.length>80||typeof r.operationId!=="string"||!/^[a-f0-9-]{36}$/.test(r.operationId)||!stageActions.includes(r.status as StageAction))throw new Error();
    return {action:r.action,showId:r.showId,revision:r.revision,id:r.id,status:r.status,operationId:r.operationId};
  }
  if(r.action==="capture"&&typeof r.capturing==="boolean")return {action:r.action,showId:r.showId,revision:r.revision,capturing:r.capturing};
  if(r.action==="backing"){
    if(typeof r.songId!=="string"||!r.songId||r.songId.length>80||!stageUrl(r.url)||typeof r.backingRevision!=="string"||!/^[a-f0-9]{64}$/.test(r.backingRevision))throw new Error();
    return {action:r.action,showId:r.showId,revision:r.revision,songId:r.songId,url:stageUrl(r.url),backingRevision:r.backingRevision};
  }
  if(r.action==="progress"){
    if(typeof r.songId!=="string"||r.songId.length>80||!Array.isArray(r.doneIds)||r.doneIds.length>100||r.doneIds.some(x=>typeof x!=="string"||x.length>80)||!r.overrides||typeof r.overrides!=="object"||Array.isArray(r.overrides))throw new Error();
    const overrides:Record<string,string>={};
    if(Object.keys(r.overrides).length>100)throw new Error();
    for(const [id,url] of Object.entries(r.overrides)){if(!id||id.length>80||!stageUrl(url))throw new Error();overrides[id]=stageUrl(url);}
    return {action:r.action,showId:r.showId,revision:r.revision,songId:r.songId,doneIds:r.doneIds,overrides};
  }
  throw new Error();
}

// Viewing a song is local UI state, independent of polling and cloud save availability.
export function stageViewedSong(data:StageData|null,view:{showId:string;id:string}|null){
  if(!data)return undefined;
  return (view?.showId===data.show.id?data.show.songs.find(s=>s.id===view.id):undefined)||data.show.songs.find(s=>s.id===data.state.songId)||data.show.songs[0];
}
