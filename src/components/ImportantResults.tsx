'use client';

import {useState} from 'react';
import {LockKeyhole} from 'lucide-react';
import type {ImportantPreview, Dimension} from '@/lib/life-check/types';

export default function ImportantResults({preview, dimensions}:{preview:ImportantPreview; dimensions:Dimension[]}) {
  const [selectedId,setSelectedId]=useState(preview.dimensions[0]?.id);
  const activeId=preview.dimensions.some(d=>d.id===selectedId)?selectedId:preview.dimensions[0]?.id;
  const remaining=dimensions.filter(d=>!preview.dimensions.some(p=>p.id===d.id));
  return <>
    <div className="lc-important-tabs" role="group" aria-label="選擇要查看的重要面向">
      {preview.dimensions.map(d=><button key={d.id} type="button" aria-pressed={activeId===d.id} aria-controls={`lc-important-${d.id}`} onClick={()=>setSelectedId(d.id)}>{d.symbol} {d.name}</button>)}
    </div>
    <div className="lc-important-grid">
      {preview.dimensions.map(d=><article key={d.id} id={`lc-important-${d.id}`} className="lc-card lc-important-card" data-active={activeId===d.id} aria-label={`${d.name}結果`}>
        <p className="lc-small lc-important-label">你選擇的重要面向</p>
        <div className="lc-dimension-head"><h2>{d.name}</h2><strong>{d.grade}</strong></div>
        {d.title&&<h3>{d.title}</h3>}
        <p className="lc-small">{d.label}{d.estimated?` · 依 ${d.answeredCount} 題整理`:''}</p>
        <p className="lc-muted">{d.description}</p>
        {d.action&&<div className="lc-important-action"><h3>可以先試一件小事</h3><p>{d.action}</p></div>}
      </article>)}
    </div>
    <section className="lc-remaining" aria-label="完整報告包含的另外四個面向">
      <h2>生活的其他面向，也一起看看。</h2>
      <p className="lc-muted">以下四項解析收錄在完整 PDF，會和上面兩項一起寄給你。</p>
      <ul>{remaining.map(d=><li key={d.id}><LockKeyhole size={16} aria-hidden="true"/><span>{d.name}</span><small>完整報告收錄</small></li>)}</ul>
    </section>
  </>;
}
