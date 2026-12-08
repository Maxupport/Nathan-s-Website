import {test} from "node:test";
import assert from "node:assert/strict";
import {stageQueue,stageUrl,validateStageWrite,stageViewedSong,stageSongOrder} from "./stage.ts";
test('completed songs move last without changing source order or current selection',()=>{
 const songs=[{id:'a'},{id:'b'},{id:'c'},{id:'d'}];
 assert.deepEqual(stageSongOrder(songs,['c','a']).map(s=>s.id),['b','d','a','c']);
 assert.deepEqual(stageSongOrder(songs,['c']).map(s=>s.id),['a','b','d','c']);
 assert.deepEqual(songs.map(s=>s.id),['a','b','c','d']);
 const data={show:{id:'show',songs},state:{songId:'b',doneIds:['b']}};
 assert.equal(stageViewedSong(data,{showId:'show',id:'b'}).id,'b');
 assert.deepEqual(stageSongOrder([],['unknown']),[]);
});
test("stage URLs allow safe HTTPS only and commands strip unknown/private fields",()=>{
 for(const value of ['javascript:bad','http://example.com','https://user:password@example.com']) assert.equal(stageUrl(value),'');
 const body={action:'message',showId:'show',revision:'a'.repeat(64),id:'id',status:'later',operationId:'00000000-0000-4000-8000-000000000001',email:'do-not-forward'};
 assert.equal(validateStageWrite(body).email,undefined);
 assert.throws(()=>validateStageWrite({...body,status:'delete'}));
 assert.throws(()=>validateStageWrite({action:'progress',showId:'show',revision:body.revision,songId:'s',doneIds:[],overrides:{s:'javascript:bad'}}));
});
test("stage queues separate current/offstage and followup/answered without removing records",()=>{
 const messages=[{id:'a',showId:'show',action:'new'},{id:'b',showId:'show',action:'followup'},{id:'c',showId:'',action:'new'},{id:'d',showId:'show',action:'answered'}];
 assert.deepEqual(stageQueue(messages,'show','current','pending').map(m=>m.id),['a']);
 assert.deepEqual(stageQueue(messages,'show','current','followup').map(m=>m.id),['b']);
 assert.deepEqual(stageQueue(messages,'show','history','pending').map(m=>m.id),['c']);
 assert.equal(messages.length,4);
});
test('master backing writes validate URL and independent song revision',()=>{
 const body={action:'backing',showId:'show',revision:'a'.repeat(64),songId:'song',url:'https://example.com/kala',backingRevision:'b'.repeat(64),email:'private'};
 assert.equal(validateStageWrite(body).email,undefined);
 for(const url of ['javascript:bad','http://example.com','https://a:b@example.com'])assert.throws(()=>validateStageWrite({...body,url}));
 assert.throws(()=>validateStageWrite({...body,backingRevision:''}));
});

test('local song selection survives polling and stale cloud progress without leaking across shows',()=>{
 const data={show:{id:'show',songs:[{id:'a'},{id:'b'}]},state:{songId:'a'}};
 const view={showId:'show',id:'b'};
 assert.equal(stageViewedSong(data,view).id,'b');
 assert.equal(stageViewedSong({...data,revision:'new',state:{songId:'a'}},view).id,'b');
 assert.equal(stageViewedSong({...data,show:{...data.show,id:'other'}},view).id,'a');
 assert.equal(stageViewedSong({...data,show:{...data.show,songs:[{id:'a'}]}},view).id,'a');
 assert.equal(stageViewedSong(null,view),undefined);
});
