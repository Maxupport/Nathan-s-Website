import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { put } from '@vercel/blob';
import pg from 'pg';

const base='.local-archive/articles-migration-20261207';
const media=`${base}/snapshot-2026-12-07T07-37-16.720Z/media`;
const blob=JSON.parse(await readFile(`${base}/independent-blob-env.json`,'utf8'));
const db=JSON.parse(await readFile(`${base}/independent-runtime-env.json`,'utf8'));
if(blob.storeId!=='store_R5jp9Tgond4nowRw')throw Error('INDEPENDENT_STORE_MISMATCH');
const assets=JSON.parse(await readFile(`${media}/manifest.json`,'utf8'));
const client=new pg.Client({connectionString:db.ARTICLES_DATABASE_URL,connectionTimeoutMillis:15000});
const results=[];
try{
 await client.connect();
 for(const asset of assets){
  const bytes=await readFile(`${media}/${asset.name}`);
  if(createHash('sha256').update(bytes).digest('hex')!==asset.sha256)throw Error('LOCAL_HASH_MISMATCH');
  const uploaded=await put(`articles/covers/${asset.sha256}.${asset.name.split('.').pop()}`,bytes,{access:'public',token:blob.BLOB_READ_WRITE_TOKEN,contentType:asset.type,addRandomSuffix:false,allowOverwrite:true});
  const response=await fetch(uploaded.url,{signal:AbortSignal.timeout(60000)});
  if(!response.ok)throw Error('REMOTE_IMAGE_UNAVAILABLE');
  const remote=Buffer.from(await response.arrayBuffer());
  if(createHash('sha256').update(remote).digest('hex')!==asset.sha256)throw Error('REMOTE_HASH_MISMATCH');
  const update=await client.query('UPDATE maxupport_content.articles SET cover_url=$1 WHERE source_id=$2 AND version=1 RETURNING cover_url',[uploaded.url,asset.articleId]);
  if(update.rowCount!==1)throw Error('ARTICLE_CHANGED_OR_MISSING');
  const saved=(await client.query('SELECT cover_url FROM maxupport_content.articles WHERE source_id=$1',[asset.articleId])).rows[0];
  if(saved.cover_url!==uploaded.url)throw Error('READBACK_MISMATCH');
  results.push({articleId:asset.articleId,url:uploaded.url,sha256:asset.sha256});
  await writeFile(`${base}/uploaded-covers.json`,JSON.stringify(results,null,2),{mode:0o600});
  console.log(JSON.stringify({verifiedCovers:results.length,total:assets.length}));
 }
}finally{await client.end();}
