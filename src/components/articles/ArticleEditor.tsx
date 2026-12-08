'use client';
import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { ArticleInput } from '@/lib/articles/store';

export default function ArticleEditor() {
  const [articles, setArticles] = useState<ArticleInput[]>([]);
  const [draft, setDraft] = useState<ArticleInput | null>(null);
  const [saved, setSaved] = useState('');
  const [message, setMessage] = useState('正在載入文章…');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const dirty = Boolean(draft && JSON.stringify(draft) !== saved);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/articles/admin', { cache: 'no-store', signal: controller.signal }).then(async response => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setArticles(result.articles); setMessage('選擇一篇文章開始編輯');
    }).catch(error => { if (!controller.signal.aborted) setMessage(error.message || '無法載入文章'); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  function choose(article: ArticleInput) {
    if (dirty && !window.confirm('有尚未儲存的內容，要放棄並切換文章嗎？')) return;
    setDraft({ ...article, tags: [...article.tags] }); setSaved(JSON.stringify(article)); setMessage('');
  }
  function createDraft() {
    if (dirty && !window.confirm('有尚未儲存的內容，要放棄並建立新草稿嗎？')) return;
    const id = crypto.randomUUID();
    setDraft({ id, slug: 'post-' + id.replaceAll('-', ''), title: '', excerpt: '', body: '', tags: [], cover_url: '', status: 'draft', version: 0 });
    setSaved(''); setPreview(false); setMessage('新文章會先儲存為私人草稿；儲存成功後才能發布。');
  }
  async function save() {
    if (!draft || busy) return;
    setBusy(true); setMessage('正在儲存，請稍候…');
    try {
      const response = await fetch('/api/articles/admin', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || '儲存未完成');
      setDraft(result.article); setSaved(JSON.stringify(result.article));
      setArticles(items => items.some(item => item.id === result.article.id) ? items.map(item => item.id === result.article.id ? result.article : item) : [result.article, ...items]);
      setMessage('已儲存；目前狀態：' + (result.article.status === 'published' ? '已發布' : result.article.status === 'draft' ? '草稿' : '封存'));
    } catch (error) { setMessage(error instanceof Error ? error.message : '儲存未完成，內文仍保留'); }
    finally { setBusy(false); }
  }
  async function uploadCover(file: File) {
    if (!draft || busy) return;
    if (file.size > 4 * 1024 * 1024) { setMessage('圖片上限為 4MB'); return; }
    setBusy(true); setMessage('正在上傳封面…');
    try {
      const response = await fetch('/api/articles/cover', { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || '上傳未完成');
      setDraft({ ...draft, cover_url: result.url }); setMessage('封面已上傳，請再按儲存文章。圖片網址可公開讀取。');
    } catch (error) { setMessage(error instanceof Error ? error.message : '上傳未完成'); }
    finally { setBusy(false); }
  }
  return <main style={{ maxWidth: 1100, margin: '24px auto', padding: 20 }}>
    <h1>文章編輯後台</h1><p>文章保存在雲端；儲存後請確認成功提示。{dirty ? '目前有尚未儲存的修改。' : ''}</p>
    <p role="status">{message}</p>
    <button type="button" disabled={busy} onClick={createDraft}>新增文章草稿</button>
    <label>選擇文章<select style={{ width: '100%', padding: 12 }} disabled={busy} value={draft?.id || ''} onChange={event => { const article = articles.find(item => item.id === event.target.value); if (article) choose(article); }}><option value="" disabled>請選擇</option>{articles.map(article => <option key={article.id} value={article.id}>{article.title}（{article.status === 'published' ? '已發布' : '未公開'}）</option>)}</select></label>
    {draft && <fieldset disabled={busy} style={{ marginTop: 20, display: 'grid', gap: 14 }}>
      <label>上傳封面（JPG／PNG／WebP，4MB 以下；圖片網址可公開讀取）<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => { const file = event.target.files?.[0]; if (file) void uploadCover(file); event.target.value = ''; }} /></label>
      {(['title', 'slug', 'excerpt', 'cover_url'] as const).map(key => <label key={key}>{({ title: '標題', slug: '文章網址代稱（修改會影響舊連結）', excerpt: '摘要', cover_url: '封面圖片 HTTPS 網址' })[key]}<input style={{ width: '100%', padding: 10 }} value={draft[key]} onChange={event => setDraft({ ...draft, [key]: event.target.value })} /></label>)}
      <label>標籤（以逗號分隔）<input style={{ width: '100%', padding: 10 }} value={draft.tags.join(',')} onChange={event => setDraft({ ...draft, tags: event.target.value.split(',') })} /></label>
      <label>狀態<select disabled={draft.version === 0} value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value as ArticleInput['status'] })}><option value="draft">草稿，不公開</option><option value="published">發布</option><option value="archived">封存，不公開</option></select></label>
      <button type="button" aria-pressed={preview} onClick={() => setPreview(value => !value)}>{preview ? '返回編輯' : '預覽內文'}</button>
      {preview ? <article><ReactMarkdown remarkPlugins={[remarkGfm]}>{draft.body}</ReactMarkdown></article> : <label>內文（支援 Markdown）<textarea style={{ width: '100%', minHeight: 420, padding: 14, fontSize: 18, lineHeight: 1.8 }} value={draft.body} onChange={event => setDraft({ ...draft, body: event.target.value })} /></label>}
      <button type="button" disabled={!dirty || !draft.title.trim()} onClick={() => void save()}>{busy ? '儲存中…' : '儲存文章'}</button>
    </fieldset>}
  </main>;
}
