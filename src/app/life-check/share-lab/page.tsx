import {notFound} from 'next/navigation';
import LifeShare from '@/components/LifeShare';
import ShareUnlockDemo from '@/components/ShareUnlockDemo';
import {gateway} from '@/lib/life-check/gateway';
import {report} from '@/lib/life-check/scoring.mjs';
import '@/components/life-check.css';
import type {Metadata} from 'next';
import {QUIZ_TITLE} from '@/lib/life-check/brand';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:`分享功能試用｜${QUIZ_TITLE}`,robots:{index:false,follow:false}};
export default async function Page(){
 if(process.env.LIFE_CHECK_SHARE_LAB!=='true'||process.env.VERCEL_ENV==='production')notFound();
 const answers=[1,1,2,1,2,2,2,2,2,3,2,3,2,3,2,1,2,2];
 let sample={...report(answers,['career','self']),sample:true};
 try{sample=await gateway('copy-sample',{report:sample,answers});}catch{/* The share UI remains usable with the original synthetic sample. */}
 return <main className="lc-site min-h-screen px-6 py-12"><div className="lc-container"><a href="/life-check" className="lc-text">回到{QUIZ_TITLE}</a><LifeShare lab/><ShareUnlockDemo sample={sample}/></div></main>;
}
