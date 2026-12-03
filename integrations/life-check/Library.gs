/** Private, owner-controlled editorial library. Never served to browser directly. */
var LC_LIBRARY_ID='1dx-BesvQKWSD0CzBHMvqJ0ESZxiZur9jDmQe2oSTPbQ';
var LC_COPY_VERSION='2026-12-03.copy.v1';
function lcValidateLibrary_(data,preview){
  var specs=[['domains',54,10,9],['options',72,9,8],['overall',9,6,5],['extras',24,7,6],['shared',9,4,3]],seen={};
  specs.forEach(function(s){if(!Array.isArray(data[s[0]])||data[s[0]].length!==s[1])throw new Error('回覆內容筆數不完整。');data[s[0]].forEach(function(r){if(!r[0]||seen[r[0]]||(r[s[2]]!=='已核可'&&!(preview&&r[s[2]]==='草稿'))||r[s[3]]!==LC_COPY_VERSION)throw new Error('回覆內容版本、狀態或識別碼不符。');seen[r[0]]=true;for(var i=0;i<=s[2];i++)if(r[i]===null||r[i]===undefined||r[i]==='')throw new Error('回覆內容有空白欄位。');});});
  var dims=Object.keys(LC_NAMES),grades=['C−','C','C+','B−','B','B+','A−','A','A+'];
  dims.forEach(function(id){grades.forEach(function(g){if(!seen['domain.'+id+'.'+g])throw new Error('缺少面向分級回覆。');});['important','partial','missing','spread'].forEach(function(c){if(!seen['extra.'+id+'.'+c])throw new Error('缺少情境補充。');});});
  grades.forEach(function(g){if(!seen['overall.'+g])throw new Error('缺少整體回覆。');});
  for(var q=1;q<=18;q++)for(var a=0;a<4;a++)if(!seen['option.q'+q+'.'+a])throw new Error('缺少題目選項。');
  return data;
}
function lcLibrary_(preview){
  lcPrivate_(DriveApp.getFileById(LC_LIBRARY_ID));
  var cache=CacheService.getScriptCache(),key='lc-copy-'+LC_COPY_VERSION+(preview?'-preview':''),saved=cache.get(key);if(saved)return lcValidateLibrary_(JSON.parse(saved),preview);
  var p=PropertiesService.getScriptProperties(),data;
  try{
    var book=SpreadsheetApp.openById(LC_LIBRARY_ID),read=function(name,w){var s=book.getSheetByName(name);if(!s||s.getLastRow()<6)throw new Error('回覆工作表遺失。');return s.getRange(6,2,s.getLastRow()-5,w).getValues().filter(function(r){return r[0];});};
    data=lcValidateLibrary_({domains:read('面向回覆',11),options:read('逐題補充',10),overall:read('整體回覆',7),extras:read('情境補充',8),shared:read('共用段落',5)},preview);
    var json=JSON.stringify(data),snapshot=p.getProperty(preview?'LIFE_CHECK_COPY_PREVIEW_SNAPSHOT':'LIFE_CHECK_COPY_SNAPSHOT');
    if(snapshot)DriveApp.getFileById(snapshot).setContent(json);else p.setProperty(preview?'LIFE_CHECK_COPY_PREVIEW_SNAPSHOT':'LIFE_CHECK_COPY_SNAPSHOT',lcFolder_().createFile('回覆內容_最後完整版本.json',json,MimeType.PLAIN_TEXT).getId());
  }catch(e){
    var id=p.getProperty(preview?'LIFE_CHECK_COPY_PREVIEW_SNAPSHOT':'LIFE_CHECK_COPY_SNAPSHOT');if(!id)throw e;
    data=lcValidateLibrary_(JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8')),preview);lcAlert_('回覆內容讀取失敗，使用完整備份','');
  }
  cache.put(key,JSON.stringify(data),300);return data;
}
function lcEnrich_(report,answers,preview){
  if(!preview&&PropertiesService.getScriptProperties().getProperty('LIFE_CHECK_COPY_ACTIVE')!=='true')return report;
  if(report.copyVersion)return report;
  var lib=lcLibrary_(preview),lookup=function(group,key){var rows=lib[group].filter(function(r){return r[0]===key;});if(rows.length!==1)throw new Error('找不到唯一回覆：'+key);return rows[0];};
  if(answers.length!==18)throw new Error('此內容版本只適用十八題。');
  var overall=lookup('overall','overall.'+report.overall.grade);
  report.summary=overall[3];report.overall.title=overall[2];report.copyVersion=LC_COPY_VERSION;
  report.opening=lookup('shared','shared.open')[2];report.scaleNote=lookup('shared','shared.scale')[2];report.invitation=lookup('shared','shared.invite')[2];report.closing=lookup('shared','shared.close')[2];report.privacy=lookup('shared','shared.privacy')[2];
  report.dimensions=report.dimensions.map(function(d,index){
    var candidates=answers.slice(index*3,index*3+3).map(function(a,i){return {value:a,question:'q'+(index*3+i+1),index:i};}).filter(function(a){return a.value!==null;});
    if(!candidates.length){d.description=lookup('extras','extra.'+d.id+'.missing')[4];d.title='暫時留白';d.action='';return d;}
    var row=lookup('domains','domain.'+d.id+'.'+d.grade),parts=[row[5]];d.title=row[4];d.prompt=row[6];d.action=row[7];
    if(d.important)parts.push(lookup('extras','extra.'+d.id+'.important')[4]);
    if(candidates.length<3)parts.push(lookup('extras','extra.'+d.id+'.partial')[4]);
    if(Math.max.apply(null,candidates.map(function(a){return a.value;}))-Math.min.apply(null,candidates.map(function(a){return a.value;}))>=2)parts.push(lookup('extras','extra.'+d.id+'.spread')[4]);
    candidates.sort(function(a,b){return a.value-b.value||a.index-b.index;});
    d.optionCopyId='option.'+candidates[0].question+'.'+candidates[0].value;parts.push(lookup('options',d.optionCopyId)[7]);
    if(d.id==='health')parts.push(lookup('shared','shared.health')[2]);d.description=parts.join('\n\n');return d;
  });return report;
}
function lcNarrativePdf_(r,name,time){
  var e=lcEscape_,p=function(t){return '<p>'+e(t).replace(/\n/g,'<br>')+'</p>';},head='<header><b>Maxupport</b>　生涯擺渡人 Max<span style="float:right">'+e(LC_QUIZ_TITLE)+'</span></header>',foot='<footer>Maxupport · '+e(r.copyVersion)+'</footer>';
  var page=function(body,last){return '<section'+(last?' class="last"':'')+'>'+head+body+foot+'</section>';};
  var cover=page('<small>'+e(LC_QUIZ_FULL_TITLE)+'</small><h1>'+e(name)+'，<br>留一點時間給自己。</h1><p class="muted">'+e(time)+'</p>'+p(r.opening.replace('{name}',name))+'<div class="grade">'+e(r.overall.grade)+'</div><h2>'+e(r.overall.title)+'</h2>'+p(r.summary)+p(r.scaleNote));
  var pages='';for(var i=0;i<6;i+=2){pages+=page(r.dimensions.slice(i,i+2).map(function(d){return '<article><small>'+e(d.name)+(d.important?'　目前重要面向':'')+'</small><h2>'+e(d.grade)+'　'+e(d.title)+'</h2>'+p(d.description)+'</article>';}).join(''));}
  var focus=r.priority.length?r.priority:r.strength;
  var actions=r.dimensions.filter(function(d){return focus.indexOf(d.id)>=0;}).slice(0,2).map(function(d){return '<h3>'+e(d.name)+'</h3>'+p('問問自己：'+d.prompt)+p('這週可以試：'+d.action);}).join('');
  return '<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:17mm}body{font-family:Arial,"Noto Sans TC",sans-serif;font-size:12px;line-height:1.75;color:#142337;margin:0}section{page-break-after:always;min-height:250mm}.last{page-break-after:auto}header{border-bottom:2px solid #ee774b;padding-bottom:14px;margin-bottom:24px;font-size:12px}header b{font-size:24px}h1{font-size:29px;line-height:1.5}h2{font-size:18px;line-height:1.6}h3{font-size:15px}p{margin:12px 0}small,.muted,footer{color:#617080}.grade{font-size:56px;color:#c6532d}article{margin-bottom:28px;page-break-inside:avoid}a{color:#b74d2a}footer{font-size:9px;margin-top:24px}</style></head><body>'+cover+pages+page('<h1>先選一件就好。</h1>'+actions+p(r.invitation)+'<p><a href="https://calendar.app.google/Vr5jfcaB2aAD35rN9">預約 30 分鐘免費初談</a></p>'+p(r.closing)+'<h3>也邀朋友留一點時間給自己</h3><p>可以分享測驗入口，保留這份私人報告給自己。</p><p><a href="https://www.maxupport.space/life-check">邀朋友做人生滿足度測驗</a></p><p><a href="mailto:maxupport@gmail.com">報告開啟或收信需要協助，請聯絡 Max</a></p><small>'+e(r.privacy)+'</small>',true)+'</body></html>';
}
function refreshLifeCheckCopy(){CacheService.getScriptCache().remove('lc-copy-'+LC_COPY_VERSION);lcLibrary_();console.log('私人回覆內容已驗證並更新。');}

function activateLifeCheckCopy(){lcLibrary_(false);PropertiesService.getScriptProperties().setProperty('LIFE_CHECK_COPY_ACTIVE','true');console.log(JSON.stringify({active:true,version:LC_COPY_VERSION,mailQuota:MailApp.getRemainingDailyQuota(),lastMaintenance:PropertiesService.getScriptProperties().getProperty('LIFE_CHECK_LAST_MAINTENANCE')}));}
