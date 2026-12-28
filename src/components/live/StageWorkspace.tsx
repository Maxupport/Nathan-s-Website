"use client";
import StageHealth,{requestStage,type Health} from "./StageHealth";
import {enqueue,flush,logoutKey,pending,prefix,reconcile,recordIssue,remember,snapshotKey} from "@/lib/live/stage-offline";
import SungReview from "./SungReview";
import MusicDeck from "./MusicDeck";
import {usesDeck,lyricsFor,youtubeId} from "@/lib/live/playback";
import Link from "next/link";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {stageSongOrder,stageLabels,stageQueue,stageUrl,stageViewedSong,type StageAction,type StageData,type StageMessage} from "@/lib/live/stage";
export default function StageWorkspace({initialShowId}:{initialShowId:string}){
  const [data,setData]=useState<StageData|null>(null),[error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
  const [scope,setScope]=useState("current"),[filter,setFilter]=useState("pending"),[topic,setTopic]=useState("全部"),[selected,setSelected]=useState("");
  const [mobileTab,setMobileTab]=useState("songs"),[urlDraft,setUrlDraft]=useState(""),[newCount,setNewCount]=useState(0),[motion,setMotion]=useState("");
  const [syncError,setSyncError]=useState("");
  const [controlsOpen,setControlsOpen]=useState(false);
  const [confirmFinish,setConfirmFinish]=useState(false);
  const openedReview=useRef(false);
  const [viewedSong,setViewedSong]=useState<{showId:string;id:string}|null>(null);
  const urlDrafts=useRef<Record<string,string>>({});
  const [undo,setUndo]=useState<{message:StageMessage;revision:string}|null>(null);
  const epoch=useRef(0);
  const saving=useRef(false),reading=useRef(false),mounted=useRef(true),seen=useRef<Set<string>|null>(null);
  const pointer=useRef<{x:number;y:number}|null>(null),songScroll=useRef<HTMLDivElement>(null);
  const [health,setHealth]=useState<Health>("檢查中");
  const [unsent,setUnsent]=useState(0);
  const [cached,setCached]=useState(false);
  const [transition,setTransition]=useState(false);
  const [worker,setWorker]=useState(false);
  const [localError,setLocalError]=useState("");
  const readingShow=useRef(initialShowId);
  const blocked=useRef(false);
  const refresh=useCallback(async()=>{
    if(blocked.current||reading.current||saving.current||document.visibilityState!=="visible")return;
    if(!navigator.onLine){setHealth("離線");return}
    reading.current=true;
    const generation=epoch.current;
    const valid=()=>mounted.current&&!blocked.current&&!saving.current&&generation===epoch.current;
    const report=(state:Health)=>{
      if(!valid())return;
      setHealth(navigator.onLine?state:"離線");
      if(state==="請重新登入"){
        blocked.current=true;
        setData(null);
        setError("");
        setSyncError("登入已過期，請回管理後台登入。待同步進度仍保留。");
        try{sessionStorage.removeItem(snapshotKey)}catch{}
      }
    };
    try{
      const path="/api/live/admin/stage";
      const next:StageData=await requestStage("更新工作台",path+"?show="+encodeURIComponent(readingShow.current),{},report);
      if(!valid())return;
      if(!next.show?.id || (readingShow.current && next.show.id!==readingShow.current))throw new Error("場次不符，請重新選擇。");
      readingShow.current=next.show.id;
      const ids=new Set<string>(next.messages.map((m:StageMessage)=>m.id));
      if(seen.current){const old=seen.current;const count=[...ids].filter(id=>!old.has(id)).length;if(count)setNewCount(n=>n+count);}
      seen.current=ids;
      let batch;
      try{batch=pending(localStorage,next.show.id)}
      catch{
        setLocalError("無法使用本機儲存，請勿關閉本頁。");
        setData(next);return;
      }
      setUnsent(batch.length);
      if(!batch.length)setLocalError(previous=>previous.startsWith("無法使用")?"":previous);
      let merged:StageData;
      try{merged=reconcile(next,batch)}
      catch(e){setData(next);throw e}
      setData(merged);
      if(batch.length){
        const saved=await flush(localStorage,next,async current=>{
          const {songId,doneIds,overrides}=current.state;
          return requestStage("同步已唱",path,{method:"PUT",headers:{"Content-Type":"application/json"},
            body:JSON.stringify({action:"progress",showId:current.show.id,revision:current.revision,songId,doneIds,overrides})},report);
        });
        if(!valid())return;
        const rest=pending(localStorage,next.show.id);
        setUnsent(rest.length);
        setData(reconcile(saved,rest));
        if(!rest.length)setNotice("歌曲進度已同步");
      }else if(!openedReview.current&&next.show.status==="current"&&new URLSearchParams(location.search).get("review")==="1"){
        openedReview.current=true;setConfirmFinish(true);
      }
      setSyncError("");
    }catch(e){
      if(valid())setSyncError(e instanceof Error?e.message:"同步失敗，原畫面仍保留。");
    }finally{reading.current=false;}
  },[]);
  useEffect(()=>{
    mounted.current=true;
    const resume=()=>void refresh();
    const offline=()=>{setHealth("離線");recordIssue("網路","OFFLINE",0)};
    const changed=(event:StorageEvent)=>{
      if(event.key===logoutKey){
        blocked.current=true;
        try{sessionStorage.removeItem(snapshotKey)}catch{}
        location.reload();
      }else if(event.key?.startsWith(prefix(readingShow.current)))resume();
    };
    resume();
    const interval=setInterval(resume,5000);
    window.addEventListener("offline",offline);
    window.addEventListener("online",resume);
    window.addEventListener("storage",changed);
    document.addEventListener("visibilitychange",resume);
    if("serviceWorker" in navigator){
      navigator.serviceWorker.register("/live/stage-worker.js",{scope:"/live/stage",updateViaCache:"none"})
        .then(()=>navigator.serviceWorker.ready).then(()=>setWorker(true))
        .catch(()=>recordIssue("離線備用頁","UNAVAILABLE",0));
    }
    return()=>{
      mounted.current=false;clearInterval(interval);
      window.removeEventListener("offline",offline);
      window.removeEventListener("online",resume);
      window.removeEventListener("storage",changed);
      document.removeEventListener("visibilitychange",resume);
    };
  },[refresh]);
  useEffect(()=>{if(!urlDraft&&!Object.values(urlDrafts.current).some(Boolean))return;const warn=(e:BeforeUnloadEvent)=>e.preventDefault();window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn);},[urlDraft,viewedSong]);
  const showId=data?.show.id;
  useEffect(()=>{
    if(!showId)return;
    try{const id=sessionStorage.getItem("live-performance-song-"+showId);if(id)setViewedSong({showId,id});}catch{}
    try{const saved=JSON.parse(sessionStorage.getItem('live-performance-view-'+showId)||'null');if(saved){if(["current","history"].includes(saved.scope))setScope(saved.scope);if(["pending","followup","answered","all"].includes(saved.filter))setFilter(saved.filter);if(typeof saved.selected==="string")setSelected(saved.selected);if(songScroll.current)songScroll.current.scrollTop=Number(saved.scroll)||0;}}catch{}
  },[showId]);
  useEffect(()=>{if(!showId)return;try{sessionStorage.setItem('live-performance-view-'+showId,JSON.stringify({scope,filter,selected,scroll:songScroll.current?.scrollTop||0}));}catch{}},[showId,scope,filter,selected]);
  const queue=useMemo(()=>data?stageQueue(data.messages,data.show.id,scope,filter).filter(m=>topic==="全部"||(m.topic||(m.kind==="鼓勵"?"跟我說話":m.kind))===topic):[],[data,scope,filter,topic]);
  const card=queue.find(m=>m.id===selected)||queue[0];
  const song=stageViewedSong(data,viewedSong);
  const modern=!!data&&usesDeck(data.show);
  const [links,setLinks]=useState<Record<string,string>|null>(null);
  const [linkError,setLinkError]=useState(false);
  const [retryLinks,setRetryLinks]=useState(0);
  const [autoLyrics,setAutoLyrics]=useState(true);
  useEffect(()=>{
    if(!data||blocked.current)return;
    try{remember(data,links);setCached(data.show.status!=="performed"&&!localError)}
    catch{setCached(false);recordIssue("歌單暫存","STORAGE",0)}
  },[data,links,localError]);
  const tab=useRef<Window|null>(null);
  useEffect(()=>{
    if(!modern)return;
    let active=true;
    requestStage("歌詞網址","/api/live/admin/stage/lyrics",{})
      .then(value=>{if(active)setLinks(value)})
      .catch(()=>{if(active)setLinkError(true)});
    return()=>{active=false}
  },[modern,showId,retryLinks]);
  useEffect(()=>{
    if(!linkError)return;
    const retry=()=>{setLinkError(false);setRetryLinks(n=>n+1)};
    window.addEventListener("online",retry);
    return()=>window.removeEventListener("online",retry);
  },[linkError]);
  function openLyrics(track:NonNullable<typeof song>,focus:boolean){
    if(!navigator.onLine){if(focus)setError("歌詞頁需要網路連線。");return}
    if(linkError&&focus){setLinkError(false);setRetryLinks(n=>n+1);return}
    if(!links)return;
    const url=lyricsFor(track,links);
    if(!url)return;
    if(!["mojimlyrics.com","www.mojimlyrics.com","www.kkbox.com","www.mulanci.org","music-tw.line.me","paroles2chansons.lemonde.fr"].includes(new URL(url).hostname)){
      window.open(url,"_blank","noopener,noreferrer");
      return
    }
    try{
      if(tab.current&&!tab.current.closed){
        tab.current.location.href=url;
        if(focus)tab.current.focus()
      }else{
        tab.current=window.open(url,"MaxLiveLyrics");
        if(!tab.current)setError("請允許彈出式視窗，再按開歌詞。")
      }
    }catch{window.open(url,"_blank","noopener")}
  }
  function selectSong(id:string){
    if(!data)return;
    if(song)urlDrafts.current[data.show.id+":"+song.id]=urlDraft;
    setViewedSong({showId:data.show.id,id});setUrlDraft(urlDrafts.current[data.show.id+":"+id]||"");
    try{sessionStorage.setItem("live-performance-song-"+data.show.id,id);}catch{}
  }
  const accompaniment=(id:string,urls:string[])=>stageUrl(data?.state.overrides[id])||urls.map(stageUrl).find(url=>youtubeId(url))||urls.map(stageUrl).find(Boolean)||"";
  async function write(body:Record<string,unknown>){
    return requestStage(body.action==="message"?"處理留言":"儲存伴奏","/api/live/admin/stage",{
      method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)
    });
  }
  function mark(songId:string,done:boolean){
    if(!data||transition||data.show.status==="performed"||blocked.current)return;
    const show=data.show.id;
    try{
      enqueue(localStorage,show,songId,done);
      const changes=pending(localStorage,show);
      setUnsent(changes.length);
      setData(reconcile(data,changes));
      setNotice("");setLocalError("");setError("");
      void refresh();
    }catch{
      recordIssue("記錄已唱","STORAGE",0);
      setLocalError("未能保存本機進度，請確認儲存空間後再按一次。");
    }
  }
  async function chooseVersion(songId:string,url:string){
    if(!data||saving.current||unsent||!navigator.onLine)return;
    saving.current=true;epoch.current++;setBusy(true);setError("");
    try{
      const r=await requestStage("切換伴奏","/api/live/admin/stage",{method:"PUT",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"progress",showId:data.show.id,revision:data.revision,songId,doneIds:data.state.doneIds,overrides:{...data.state.overrides,[songId]:url}})});
      setData(old=>old?{...old,state:{...r.state,doneIds:old.state.doneIds},revision:r.revision}:old);
      setNotice("本場伴奏版本已保存。");
    }catch(e){setError(e instanceof Error?e.message:"尚未確認保存。")}
    finally{saving.current=false;setBusy(false);}
  }
  async function saveBacking(){
    if(!data||!song||saving.current)return;saving.current=true;epoch.current++;setBusy(true);setError("");
    try{const r=await write({action:"backing",showId:data.show.id,revision:data.revision,songId:song.id,url:stageUrl(urlDraft),backingRevision:song.backingRevision});setData(old=>old?{...old,state:{...r.state,doneIds:old.state.doneIds},revision:r.revision,show:{...old.show,songs:old.show.songs.map(s=>s.id===r.songId?{...s,urls:r.urls,backingRevision:r.backingRevision}:s)}}:old);setNotice("伴奏已存回歌曲主資料，之後的歌單也可使用。");delete urlDrafts.current[data.show.id+":"+song.id];setUrlDraft("");}catch(e){setError(e instanceof Error?e.message:"尚未確認保存，請重新整理確認歌曲主資料。");}finally{saving.current=false;setBusy(false);}
  }
  async function showAction(action:"start"|"finish",review?:{doneIds:string[];revision:string}){
    if(!data||saving.current)return;
    try{
      if(!navigator.onLine||pending(localStorage,data.show.id).length){
        setError("請等候進度同步完成再操作場次。");return;
      }
    }catch{setError("無法確認本機進度，請先檢查儲存空間。");return}
    if(action==="finish"&&!review){setError("");setConfirmFinish(true);return;}
    setTransition(true);
    saving.current=true;epoch.current++;setBusy(true);setError("");
    try{
      const result=await requestStage(action==="start"?"開始演出":"結束演出","/api/live/admin/shows/action",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({showId:data.show.id,action,review}),signal:AbortSignal.timeout(90000)});
      if(result.ok!==true)throw new Error(result.error||"尚未確認操作，請重新載入確認。");
      if(action==="finish"&&modern){location.assign("/live/admin?show="+encodeURIComponent(data.show.id));return}
      setConfirmFinish(false);setNotice(action==="start"?"本場已開始演出並接收新留言。":"本場已結束，請回管理頁完成結案；統計、心得與照片可稍後補上。");
    }catch(e){setError(e instanceof Error?e.message:"尚未確認保存。");}finally{saving.current=false;setBusy(false);setTransition(false);}
    await refresh();
  }
  async function handleMessage(message:StageMessage,action:StageAction,restoreRevision?:string){
    if(!data||saving.current)return;saving.current=true;epoch.current++;setBusy(true);setError("");
    const operationId=crypto.randomUUID();
    try{
      const r=await write({action:"message",showId:data.show.id,revision:restoreRevision||message.revision,id:message.id,status:action,operationId});
      const nextId=queue.find(m=>m.id!==message.id)?.id||"";
      setMotion(action==="answered"?"right":"left");
      await new Promise(resolve=>setTimeout(resolve,180));
      setData(old=>old?{...old,messages:old.messages.map(m=>m.id===message.id?{...m,action,revision:r.revision}:m)}:old);
      if(restoreRevision){setUndo(null);setSelected(message.id);}else{setUndo({message,revision:r.revision});setSelected(nextId);}
      setNotice(restoreRevision?"已復原上一筆處理。":`${message.nickname||"一位朋友"}：${stageLabels[action]}，已保存；未寄信。`);
    }catch(e){setError(e instanceof Error?e.message:"尚未確認保存，留言保留在原處。");}
    finally{setMotion("");saving.current=false;setBusy(false);}
  }
  if(!data)return <main className="live-container live-section"><h1>演出工作台</h1><p role="status">{error||syncError||"正在載入歌單與留言…"}</p><button className="live-button" onClick={()=>void refresh()}>重新載入</button><Link className="live-button secondary live-performance-back" href="/live/admin">← 回到管理頁面</Link></main>;
  const locked=data.show.status==="performed";
  const unavailable=busy||health==="離線"||health==="請重新登入";
  const protectedAction=unavailable||unsent>0||!!localError;
  const missing=data.show.songs.filter(s=>!accompaniment(s.id,s.urls));
  return <main className={modern?"live-performance with-deck":"live-performance"}>
    <header className="live-performance-header"><div><p className="live-eyebrow">MAXUPPORT LIVE / PRIVATE STAGE</p><h1>第 {data.show.sequence} 場・演出工作台</h1><p>{data.show.date.replace('T',' ')||"時間未設定"} · {data.show.location||"地點未設定"}</p></div>
      <div className="live-performance-controls"><label>選擇場次<select aria-label="工作台場次" value={data.show.id} disabled={busy||unsent>0||health==="離線"} onChange={e=>location.assign('/live/stage?show='+encodeURIComponent(e.target.value))}>{data.shows.map(s=><option key={s.id} value={s.id}>第 {s.sequence} 場 {s.status==="draft"?"草稿／排練":s.status==="performed"?"已演出":s.status==="current"?"演出中":"已發布"}</option>)}</select></label>{data.show.status==="next"?<button className="live-button" disabled={protectedAction} onClick={()=>void showAction("start")}>開始本場演出並收留言</button>:data.show.status==="current"?<><button className="live-button secondary" disabled={protectedAction} onClick={()=>void showAction("finish")}>結束本場演出</button>{confirmFinish&&<SungReview stage={data} error={error} busy={protectedAction} cancel={()=>{setConfirmFinish(false);setError("")}} submit={review=>void showAction("finish",review)}/>}{!data.state.capturing&&<button className="live-button" disabled={protectedAction} onClick={()=>void showAction("start")}>重新確認本場收件</button>}</>:<span>{locked?"演出已結束，歌單鎖定":"草稿排練模式，請先到管理頁發布預告"}</span>}<Link className="live-button secondary live-performance-back" href={"/live/admin?show="+encodeURIComponent(data.show.id)}>← 回到管理頁面</Link><a href="/live" target="_blank" rel="noopener noreferrer">聽眾頁 ↗</a></div>
    </header>
    <div className="live-performance-status" aria-live="polite">
      <StageHealth health={health} count={unsent} ready={cached&&worker}/>
      <span>{data.state.capturing?"● 本場收件中":"○ 尚未接收本場新留言"} · 最近同步 {new Date(data.serverTime).toLocaleTimeString('zh-TW',{hour12:false})}</span><button disabled={busy} onClick={()=>void refresh()}>立即更新</button>{data.captureShowId&&data.captureShowId!==data.show.id&&<span>另一場正在收件，請先前往該場停止。</span>}<span role={error||syncError||localError?"alert":"status"}>{localError||error||(health==="離線"?"可選歌、記錄已唱。連線後自動補傳，影音和歌詞仍需網路。":syncError||(unsent?"本機已記錄，待雲端確認":notice||(worker&&cached?"本分頁已備妥離線歌單":"請保持本頁開啟")))}</span></div>
    <nav className="live-performance-mobile-tabs" aria-label="工作台分區"><button aria-pressed={mobileTab==="songs"} onClick={()=>setMobileTab("songs")}>歌單與伴奏</button><button aria-pressed={mobileTab==="messages"} onClick={()=>setMobileTab("messages")}>觀眾留言（{queue.length}）</button></nav>
    <div className="live-performance-columns">
      <section className={'live-performance-panel '+(mobileTab==="songs"?'mobile-active':'')} aria-label="歌單與伴奏"><h2>歌單與伴奏 <small>{data.state.doneIds.length}/{data.show.songs.length} 已唱</small></h2>
        {modern&&song?<MusicDeck key={data.show.id} track={song.id} title={song.title+" · "+song.artist}
          url={accompaniment(song.id,song.urls)} onLyrics={()=>openLyrics(song,true)}
          lyricState={linkError?"error":!links?"loading":lyricsFor(song,links)?"ready":"missing"}
          disabled={transition||data.state.doneIds.includes(song.id)}
          onDone={()=>{
            if(!data.state.doneIds.includes(song.id))mark(song.id,true);
            songScroll.current?.scrollIntoView({block:"start"})
          }}/>:<p>直接點選任一首；未唱排前面，已唱自動移到最後。</p>}
        {missing.length>0&&<details className="live-performance-warning"><summary>{missing.length} 首缺少伴奏網址，請演出前補齊</summary><p>{missing.map(s=>s.title).join('、')}</p></details>}
        {song&&<div className={"live-performance-current"+(controlsOpen?"":" is-compact")}>{!modern&&<><span>目前歌曲</span><h3>{song.title}</h3><p>{song.artist}</p>{accompaniment(song.id,song.urls)?<a className="live-button" href={accompaniment(song.id,song.urls)} target="_blank" rel="noopener noreferrer">開啟本首伴奏 ↗</a>:<p>尚未設定伴奏，不會自動開啟演唱版影片。</p>}<button disabled={transition||locked||data.state.doneIds.includes(song.id)} onClick={()=>mark(song.id,true)}>{data.state.doneIds.includes(song.id)?"✓ 本首已唱":"標記本首已唱"}</button></>}{modern&&<label><input type="checkbox" checked={autoLyrics} onChange={e=>setAutoLyrics(e.target.checked)}/> 選歌時更新歌詞分頁</label>}<button aria-expanded={controlsOpen} onClick={()=>setControlsOpen(v=>!v)}>{controlsOpen?"收起歌曲控制與編輯":"展開歌曲控制與編輯"}</button>{controlsOpen&&<div className="live-performance-edit-controls"><div className="live-performance-song-nav">{data.state.doneIds.includes(song.id)&&<button disabled={transition||locked} onClick={()=>mark(song.id,false)}>取消本首已唱標記</button>}</div><details><summary>選擇／補充本首伴奏</summary>{song.urls.length>1&&<label>已收錄版本<select aria-label="選擇伴奏版本" disabled={protectedAction||locked} value={data.state.overrides[song.id]||song.urls[0]} onChange={e=>void chooseVersion(song.id,e.target.value)}>{[...new Set([...song.urls,...(data.state.overrides[song.id]?[data.state.overrides[song.id]]:[])])].map((u,i)=><option key={u} value={u}>版本 {i+1}：{u}</option>)}</select></label>}<label>新增至歌庫的 HTTPS 伴奏網址<input type="url" aria-label="新增伴奏網址" maxLength={2000} placeholder="https://…" value={urlDraft} disabled={busy||locked} onChange={e=>{setUrlDraft(e.target.value);urlDrafts.current[data.show.id+":"+song.id]=e.target.value;}}/></label><button disabled={protectedAction||locked||!stageUrl(urlDraft)} onClick={()=>void saveBacking()}>儲存伴奏至歌曲主資料</button><p>新增網址會存回歌曲主資料並優先使用，保留已收錄版本；切換版本只影響本場。公開歌單與歌詞連結不變。</p></details></div>}</div>}
        <div className="live-performance-song-list" ref={songScroll} onScroll={()=>{try{sessionStorage.setItem('live-performance-view-'+data.show.id,JSON.stringify({scope,filter,selected,scroll:songScroll.current?.scrollTop||0}));}catch{}}}><ol aria-label="自由選歌，不必依曲序">{stageSongOrder(data.show.songs,data.state.doneIds).map((s)=><li key={s.id} className={song?.id===s.id?'current':''}><button disabled={locked} onClick={()=>{
          selectSong(s.id);
          if(modern){
            if(songScroll.current?.parentElement)songScroll.current.parentElement.scrollTop=0;
            if(autoLyrics)openLyrics(s,false)
          }
        }}><span><strong>{s.title}</strong><small>{s.artist} · {data.state.doneIds.includes(s.id)?"已唱":song?.id===s.id?"目前歌曲":"尚未演唱"}</small></span></button>{modern&&accompaniment(s.id,s.urls)?null:accompaniment(s.id,s.urls)?<a href={accompaniment(s.id,s.urls)} target="_blank" rel="noopener noreferrer" aria-label={`${s.title}伴奏`}>伴奏 ↗</a>:<span>缺伴奏</span>}</li>)}</ol></div>
      </section>
      <section className={'live-performance-panel '+(mobileTab==="messages"?'mobile-active':'')} aria-label="觀眾留言卡片"><h2>觀眾留言 <small>{queue.length} 則</small></h2><div className="live-performance-filters"><label>留言來源<select value={scope} onChange={e=>{setScope(e.target.value);setSelected("");}}><option value="current">本場留言</option><option value="history">歷史／場外留言</option></select></label><label>處理狀態<select value={filter} onChange={e=>{setFilter(e.target.value);setSelected("");}}><option value="pending">待處理／稍後再看</option><option value="followup">演出後聯絡</option><option value="answered">已致謝／現場已回答</option><option value="all">全部狀態</option></select></label><label>留言分類<select value={topic} onChange={e=>{setTopic(e.target.value);setSelected("");}}>{['全部','點歌','人生職涯','聲音優化','創業想法','保險評估','跟我說話','聯絡'].map(t=><option key={t}>{t}</option>)}</select></label></div>
        {newCount>0&&<button className="live-performance-new" onClick={()=>{setSelected(queue[queue.length-1]?.id||"");setNewCount(0);}}>收到 {newCount} 則新留言・查看新增</button>}
        <div className="live-performance-card-area">{card?<article className={'live-performance-message '+motion} onPointerDown={e=>{if(!(e.target as Element).closest('button,a,input,select,textarea'))pointer.current={x:e.clientX,y:e.clientY};}} onPointerCancel={()=>{pointer.current=null;}} onPointerUp={e=>{const start=pointer.current;pointer.current=null;if(!start||unavailable||Math.abs(e.clientY-start.y)>60)return;const dx=e.clientX-start.x;if(Math.abs(dx)>100)void handleMessage(card,dx>0?'answered':'later');}}>
          <div className="live-performance-badges"><span>{card.topic||(card.kind==="鼓勵"?"跟我說話":card.kind)}</span><span>{stageLabels[card.action]}</span><time>{new Date(card.createdAt).toLocaleString('zh-TW',{hour12:false})}</time></div><h3>{card.nickname.trim()||"一位朋友"}</h3>{card.title&&<p className="live-performance-request-song">想聽：{card.title} {card.artist&&`／${card.artist}`}</p>}<p className="live-performance-message-text">{card.message||"這位朋友留下了一首想聽的歌。"}</p><small>{card.hasContact?"已留聯絡方式；需要深入聊可標記演出後聯絡。":"未留聯絡方式，可以現場致謝或回答。"}</small>
          <div className="live-performance-message-actions"><button disabled={unavailable} onClick={()=>void handleMessage(card,'later')}>← 稍後再看</button><button disabled={unavailable} onClick={()=>void handleMessage(card,'followup')}>演出後聯絡</button><button className="live-button" disabled={unavailable} onClick={()=>void handleMessage(card,'answered')}>已致謝／現場已回答 →</button></div><p className="live-performance-help">滑左：稍後再看 · 滑右：已回答。只記錄狀態，不刪除、不寄信。</p>
        </article>:<div className="live-performance-empty"><h3>目前沒有符合的留言</h3><p>{scope==="current"?data.show.status==="current"?"本場新留言會顯示在這裡；演出前的留言可切到歷史／場外查看。":"開始演出後，新留言才會歸入本場；觀眾互動表單持續開放。":"可以切換分類或處理狀態查看其他留言。"}</p></div>}</div>
        <div className="live-performance-message-footer"><button disabled={!card||queue.length<2||busy} onClick={()=>{const index=queue.findIndex(m=>m.id===card?.id);setSelected(queue[(index+1)%queue.length].id);}}>換下一張（不改狀態）</button>{undo&&<button disabled={unavailable} onClick={()=>void handleMessage(undo.message,undo.message.action,undo.revision)}>復原上一筆處理</button>}<Link href="/live/admin">演出後到收件匣聯絡</Link></div>
      </section>
    </div>
  </main>;
}
