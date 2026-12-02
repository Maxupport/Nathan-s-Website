import type { Metadata } from 'next';
import LifeCheck from '@/components/LifeCheck';
import { isConfigured } from '@/lib/life-check/gateway';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: '生活滿足度整理 | Maxupport 生涯擺渡人',
  description: '三分鐘、十八個日常情境，整理職涯、財務、健康與關係，找到值得先照顧的生活面向。',
  alternates: { canonical: 'https://www.maxupport.space/life-check' },
};
export default function Page() { return <LifeCheck mailEnabled={isConfigured()} />; }
