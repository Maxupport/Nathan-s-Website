import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { test } from "node:test";
const source = readFileSync(new URL("./Code.gs", import.meta.url), "utf8");
function harness(enabled = false) {
  const tables = {
    歌曲主資料: [
      ["歌曲 ID"],
      [
        "S001",
        "歌",
        "歌手",
        "",
        "否",
        "否",
        "否",
        "是",
        "是",
        "https://example.com/kala",
        "video",
        "source",
        0,
        "",
        "待核對",
        1,
        "keep",
      ],
    ],
    互動原始紀錄: [
      ["提交 ID"],
      [
        "raw-1",
        "2026-11-06T00:00:00Z",
        "鼓勵",
        "",
        "私名",
        "private@example.com",
        "private-ig",
        "",
        "",
        "private-message",
        "live-reply-v1",
        "否",
        "[]",
        "待處理",
        "尚未通知",
      ],
    ],
  };
  function sheet(name) {
    const rows = tables[name];
    if (!rows) return null;
    return {
      getLastRow: () => rows.findLastIndex(row => row?.some(cell => cell !== "" && cell != null)) + 1,
      getMaxRows: () => 1500,
      setFrozenRows: () => {},
      deleteRow: (r) => rows.splice(r - 1, 1),
      getRange: (r, c, h = 1, w = 1) => ({
        getValue: () => rows[r - 1]?.[c - 1] ?? "",
        getValues: () =>
          Array.from({ length: h }, (_, i) =>
            Array.from(
              { length: w },
              (_, j) => rows[r + i - 1]?.[c + j - 1] ?? "",
            ),
          ),
        setValue: (v) => {
          rows[r - 1] ??= [];
          rows[r - 1][c - 1] = v;
        },
        setValues: (values) =>
          values.forEach((row, i) => {
            rows[r + i - 1] ??= [];
            row.forEach((v, j) => (rows[r + i - 1][c + j - 1] = v));
          }),
        clearContent: () => {
          for (let i = 0; i < h; i++)
            for (let j = 0; j < w; j++)
              if (rows[r + i - 1]) rows[r + i - 1][c + j - 1] = "";
        },
      }),
    };
  }
  const book = {
    getSheetByName: sheet,
    insertSheet: (name) => {
      tables[name] = [];
      return sheet(name);
    },
  };
  const context = vm.createContext({
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (key) =>
          key === "LIVE_BRIDGE_SECRET" ? "x".repeat(40) : key === "LIVE_NOTIFICATIONS_ENABLED" && enabled ? "true" : null,
      }),
    },
    Utilities: {
      formatDate: (date, tz, fmt) => { assert.equal(tz, "Asia/Taipei"); assert.equal(fmt,"yyyy-MM-dd HH:mm:ss"); return new Date(+date+28800000).toISOString().slice(0,19).replace("T"," "); },
      base64Decode: value => [...Buffer.from(value,"base64")],
      DigestAlgorithm: { SHA_256: "sha256" },
      Charset: { UTF_8: "utf8" },
      computeDigest: (_, text) => [
        ...createHash("sha256").update(text).digest(),
      ],
      computeHmacSha256Signature: (text, secret) => [...createHmac("sha256", secret).update(text).digest()],
    },
    SpreadsheetApp: { flush: () => {} },
  });
  vm.runInContext(source, context);
  const call = (request) =>
    JSON.parse(JSON.stringify(context.liveAdminOperation(request, book)));
  return {
    call,
    replay: request=>context.liveReplay(request,book),
    stage: (request) => JSON.parse(JSON.stringify(context.liveStageOperation(request, book))),
    tagStage: (row) => context.liveStageTag(book, book.getSheetByName("互動原始紀錄"), row),
    service: (request) => JSON.parse(JSON.stringify(context.liveServiceOperation(request, book))),
    tables,
    action: request => JSON.parse(JSON.stringify(context.liveShowAction(request,book))),
    closeout: request => JSON.parse(JSON.stringify(context.liveCloseoutOperation(request,book))),
    driveMock: fn => {context.liveDriveRequest=fn;context.livePhotoFolder=()=>"private-photo-folder";},
    subscribe: (email, id) => context.liveSubscribe(book, email, id),
    unsubscribe: (id, token) => context.liveUnsubscribe({id, token}, book),
    token: (id) => context.liveUnsubscribeToken(id),
    preference: (email, submissionId, choice, token) => {
      const receipt = context.livePreferenceReceipt(book, email, submissionId);
      return context.liveSubscriptionPreference({...receipt, choice, ...(token ? {token} : {})}, book);
    },
    notification: (request) =>
      JSON.parse(
        JSON.stringify(context.liveNotificationOperation(request, book)),
      ),
    enqueue: (type, id, showId = "") =>
      context.liveQueueNotice(book, type, id, showId),
  };
}
test("public projection excludes draft shows and never returns private intake", () => {
  const h = harness();
  const base = { id: "draft", status: "draft" };
  const published = {
    id: "public",
    status: "next",
    items: [],
    email: "private",
  };
  h.tables["LIVE 演出資料"] = [
    ["場次 ID", "資料 JSON"],
    ["draft", JSON.stringify(base)],
    ["public", JSON.stringify(published)],
  ];
  const result = h.call({ operation: "publicRead" });
  assert.equal(result.shows.length, 1);
  assert.equal(result.shows[0].email, undefined);
  assert.equal(result.submissions, undefined);
  assert.ok(!JSON.stringify(result).includes("private"));
});
test("published lyrics resolve from the library without rewriting the frozen show snapshot", () => {
  const h = harness();
  const show = {id:"lyrics-show",sequence:1,status:"next",items:[{song:{id:"S001",title:"歌",artist:"歌手"},slot:"機動"}]};
  h.tables["LIVE 演出資料"] = [["場次 ID","資料 JSON"],[show.id,JSON.stringify(show)]];
  const before = h.tables["LIVE 演出資料"][1][1];
  h.tables["歌曲主資料"][1][18] = "https://music-tw.line.me/track/123";
  assert.equal(h.call({operation:"publicRead"}).shows[0].items[0].song.lyricsUrl,"https://music-tw.line.me/track/123");
  h.tables["歌曲主資料"][1][18] = "javascript:alert(1)";
  assert.equal(h.call({operation:"publicRead"}).shows[0].items[0].song.lyricsUrl,"");
  assert.equal(h.tables["LIVE 演出資料"][1][1],before);
});
test("unperformed drafts can be deleted but completed records and their images are immutable", () => {
  const h = harness();
  const show = {id:"archive-test",sequence:1,status:"current",date:"2026-11-06T18:30",location:"測試街角",items:[{song:{title:"歌<&>",artist:"歌手"},slot:"機動"}]};
  h.tables["LIVE 演出資料"] = [["場次 ID","資料 JSON"],[show.id,JSON.stringify(show)]];
  const save = (shows) => h.call({operation:"adminSave",revision:h.call({operation:"adminRead"}).revision,changes:{songs:[],shows,submissions:[]}});
  assert.equal(save([]).ok,false);
  const result = save([{...show,status:"performed"}]);
  assert.equal(result.ok,true);
  const archived = h.call({operation:"adminRead"}).shows[0];
  assert.ok(archived.recordImage.startsWith("data:image/svg+xml"));
  assert.ok(decodeURIComponent(archived.recordImage).includes("歌&lt;&amp;&gt;"));
  assert.equal(save([]).ok,false);
  assert.equal(save([{...archived,location:"改動"}]).ok,false);
  assert.equal(save([{...archived,recordImage:"改動"}]).ok,false);
  assert.equal(save([{...archived}]).ok,true);
  const withoutImage = {...archived}; delete withoutImage.recordImage;
  assert.equal(save([withoutImage]).ok,true);
  assert.equal(h.call({operation:"adminRead"}).shows[0].recordImage, archived.recordImage);
  const closure=h.closeout({operation:"closeoutRead",showId:show.id});
  assert.equal(h.closeout({operation:"closeoutSave",showId:show.id,revision:closure.revision,operationId:"00000000-0000-4000-8000-000000000001",record:{attendance:null,revenue:null,reflection:""},finalize:true}).ok,true);
  assert.equal(save([archived,{...show,id:"draft",status:"draft"}]).ok,true);
  assert.equal(save([archived]).ok,true);
});
test("performance subscription deduplicates email, respects unsubscribe and cannot be revived by an old retry", () => {
  const h = harness(true);
  h.subscribe(" Max@Example.com ", "first");
  const subscriber = h.tables["LIVE 演出訂閱"][1];
  assert.equal(subscriber[1], "max@example.com");
  assert.equal(h.unsubscribe(subscriber[0], "wrong").ok, false);
  assert.equal(h.unsubscribe(subscriber[0], h.token(subscriber[0])).ok, true);
  assert.equal(subscriber[2], "已取消訂閱");
  h.subscribe("max@example.com", "first");
  assert.equal(subscriber[2], "已取消訂閱");
  h.subscribe("MAX@example.com", "new-consented-submission");
  assert.equal(h.tables["LIVE 演出訂閱"].length, 2);
  assert.equal(h.tables["LIVE 演出訂閱"][1][2], "預設接收（未回答）");
});
test("post-submit preference distinguishes default delivery, explicit yes and explicit no with a signed receipt", () => {
  const h = harness(true);
  h.subscribe("choice@example.com", "request");
  const row = h.tables["LIVE 演出訂閱"][1];
  assert.equal(row[2], "預設接收（未回答）");
  assert.equal(row[3], "live-updates-default-v1");
  assert.equal(h.preference("choice@example.com", "request", "yes", "bad").ok, false);
  assert.equal(row[2], "預設接收（未回答）");
  assert.equal(h.preference("choice@example.com", "request", "yes").ok, true);
  assert.equal(row[2], "訂閱中");
  assert.equal(row[3], "live-updates-v1");
  assert.equal(h.preference("choice@example.com", "request", "no").ok, true);
  assert.equal(row[2], "不同意");
  h.subscribe("choice@example.com", "request");
  assert.equal(row[2], "不同意");
});
test("publishing queues one complete announcement per subscriber, never enrolls old contacts or repeats on edits", () => {
  const h = harness(true);
  h.subscribe("private@example.com", "raw-1");
  const show = { id: "announce-show", sequence: 5, status: "next", date: "2026-11-06T18:30", location: "測試街角", copy: "演出預告", items: [{song: {title: "歌", artist: "歌手"}}] };
  h.tables["互動原始紀錄"][1][2] = "點歌";
  h.tables["互動原始紀錄"][1][7] = "歌";
  h.tables["互動原始紀錄"][1][8] = "歌手";
  h.call({operation: "adminSave", revision: h.call({operation: "adminRead"}).revision, changes: {songs: [], shows: [{...show,status:"draft"}], submissions: []}});
  assert.equal(h.action({showId:show.id,action:"publish"}).ok,true);
  assert.equal(h.tables["LIVE 通知佇列"].length, 2);
  const mail = h.notification({operation: "notificationClaim"}).mail;
  assert.equal(mail.to, "private@example.com");
  assert.ok(mail.body.includes("2026-11-06 18:30"));
  assert.ok(mail.body.includes("測試街角"));
  assert.ok(mail.body.includes("歌 — 歌手"));
  assert.ok(mail.body.includes("/api/live/unsubscribe?id="));
  h.notification({operation: "notificationResult", id: mail.id, status: "已寄送"});
  assert.equal(h.tables["互動原始紀錄"][1][14], "演出預告已寄送");
  h.call({operation: "adminSave", revision: h.call({operation: "adminRead"}).revision, changes: {songs: [], shows: [{...show, copy: "更新文案"}], submissions: []}});
  assert.equal(h.tables["LIVE 通知佇列"].length, 2);
  assert.equal(h.tables["LIVE 演出訂閱"].length, 2);
});
test("unsubscribed or removed subscribers never receive pending announcements", () => {
  const h = harness(true);
  h.subscribe("private@example.com", "raw-1");
  const id = h.tables["LIVE 演出訂閱"][1][0];
  h.tables["LIVE 演出資料"] = [["場次 ID", "資料 JSON"], ["show", JSON.stringify({id: "show", status: "next"})]];
  h.enqueue("announcement", id, "show");
  h.unsubscribe(id, h.token(id));
  assert.equal(h.notification({operation: "notificationClaim"}).mail, null);
  assert.equal(h.tables["LIVE 通知佇列"][1][4], "已取消");
  h.subscribe("private@example.com", "new");
  h.call({operation: "adminSave", revision: h.call({operation: "adminRead"}).revision, changes: {songs: [], shows: null, submissions: [{id: "raw-1", action: "anonymize"}]}});
  assert.equal(h.tables["LIVE 演出訂閱"][1][1], "");
  assert.equal(h.tables["LIVE 演出訂閱"][1][2], "已移除聯絡資料");
});
test("durable notices deduplicate claims and never copy audience message into owner email", () => {
  const h = harness(true);
  h.enqueue("owner", "raw-1");
  h.enqueue("owner", "raw-1");
  assert.equal(h.tables["LIVE 通知佇列"].length, 2);
  const claim = h.notification({ operation: "notificationClaim" });
  assert.equal(claim.mail.to, "maxupport@gmail.com");
  assert.ok(!claim.mail.body.includes("private-message"));
  assert.equal(h.notification({ operation: "notificationClaim" }).mail, null);
  assert.equal(
    h.notification({
      operation: "notificationResult",
      id: claim.mail.id,
      status: "已寄送",
    }).ok,
    true,
  );
  assert.equal(h.tables["LIVE 通知佇列"][1][4], "已寄送");
});
test("published matching request queues audience notification and includes complete show details", () => {
  const h = harness(true);
  h.tables["互動原始紀錄"][1][2] = "點歌";
  h.tables["互動原始紀錄"][1][7] = "歌";
  h.tables["互動原始紀錄"][1][8] = "歌手";
  const first = h.call({ operation: "adminRead" });
  const show = {
    id: "show-1",
    sequence: 1,
    status: "next",
    date: "2026-11-06T18:30",
    location: "測試街角",
    copy: "一起聽歌",
    items: [{ song: { title: "歌", artist: "歌手" } }],
  };
  h.call({
    operation: "adminSave",
    revision: first.revision,
    changes: { songs: [], shows: [{...show,status:"draft"}], submissions: [] },
  });
  assert.equal(h.action({showId:show.id,action:"publish"}).ok,true);
  const claim = h.notification({ operation: "notificationClaim" });
  assert.equal(claim.mail.to, "private@example.com");
  assert.ok(claim.mail.body.includes("測試街角"));
  assert.ok(claim.mail.body.includes("完整歌單"));
  assert.equal(h.tables["歌曲主資料"][1][12], 1);
  h.notification({
    operation: "notificationResult",
    id: claim.mail.id,
    status: "需人工確認",
  });
  assert.equal(h.notification({ operation: "notificationClaim" }).mail, null);
});
test("conflict rejects writes; targeted library save preserves Kala metadata and new intake", () => {
  const h = harness(),
    first = h.call({ operation: "adminRead" });
  const changes = {
    songs: [
      {
        id: "S001",
        title: "歌",
        artist: "歌手",
        category: "台文",
        serious: false,
        showcase: true,
        opener: false,
        ready: true,
      },
    ],
    shows: null,
    submissions: [{ id: "raw-1", action: "status", status: "已完成" }],
  };
  h.tables["歌曲主資料"][1][3] = "老歌";
  assert.equal(
    h.call({ operation: "adminSave", revision: first.revision, changes })
      .conflict,
    true,
  );
  assert.equal(h.tables["歌曲主資料"][1][3], "老歌");
  const latest = h.call({ operation: "adminRead" });
  h.tables["互動原始紀錄"].push(["new-arrival"]);
  assert.equal(
    h.call({ operation: "adminSave", revision: latest.revision, changes }).ok,
    true,
  );
  assert.equal(h.tables["歌曲主資料"][1][9], "https://example.com/kala");
  assert.equal(h.tables["歌曲主資料"][1][16], "keep");
  assert.equal(h.tables["互動原始紀錄"][1][13], "已完成");
  assert.equal(h.tables["互動原始紀錄"][2][0], "new-arrival");
});
test("shows persist as snapshots; anonymization affects only explicit IDs", () => {
  const h = harness(),
    first = h.call({ operation: "adminRead" });
  const shows = [{ id: "show-1", sequence: 1, status: "draft", items: [] }];
  assert.equal(
    h.call({
      operation: "adminSave",
      revision: first.revision,
      changes: {
        songs: [],
        shows,
        submissions: [{ id: "raw-1", action: "anonymize" }],
      },
    }).ok,
    true,
  );
  const loaded = h.call({ operation: "adminRead" });
  assert.deepEqual(loaded.shows, shows);
  assert.equal(loaded.submissions[0][5], "");
  assert.equal(loaded.submissions[0][9], "");
  assert.equal(loaded.submissions[0][0], "raw-1");
});

test("service settings initialize disabled, save independently and reject stale writes", () => {
  const h = harness();
  const songsBefore = JSON.stringify(h.tables["歌曲主資料"]);
  const initial = h.service({operation: "servicesRead"});
  assert.equal(initial.services.length, 6);
  assert.ok(initial.services.every(s => !s.enabled));
  initial.services[0] = {...initial.services[0], enabled: true, intro: "See more", label: "Instagram", url: "https://www.instagram.com/maxupport/"};
  const saved = h.service({operation: "servicesSave", revision: initial.revision, services: initial.services});
  assert.equal(saved.ok, true);
  assert.notEqual(saved.revision, initial.revision);
  assert.equal(h.service({operation: "servicesRead"}).services[0].url, initial.services[0].url);
  assert.equal(h.service({operation: "servicesSave", revision: initial.revision, services: initial.services}).conflict, true);
  assert.equal(JSON.stringify(h.tables["歌曲主資料"]), songsBefore);
  assert.equal(h.tables["LIVE 通知佇列"], undefined);
  const disabled = saved.services.map(s => ({...s, enabled: false}));
  assert.equal(h.service({operation: "servicesSave", revision: saved.revision, services: disabled}).ok, true);
  assert.ok(h.service({operation: "servicesRead"}).services.every(s => !s.enabled));
});
test("bridge refuses invalid services before creating or modifying a sheet", () => {
  for (const mutate of [s => s[0].url = "javascript:alert(1)", s => s[0].url = "https://name:secret@example.com", s => s[0].enabled = true, s => s[1].topic = s[0].topic]) {
    const h = harness(), state = h.service({operation: "servicesRead"});
    mutate(state.services);
    assert.equal(h.service({operation: "servicesSave", revision: state.revision, services: state.services}).ok, false);
    assert.equal(h.tables["LIVE 服務連結"], undefined);
  }
});

function seedStage(h) {
  const show = {id:"show-stage",sequence:1,date:"2026-12-07T15:30",location:"Test",status:"draft",items:[{song:{id:"S001",title:"Test song",artist:"Artist"},slot:"機動"}]};
  h.tables["LIVE 演出資料"] = [["場次 ID","資料 JSON"],[show.id,JSON.stringify(show)]];
  h.tables["歌曲主資料"][1][9] = "https://www.youtube.com/watch?v=12345678901";
  return show;
}
test("stage read is private/minimal, captures only new messages and protects other shows",()=>{
 const h=harness(),show={...seedStage(h),status:"current"};
 h.tables["LIVE 演出資料"][1][1]=JSON.stringify(show);
 const read=h.stage({operation:"stageRead",showId:show.id});
 assert.equal(read.show.songs[0].urls.length,1);
 assert.equal(read.messages[0].showId,"");
 assert.equal(JSON.stringify(read).includes("private@example.com"),false);
 assert.equal(h.tables["LIVE 演出工作台"],undefined);
 const started=h.stage({operation:"stageSave",showId:show.id,action:"capture",capturing:true,revision:read.revision});
 assert.equal(started.ok,true);
 h.tables["互動原始紀錄"].push(["new-live","2026-12-07T08:00:00Z","鼓勵","","Nick"]);
 h.tagStage(3);
 assert.equal(h.tables["互動原始紀錄"][2][15],show.id);
 assert.equal(h.tables["互動原始紀錄"][1][15],undefined);
 const second={...show,id:"other-show",sequence:2};h.tables["LIVE 演出資料"].push([second.id,JSON.stringify(second)]);
 const other=h.stage({operation:"stageRead",showId:second.id});
 assert.equal(h.stage({operation:"stageSave",showId:second.id,action:"capture",capturing:true,revision:other.revision}).conflict,true);
 assert.equal(h.tables["LIVE 通知佇列"],undefined);
});
test("stage progress persists but never edits published snapshots or invalid song references",()=>{
 const h=harness(),show=seedStage(h),snapshot=h.tables["LIVE 演出資料"][1][1];
 const read=h.stage({operation:"stageRead",showId:show.id});
 const body={operation:"stageSave",action:"progress",showId:show.id,revision:read.revision,songId:"S001",doneIds:["S001"],overrides:{S001:"https://example.com/backing"}};
 assert.equal(h.stage(body).ok,true);
 assert.equal(h.stage({operation:"stageRead",showId:show.id}).state.overrides.S001,body.overrides.S001);
 assert.equal(h.tables["LIVE 演出資料"][1][1],snapshot);
 assert.equal(h.stage(body).conflict,true);
 const state=h.stage({operation:"stageRead",showId:show.id});
 assert.equal(h.stage({...body,revision:state.revision,songId:"missing"}).ok,false);
 assert.equal(h.stage({...body,revision:state.revision,overrides:{S001:"javascript:bad"}}).ok,false);
});
test("stage message processing supports undo, idempotent retry and rejects stale writes without sending mail",()=>{
 const h=harness(),show=seedStage(h),read=h.stage({operation:"stageRead",showId:show.id}),message=read.messages[0];
 const body={operation:"stageSave",action:"message",showId:show.id,id:message.id,revision:message.revision,status:"answered",operationId:"00000000-0000-4000-8000-000000000001"};
 const saved=h.stage(body);assert.equal(saved.ok,true);
 assert.equal(h.tables["互動原始紀錄"][1][13],"已完成");
 assert.equal(h.stage(body).ok,true);
 assert.equal(h.stage({...body,status:"followup",operationId:"00000000-0000-4000-8000-000000000002"}).conflict,true);
 const undone=h.stage({...body,revision:saved.revision,status:"new",operationId:"00000000-0000-4000-8000-000000000003"});
 assert.equal(undone.ok,true);
 assert.equal(h.stage({operation:"stageRead",showId:show.id}).messages[0].action,"new");
 assert.equal(h.tables["互動原始紀錄"][1][5],"private@example.com");
 assert.equal(h.tables["LIVE 通知佇列"],undefined);
});
test("stage backing saves song master I/J, preserves versions and snapshots, and is reused by another show",()=>{
 const h=harness(),show=seedStage(h),read=h.stage({operation:"stageRead",showId:show.id});
 h.tables['歌曲主資料'][1][8]='否';
 const before=h.tables['歌曲主資料'][1].slice(),snapshot=h.tables['LIVE 演出資料'][1][1];
 const body={operation:'stageSave',action:'backing',showId:show.id,revision:read.revision,songId:'S001',url:'https://example.com/new-kala',backingRevision:read.show.songs[0].backingRevision};
 const result=h.stage(body);assert.equal(result.ok,true);
 assert.equal(h.tables['歌曲主資料'][1][9],'https://example.com/new-kala\n'+before[9]);
 before.forEach((v,i)=>{if(i!==8&&i!==9)assert.equal(h.tables['歌曲主資料'][1][i],v);});
 assert.equal(h.tables['LIVE 演出資料'][1][1],snapshot);
 assert.equal(h.tables['歌曲主資料'][1][8],'是');
 assert.equal(result.state.overrides.S001,body.url);
 const other={...show,id:'other-show',sequence:2};h.tables['LIVE 演出資料'].push([other.id,JSON.stringify(other),'now']);
 const second=h.stage({operation:'stageRead',showId:other.id});assert.equal(second.show.songs[0].urls[0],body.url);
 const again=h.stage({...body,revision:result.revision});assert.equal(again.ok,true);
 assert.equal(h.tables['歌曲主資料'][1][9].split('\n').length,2);
 h.tables['歌曲主資料'][1][9]='https://example.com/concurrent';
 assert.equal(h.stage({...body,revision:again.revision}).conflict,true);
 assert.equal(h.tables['歌曲主資料'][1][9],'https://example.com/concurrent');
 assert.equal(h.stage({...body,revision:again.revision,songId:'missing'}).ok,false);
 assert.equal(h.stage({...body,revision:again.revision,url:'javascript:bad'}).ok,false);
 const performed={...show,status:'performed'};h.tables['LIVE 演出資料'][1][1]=JSON.stringify(performed);
 assert.equal(h.stage({...body,revision:again.revision}).ok,false);
});


test("one-action lifecycle publishes once, starts capture, freezes finish and closes with optional data",()=>{
 const h=harness(true), show=seedStage(h);
 const call=action=>h.action({showId:show.id,action});
 assert.equal(call("start").ok,false);
 h.subscribe("test@example.com","system-test");
 assert.equal(call("publish").status,"next");
 const count=h.tables["LIVE 通知佇列"].length;
 assert.equal(call("publish").ok,true);
 assert.equal(h.tables["LIVE 通知佇列"].length,count);
 assert.equal(call("start").capturing,true);
 assert.equal(call("publish").ok,false);
 h.tables["互動原始紀錄"].push(["during","2026-12-07T08:00:00Z","鼓勵"]);
 h.tagStage(3);assert.equal(h.tables["互動原始紀錄"][2][15],show.id);
 assert.equal(call("finish").status,"performed");
 assert.equal(h.stage({operation:"stageRead",showId:show.id}).state.capturing,false);
 const frozen=h.tables["LIVE 演出資料"][1][1];
 assert.ok(JSON.parse(frozen).recordImage);
 assert.equal(call("finish").ok,true);
 assert.equal(h.tables["LIVE 演出資料"][1][1],frozen);
 h.tables["互動原始紀錄"].push(["after","2026-12-07T08:00:00Z","鼓勵"]);
 h.tagStage(4);assert.equal(h.tables["互動原始紀錄"][3][15],undefined);
 const next={...show,id:"new",sequence:2};h.tables["LIVE 演出資料"].push([next.id,JSON.stringify(next)]);
 assert.equal(h.action({showId:next.id,action:"publish"}).blockingShowId,show.id);
 const draft=h.closeout({operation:"closeoutRead",showId:show.id});
 const command={operation:"closeoutSave",showId:show.id,revision:draft.revision,record:{attendance:null,revenue:null,reflection:""},finalize:true,operationId:"00000000-0000-4000-8000-000000000001"};
 const closed=h.closeout(command);assert.equal(closed.record.status,"已結案");
 assert.equal(closed.record.attendance,null);assert.equal(closed.record.revenue,null);
 assert.equal(h.closeout(command).revision,closed.revision);
 const supplemented=h.closeout({...command,revision:closed.revision,operationId:"00000000-0000-4000-8000-000000000002",finalize:false,record:{attendance:0,revenue:0,reflection:"後補心得"}});
 assert.equal(supplemented.ok,true);assert.equal(supplemented.record.status,"已結案");assert.equal(supplemented.record.closedAt,closed.record.closedAt);
 assert.equal(h.tables["LIVE 演出資料"][1][1],frozen);
 assert.equal(h.action({showId:next.id,action:"publish"}).ok,true);
 assert.equal(h.closeout({...command,operationId:"00000000-0000-4000-8000-000000000003"}).conflict,true);
 const publicData=h.call({operation:"publicRead"});assert.ok(!JSON.stringify(publicData).includes("後補心得"));assert.equal(publicData.closedShowIds,undefined);
});
test("stale deleted capture rows do not steal current messages; retry repairs incomplete start",()=>{
 const h=harness(),show=seedStage(h);
 h.tables["LIVE 演出工作台"]=[["場次 ID","工作台 JSON","更新時間"],["deleted",JSON.stringify({capturing:true})]];
 assert.equal(h.action({showId:show.id,action:"publish"}).ok,true);
 assert.equal(h.action({showId:show.id,action:"start"}).ok,true);
 assert.equal(JSON.parse(h.tables["LIVE 演出工作台"][1][1]).capturing,false);
 // Even a manually reintroduced orphan cannot steal this show's message.
 h.tables["LIVE 演出工作台"][1][1]=JSON.stringify({capturing:true});
 h.tagStage(2);assert.equal(h.tables["互動原始紀錄"][1][15],show.id);
 h.tables["LIVE 演出工作台"][2][1]=JSON.stringify({capturing:false});
 assert.equal(h.action({showId:show.id,action:"start"}).ok,true);
 assert.equal(h.stage({operation:"stageRead",showId:show.id}).state.capturing,true);
});
test("publish identifies missing metadata and blocking upcoming show without quota checks",()=>{
 const h=harness(),show=seedStage(h);
 h.tables["LIVE 演出資料"][1][1]=JSON.stringify({...show,date:""});
 assert.equal(h.action({showId:show.id,action:"publish"}).code,"MISSING_DATE");
 h.tables["LIVE 演出資料"][1][1]=JSON.stringify({...show,location:""});
 assert.equal(h.action({showId:show.id,action:"publish"}).code,"MISSING_LOCATION");
 h.tables["LIVE 演出資料"][1][1]=JSON.stringify(show);
 h.tables["LIVE 演出資料"].push(["other",JSON.stringify({...show,id:"other",sequence:2,status:"next"})]);
 assert.equal(h.action({showId:show.id,action:"publish"}).blockingShowId,"other");
 assert.equal(h.action({showId:"other",action:"unpublish"}).ok,true);
 assert.equal(h.action({showId:show.id,action:"publish"}).ok,true);
});

test("photos share one private folder, named by show, retry without duplication even after closeout",()=>{
 const h=harness(),show={...seedStage(h),status:"performed"};h.tables["LIVE 演出資料"][1][1]=JSON.stringify(show);
 const frozen=h.tables["LIVE 演出資料"][1][1];
 let revision=h.closeout({operation:"closeoutRead",showId:show.id}).revision;
 const saved=h.closeout({operation:"closeoutSave",showId:show.id,revision,operationId:"00000000-0000-4000-8000-000000000001",finalize:true,record:{attendance:null,revenue:null,reflection:""}});revision=saved.revision;
 const calls=[];h.driveMock((path,method,data)=>{calls.push({path,method,data});if(method==="get")return {files:[]};if(method==="post")return {id:"photo-file",name:data.name};return {id:"photo-file",size:4};});
 const command={operation:"closeoutPhoto",showId:show.id,photoId:"00000000-0000-4000-8000-000000000009",revision,base64:"YWJjZA=="};
 const photo=h.closeout(command);assert.equal(photo.ok,true);assert.equal(photo.record.status,"已結案");assert.equal(photo.record.photos.length,1);
 assert.equal(photo.record.photos[0].name,"20261207-1530_第001場_Test_照片01.jpg");
 assert.equal(calls.find(c=>c.method==="post").data.parents[0],"private-photo-folder");
 assert.ok(calls.every(c=>!c.path.includes("permissions")));
 assert.equal(h.closeout(command).revision,photo.revision);assert.equal(calls.length,3);
 assert.equal(h.tables["LIVE 演出資料"][1][1],frozen);
 h.driveMock(()=>{throw new Error("authorization unavailable");});
 const failed=h.closeout({...command,revision:photo.revision,photoId:"00000000-0000-4000-8000-000000000010"});assert.equal(failed.code,"PHOTO_ARCHIVE_FAILED");assert.equal(h.closeout({operation:"closeoutRead",showId:show.id}).record.photos.length,1);
});

test("new show writes reject two-at-once and active cycles, leaving existing drafts intact",()=>{
 const h=harness();const shows=[1,2].map(n=>({id:"new-"+n,sequence:n,status:"draft",items:[]}));
 const save=items=>h.call({operation:"adminSave",revision:h.call({operation:"adminRead"}).revision,changes:{songs:[],submissions:[],shows:items}});
 assert.equal(save(shows).ok,false);assert.equal(save([shows[0]]).ok,true);
 assert.equal(save(shows).ok,false);assert.equal(h.call({operation:"adminRead"}).shows.length,1);
});

test("group changes use stable IDs, preserve master sheet and reject concurrent checkbox edits",()=>{
 const h=harness();
 h.tables["LIVE 歌單模組"]=[["歌曲 ID"],["other"],["S001","歌","歌手",false,false,false,false,false,false,false]];
 h.tables.歌曲主資料[1][12]=42;
 const master=JSON.stringify(h.tables.歌曲主資料);
 const cmd={operation:"adminSave",revision:h.call({operation:"adminRead"}).revision,changes:{songs:[],shows:null,submissions:[],tags:[{id:"S001",flags:[true,true,false,false,false,false,false]}]}};
 h.tables["LIVE 歌單模組"][1][4]=true;
 assert.equal(h.call(cmd).conflict,true);
 cmd.revision=h.call({operation:"adminRead"}).revision;
 assert.equal(h.call(cmd).ok,true);
 assert.equal(h.tables["LIVE 歌單模組"][2][3],true);
 assert.equal(JSON.stringify(h.tables.歌曲主資料),master);
});
test("practice, locked performance, owner-confirmed replay and mail receipt are separate from public show",()=>{
 const h=harness(true);
 const raw=h.tables.互動原始紀錄[1];
 raw[2]="點歌";raw[7]="歌";raw[8]="歌手";
 const url="https://example.org/replay";
 const practice={ready:true,songId:"S001",video:url,sent:false};
 const save=()=>h.call({operation:"adminSave",revision:h.call({operation:"adminRead"}).revision,changes:{songs:[],shows:null,submissions:[{id:"raw-1",action:"practice",practice}]}});
 assert.equal(save().ok,true);
 const show={id:"s",sequence:6,status:"performed",mode:"modules",theme:"youth",requestIds:["raw-1"],items:[{slot:"點歌",song:{id:"S001"}}]};
 h.tables["LIVE 演出資料"]=[["場次 ID"],["s",JSON.stringify(show),"stamp"]];
 h.tables["LIVE 演出工作台"]=[["場次 ID"],["s",JSON.stringify({doneIds:[]})]];
 const request={showId:"s",id:"raw-1",url,address:raw[5]};
 assert.equal(h.replay(request).ok,false);
 h.tables["LIVE 演出工作台"][1][1]=JSON.stringify({doneIds:["S001"]});
 assert.equal(h.replay({...request,address:"wrong@example.org"}).ok,false);
 assert.equal(h.replay(request).ok,true);
 assert.equal(h.replay(request).ok,false);
 const mail=h.notification({operation:"notificationClaim"}).mail;
 assert.equal(mail.to,raw[5]);
 assert.ok(mail.body.includes(url));
 assert.equal(h.notification({operation:"notificationResult",id:mail.id,status:"已寄送"}).ok,true);
 assert.equal(h.call({operation:"adminRead"}).practice[0][4],"已寄送");
 const out=h.call({operation:"publicRead"});
 assert.equal(out.shows[0].theme,"youth");
 assert.doesNotMatch(JSON.stringify(out),/raw-1|private@example|replay/);
 assert.equal(h.tables["LIVE 演出資料"][1][2],"stamp");
});

function concert() {
  const h = harness(), show = seedStage(h);
  show.items.push(...["B","C","D"].map(id=>({song:{id,title:id,artist:"Singer"},slot:"機動"})));
  h.tables["LIVE 演出資料"][1][1]=JSON.stringify(show);
  const log=h.tables["LIVE 實唱紀錄"]=[Array(9).fill("").concat("場次 ID"),["舊場次","","","","","","","","B","old"]];
  const read=()=>h.stage({operation:"stageRead",showId:show.id});
  const mark=(doneIds,revision=read().revision)=>h.stage({operation:"stageSave",action:"progress",showId:show.id,revision,songId:doneIds.at(-1)||"",doneIds,overrides:{}});
  const action=action=>h.action({showId:show.id,action});
  return {h,show,log,read,mark,action};
}
test("排練與正式分開，依標記順序保存，結案重新排序、重試、取消與補登",()=>{
  const {log,read,mark,action}=concert();
  assert.equal(mark(["D"]).ok,true);
  assert.equal(log.length,2);
  assert.equal(action("publish").ok,true);
  assert.equal(action("start").ok,true);
  assert.deepEqual(read().state.doneIds,[]);
  const first=read().revision;
  assert.equal(mark(["C"],first).ok,true);
  assert.equal(mark(["C"],first).conflict,true);
  assert.equal(mark(["C","C"]).ok,false);
  assert.equal(action("start").ok,true);
  assert.equal(mark(["C","B"]).ok,true);
  const at=log[2][5];
  assert.match(at,/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/);
  assert.equal(mark(["B","C","D"]).ok,true);
  assert.deepEqual(read().state.doneIds,["C","B","D"]);
  assert.equal(log[2][5],at);
  assert.deepEqual(log.slice(2).map(r=>r[4]),[1,2,3]);
  assert.equal(mark(["B","D"]).ok,true);
  assert.equal(log[4][0],"");
  assert.equal(mark(["B","D","C"]).ok,true);
  assert.equal(mark(["B","C","D"]).ok,true);
  assert.deepEqual(log.slice(2).map(r=>r[0]),["B","D","C"]);
  assert.equal(log[1][0],"舊場次");
  assert.equal(action("finish").ok,true);
  assert.equal(mark([]).ok,false);
  assert.equal(log.length,5);
});
test("取消全部僅清空當場，寫入中斷後再次存檔修復，保護公式與歷史",()=>{
  const {h,log,read,mark,action,show}=concert();
  show.status="current";show.location="=1+2";
  h.tables["LIVE 演出資料"][1][1]=JSON.stringify(show);
  mark(["B"]);mark([]);
  assert.equal(log[2][0],"");
  assert.equal(log[1][0],"舊場次");
  log[0][9]="";
  assert.throws(()=>mark(["D"]),/實唱紀錄/);
  const time=read().state.sungTimes[0];
  log[0][9]="場次 ID";
  mark(["D"]);
  assert.equal(log[2][5],time);
  assert.equal(log[2][2],"'=1+2");
  assert.equal(log[2][9],show.id);
  assert.equal(h.tables["LIVE 通知佇列"],undefined);
});
