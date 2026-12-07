import {isOwner} from "@/lib/live/auth";
import StageWorkspace from "@/components/live/StageWorkspace";
export default async function StagePage({searchParams}:{searchParams:Promise<{show?:string}>}){
  if(!(await isOwner()))return <main className="live-container live-section"><h1>Max 的演出工作台</h1><p>這是私人演出畫面，請先登入管理後台，再按「演出工作台」。</p><a className="live-button" href="/live/admin">登入管理後台</a></main>;
  const params=await searchParams;
  return <StageWorkspace initialShowId={typeof params.show==="string"?params.show:""}/>;
}
