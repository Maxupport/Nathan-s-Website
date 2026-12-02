import type { Metadata } from 'next';
import LifeCheck from '@/components/LifeCheck';
export const metadata: Metadata = { title: '你的生活整理 | Maxupport', robots: { index: false, follow: false } };
export default function ReportPage() { return <LifeCheck reportMode mailEnabled={false} />; }
