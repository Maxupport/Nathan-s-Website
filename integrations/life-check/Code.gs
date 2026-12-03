/** Maxupport private gateway. Run as maxupport@gmail.com. No public Drive links. */
var LC_OWNER='maxupport@gmail.com';
var LC_QUIZ_TITLE='人生滿足度測驗';
var LC_QUIZ_FULL_TITLE='「現在的生活是你想要的嗎？」人生滿足度測驗';
// Keep original 35 columns in place: historic reports remain readable.
var LC_HEADERS=['提交識別碼','提交時間','Email','寄送狀態','整體等級','職涯與方向','收入與財務','身體與健康','家庭與支持','感情與親密','個人生活與自主','重要面向一','重要面向二','優先照顧面向','結果摘要','Q1','Q2','Q3','Q4','Q5','Q6','Q7','Q8','Q9','Q10','Q11','Q12','計分版本','同意版本','報告到期','保存設定','憑證雜湊','報告資料','寄送時間','來源雜湊','Q13','Q14','Q15','Q16','Q17','Q18','報告稱呼','PDF檔案ID','PDF共用權限ID','PDF共用到期','PDF共用狀態','寄送嘗試次數','最後錯誤','下次重試','維運標記'];
var LC_NAMES={career:'職涯與方向',finance:'收入與財務',health:'身體與健康',family:'家庭與支持',intimacy:'感情與親密',self:'個人生活與自主'};
function lcJson_(v){return ContentService.createTextOutput(JSON.stringify(v)).setMimeType(ContentService.MimeType.JSON);}
function lcHex_(bytes){return bytes.map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2);}).join('');}
function lcEqual_(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;var n=0;for(var i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0;}
function lcSafe_(v){return typeof v==='string'&&/^[=+\-@\t\r]/.test(v)?"'"+v:v;}
function lcEscape_(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function lcPrivate_(file){if(file.getOwner().getEmail().toLowerCase()!==LC_OWNER||file.getSharingAccess()!==DriveApp.Access.PRIVATE||file.getEditors().some(function(u){return u.getEmail().toLowerCase()!==LC_OWNER;})||file.getViewers().length)throw new Error('彙整表與報告資料夾必須僅限 Max。');return file;}
function lcBook_(){
  if(Session.getEffectiveUser().getEmail().toLowerCase()!==LC_OWNER)throw new Error('請由 Max 的指定帳號執行服務。');
  var f=lcPrivate_(DriveApp.getFileById(PropertiesService.getScriptProperties().getProperty('SHEET_ID')));
  return SpreadsheetApp.openById(f.getId());
}
function lcSheet_(){var s=lcBook_().getSheetByName('測驗結果');if(!s||s.getMaxColumns()<LC_HEADERS.length||JSON.stringify(s.getRange(1,1,1,LC_HEADERS.length).getValues()[0])!==JSON.stringify(LC_HEADERS))throw new Error('請先執行新版 setupLifeCheck。');return s;}
function lcRows_(s){return s.getLastRow()>1?s.getRange(2,1,s.getLastRow()-1,LC_HEADERS.length).getValues():[];}
function lcWrite_(s,n,row){s.getRange(n,1,1,LC_HEADERS.length).setValues([row.map(lcSafe_)]);SpreadsheetApp.flush();}
function lcLog_(kind,id,message){var s=lcBook_().getSheetByName('維運紀錄');if(s)s.appendRow([new Date(),kind,id,String(message).slice(0,500)]);}
function lcAlert_(kind,id){
  lcLog_(kind,id,'請檢查測驗結果與寄送狀態。');
  var p=PropertiesService.getScriptProperties(),key='ALERT_'+kind,day=Utilities.formatDate(new Date(),'Asia/Taipei','yyyy-MM-dd');
  if(p.getProperty(key)===day||MailApp.getRemainingDailyQuota()<1)return;
  try{MailApp.sendEmail({to:LC_OWNER,subject:'Maxupport 測驗維運提醒｜'+kind,body:'項目：'+kind+'\n提交識別碼：'+id+'\n請至私人彙整表確認。此信不包含受測者作答內容。'});p.setProperty(key,day);}catch(e){lcLog_('提醒寄送失敗',id,'待下次維運檢查');}
}
function lcFolder_(){var p=PropertiesService.getScriptProperties(),id=p.getProperty('REPORT_FOLDER_ID');if(!id)throw new Error('尚未建立私人報告資料夾。');return lcPrivate_(DriveApp.getFolderById(id));}
function lcPdfHtml_(report,name,time){
  if(report.copyVersion)return lcNarrativePdf_(report,name,time);
  var e=lcEscape_,head='<div class="brand">Maxupport <span>生涯擺渡人</span></div>',foot='<div class="foot">MAXUPPORT · YOUR LIFE, AT YOUR PACE</div>';
  var cards=report.dimensions.map(function(d){return '<div class="card"><h2>'+e(d.name)+(d.important?' ✦':'')+'<b>'+e(d.grade)+'</b></h2><p class="muted">'+e(d.label)+(d.estimated?'（依 '+d.answeredCount+' 題估計）':'')+'</p><p>'+e(d.description)+'</p></div>';});
  var actions=report.dimensions.filter(function(d){return (report.priority.length?report.priority:report.strength).indexOf(d.id)>=0;}).map(function(d){return '<h3>'+e(d.name)+'</h3><p>'+e(d.action)+'</p>';}).join('');
  return '<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:18mm}body{font-family:Arial,"Noto Sans TC",sans-serif;color:#142337;font-size:12px;line-height:1.75;margin:0}.page{page-break-after:always;position:relative;min-height:245mm}.last{page-break-after:auto}.brand{font-size:24px;font-weight:bold;border-bottom:3px solid #ee774b;padding-bottom:12px;margin-bottom:24px}.brand span{font-size:12px;font-weight:normal}h1{font-size:30px;line-height:1.5;margin:12px 0}h2{font-size:17px;margin:0}h3{font-size:15px;color:#142337;margin:20px 0 5px}p{margin:8px 0}.muted,.foot{color:#617080}.tag{color:#c6532d;font-size:11px;letter-spacing:1px}.grade{font-size:65px;color:#c6532d;line-height:1.2;margin:15px 0}.intro{padding:20px;background:#f6f3ef;margin:22px 0}.card{padding:16px;border:1px solid #e1e5e9;margin:14px 0;page-break-inside:avoid}.card b{float:right;color:#c6532d;font-size:22px}.foot{font-size:9px;margin-top:25px}a{color:#b74d2a;word-break:break-all}.small{font-size:10px}</style></head><body>'+
    '<section class="page">'+head+'<p class="tag">'+e(LC_QUIZ_FULL_TITLE)+'</p><h1>'+e(name)+'，<br>你的生活值得被好好理解。</h1><p class="muted">人生滿足度測驗報告 · '+e(time)+'</p><div class="intro"><p>整體人生滿足度</p><div class="grade">'+e(report.overall.grade)+'</div><p>'+e(report.overall.label)+'</p><p class="small">已考量你選擇的兩個重要面向；各以 1.5 倍權重計入。</p></div><p>'+e(report.summary)+'</p><h3>讀這份整理的方式</h3><p>這是最近一個月的主觀感受快照，不是對你的評價。字母呈現目前需要被照顧的程度，不能用來與別人比較。</p><p class="small muted">固定計分，沒有 AI 評估。題目與分級未經量表驗證，不作為醫療、心理診斷或人群排名。</p>'+foot+'</section>'+
    '<section class="page">'+head+'<h1>看看生活的每一面</h1><p class="muted small">✦ 是你目前最重視的面向。未作答的面向不列入整體計算。</p>'+cards.slice(0,3).join('')+foot+'</section>'+
    '<section class="page">'+head+cards.slice(3).join('')+'<h2>先照顧一件小事</h2>'+actions+foot+'</section>'+
    '<section class="page last">'+head+'<p class="tag">ONE SMALL STEP</p><h1>有些事情，<br>一起整理會更清楚。</h1><p>如果你想聊聊工作方向、生活期待，或下一步怎麼走，可以從最在意的一件事開始。</p><h3>預約 30 分鐘免費初談</h3><p><a href="https://calendar.app.google/Vr5jfcaB2aAD35rN9">點此選擇 Google 日曆時段</a></p><p class="small">https://calendar.app.google/Vr5jfcaB2aAD35rN9</p><div class="intro"><h3>給自己的小提醒</h3><p>不必一次改變所有事。挑一件你能負擔的小行動，過一段時間，再問問自己有沒有比較舒服。</p></div><h3>報告與資料使用</h3><p class="small">本 PDF 僅分享給你填寫的收件信箱，查看時可能需要 Google 驗證。寄出七天後撤銷共用。已下載的副本不會隨之消失。作答彙整與報告由 Max 持續保存，僅供提供報告與理解對談需求，不會自動訂閱行銷信。</p>'+foot+'</section></body></html>';
}
function lcFileName_(name,date){return String(name).replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').slice(0,40)+'_'+Utilities.formatDate(date,'Asia/Taipei','yyyyMMdd_HHmmss')+'_人生滿足度測驗報告.pdf';}
function lcPermission_(fileId,email,expiry){
  if(email===LC_OWNER)return {id:'',mode:'擁有者本人'};
  // Create recipient-only access, then attempt native expiration. Consumer Drive may
  // reject native expiry; the five-minute revocation worker remains mandatory.
  var permission=Drive.Permissions.create({type:'user',role:'reader',emailAddress:email},fileId,{sendNotificationEmail:false,fields:'id'});
  var mode='排程撤銷';
  try{Drive.Permissions.update({expirationTime:expiry.toISOString()},fileId,permission.id,{fields:'id,expirationTime'});mode='原生到期＋排程檢查';}catch(e){lcLog_('原生到期未支援',fileId,'已啟用每五分鐘檢查撤銷。');}
  return {id:permission.id,mode:mode};
}
function lcDeliver_(s,n,row){
  if(row[3]==='已寄送')return {sent:true,status:'sent'};
  if(row[3]==='寄送待確認')return {sent:false,status:'uncertain'};
  if(row[3]==='待人工處理')return {sent:false,status:'attention'};
  if(MailApp.getRemainingDailyQuota()<2){row[3]='等待寄送';row[48]=new Date(Date.now()+3600000);lcWrite_(s,n,row);lcAlert_('寄送額度不足',row[0]);return {sent:false,status:'queued'};}
  var attempted=false;
  try{
    row[46]=(Number(row[46])||0)+1;row[47]='';
    var now=new Date(),expiry=new Date(now.getTime()+7*86400000),file;
    if(row[42])file=DriveApp.getFileById(row[42]);
    else{var answers=Array.from({length:18},function(_,i){var a=row[i<12?15+i:35+i-12];return a==='略過'?null:['A','B','C','D'].indexOf(a);});
      var report=lcEnrich_(JSON.parse(row[32]),answers);row[32]=JSON.stringify(report);row[14]=report.summary;row[49]='內容版本：'+(report.copyVersion||'原版');lcWrite_(s,n,row);
      var html=lcPdfHtml_(report,row[41],Utilities.formatDate(now,'Asia/Taipei','yyyy/MM/dd HH:mm'));
      var blob=Utilities.newBlob(html,'text/html','report.html').getAs(MimeType.PDF).setName(lcFileName_(row[41],now));
      file=lcFolder_().createFile(blob);row[42]=file.getId();lcWrite_(s,n,row);}
    file.setName(lcFileName_(row[41],now));
    // Persist expiry BEFORE permission creation, so maintenance can recover a crash.
    row[44]=expiry;row[29]=expiry;row[45]='準備共用';lcWrite_(s,n,row);
    var permission=lcPermission_(row[42],row[2],expiry);row[43]=permission.id;row[45]=permission.mode;
    row[3]='寄送待確認';lcWrite_(s,n,row);
    attempted=true;
    MailApp.sendEmail({to:row[2],name:'Maxupport 生涯擺渡人',replyTo:LC_OWNER,subject:'你的'+LC_QUIZ_TITLE+'報告｜Maxupport',body:LC_QUIZ_FULL_TITLE+'\n\n'+row[41]+'，你好：\n\n你的完整人生滿足度測驗報告 PDF 已準備好：\nhttps://drive.google.com/file/d/'+row[42]+'/view\n\n僅分享給本收件信箱，請使用同一信箱完成 Google 驗證。寄出七天後撤銷共用；如需留存，請於期限內下載。\n\n預約 30 分鐘免費初談：\nhttps://calendar.app.google/Vr5jfcaB2aAD35rN9\n\n想邀朋友一起整理生活，可以分享測驗入口：\nhttps://www.maxupport.space/life-check\n請分享測驗入口，保留這份私人 PDF 給自己。\n\n若七天內無法開啟報告，請先確認 Google 登入信箱與本收件信箱相同，再回覆這封信讓我協助。\n\nMaxupport 生涯擺渡人'});
    var sentAt=new Date();row[3]='已寄送';row[33]=sentAt;row[29]=row[44]=new Date(sentAt.getTime()+7*86400000);row[48]='';
    lcWrite_(s,n,row);
    // The filename and scheduled expiry follow actual successful send time.
    try{file.setName(lcFileName_(row[41],sentAt));if(row[43]&&row[45]==='原生到期＋排程檢查')Drive.Permissions.update({expirationTime:row[44].toISOString()},row[42],row[43],{fields:'id,expirationTime'});}catch(e){lcLog_('寄後中繼資料待檢查',row[0],'寄信成功，請檢查檔名或到期設定。');}
    return {sent:true,status:'sent'};
  }catch(e){
    row[47]=String(e.message||e).slice(0,300);
    if(attempted){row[3]='寄送待確認';row[48]='';}
    else{row[3]=Number(row[46])>=3?'待人工處理':'等待寄送';row[48]=row[3]==='等待寄送'?new Date(Date.now()+3600000):'';}
    lcWrite_(s,n,row);lcAlert_(attempted?'寄送待確認':'報告製作失敗',row[0]);
    return {sent:false,status:attempted?'uncertain':row[3]==='待人工處理'?'attention':'queued'};
  }
}
function doGet(){return lcJson_({ok:false,error:'此服務只接受經驗證的網站請求。'});}
function doPost(e){
  try{
    if(!e||!e.postData||e.postData.contents.length>24000)throw new Error('無法處理請求。');
    var envelope=JSON.parse(e.postData.contents),p=PropertiesService.getScriptProperties(),secret=p.getProperty('LIFE_CHECK_SECRET');
    if(!secret||secret.length<32||typeof envelope.payload!=='string')throw new Error('服務尚未設定。');
    if(!lcEqual_(lcHex_(Utilities.computeHmacSha256Signature(envelope.payload,secret,Utilities.Charset.UTF_8)),envelope.signature))throw new Error('請求驗證失敗。');
    var body=JSON.parse(envelope.payload);
    if(typeof body.timestamp!=='number'||Math.abs(Date.now()-body.timestamp)>300000)throw new Error('請求已過期，請重試。');
    var lock=LockService.getScriptLock();if(!lock.tryLock(20000))throw new Error('服務忙碌中，請稍後重試。');
    try{
      var sheet=lcSheet_(),rows=lcRows_(sheet),data=body.data;
      if(body.action==='copy-sample'||body.action==='copy-approved-sample'||body.action==='copy-pdf-test'){
        if(!data||!data.report||!Array.isArray(data.answers)||data.answers.length!==18)throw new Error('預覽資料不完整。');
        var sample=lcEnrich_(data.report,data.answers,body.action!=='copy-approved-sample');sample.sample=true;
        if(body.action==='copy-sample'||body.action==='copy-approved-sample')return lcJson_({ok:true,data:sample});
        var pdf=Utilities.newBlob(lcPdfHtml_(sample,'系統預覽_虛構資料',Utilities.formatDate(new Date(),'Asia/Taipei','yyyy/MM/dd HH:mm')),'text/html','preview.html').getAs(MimeType.PDF).setName('系統預覽_虛構資料_人生滿足度測驗報告.pdf');
        var previewFile=lcFolder_().createFile(pdf);return lcJson_({ok:true,data:{fileId:previewFile.getId(),copyVersion:sample.copyVersion}});
      }
      if(body.action==='report'){
        if(!data||!/^[a-f0-9]{64}$/.test(data.tokenHash))throw new Error('連結無效或已過期。');
        var found=rows.filter(function(r){return r[31]===data.tokenHash&&r[3]==='已寄送'&&new Date(r[29]).getTime()>Date.now()&&!r[42];})[0];
        if(!found)throw new Error('連結無效或已過期。');return lcJson_({ok:true,data:JSON.parse(found[32])});
      }
      if(body.action!=='submit')throw new Error('不支援的操作。');
      if(!data||!/^[a-f0-9]{64}$/.test(data.id)||!/^[a-f0-9]{64}$/.test(data.tokenHash)||typeof data.displayName!=='string'||!data.displayName.trim()||data.displayName.length>40||/[\u0000-\u001f\u007f]/.test(data.displayName)||typeof data.email!=='string'||data.email.length>254||!/^[-a-zA-Z0-9.!#$%&'*+/=?^_\x60{|}~]+@(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}$/.test(data.email)||!Array.isArray(data.answers)||data.answers.length!==18||data.answers.some(function(a){return a!==null&&(!Number.isInteger(a)||a<0||a>3);})||!Array.isArray(data.important)||data.important.length!==2||data.important[0]===data.important[1]||data.important.some(function(id){return !LC_NAMES[id];})||!data.report||JSON.stringify(data.report).length>16000)throw new Error('資料驗證失敗。');
      var existing=-1;rows.forEach(function(r,i){if(r[0]===data.id)existing=i;});
      if(existing>=0)return lcJson_({ok:true,data:{sent:rows[existing][3]==='已寄送',status:rows[existing][3]==='已寄送'?'sent':rows[existing][3]==='寄送待確認'?'uncertain':rows[existing][3]==='待人工處理'?'attention':'queued'}});
      var hour=Date.now()-3600000;
      if(rows.filter(function(r){return new Date(r[1]).getTime()>hour&&r[2]===data.email;}).length>=3||rows.filter(function(r){return new Date(r[1]).getTime()>hour&&r[34]===data.sourceHash;}).length>=8)throw new Error('寄送次數較多，請稍後再試。');
      var row=Array(LC_HEADERS.length).fill(''),grades=data.report.dimensions.map(function(d){return d.grade;});
      row.splice.apply(row,[0,15,data.id,new Date(),data.email,'等待寄送',data.report.overall.grade].concat(grades,[LC_NAMES[data.important[0]],LC_NAMES[data.important[1]],data.report.priority.map(function(id){return LC_NAMES[id];}).join('、'),data.report.summary]));
      data.answers.forEach(function(a,i){row[i<12?15+i:35+i-12]=a===null?'略過':['A','B','C','D'][a];});
      row[27]=data.version;row[28]=data.consentVersion;row[30]='不自動到期';row[31]=data.tokenHash;row[32]=JSON.stringify(data.report);row[34]=data.sourceHash;row[41]=data.displayName.trim();row[46]=0;
      var index=sheet.getLastRow()+1;lcWrite_(sheet,index,row);
      return lcJson_({ok:true,data:lcDeliver_(sheet,index,row)});
    }finally{lock.releaseLock();}
  }catch(e){return lcJson_({ok:false,error:e.message||'目前無法處理，請稍後再試。'});}
}
function setupLifeCheck(){
  var book=lcBook_(),s=book.getSheetByName('測驗結果');if(!s)throw new Error('找不到原始結果表。');
  var old=s.getRange(1,1,1,35).getValues()[0];for(var i=0;i<35;i++)if(i!==30&&old[i]!==LC_HEADERS[i])throw new Error('原始欄位不符，停止遷移。');
  if(s.getMaxColumns()<LC_HEADERS.length)s.insertColumnsAfter(s.getMaxColumns(),LC_HEADERS.length-s.getMaxColumns());
  s.getRange(1,1,1,LC_HEADERS.length).setValues([LC_HEADERS]);s.setFrozenRows(1);
  if(s.getLastRow()>1)s.getRange(2,31,s.getLastRow()-1,1).setValues(Array(s.getLastRow()-1).fill(['不自動到期']));
  ['B:B','AD:AD','AH:AH','AS:AS','AW:AW'].forEach(function(range){s.getRange(range).setNumberFormat('yyyy/mm/dd hh:mm');});
  var ops=book.getSheetByName('維運紀錄');if(!ops){ops=book.insertSheet('維運紀錄');ops.appendRow(['時間','項目','識別碼','說明']);ops.setFrozenRows(1);}
  var p=PropertiesService.getScriptProperties();if(!p.getProperty('REPORT_FOLDER_ID')){var folder=DriveApp.createFolder('Maxupport 人生滿足度測驗｜私人 PDF');p.setProperty('REPORT_FOLDER_ID',folder.getId());}lcFolder_();
  var triggers=ScriptApp.getProjectTriggers();triggers.forEach(function(t){if(t.getHandlerFunction()==='cleanupLifeCheck'||t.getHandlerFunction()==='maintainLifeCheck')ScriptApp.deleteTrigger(t);});
  ScriptApp.newTrigger('maintainLifeCheck').timeBased().everyMinutes(5).create();
  p.setProperty('LIFE_CHECK_SETUP_VERSION','2026-12-03.pdf.v2');lcLog_('設定完成','','十八題、私人 PDF、七天撤銷、無自動刪除。');
}
function lcRevoke_(row){
  if(!row[42]||row[45]==='已撤銷'||!row[44]||new Date(row[44]).getTime()>Date.now())return false;
  // List actual permissions rather than assuming creation and bookkeeping were atomic.
  var perms=Drive.Permissions.list(row[42],{fields:'permissions(id,type,role,emailAddress)'}).permissions||[];
  perms.forEach(function(p){if(p.role!=='owner')Drive.Permissions.remove(row[42],p.id);});
  row[45]=row[2]===LC_OWNER?'擁有者本人（無外部共用）':'已撤銷';row[43]='';return true;
}
function maintainLifeCheck(){
  var lock=LockService.getScriptLock();if(!lock.tryLock(1000))return;
  try{
    var s=lcSheet_(),rows=lcRows_(s),started=Date.now(),retried=0;
    rows.forEach(function(row,i){
      if(Date.now()-started>240000)return;
      try{if(lcRevoke_(row))lcWrite_(s,i+2,row);}catch(e){lcAlert_('撤銷共用失敗',row[0]);}
      if(row[3]==='等待寄送'&&(!row[48]||new Date(row[48]).getTime()<=Date.now())&&retried<3){retried++;lcDeliver_(s,i+2,row);}
      if(row[3]==='寄送待確認'||row[3]==='待人工處理')lcAlert_(row[3],row[0]);
    });
    PropertiesService.getScriptProperties().setProperty('LIFE_CHECK_LAST_MAINTENANCE',new Date().toISOString());
  }catch(e){lcAlert_('維運執行失敗','');throw e;}finally{lock.releaseLock();}
}
// Historic trigger must never delete indefinitely retained records.
function cleanupLifeCheck(){return;}
function initializeLifeCheckSecret(){var p=PropertiesService.getScriptProperties();if(!p.getProperty('LIFE_CHECK_SECRET'))p.setProperty('LIFE_CHECK_SECRET',Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,''));setupLifeCheck();}
/** Owner-run, synthetic-only scheduled expiry verification. Never sends mail. */
function verifyLifeCheckExpiry(){
  var lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    var s=lcSheet_(),rows=lcRows_(s),id='system-expiry-verification-20261203';
    if(rows.some(function(r){return r[0]===id;})){console.log('撤銷測試已建立，請讀回其維運標記與共用狀態。');return;}
    var original=rows.filter(function(r){return r[2]==='max.y.tung@gmail.com'&&r[41]==='系統測試_虛構答案'&&r[42];})[0];
    if(!original)throw new Error('找不到已授權的虛構測試 PDF，停止測試。');
    var file=DriveApp.getFileById(original[42]).makeCopy('系統測試_排程撤銷驗證.pdf',lcFolder_()),expiry=new Date(Date.now()+45000);
    var row=original.slice();row[0]=id;row[1]=new Date();row[3]='測試檔（不寄信）';row[14]='【系統測試資料，非真實受測者】僅用於排程撤銷驗證';row[42]=file.getId();row[43]='';row[44]=expiry;row[29]=expiry;row[45]='準備共用';row[33]='';row[31]='';row[48]='';row[49]='獨立短期測試，原寄送 PDF 仍維持七天';
    var index=s.getLastRow()+1;lcWrite_(s,index,row);
    var permission=lcPermission_(file.getId(),'max.y.tung@gmail.com',expiry);row[43]=permission.id;row[45]=permission.mode;lcWrite_(s,index,row);
    console.log('已建立獨立撤銷測試檔；等待每五分鐘觸發器處理。');
  }finally{lock.releaseLock();}
}
