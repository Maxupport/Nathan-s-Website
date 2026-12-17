"use client";
import {useState} from "react";
import Link from "next/link";
import {type Show} from "@/lib/live/model";
import {showActionIssues} from "@/lib/live/closeout";
export default function ShowOperations({show,shows,managed,saving,dirty,save,refresh,onSelect,onDemo,onBusyChange}:{show:Show;shows:Show[];managed:boolean;saving:boolean;dirty:boolean;save:()=>Promise<boolean>;refresh:()=>Promise<void>;onSelect:(id:string)=>void;onDemo:(action:string)=>void;onBusyChange:(busy:boolean)=>void}){
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[blocking,setBlocking]=useState(""),[confirm,setConfirm]=useState("");
  const issues=show.status==="draft"?showActionIssues(show,shows,"publish"):[];
  async function action(value:string){
    if(busy||saving)return;
    if(value==="finish"&&managed){
      if(dirty&&!await save()){setMessage("請先確認修改已保存再結束演出。");return}
      location.assign("/live/stage?review=1&show="+encodeURIComponent(show.id));return;
    }
    const problems=showActionIssues(show,shows,value);
    if(problems.length){setMessage(problems.map(p=>p.message).join(" "));setBlocking(problems.find(p=>p.showId)?.showId||"");return;}
    if(["finish","unpublish"].includes(value)&&confirm!==value){setConfirm(value);setMessage(value==="finish"?"確認本場演出已結束？結束後停止本場收件，歌單鎖定；接著填寫結案紀錄。":"確認取消這場預告、保留為可編輯草稿？已寄出的通知不會收回。");return;}
    setBusy(true);onBusyChange(true);setMessage("");setBlocking("");
    try{
      if(!managed){onDemo(value);setConfirm("");setMessage("Demo 狀態已更新，未修改 Google Sheet 或寄信。");return;}
      if(dirty&&!await save())throw new Error("尚未確認草稿保存。請查看上方同步訊息，修正後再操作；草稿仍保留。");
      const response=await fetch("/api/live/admin/shows/action",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({showId:show.id,action:value}),signal:AbortSignal.timeout(90000)});
      const result=await response.json().catch(()=>null);
      if(response.status===401)throw new Error("登入已過期，請返回管理入口重新登入。");
      if(!response.ok||result?.ok!==true){setBlocking(result?.blockingShowId||"");throw new Error(result?.error||"Google 尚未確認操作。請重新載入檢查後再試。");}
      await refresh();setConfirm("");
      setMessage(value==="publish"?"已確認發布預告；觀眾頁將顯示本場時間、地點與完整歌單。演出尚未開始。":value==="start"?"已開始演出並開啟本場收件，可進入演出工作台。":value==="finish"?"已結束演出並停止本場收件。可稍後補記心得與照片，完成結案後再安排下一場。":"預告已取消並回到草稿，可重新安排。");
    }catch(error){setMessage(error instanceof Error?error.message:"操作未完成，請重試。");}finally{setBusy(false);onBusyChange(false);}
  }
  return <section className="live-show-operations" aria-label="場次流程與阻擋原因">
    <ol className="live-flow-steps" aria-label="本場進度">{["規劃歌單","已發布預告","現場演出","演後結案"].map((label,i)=><li key={label} aria-current={i===["draft","next","current","performed"].indexOf(show.status)?"step":undefined}>{i+1}・{label}</li>)}</ol>
    <p>每次安排一場：規劃歌單 → 發布預告 → 開始演出並收件 → 演出結束 → 完成結案 → 安排下一場。</p>
    {issues.length>0&&<div className="live-notice" role="status"><div><strong>發布前請先處理</strong><ul>{issues.map((issue,i)=><li key={i}>{issue.message} {issue.showId?<button type="button" onClick={()=>onSelect(issue.showId!)}>前往該場處理</button>:issue.field?<a href={"#"+issue.field}>前往補填</a>:null}</li>)}</ul></div></div>}
    {show.status==="draft"&&<button type="button" className="live-button live-full" disabled={busy||saving} onClick={()=>void action("publish")}>{busy?"正在確認保存…":"儲存並發布本場預告"}</button>}
    {show.status==="next"&&<><p>預告已發布。到現場後再按下方按鈕；開始時會自動開啟本場留言收件。</p><button type="button" className="live-button live-full" disabled={busy||saving} onClick={()=>void action("start")}>{busy?"正在確認…":"開始本場演出並收留言"}</button><button type="button" className="live-button secondary live-full" disabled={busy||saving} onClick={()=>void action("unpublish")}>{confirm==="unpublish"?"確認取消預告，回到草稿":"取消預告，回到草稿"}</button></>}
    {show.status==="current"&&<><p>本場演出中，新留言會歸入本場。</p><Link className="live-button live-full" href={"/live/stage?show="+encodeURIComponent(show.id)}>進入本場演出工作台</Link><button type="button" className="live-button secondary live-full" disabled={busy||saving} onClick={()=>void action("finish")}>{confirm==="finish"?"確認演出已結束":"核對實唱歌單並結束演出"}</button></>}
    {message&&<p role="status" className="live-form-note">{message} {blocking&&<button type="button" onClick={()=>onSelect(blocking)}>前往阻擋的場次</button>}</p>}
    {confirm&&<button type="button" onClick={()=>{setConfirm("");setMessage("");}}>取消這次操作</button>}
  </section>;
}
