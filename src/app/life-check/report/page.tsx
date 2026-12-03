import type { Metadata } from 'next';
import LifeCheck from '@/components/LifeCheck';
import { QUIZ_TITLE } from '@/lib/life-check/brand';
export const metadata: Metadata = { title: `你的${QUIZ_TITLE}報告 | Maxupport`, robots: { index: false, follow: false } };
export default function ReportPage() { return <LifeCheck reportMode mailEnabled={false} />; }
