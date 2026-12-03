import type { Metadata } from 'next';
import LifeCheck from '@/components/LifeCheck';
import { isConfigured } from '@/lib/life-check/gateway';
import { QUIZ_TITLE, QUIZ_FULL_TITLE } from '@/lib/life-check/brand';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: QUIZ_TITLE,
  description: `${QUIZ_FULL_TITLE}｜三分鐘、十八個日常情境，整理職涯、財務、健康與關係，找到值得先照顧的生活面向。`,
  alternates: { canonical: 'https://www.maxupport.space/life-check' },
  openGraph: {title:QUIZ_FULL_TITLE,description:'給自己三分鐘，整理最近的生活感受。',url:'https://www.maxupport.space/life-check',images:[{url:'https://www.maxupport.space/life-check-social/general.png?v=20261203-name',width:1200,height:630,alt:QUIZ_FULL_TITLE}]},
  twitter: {card:'summary_large_image',title:QUIZ_FULL_TITLE,description:'給自己三分鐘，整理最近的生活感受。',images:['https://www.maxupport.space/life-check-social/general.png?v=20261203-name']},
};
export default function Page() { return <LifeCheck mailEnabled={isConfigured()} shareEnabled={process.env.LIFE_CHECK_SHARE_ENABLED==='true'} />; }
