'use client';
import {useState} from 'react';
import type {LifeReport} from '@/lib/life-check/types';
import {shareInfo} from '@/lib/life-check/sharing.mjs';
export default function ShareUnlockDemo({sample}:{sample:LifeReport}){
 const [intent,setIntent]=useState(false),[unlocked,setUnlocked]=useState(false);
 return <details className="lc-policy"><summary>試看「分享後解鎖」流程（僅示範，未啟用）</summary><div className="lc-card"><h2>{unlocked?'示範報告已展開':'先看一小段，再決定要不要分享'}</h2><p>以下使用虛構作答。這是操作流程預覽，無須真的發文；此示範以自行確認進入下一步，無法驗證 Facebook 貼文是否發布。</p>{!unlocked?<><p className="lc-insight">{sample.summary}</p><p>完整版示範包含六個面向與下一步的小行動。</p><div className="lc-actions"><a href={shareInfo('general').facebook} target="_blank" rel="noopener noreferrer" className="lc-button" onClick={()=>setIntent(true)}>開啟分享選擇</a><button className="lc-text" onClick={()=>setIntent(true)}>模擬選擇分享</button><button className="lc-button" disabled={!intent} onClick={()=>setUnlocked(true)}>模擬：我已分享，自行確認</button></div><p className="lc-small">開啟視窗、複製連結或回到本站，都不代表已成功發布。</p></>:<><p className="lc-preview">僅為虛構示範，不能據此認定使用者真的分享。正式版若採此方式，需明確接受自行確認可被略過的限制。</p>{sample.dimensions.map(d=><article key={d.id} className="lc-card"><h3>{d.name}　{d.grade}</h3><p style={{whiteSpace:'pre-line'}}>{d.description}</p><p>可以試試：{d.action}</p></article>)}<button className="lc-text" onClick={()=>{setIntent(false);setUnlocked(false);}}>重設模擬流程</button></>}<a className="lc-text" href="/life-check">不分享，繼續以 Email 取得自己的報告</a></div></details>;
}
