"use client";
import {useEffect,useState,useRef} from "react";
import {type Show} from "@/lib/live/model";
import {type CloseoutRecord} from "@/lib/live/closeout";
type PendingPhoto={id:string;file:File};
const empty:CloseoutRecord={attendance:null,revenue:null,reflection:"",photos:[],folderUrl:"",status:"草稿",closedAt:"",prefix:""};
async function photoJpeg(file:File){
  const bitmap=await createImageBitmap(file);
  const scale=Math.min(1,2400/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement("canvas");canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
  const ctx=canvas.getContext("2d");if(!ctx){bitmap.close();throw new Error("無法處理這張照片。");}ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("無法轉換照片，請使用 JPG 或 PNG。")),"image/jpeg",0.88));
  if(blob.size>4*1024*1024)throw new Error("照片太大，請縮小後再試。");return blob;
}
export default function CloseoutPanel({show,managed,onDirtyChange,onClosed}:{show:Show;managed:boolean;onDirtyChange:(value:boolean)=>void;onClosed:()=>void}){
  const [record,setRecord]=useState<CloseoutRecord>(empty),[revision,setRevision]=useState(""),[attendance,setAttendance]=useState(""),[revenue,setRevenue]=useState(""),[reflection,setReflection]=useState("");
  const [loaded,setLoaded]=useState(!managed),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[confirm,setConfirm]=useState(false),[pending,setPending]=useState<PendingPhoto[]>([]);
  const [expanded,setExpanded]=useState(show.status==="performed");
  const [loadEpoch,setLoadEpoch]=useState(0);
  const dirty=busy || loaded&&(attendance!==(record.attendance===null?"":String(record.attendance))||revenue!==(record.revenue===null?"":String(record.revenue))||reflection!==record.reflection||pending.length>0);
  const closed=record.status==="已結案";
  const requestId=useRef(crypto.randomUUID());
  useEffect(()=>{onDirtyChange(dirty);return ()=>onDirtyChange(false);},[dirty,onDirtyChange]);
  useEffect(()=>{if(!dirty)return;const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue="";};window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn);},[dirty]);
  useEffect(()=>{
    if(!managed)return;let active=true;
    void fetch("/api/live/admin/closeout?show="+encodeURIComponent(show.id),{cache:"no-store",credentials:"same-origin",signal:AbortSignal.timeout(30000)}).then(async response=>{const data=await response.json();if(!response.ok||data.ok!==true)throw new Error(data.error||"無法載入結案紀錄。");if(active){setRecord(data.record);setRevision(data.revision);setAttendance(data.record.attendance===null?"":String(data.record.attendance));setRevenue(data.record.revenue===null?"":String(data.record.revenue));setReflection(data.record.reflection);setLoaded(true);}}).catch(error=>{if(active)setMessage(error instanceof Error?error.message:"載入失敗。");});return()=>{active=false;};
  },[managed,show.id,loadEpoch]);
  async function save(finalize=false){
    if(!loaded||busy)return;
    if((attendance.trim() && (!Number.isSafeInteger(Number(attendance)) || Number(attendance)<0)) || (revenue.trim() && (!Number.isFinite(Number(revenue)) || Number(revenue)<0 || Math.abs(Number(revenue)*100-Math.round(Number(revenue)*100))>0.000001))){setMessage("人數請填非負整數，收入最多小數兩位；也可以留白。");return;}
    if(finalize&&pending.length){setMessage("請先上傳或移除待處理照片，再完成結案。");return;}
    if(finalize&&!confirm){setConfirm(true);setMessage("確認本場完成結案？人數、收入、心得與照片可留白，日後仍能補充；演出歌單保持鎖定。");return;}
    setBusy(true);setMessage("");
    const values={attendance:attendance.trim()===""?null:Number(attendance),revenue:revenue.trim()===""?null:Number(revenue),reflection};
    try{
      if(!managed){setRecord({...record,...values,status:finalize?"已結案":record.status});setConfirm(false);setMessage("Demo 紀錄已更新，未保存至雲端。");if(finalize)onClosed();return;}
      const response=await fetch("/api/live/admin/closeout",{method:"PUT",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({showId:show.id,revision,record:values,finalize,operationId:requestId.current}),signal:AbortSignal.timeout(90000)});
      const data=await response.json();if(!response.ok||data.ok!==true)throw new Error(data.error||"尚未確認保存，請保留畫面重試。");
      setRecord(data.record);setRevision(data.revision);requestId.current=crypto.randomUUID();setConfirm(false);setMessage(finalize?"已確認完成結案，紀錄保存在同一份 Google Sheet。可以安排下一場。":"已確認保存紀錄至 Google Sheet。");if(finalize)onClosed();
    }catch(error){setMessage(error instanceof Error?error.message:"尚未確認保存。");}finally{setBusy(false);}
  }
  async function upload(){
    if(!managed||busy||!pending.length)return;setBusy(true);let currentRevision=revision;
    try{
      for(const item of pending){setMessage("正在歸檔："+item.file.name);let body:Blob;try{body=await photoJpeg(item.file);}catch{throw new Error("無法處理「"+item.file.name+"」，請改用 JPG 或 PNG；其他待上傳照片仍保留。");}
        const response=await fetch("/api/live/admin/closeout/photos",{method:"POST",headers:{"Content-Type":"image/jpeg","x-live-show-id":show.id,"x-live-photo-id":item.id,"x-live-revision":currentRevision},credentials:"same-origin",body,signal:AbortSignal.timeout(90000)});
        const data=await response.json();if(!response.ok||data.ok!==true)throw new Error(data.error||"照片尚未確認歸檔，請重試。");
        currentRevision=data.revision;setRevision(data.revision);setRecord(data.record);setPending(old=>old.filter(photo=>photo.id!==item.id));
      }
      requestId.current=crypto.randomUUID();
      setMessage("照片已歸檔至同一個私人 Google Drive 資料夾。檔名包含日期時間、場次編號與地點。");
    }catch(error){setMessage(error instanceof Error?error.message:"上傳失敗，未完成照片仍保留供重試。");}finally{setBusy(false);}
  }
  return <details className="live-closeout" open={expanded} onToggle={event=>setExpanded(event.currentTarget.open)}><summary>演出結案紀錄 {closed?"・已結案，可補充":"・人數、收入、心得與照片"}</summary>
    <p>心得與統計存入同一份 Google Sheet；所有活動照片集中同一個私人 Google Drive 資料夾。照片會轉成最長邊 2400px 的 JPG。</p>
    {!loaded?<p role="status">{message||"正在載入…"}</p>:<>
      <label>估計到場人數<input type="number" min="0" step="1" value={attendance} disabled={busy} onChange={e=>{setAttendance(e.target.value);setConfirm(false);requestId.current=crypto.randomUUID();}} placeholder="未估計可留白"/></label>
      <label>當日收入（新台幣）<input type="number" min="0" step="0.01" value={revenue} disabled={busy} onChange={e=>{setRevenue(e.target.value);setConfirm(false);requestId.current=crypto.randomUUID();}} placeholder="未統計可留白"/></label>
      <label>演出心得<textarea rows={5} maxLength={20000} value={reflection} disabled={busy} onChange={e=>{setReflection(e.target.value);setConfirm(false);requestId.current=crypto.randomUUID();}} placeholder="今天的互動、選曲與想記下的事…"/></label>
      <button type="button" className="live-button secondary" disabled={busy} onClick={()=>void save()}>儲存紀錄</button>
      <label>活動照片（每場最多 30 張）<input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple disabled={busy||!managed} onChange={e=>{const files=Array.from(e.target.files||[]);if(files.length+pending.length+record.photos.length>30){setMessage("每場最多 30 張照片。");return;}setPending(old=>[...old,...files.map(file=>({id:crypto.randomUUID(),file}))]);e.target.value="";}}/></label>
      {pending.length>0&&<><ul>{pending.map(p=><li key={p.id}>{p.file.name} <button type="button" disabled={busy} onClick={()=>setPending(old=>old.filter(x=>x.id!==p.id))}>移除待上傳照片</button></li>)}</ul><button type="button" className="live-button secondary" disabled={busy} onClick={()=>void upload()}>上傳並歸檔 {pending.length} 張照片</button></>}
      {record.photos.length>0&&<><p>已歸檔 {record.photos.length} 張</p><ul>{record.photos.map(photo=><li key={photo.id}><a href={photo.url} target="_blank" rel="noopener noreferrer">{photo.name}</a></li>)}</ul><a href={record.folderUrl} target="_blank" rel="noopener noreferrer">開啟活動照片總資料夾 ↗</a></>}
      {!closed&&<button type="button" className="live-button live-full" disabled={busy||show.status!=="performed"} onClick={()=>void save(true)}>{confirm?"確認完成結案":"完成結案"}</button>}
      {show.status!=="performed"&&!closed&&<p>人數、收入與心得可先儲存；請先結束演出，再完成結案。</p>}
      {dirty&&<p>尚有未儲存的文字或未上傳照片，請先處理再切換場次。</p>}
      {message&&<p role="status">{message}</p>}
    </>}
    <button type="button" className="live-button secondary" disabled={busy} onClick={()=>{if(dirty&&!window.confirm("放棄未儲存文字與待上傳照片，重新讀取結案紀錄？"))return;setPending([]);setLoaded(false);setMessage("");setLoadEpoch(n=>n+1);}}>重新載入結案紀錄</button>
  </details>;
}
