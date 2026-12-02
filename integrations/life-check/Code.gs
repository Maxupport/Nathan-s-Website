/**
 * Maxupport life check gateway. Deploy as maxupport@gmail.com, execute as owner.
 * Script properties: SHEET_ID, LIFE_CHECK_SECRET (32+ chars), LIFE_CHECK_ORIGIN.
 * Never publish the Sheet, never add link/domain sharing, never expose the secret.
 */
var LC_HEADERS = ['提交識別碼','提交時間','Email','寄送狀態','整體等級','職涯與方向','收入與財務','身體與健康','家庭與支持','感情與親密','個人生活與自主','重要面向一','重要面向二','優先照顧面向','結果摘要','Q1','Q2','Q3','Q4','Q5','Q6','Q7','Q8','Q9','Q10','Q11','Q12','計分版本','同意版本','報告到期','紀錄刪除日期','憑證雜湊','報告資料','寄送時間','來源雜湊'];
var LC_NAMES = {career:'職涯與方向',finance:'收入與財務',health:'身體與健康',family:'家庭與支持',intimacy:'感情與親密',self:'個人生活與自主'};
function lcJson_(value) {return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);}
function lcHex_(bytes) {return bytes.map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2);}).join('');}
function lcEqual_(a,b) {if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;var n=0;for(var i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0;}
function lcSafe_(value) {return typeof value==='string'&&/^[=+\-@\t\r]/.test(value)?"'"+value:value;}
function lcSheet_() {
  var p=PropertiesService.getScriptProperties();
  if(Session.getEffectiveUser().getEmail().toLowerCase()!=='maxupport@gmail.com')throw new Error('請由 Max 的指定帳號執行服務。');
  var file=DriveApp.getFileById(p.getProperty('SHEET_ID'));
  if(file.getOwner().getEmail().toLowerCase()!=='maxupport@gmail.com'||file.getSharingAccess()!==DriveApp.Access.PRIVATE||file.getEditors().some(function(u){return u.getEmail().toLowerCase()!=='maxupport@gmail.com';})||file.getViewers().length)throw new Error('結果表權限必須僅限 Max。');
  var sheet=SpreadsheetApp.openById(file.getId()).getSheetByName('測驗結果');
  if(!sheet)throw new Error('尚未設定結果工作表。');
  var actual=sheet.getRange(1,1,1,LC_HEADERS.length).getValues()[0];
  if(JSON.stringify(actual)!==JSON.stringify(LC_HEADERS))throw new Error('結果欄位與版本不一致。');
  return sheet;
}
function doGet() {return lcJson_({ok:false,error:'此服務只接受經驗證的網站請求。'});}
function doPost(e) {
  try {
    if(!e||!e.postData||e.postData.contents.length>24000)throw new Error('無法處理請求。');
    var envelope=JSON.parse(e.postData.contents),p=PropertiesService.getScriptProperties(),secret=p.getProperty('LIFE_CHECK_SECRET');
    if(!secret||secret.length<32||typeof envelope.payload!=='string')throw new Error('服務尚未設定。');
    var signature=lcHex_(Utilities.computeHmacSha256Signature(envelope.payload,secret,Utilities.Charset.UTF_8));
    if(!lcEqual_(signature,envelope.signature))throw new Error('請求驗證失敗。');
    var body=JSON.parse(envelope.payload);
    if(typeof body.timestamp!=='number'||Math.abs(Date.now()-body.timestamp)>300000)throw new Error('請求已過期，請重試。');
    var lock=LockService.getScriptLock();if(!lock.tryLock(20000))throw new Error('服務忙碌中，請稍後重試。');
    try {
      var sheet=lcSheet_(),rows=sheet.getLastRow()>1?sheet.getRange(2,1,sheet.getLastRow()-1,LC_HEADERS.length).getValues():[],data=body.data;
      if(body.action==='report') {
        if(!/^[a-f0-9]{64}$/.test(data.tokenHash))throw new Error('連結無效或已過期。');
        var found=rows.filter(function(row){return row[31]===data.tokenHash&&row[3]==='已寄送'&&new Date(row[29]).getTime()>Date.now();})[0];
        if(!found)throw new Error('連結無效或已過期。');
        return lcJson_({ok:true,data:JSON.parse(found[32])});
      }
      if(body.action!=='submit')throw new Error('不支援的操作。');
      if(!/^[a-f0-9]{64}$/.test(data.id)||!/^[a-f0-9]{64}$/.test(data.tokenHash)||typeof data.email!=='string'||data.email.length>254||!/^[-a-zA-Z0-9.!#$%&'*+/=?^_\x60{|}~]+@(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}$/.test(data.email)||!Array.isArray(data.answers)||data.answers.length!==12||data.answers.some(function(a){return a!==null&&(!Number.isInteger(a)||a<0||a>3);})||!Array.isArray(data.important)||data.important.length!==2||data.important[0]===data.important[1]||data.important.some(function(id){return !LC_NAMES[id];})||!data.report||JSON.stringify(data.report).length>16000)throw new Error('資料驗證失敗。');
      var origin=p.getProperty('LIFE_CHECK_ORIGIN');
      if(!origin||data.url.indexOf(origin+'/life-check/report#')!==0||!/^https:\/\//.test(data.url))throw new Error('報告網址不正確。');
      var existing=-1;rows.forEach(function(row,i){if(row[0]===data.id)existing=i;});
      if(existing>=0&&rows[existing][3]==='已寄送')return lcJson_({ok:true,data:{sent:true}});
      // MailApp cannot provide transactional exactly-once delivery. Ambiguous attempts
      // require owner reconciliation rather than an automatic duplicate resend.
      if(existing>=0&&rows[existing][3]==='寄送待確認')throw new Error('這筆寄送正在確認，請稍後檢查信箱，避免重複寄送。');
      var hour=Date.now()-3600000;
      if(rows.filter(function(row){return new Date(row[1]).getTime()>hour&&row[2]===data.email;}).length>=3||rows.filter(function(row){return new Date(row[1]).getTime()>hour&&row[34]===data.sourceHash;}).length>=8)throw new Error('寄送次數較多，請稍後再試。');
      if(MailApp.getRemainingDailyQuota()<1)throw new Error('今日寄送額度暫時用完，請稍後再試。');
      var now=new Date(),expiry=new Date(Date.now()+7*86400000),deleteAt=new Date(Date.now()+90*86400000);
      var grades=data.report.dimensions.map(function(d){return d.grade;});
      var row=[data.id,now,data.email,'寄送待確認',data.report.overall.grade].concat(grades,[LC_NAMES[data.important[0]],LC_NAMES[data.important[1]],data.report.priority.map(function(id){return LC_NAMES[id];}).join('、'),data.report.summary],data.answers.map(function(a){return a===null?'略過':['A','B','C','D'][a];}),[data.version,data.consentVersion,expiry,deleteAt,data.tokenHash,JSON.stringify(data.report),'',data.sourceHash]).map(lcSafe_);
      var rowIndex=existing>=0?existing+2:sheet.getLastRow()+1;
      sheet.getRange(rowIndex,1,1,row.length).setValues([row]);SpreadsheetApp.flush();
      MailApp.sendEmail({to:data.email,name:'Maxupport 生涯擺渡人',replyTo:'maxupport@gmail.com',subject:'留一點時間給自己｜你的生活滿足度整理',body:'你好，\n\n你的完整生活整理已準備好：\n'+data.url+'\n\n這是七天內有效的私人連結，持有連結的人可以閱讀，請妥善保存。\n\n想一起聊聊？預約 30 分鐘免費初談：\nhttps://calendar.app.google/Vr5jfcaB2aAD35rN9\n\nMaxupport 生涯擺渡人'});
      sheet.getRange(rowIndex,4).setValue('已寄送');sheet.getRange(rowIndex,34).setValue(new Date());
      return lcJson_({ok:true,data:{sent:true}});
    }finally{lock.releaseLock();}
  }catch(error){return lcJson_({ok:false,error:error.message||'目前無法處理，請稍後再試。'});}
}
function setupLifeCheck() {
  var sheet=lcSheet_();
  sheet.setFrozenRows(1);sheet.getRange('B:B').setNumberFormat('yyyy/mm/dd hh:mm');sheet.getRange('AD:AE').setNumberFormat('yyyy/mm/dd hh:mm');sheet.getRange('AH:AH').setNumberFormat('yyyy/mm/dd hh:mm');
  var triggers=ScriptApp.getProjectTriggers();if(!triggers.some(function(t){return t.getHandlerFunction()==='cleanupLifeCheck';}))ScriptApp.newTrigger('cleanupLifeCheck').timeBased().everyDays(1).atHour(3).create();
}
function cleanupLifeCheck() {
  var lock=LockService.getScriptLock();lock.waitLock(20000);
  try{var sheet=lcSheet_();if(sheet.getLastRow()<2)return;var values=sheet.getRange(2,1,sheet.getLastRow()-1,35).getValues();for(var i=values.length-1;i>=0;i--)if(new Date(values[i][30]).getTime()<Date.now())sheet.deleteRow(i+2);}finally{lock.releaseLock();}
}
function initializeLifeCheckSecret() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('LIFE_CHECK_SECRET')) {
    p.setProperty('LIFE_CHECK_SECRET', Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''));
  }
  setupLifeCheck();
}
