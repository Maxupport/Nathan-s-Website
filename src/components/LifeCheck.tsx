'use client';

import { useEffect, useRef, useState } from 'react';
import type {FormEvent} from 'react';
import { useRouter } from 'next/navigation';
import { Calendar, Check, Compass, Heart, ShieldCheck, Sparkles } from 'lucide-react';
import Navbar from './Navbar';
import SiteFooter from './SiteFooter';
import LifeShare from './LifeShare';
import ImportantResults from './ImportantResults';
import { questions, dimensions, BOOKING_URL } from '@/lib/life-check/content.mjs';
import type { LifeReport, Question, Dimension, ImportantPreview } from '@/lib/life-check/types';
import './life-check.css';
import { QUIZ_TITLE, QUIZ_FULL_TITLE } from '@/lib/life-check/brand';
import { recipientEmailError } from '@/lib/life-check/email.mjs';

const qs = questions as Question[];
const dims = dimensions as Dimension[];
type View = 'home' | 'quiz' | 'priorities' | 'summary' | 'sent' | 'report' | 'loading';
const letters = ['A','B','C','D'];
async function callApi(action: string, body?: unknown, token?: string) {
  const response = await fetch(`/api/life-check/${action}`, {
    method: body ? 'POST' : 'GET', cache: 'no-store',
    headers: { ...(body ? {'Content-Type':'application/json'} : {}), ...(token ? {Authorization:`Bearer ${token}`} : {}) },
    ...(body ? {body:JSON.stringify(body)} : {}),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || '暫時無法處理，請稍後再試。');
  return data;
}
function Booking() { return <a className="lc-button" href={BOOKING_URL}><Calendar size={18}/>預約 30 分鐘免費初談</a>; }
function Notice({message}:{message:string}) { return message ? <p className="lc-error" role="alert">{message}</p> : null; }
function Policy() {
  return <details className="lc-policy"><summary>測驗與資料使用說明</summary><div><p>這份工具整理最近一個月的主觀滿足感，採固定計分，不使用 AI。題目與分級尚未經量表驗證，不是診斷或人群排名。</p><p>留下 Email 後，作答選項、重視面向、字母等級與寄送狀態會彙整至 Max 的私人 Google Sheet，僅供 Max 查閱與理解對談需求，不會自動訂閱行銷信。</p><p>PDF 存放於 Max 的 Google 雲端硬碟，僅分享給你填寫的 Email，查看時可能需要 Google 驗證；寄出七天後撤銷共用。作答彙整與報告由 Max 持續保存，不設定自動到期日。預覽版尚未開放寄信時，不收集 Email 或保存作答紀錄。</p></div></details>;
}
export default function LifeCheck({mailEnabled,reportMode=false,shareEnabled=false}:{mailEnabled:boolean;reportMode?:boolean;shareEnabled?:boolean}) {
  const router = useRouter();
  const [view,setView] = useState<View>(reportMode?'loading':'home');
  const [step,setStep] = useState(0);
  const [answers,setAnswers] = useState<(number|null|undefined)[]>(Array(qs.length).fill(undefined));
  const [important,setImportant] = useState<string[]>([]);
  const [preview,setPreview] = useState<ImportantPreview|null>(null);
  const [result,setResult] = useState<LifeReport|null>(null);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [selected,setSelected] = useState<number|null>(null);
  const [email,setEmail] = useState('');
  const [emailError,setEmailError] = useState('');
  const [displayName,setDisplayName] = useState('');
  const [delivery,setDelivery] = useState('sent');
  const requestId = useRef('');
  const transition = useRef<ReturnType<typeof setTimeout>|null>(null);
  const choosing = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const inQuiz = view === 'quiz' || view === 'priorities';
  useEffect(() => () => {if(transition.current) clearTimeout(transition.current);},[]);
  useEffect(() => { if(inQuiz) {heading.current?.focus({preventScroll:true}); window.scrollTo(0,0);} },[step,inQuiz]);
  useEffect(() => {
    if (!reportMode) return;
    let alive = true;
    const token = window.location.hash.slice(1);
    callApi('report',undefined,token).then(data=>{if(alive){setResult(data);setView('report');}}).catch(e=>{if(alive){setError(e.message);setView('loading');}});
    return ()=>{alive=false;};
  },[reportMode]);
  useEffect(() => {
    if (!['quiz','priorities','summary'].includes(view)) return;
    const warn = (event:BeforeUnloadEvent) => {event.preventDefault();};
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[view]);
  function show(next:View) {setError('');setView(next);window.scrollTo(0,0);}
  function start() {setPreview(null);setAnswers(Array(qs.length).fill(undefined));setImportant([]);setStep(0);setSelected(null);requestId.current=crypto.randomUUID();show('quiz');}
  function choose(value:number|null) {
    if(choosing.current)return;
    choosing.current=true;setPreview(null);setSelected(value);
    setAnswers(previous=>previous.map((a,i)=>i===step?value:a));
    requestId.current=crypto.randomUUID();
    transition.current=setTimeout(()=>{setSelected(null);choosing.current=false;if(step===qs.length-1)show('priorities');else setStep(s=>s+1);},180);
  }
  function back() {
    if(transition.current)clearTimeout(transition.current);
    choosing.current=false;setSelected(null);setError('');
    if(view==='priorities'){setStep(qs.length-1);show('quiz');}
    else if(step>0)setStep(s=>s-1);else show('home');
  }
  async function seeSummary() {
    setBusy(true);setError('');
    try{const data=await callApi('summary',{answers,important});setPreview(data);show('summary');}
    catch(e){setError(e instanceof Error?e.message:'請稍後重試。');}finally{setBusy(false);}
  }
  async function sample() {
    setBusy(true);setError('');
    try{setResult(await callApi('sample'));show('report');}catch(e){setError(e instanceof Error?e.message:'無法開啟示範。');}finally{setBusy(false);}
  }
  async function sendReport(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(busy||!mailEnabled)return;
    const invalidEmail=recipientEmailError(email);
    if(invalidEmail){setEmailError(invalidEmail);return;}
    setEmailError('');
    setBusy(true);setError('');
    const formData=new FormData(event.currentTarget);
    try{
      const receipt=await callApi('submit',{answers,important,email,displayName,consent:formData.get('consent')==='on',website:formData.get('website'),requestId:requestId.current});
      setDelivery(receipt.status||'sent');show('sent');
    }catch(e){setError(e instanceof Error?e.message:'寄送失敗，請保留此頁稍後重試。');}
    finally{setBusy(false);}
  }
  const q=qs[step];
  const d=dims.find(d=>d.id===q.dimension)!;
  return <div className="lc-site">
    <Navbar activeTab="life-check" setActiveTab={tab=>router.push(`/#${tab}`)}/>
    <main id="life-check-main" className={inQuiz?'lc-quiz-main':'lc-main'}>
      {view==='home' && <>
        <section className="lc-hero lc-container"><div><span className="lc-kicker">MAXUPPORT {QUIZ_TITLE}</span><h1 aria-label={QUIZ_FULL_TITLE}>現在的生活<br/><span>是你想要的嗎？</span></h1><p className="lc-lead">你照顧工作、關係，也回應了好多期待。<br/>這一次，留一點時間，聽聽自己的感受。</p><p className="lc-muted">從十八個日常情境，整理最近的人生滿足感。<br/>不必準備答案，選最接近你的樣子就好。</p><div className="lc-actions"><button className="lc-button" onClick={start}>開始人生滿足度測驗</button><button className="lc-text" onClick={sample} disabled={busy}>先看看報告的樣子</button></div><p className="lc-small">約 3 分鐘 · 18 個情境 · 不需登入</p><p className="lc-small">完成後先看你選擇的兩個重要面向，完整六面向報告透過 Email 取得；開啟 PDF 時需以收件信箱完成 Google 驗證。</p></div><div className="lc-life-map"><span className="lc-kicker">YOUR LIFE, AT YOUR PACE</span><div className="lc-map-center"><Compass size={42}/><strong>慢慢來，<br/>也可以。</strong></div><div className="lc-map-grid">{dims.map(item=><span key={item.id}>{item.symbol} {item.name}</span>)}</div></div></section>
        <section className="lc-container lc-features">{[{Icon:Heart,title:'從自己的感受出發',text:'沒有標準人生，單身、探索中，都有自己的答案。'},{Icon:Sparkles,title:'看見生活的輪廓',text:'六個面向、字母等級，加上一件能開始的小事。'},{Icon:ShieldCheck,title:'需要時，一起聊聊',text:'預約 30 分鐘免費初談，從你最在意的事情開始。'}].map(({Icon,title,text})=><article key={title}><Icon size={24}/><h2>{title}</h2><p>{text}</p></article>)}</section><div className="lc-container"><Notice message={error}/>{shareEnabled&&<LifeShare/>}<Policy/></div>
      </>}
      {view==='quiz' && <section className="lc-quiz" aria-label="生活情境作答"><div className="lc-quiz-top"><button className="lc-text" onClick={back}>{step?'上一題':'回到介紹'}</button><span>{d.name} <b>{step+1} / {qs.length}</b></span></div><progress max={qs.length} value={step} aria-label="作答進度"/><div className="lc-question"><p>回想最近一個月，選最接近你的感受。</p><h1 tabIndex={-1} ref={heading}>{q.title}</h1></div><div className="lc-options" role="group" aria-label={q.title}>{q.options.map((text,i)=><button key={q.id+i} className={`lc-option ${selected===i || (selected===null&&answers[step]===i)?'is-selected':''}`} onClick={()=>choose(i)} aria-pressed={answers[step]===i}><span className="lc-option-letter">{letters[i]}</span><span>{text}</span><span className="lc-check">{answers[step]===i?<Check size={18}/>:null}</span></button>)}</div><div className="lc-quiz-bottom"><button className="lc-text" onClick={()=>choose(null)}>不適用／暫不回答</button><span>選擇後自動進入下一題</span></div></section>}
      {view==='priorities' && <section className="lc-quiz lc-priorities"><div className="lc-quiz-top"><button className="lc-text" onClick={back}>上一題</button><span>最後一個小選擇</span></div><progress max={qs.length} value={qs.length} aria-label="題目已完成"/><div className="lc-question"><p>讓結果多考慮你真正重視的事。</p><h1 tabIndex={-1} ref={heading}>此刻，你最在意哪兩個生活面向？</h1></div><div className="lc-priority-grid">{dims.map(item=><button key={item.id} className={`lc-priority ${important.includes(item.id)?'is-selected':''}`} aria-pressed={important.includes(item.id)} onClick={()=>{if(important.includes(item.id))setImportant(items=>items.filter(id=>id!==item.id));else if(important.length<2)setImportant(items=>[...items,item.id]);requestId.current=crypto.randomUUID();}}><span>{item.symbol}</span>{item.name}<span>{important.includes(item.id)?'✓':'+'}</span></button>)}</div><p className="lc-selection" aria-live="polite">已選擇 {important.length} / 2 個面向</p><Notice message={error}/><button className="lc-button" onClick={seeSummary} disabled={important.length!==2||busy}>{busy?'正在整理你的兩個重要面向……':'看看我的兩個重要面向'}</button></section>}
      {(view==='summary'||view==='sent') && preview && <section className="lc-container lc-completion">
        <header className="lc-completion-heading"><span className="lc-kicker">YOUR FIRST REFLECTION</span><h1>先從你最在意的兩件事，<br/>看看最近的自己。</h1><p className="lc-muted">這是一張最近生活感受的快照，不是對你的評價。</p><div className="lc-actions"><button className="lc-text" disabled={busy} onClick={()=>{setStep(0);show('quiz');}}>返回修改答案</button><a className="lc-text" href="#lc-full-report">查看完整六面向報告</a></div></header>
        <div className="lc-completion-grid">
          <div><ImportantResults preview={preview} dimensions={dims}/></div>
          <aside id="lc-full-report" className="lc-card lc-report-request" aria-label="取得完整六面向報告">
            {view==='summary'?<>
              <h2>把完整的自己，<br/>留一份給自己。</h2>
              <p className="lc-muted">有些生活面向，放在一起看，會更清楚。留下 Email，我會把完整六面向解析與行動建議，整理成私人 PDF 寄給你。</p>
              <p className="lc-small lc-full-report-note">包含上面已看到的兩項，以及另外四項，合計六個面向。</p>
              {!mailEnabled&&<p className="lc-preview">目前為製作預覽，寄信尚未開放，不會收集 Email。</p>}
              <form onSubmit={sendReport}>
                <label htmlFor="lc-name">報告上怎麼稱呼你？</label><input id="lc-name" name="displayName" autoComplete="given-name" value={displayName} onChange={event=>{setDisplayName(event.target.value);requestId.current=crypto.randomUUID();}} maxLength={40} placeholder="名字或暱稱" required disabled={!mailEnabled||busy}/>
                <label htmlFor="lc-email">你的 Email</label><input id="lc-email" name="email" type="email" autoComplete="email" value={email} onChange={event=>{setEmail(event.target.value);setEmailError('');requestId.current=crypto.randomUUID();}} onBlur={()=>setEmailError(recipientEmailError(email))} aria-invalid={Boolean(emailError)} aria-describedby={`lc-email-help${emailError?' lc-email-error':''}`} maxLength={254} placeholder="you@example.com" required disabled={!mailEnabled||busy}/>
                {emailError&&<p id="lc-email-error" className="lc-error" role="alert">{emailError}</p>}
                <p id="lc-email-help" className="lc-small lc-email-help">請使用已連結 Google 帳戶的收件信箱（例如 Gmail），並確認拼字正確。報告僅供此信箱查看七天，不會自動訂閱行銷信。</p>
                <div className="lc-honeypot" aria-hidden="true"><input name="website" tabIndex={-1} autoComplete="off"/></div>
                <label className="lc-consent"><input type="checkbox" name="consent" required disabled={!mailEnabled||busy}/><span>我了解稱呼、Email、作答與結果會交由 Max 持續保存於私人 Google Sheet 與雲端硬碟，用於提供報告及理解對談需求；PDF 僅共用給此信箱七天，不會自動訂閱行銷信。</span></label>
                <Notice message={error}/><button className="lc-button" disabled={!mailEnabled||busy}>{busy?'正在製作完整六面向 PDF……':'寄給我完整六面向報告'}</button>
                {busy&&<p className="lc-small" role="status">正在準備你的完整報告，請保留此頁等候。</p>}
              </form>
            </>:<div className="lc-delivery" role="status">
              <h2>{delivery==='sent'?'完整六面向報告，已交給寄信服務。':delivery==='uncertain'?'正在確認完整報告的寄送狀態。':delivery==='attention'?'完整報告需要 Max 協助確認。':'完整六面向報告已加入寄送佇列。'}</h2>
              <p>收件信箱：<strong>{email}</strong></p><p className="lc-muted">完整 PDF 包含這兩項，以及另外四項，合計六個面向。請使用收件信箱完成 Google 驗證後查看。</p>
              <p className="lc-muted">{delivery==='attention'?'自動處理暫時未完成，已通知 Max 檢查。你也可以來信，不必重新作答。':delivery==='queued'?'目前寄送暫時受限，系統會重試，請保留這個信箱等候通知。':delivery==='uncertain'?'為避免重複寄信，這筆寄送會交由 Max 確認，請先檢查收件匣與垃圾郵件匣。':'若尚未收到，請稍候並檢查垃圾郵件匣。寄出七天後撤銷共用。'}</p>
              <button type="button" className="lc-text" onClick={()=>show('summary')}>修改收件信箱</button><a className="lc-text" href="mailto:maxupport@gmail.com?subject=人生滿足度測驗報告協助">收信或開啟報告需要協助，聯絡 Max</a>
            </div>}
            <Policy/><div className="lc-summary-booking"><Booking/></div>
          </aside>
        </div>
        {shareEnabled&&<LifeShare/>}
      </section>}
      {view==='loading' && <section className="lc-container lc-message"><h1>{error?'這份報告暫時無法開啟。':'正在開啟你的私人報告……'}</h1><Notice message={error}/>{error&&<button className="lc-button" onClick={()=>router.push('/life-check')}>重新整理我的生活</button>}</section>}
      {view==='report' && result && <section className="lc-container lc-report">{result.sample&&<div className="lc-preview">示範報告，以下為虛構作答，不是你的測驗結果。<button className="lc-text" onClick={()=>show(preview?'summary':'home')}>返回測驗</button></div>}<div className="lc-report-head"><div><span className="lc-kicker">{QUIZ_TITLE}</span><h1>你的生活，<br/>值得被好好理解。</h1><p className="lc-muted">這是最近一個月的感受，不是對你的評價。</p></div><div className="lc-overall"><span>整體人生滿足度</span><strong>{result.overall.grade}</strong><span>{result.overall.label}</span><small>已考量你重視的面向</small></div></div><p className="lc-insight">{result.summary}</p><h2>看看生活的每一面</h2><p className="lc-small">✦ 表示目前最重視的面向</p><div className="lc-report-grid">{result.dimensions.map(item=><article className="lc-card" key={item.id}><div className="lc-dimension-head"><h3>{item.name} {item.important?'✦':''}</h3><strong>{item.grade}</strong></div>{item.title&&<h4 className="lc-small">{item.title}</h4>}<p className="lc-small">{item.label}{item.estimated?`，依 ${item.answeredCount ?? 1} 題估計`:''}</p><p className="lc-muted" style={{whiteSpace:'pre-line'}}>{item.description}</p></article>)}</div><section className="lc-actions-section"><span className="lc-kicker">ONE SMALL STEP</span><h2>{result.priority.length?'先照顧一件小事。':'讓支持你的日常，繼續留下來。'}</h2>{result.dimensions.filter(item=>(result.priority.length?result.priority:result.strength).includes(item.id)).map(item=><div className="lc-action-item" key={item.id}><h3>{item.name}</h3>{item.prompt&&<p>問問自己：{item.prompt}</p>}<p>{item.action}</p></div>)}</section><section className="lc-card lc-booking"><h2>{result.careerInvitation?'工作與下一步，我們可以一起整理。':'有些事情，說出來就比較知道怎麼往前。'}</h2><p className="lc-muted">如果你想更清楚地整理工作方向、生活期待或下一步，可以和 Max 從你最在意的一件事開始聊聊。</p><Booking/><p className="lc-small">免費初談 30 分鐘，直接前往 Google 日曆選擇時段。</p></section><Policy/></section>}
    </main>{!inQuiz&&<SiteFooter/>}
  </div>;
}
