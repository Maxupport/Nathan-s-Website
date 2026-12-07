import {test} from "node:test";
import assert from "node:assert/strict";
import {stageQueue,stageUrl,validateStageWrite} from "./stage.ts";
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
