import type { Metadata } from 'next';
import LifeCheck from '@/components/LifeCheck';
import { isConfigured } from '@/lib/life-check/gateway';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: '生活滿足度整理 | Maxupport 生涯擺渡人',
  description: '三分鐘、十八個日常情境，整理職涯、財務、健康與關係，找到值得先照顧的生活面向。',
  alternates: { canonical: 'https://www.maxupport.space/life-check' },
  openGraph: {title:'生活有很多面，哪一面最需要你？',description:'給自己三分鐘，整理最近的生活感受。',url:'https://www.maxupport.space/life-check',images:[{url:'https://www.maxupport.space/life-check-social/general.png',width:1200,height:630}]},
};
export default function Page() { return <LifeCheck mailEnabled={isConfigured()} shareEnabled={process.env.LIFE_CHECK_SHARE_ENABLED==='true'} />; }
