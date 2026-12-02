import {notFound} from 'next/navigation';
import LifeShare from '@/components/LifeShare';
import '@/components/life-check.css';
import type {Metadata} from 'next';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'分享功能試用｜Maxupport',robots:{index:false,follow:false}};
export default function Page(){if(process.env.LIFE_CHECK_SHARE_LAB!=='true'||process.env.VERCEL_ENV==='production')notFound();return <main className="lc-site min-h-screen px-6 py-12"><div className="lc-container"><a href="/life-check" className="lc-text">回到 Maxupport 生活整理</a><LifeShare lab/></div></main>;}
