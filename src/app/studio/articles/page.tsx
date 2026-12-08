import { isOwner } from '@/lib/live/auth';
import ArticleEditor from '@/components/articles/ArticleEditor';

export const dynamic = 'force-dynamic';
export const metadata = { title: '文章編輯後台', robots: { index: false, follow: false } };
export default async function ArticleStudio() {
  if (!await isOwner()) return <main style={{ maxWidth: 800, margin: '40px auto', padding: 24 }}><h1>文章編輯後台</h1><p>請先登入 Max 管理帳號，再回到此頁。</p><a href="/live/admin">登入管理帳號</a></main>;
  return <ArticleEditor />;
}
