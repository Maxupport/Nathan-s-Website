import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import ts from 'typescript';

const settings = JSON.parse(await readFile('.local-archive/articles-migration-20261207/independent-runtime-env.json','utf8'));
process.env.ARTICLES_DATABASE_URL = settings.ARTICLES_DATABASE_URL;
const source = (await readFile('src/lib/articles/store.ts','utf8')).replace("import 'server-only';",'').replace("from 'pg'",`from '${import.meta.resolve('pg')}'`);
const compiled = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const { saveArticle, listArticles, ArticleConflict } = await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
const id = randomUUID();
let current;
try {
  const input = { id,slug:'system-verification-'+id,title:'【系統驗證】文章儲存測試',excerpt:'私人測試，勿發布',body:'測試內文',status:'published',tags:[],cover_url:'',version:0 };
  current = await saveArticle(input);
  if(current.status!=='draft'||current.version!==1)throw Error('PRIVATE_DRAFT_FAILED');
  if((await listArticles()).some(r=>r.id===id))throw Error('PRIVATE_DRAFT_LEAKED');
  current = await saveArticle({...current,body:'更新後測試內文'});
  if(current.version!==2||current.body!=='更新後測試內文')throw Error('UPDATE_FAILED');
  let conflict=false;
  try{await saveArticle({...current,version:1,body:'不可覆蓋'});}catch(error){conflict=error instanceof ArticleConflict;}
  if(!conflict)throw Error('STALE_WRITE_NOT_REJECTED');
  const stored=(await listArticles(true)).find(r=>r.id===id);
  if(stored.body!==current.body||stored.version!==2)throw Error('READBACK_FAILED');
  console.log(JSON.stringify({draftPrivate:true,saveReadback:true,staleWriteRejected:true,fixtureId:id}));
} finally {
  if(current)await saveArticle({...current,status:'archived'});
}
