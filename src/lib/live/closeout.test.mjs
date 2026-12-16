import {test} from "node:test";
import assert from "node:assert/strict";
import {validateCloseout,showActionIssues} from "./closeout.ts";
import {readLiveBody,liveBridgeReply} from "./private-request.ts";
const valid={showId:"show",revision:"a".repeat(64),operationId:"00000000-0000-4000-8000-000000000001",record:{attendance:null,revenue:null,reflection:""},finalize:true};
test("closeout distinguishes unknown counts from zero and rejects invalid financial inputs",()=>{
 assert.equal(validateCloseout(valid).record.attendance,null);
 assert.equal(validateCloseout({...valid,record:{attendance:0,revenue:0,reflection:"補充"}}).record.revenue,0);
 for(const record of [{attendance:-1,revenue:0,reflection:""},{attendance:1.5,revenue:0,reflection:""},{attendance:0,revenue:1.005,reflection:""},{attendance:0,revenue:Infinity,reflection:""},{attendance:0,revenue:0,reflection:"x".repeat(20001)}])assert.throws(()=>validateCloseout({...valid,record}));
 assert.throws(()=>validateCloseout({...valid,operationId:""}));
});
test("show action issues identify metadata and the exact blocking show, without quota checks",()=>{
 const show={id:"one",date:"",location:""};
 assert.deepEqual(showActionIssues(show,[],"publish").map(i=>i.field),["live-show-date","live-show-location"]);
 assert.equal(showActionIssues({...show,date:"2026-12-20T16:00",location:"街角"},[],"publish").length,0);
 assert.equal(showActionIssues(show,[{id:"two",sequence:2,status:"next"}],"publish").at(-1).showId,"two");
 assert.equal(showActionIssues(show,[],"finish").length,0);
});
test("private writes require same origin and bound actual streamed body size",async()=>{
 const request=(origin,body)=>new Request("https://example.com/api/live/admin/closeout",{method:"POST",headers:{origin},body});
 await assert.rejects(readLiveBody(request("https://attacker.example","x"),100),e=>e.status===403);
 await assert.rejects(readLiveBody(request("https://example.com","abcdef"),3),e=>e.status===413);
 assert.equal((await readLiveBody(request("https://example.com","ok"),3)).toString(),"ok");
 assert.equal(liveBridgeReply({ok:false,conflict:true}).status,409);
 assert.equal(liveBridgeReply({ok:true}).headers.get("Cache-Control"),"no-store");
});
