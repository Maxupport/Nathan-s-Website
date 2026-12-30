/* Google Apps Script bridge. Deploy only after reviewing SHEETS_SYNC.md. */
// Login uses the *active* Google user, never the script's effective owner.
// Anonymous callers cannot obtain a proof even though the intake URL is public.
function doGet(e) {
  const denied = function () {
    return liveLoginPage(
      '<h1>登入管理端</h1><p>目前無法確認 Max 的 Google 帳號。請點下方按鈕，登入或切換至 maxupport@gmail.com。</p>' +
        '<a class="button" target="_top" rel="noreferrer" href="https://www.maxupport.space/api/live/auth/login">登入／切換 Google 帳號</a>' +
        '<p>若已登入仍回到此頁，請使用一般瀏覽模式，確認此瀏覽器已登入上述 Google 帳號，再重新開始。登入超過五分鐘也請重新開始。</p>' +
        '<a target="_top" rel="noreferrer" href="https://www.maxupport.space/live/admin">返回網站管理入口</a>',
    );
  };
  try {
    const state = String(e.parameter.state || "");
    const returnTo = String(e.parameter.returnTo || "");
    const allowed = [
      "https://maxupportspace-git-feature-maxupport-live-maxupports-projects.vercel.app/live/auth",
      "http://localhost:3100/live/auth",
      "https://www.maxupport.space/live/auth",
      "https://maxupport.space/live/auth",
    ];
    const email = Session.getActiveUser().getEmail();
    const secret =
      PropertiesService.getScriptProperties().getProperty("LIVE_BRIDGE_SECRET");
    if (
      email !== "maxupport@gmail.com" ||
      !/^[a-f0-9]{64}$/.test(state) ||
      allowed.indexOf(returnTo) === -1 ||
      !secret ||
      secret.length < 32
    )
      return denied();
    const now = Date.now();
    const claims = {
      purpose: "live-owner-proof",
      email: email,
      issuedAt: now,
      expiresAt: now + 60000,
      state: state,
    };
    const payload = Utilities.base64EncodeWebSafe(
      JSON.stringify(claims),
      Utilities.Charset.UTF_8,
    ).replace(/=+$/, "");
    const signature = Utilities.computeHmacSha256Signature(
      "live-owner-proof." + payload,
      secret,
      Utilities.Charset.UTF_8,
    )
      .map(function (byte) {
        return ("0" + ((byte + 256) % 256).toString(16)).slice(-2);
      })
      .join("");
    // Fragment avoids sending the proof in the website URL or referrer logs.
    const href =
      returnTo + "#proof=" + encodeURIComponent(payload + "." + signature);
    return liveLoginPage(
      '<h1>帳號確認成功</h1><p>已確認 Max 的 Google 帳號，請於一分鐘內返回管理端。</p><a class="button" target="_top" rel="noreferrer" href="' +
        href +
        '">返回管理端</a>',
    );
  } catch (error) {
    return denied();
  }
}

function liveLoginPage(content) {
  return HtmlService.createHtmlOutput(
    '<meta name="referrer" content="no-referrer"><style>' +
      'body{margin:0;padding:32px 20px;background:#f6f4e9;color:#153c47;font:18px/1.7 system-ui,sans-serif}' +
      'main{max-width:520px;margin:24px auto}h1{font-size:28px}a{color:#245d42}' +
      '.button{display:block;padding:16px 20px;border-radius:12px;background:#245d42;color:white;text-align:center;text-decoration:none;font-weight:700}' +
      '</style><main><p>MAXUPPORT LIVE</p>' + content + '</main>',
  ).addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function doPost(e) {
  function output(body) {
    return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(
      ContentService.MimeType.JSON,
    );
  }
  let lock;
  try {
    if (!e || !e.postData || e.postData.contents.length > 3700000)
      return output({ ok: false });
    const properties = PropertiesService.getScriptProperties();
    const secret = properties.getProperty("LIVE_BRIDGE_SECRET");
    const spreadsheetId = properties.getProperty("LIVE_SPREADSHEET_ID");
    if (!secret || secret.length < 32 || !spreadsheetId)
      return output({ ok: false });
    const envelope = JSON.parse(e.postData.contents);
    if (
      typeof envelope.timestamp !== "number" ||
      Math.abs(Date.now() - envelope.timestamp) > 300000 ||
      typeof envelope.payload !== "string" ||
      typeof envelope.signature !== "string"
    )
      return output({ ok: false });
    const expected = Utilities.computeHmacSha256Signature(
      String(envelope.timestamp) + "." + envelope.payload,
      secret,
      Utilities.Charset.UTF_8,
    )
      .map(function (byte) {
        return ("0" + ((byte + 256) % 256).toString(16)).slice(-2);
      })
      .join("");
    let difference = expected.length ^ envelope.signature.length;
    for (let i = 0; i < expected.length; i++)
      difference |=
        expected.charCodeAt(i) ^ (envelope.signature.charCodeAt(i) || 0);
    if (difference !== 0) return output({ ok: false });
    const request = JSON.parse(envelope.payload);
    if (request.operation === "closeoutRead") return output(liveCloseoutOperation(request, SpreadsheetApp.openById(spreadsheetId)));
    if (request.operation === "stageRead") return output(liveStageOperation(request, SpreadsheetApp.openById(spreadsheetId)));
    if (request.operation === "servicesRead") return output(liveServiceOperation(request, SpreadsheetApp.openById(spreadsheetId)));
    // Reads never hold the write lock: audience polling must not block intake.
    if (request.operation === "adminRead" || request.operation === "publicRead")
      return output(
        liveAdminOperation(request, SpreadsheetApp.openById(spreadsheetId)),
      );
    if (
      ["sendReplay", "showAction", "closeoutSave", "closeoutPhoto", "stageSave", "servicesSave", "adminSave", "notificationClaim", "notificationResult", "unsubscribe", "subscriptionPreference"].indexOf(
        request.operation,
      ) !== -1
    ) {
      lock = LockService.getScriptLock();
      if (!lock.tryLock(5000)) return output({ ok: false });
      const book = SpreadsheetApp.openById(spreadsheetId);
      if (request.operation === "sendReplay") return output(liveReplay(request,book));
      if (request.operation === "showAction") return output(liveShowAction(request, book));
      if (["closeoutSave", "closeoutPhoto"].indexOf(request.operation) !== -1) return output(liveCloseoutOperation(request, book));
      if (request.operation === "stageSave") return output(liveStageOperation(request, book));
      if (request.operation === "servicesSave") return output(liveServiceOperation(request, book));
      if (request.operation === "unsubscribe") return output(liveUnsubscribe(request, book));
      if (request.operation === "subscriptionPreference") return output(liveSubscriptionPreference(request, book));
      return output(
        request.operation.indexOf("notification") === 0
          ? liveNotificationOperation(request, book)
          : liveAdminOperation(request, book),
      );
    }
    const s = request.submission;
    if (
      request.operation !== "submit" ||
      !s ||
      !/^[0-9a-f-]{36}$/i.test(s.id) ||
      s.replyConsent !== true ||
      s.consentVersion !== "live-reply-v1"
    )
      return output({ ok: false });
    lock = LockService.getScriptLock();
    if (!lock.tryLock(5000)) return output({ ok: false });
    const book = SpreadsheetApp.openById(spreadsheetId);
    const sheet = book.getSheetByName("互動原始紀錄");
    if (!sheet) return output({ ok: false });
    const expectedHeaders = [
      "提交 ID",
      "保存時間",
      "類型",
      "主題",
      "暱稱",
      "Email",
      "Instagram",
      "歌曲",
      "演唱者",
      "內容",
      "回覆同意版本",
      "訂閱同意",
      "互動事件",
      "處理狀態",
      "通知狀態",
    ];
    const existingHeaders = sheet
      .getRange(1, 1, 1, expectedHeaders.length)
      .getValues()[0];
    if (
      existingHeaders.some(function (value, index) {
        return value !== expectedHeaders[index];
      })
    )
      return output({ ok: false });
    const count = sheet.getLastRow();
    if (count > 1) {
      const match = sheet
        .getRange(2, 1, count - 1, 1)
        .createTextFinder(s.id)
        .matchEntireCell(true)
        .findNext();
      if (match) {
        liveQueueNotice(book, "owner", s.id, "");
        liveUpdateSongCounts(book);
        return output({
          ok: true,
          id: s.id,
          savedAt: new Date(
            sheet.getRange(match.getRow(), 2).getValue(),
          ).toISOString(),
          duplicate: true,
          subscription: ["點歌", "提問"].indexOf(s.kind) !== -1 ? livePreferenceReceipt(book, sheet.getRange(match.getRow(), 6).getValue(), s.id) : null,
        });
      }
    }
    // Shared, conservative quota guard. The lock serializes quota checks and writes.
    const cache = CacheService.getScriptCache();
    const minute = "intake-" + Math.floor(Date.now() / 60000);
    const used = Number(cache.get(minute) || 0);
    if (used >= 60) return output({ ok: false });
    cache.put(minute, String(used + 1), 120);
    function cell(value) {
      const text = String(value || "");
      return /^[\s]*[=+@\-]/.test(text) ? "'" + text : text;
    }
    const savedAt = new Date().toISOString();
    if (["點歌", "提問"].indexOf(s.kind) !== -1) {
      if (s.liveUpdatesNoticeVersion !== "live-updates-default-v1" ||
          !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(String(s.email || "")))
        return output({ ok: false });
      liveSubscribe(book, s.email, s.id);
    }
    sheet
      .getRange(count + 1, 1, 1, expectedHeaders.length)
      .setValues([
        [
          s.id,
          savedAt,
          cell(s.kind),
          cell(s.topic),
          cell(s.nickname),
          cell(s.email),
          cell(s.instagram),
          cell(s.title),
          cell(s.artist),
          cell(s.message),
          cell(s.consentVersion),
          s.subscriptionConsent ? "是" : "否",
          cell(JSON.stringify(s.events || [])),
          "待處理",
          "尚未通知",
        ],
      ]);
    SpreadsheetApp.flush();
    liveQueueNotice(book, "owner", s.id, "");
    liveUpdateSongCounts(book);
    try { liveStageTag(book, sheet, count + 1); } catch (tagError) { /* Keep successful intake; untagged submissions remain visible offstage. */ }
    return output({ ok: true, id: s.id, savedAt: savedAt, duplicate: false,
      subscription: ["點歌", "提問"].indexOf(s.kind) !== -1 ? livePreferenceReceipt(book, s.email, s.id) : null });
  } catch (error) {
    return output({ ok: false });
  } finally {
    if (lock && lock.hasLock()) lock.releaseLock();
  }
}

function liveRows(book, name, columns) {
  const sheet = book.getSheetByName(name);
  if (!sheet || sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, columns).getValues();
}
function liveRevision(songs, shows, book) {
  return Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    JSON.stringify([
      songs.map(function (r) {
        return r.slice(0, 10).concat([r[17] || "", r[18] || ""]);
      }),
      shows,
      liveRows(book,"LIVE 歌單模組",10),
      liveRows(book,"LIVE 點歌進度",5),
    ]),
    Utilities.Charset.UTF_8,
  )
    .map(function (b) {
      return ("0" + ((b + 256) % 256).toString(16)).slice(-2);
    })
    .join("");
}
function liveAdminOperation(request, book) {
  const showRows = liveRows(book, "LIVE 演出資料", 3);
  const shows = showRows
    .filter(function (r) {
      return r[0];
    })
    .map(function (r) {
      return JSON.parse(r[1]);
    });
  if (request.operation === "publicRead") {
    const lyricSongs = liveRows(book, "歌曲主資料", 19);
    return {
      ok: true,
      shows: shows
        .filter(function (s) {
          return ["next", "current", "performed"].indexOf(s.status) !== -1;
        })
        .map(function (s) {
          return {
            id: s.id,
            sequence: s.sequence,
            date: s.date,
            location: s.location,
            copy: s.copy,
            items: s.items.map(function (item) {
              const row = lyricSongs.find(function (r) { return r[0] === item.song.id; });
              return Object.assign({}, item, {song: Object.assign({}, item.song, {lyricsUrl: liveSafeLyrics(row ? row[18] : item.song.lyricsUrl)})});
            }),
            status: s.status,
            mode: s.mode,
            theme: s.theme,
            artist: s.artist,
            overrideWarnings: [],
          };
        }),
    };
  }
  const songSheet = book.getSheetByName("歌曲主資料");
  if (!songSheet || songSheet.getRange(1, 1).getValue() !== "歌曲 ID")
    return { ok: false };
  const songs = liveRows(book, "歌曲主資料", 19);
  const revision = liveRevision(songs, showRows, book);
  if (request.operation === "adminRead")
    return {
      ok: true,
      songs: songs,
      legacySung: liveRows(book,"LIVE 實唱紀錄",10).filter(r=>r[8]&&r[9]).map(r=>[r[9],r[8]]),
      modules: book.getSheetByName("LIVE 歌單模組") ? liveRows(book,"LIVE 歌單模組",10) : null,
      practice: liveRows(book,"LIVE 點歌進度",5),
      closedShowIds: liveRows(book,"LIVE 演出結案紀錄",13).filter(function(r){return r[9]==="已結案";}).map(function(r){return r[0];}),
      shows: shows,
      submissions: liveRows(book, "互動原始紀錄", 15),
      revision: revision,
      notificationsPending: liveRows(book, "LIVE 通知佇列", 9).some(
        function (r) {
          return (
            r[4] === "待寄送" ||
            (r[4] === "額度不足" && Date.now() - Date.parse(r[6]) >= 86400000)
          );
        },
      ),
    };
  if (request.revision !== revision) return { ok: false, conflict: true };
  const changes = request.changes;
  if (
    !changes ||
    !Array.isArray(changes.songs) ||
    !Array.isArray(changes.submissions) ||
    (changes.shows !== null && !Array.isArray(changes.shows))
  )
    return { ok: false };
  const rawSheet = book.getSheetByName("互動原始紀錄");
  const raw = liveRows(book, "互動原始紀錄", 15);
  const rawById = {};
  if (changes.shows !== null) {
    const added=changes.shows.filter(function(s){return !shows.some(function(old){return old.id===s.id;});});
    if(added.length>1) return {ok:false,error:"每次只能安排一場新的演出。"};
    if(added.length) {
      const pending=shows.find(function(s){return s.status!=="performed";});
      if(pending)return {ok:false,error:"請先完成第 "+pending.sequence+" 場，再安排下一場；現有草稿可以重新抽歌。"};
      const blocker=liveCycleBlocker(shows,book,"");
      if(blocker)return {ok:false,error:blocker.message};
      if(added[0].status!=="draft")return {ok:false,error:"新場次請先建立草稿，再發布預告。"};
    }
    for (const old of shows) {
      const next = changes.shows.find(function (s) { return s.id === old.id; });
      if (old.status === "performed" && next && !next.recordImage) next.recordImage = old.recordImage;
      if (old.status === "performed" && (!next || liveStable(next) !== liveStable(old)))
        return { ok: false, conflict: true };
      if (old.status === "current" && !next) return { ok: false, conflict: true };
      if (old.status === "current" && next) {
        if (["current", "performed"].indexOf(next.status) === -1 || liveStable(Object.assign({}, old, {status: next.status})) !== liveStable(next)) return {ok:false, conflict:true};
      }
    }
    for (const next of changes.shows) {
      const old = shows.find(function (s) { return s.id === next.id; });
      if (next.status === "performed" && (!old || ["current", "performed"].indexOf(old.status) === -1)) return { ok: false, conflict: true };
      if (next.status === "performed" && old.status === "current") next.recordImage = liveShowRecord(next);
    }
  }
  raw.forEach(function (r, i) {
    rawById[r[0]] = i + 2;
  });
  // Validate all targets before making any writes. No replace-all of raw intake.
  if (
    changes.submissions.some(function (c) {
      return (
        !rawById[c.id] ||
        ["status", "anonymize", "delete", "practice"].indexOf(c.action) === -1 ||
        (c.action === "status" &&
          ["待處理", "處理中", "已完成"].indexOf(c.status) === -1)
      );
    })
  )
    return { ok: false, conflict: true };
  const tags=changes.tags || [];
  const matrix=liveRows(book,"LIVE 歌單模組",10);
  const practice=liveRows(book,"LIVE 點歌進度",5);
  const catalog=songs.map(r=>r[0]).concat(changes.songs.map(s=>s.id));
  if(tags.length && (!book.getSheetByName("LIVE 歌單模組") || tags.some(t=>
    !catalog.includes(t.id) || !Array.isArray(t.flags) || t.flags.length!==7 || t.flags.some(v=>typeof v!=="boolean")
  )))return {ok:false,error:"模組表未就緒，請重新載入。"};
  for(const c of changes.submissions.filter(c=>c.action==="practice")){
    const source=raw[rawById[c.id]-2], p=c.practice;
    const old=practice.find(r=>r[0]===c.id);
    if(!p || source[2]!=="點歌" || source[4]==="已匿名" || (old && old[4]) ||
      (p.songId && !catalog.includes(p.songId)) || (p.ready&&!p.songId) ||
      (p.video && liveSafeLyrics(p.video)!==p.video))
      return {ok:false,error:"請檢查點歌進度、對應歌曲及 HTTPS 影片連結。"};
  }
  function cell(value) {
    const text = String(value || "");
    return /^[\s]*[=+@\-]/.test(text) ? "'" + text : text;
  }
  changes.songs.forEach(function (s) {
    const index = songs.findIndex(function (r) {
      return r[0] === s.id;
    });
    const row = index === -1 ? songSheet.getLastRow() + 1 : index + 2;
    songSheet
      .getRange(row, 1, 1, 8)
      .setValues([
        [
          cell(s.id),
          cell(s.title),
          cell(s.artist),
          cell(s.category),
          s.serious ? "是" : "否",
          s.showcase ? "是" : "否",
          s.opener ? "是" : "否",
          s.ready ? "是" : "否",
        ],
      ]);
  });
  changes.songs.forEach(function (s) {
    const all = liveRows(book, "歌曲主資料", 19);
    const index = all.findIndex(function (r) { return r[0] === s.id; });
    if (index >= 0) {
      songSheet.getRange(index + 2, 18).setValue(cell(s.era || ""));
      if (Object.prototype.hasOwnProperty.call(s, "lyricsUrl")) songSheet.getRange(index + 2, 19).setValue(liveSafeLyrics(s.lyricsUrl));
    }
  });
  if(tags.length){
    const sheet=book.getSheetByName("LIVE 歌單模組");
    for(const t of tags){
      const index=matrix.findIndex(r=>r[0]===t.id);
      if(index>=0)sheet.getRange(index+2,4,1,7).setValues([t.flags]);
      else {
        const match=changes.songs.find(s=>s.id===t.id);
        const src=songs.find(r=>r[0]===t.id);
        const row=sheet.getLastRow()+1;
        sheet.getRange(row,1,1,10).setValues([[cell(t.id),cell(match?match.title:src[1]),cell(match?match.artist:src[2])].concat(t.flags)]);
      }
    }
  }
  for(const c of changes.submissions){
    let sheet=book.getSheetByName("LIVE 點歌進度");
    const index=practice.findIndex(r=>r[0]===c.id);
    if(c.action==="delete" || c.action==="anonymize"){
      if(index>=0)sheet.getRange(index+2,1,1,5).clearContent();
    }else if(c.action==="practice"){
      if(!sheet){
        sheet=book.insertSheet("LIVE 點歌進度");
        sheet.getRange(1,1,1,5).setValues([["提交 ID","歌曲 ID","已練好","演出影片連結","影片通知"]]);
        sheet.setFrozenRows(1);
      }
      const p=c.practice;
      sheet.getRange(index<0?sheet.getLastRow()+1:index+2,1,1,5).setValues([[cell(c.id),cell(p.songId),p.ready,p.video,""]]);
    }
  }
  if (changes.shows !== null) {
    let sheet = book.getSheetByName("LIVE 演出資料");
    if (!sheet) {
      sheet = book.insertSheet("LIVE 演出資料");
      sheet
        .getRange(1, 1, 1, 3)
        .setValues([["場次 ID", "資料 JSON", "更新時間"]]);
      sheet.setFrozenRows(1);
    }
    const values = changes.shows.map(function (s) {
      return [cell(s.id), JSON.stringify(s), new Date().toISOString()];
    });
    // Do not refresh timestamps or reserialize untouched historical performances.
    values.forEach(function (row,i) {
      if(showRows[i] && showRows[i][0]===row[0] && liveStable(JSON.parse(showRows[i][1]))===liveStable(changes.shows[i]))return;
      sheet.getRange(i+2,1,1,3).setValues([row]);
    });
    if (sheet.getLastRow() > values.length + 1)
      sheet
        .getRange(
          values.length + 2,
          1,
          sheet.getLastRow() - values.length - 1,
          3,
        )
        .clearContent();
  }
  changes.submissions
    .filter(function (c) {
      return c.action !== "delete";
    })
    .forEach(function (c) {
      const row = rawById[c.id];
      if (c.action === "status") rawSheet.getRange(row, 14).setValue(c.status);
      if (c.action === "anonymize") {
        rawSheet.getRange(row, 5, 1, 3).setValues([["已匿名", "", ""]]);
        rawSheet.getRange(row, 10).setValue("");
        rawSheet.getRange(row, 15).setValue("無聯絡方式");
      }
    });
  changes.submissions
    .filter(function (c) {
      return c.action === "delete";
    })
    .map(function (c) {
      return rawById[c.id];
    })
    .sort(function (a, b) {
      return b - a;
    })
    .forEach(function (row) {
      rawSheet.deleteRow(row);
    });
  const subscriberSheet = book.getSheetByName("LIVE 演出訂閱");
  if (subscriberSheet) {
    const removedEmails = raw.filter(function (r) {
      return changes.submissions.some(function (c) { return c.id === r[0] && (c.action === "delete" || c.action === "anonymize"); });
    }).map(function (r) { return String(r[5]).trim().toLowerCase(); });
    liveRows(book, "LIVE 演出訂閱", 7).forEach(function (r, i) {
      if (removedEmails.indexOf(String(r[1]).trim().toLowerCase()) !== -1) {
        subscriberSheet.getRange(i + 2, 2).setValue("");
        subscriberSheet.getRange(i + 2, 3).setValue("已移除聯絡資料");
      }
    });
  }
  if (liveNotificationsEnabled()) {
    const outbox = liveRows(book, "LIVE 通知佇列", 9);
    const removed = changes.submissions
      .filter(function (c) {
        return c.action === "delete" || c.action === "anonymize";
      })
      .map(function (c) {
        return c.id;
      });
    const queue = book.getSheetByName("LIVE 通知佇列");
    if (queue)
      outbox.forEach(function (r, i) {
        if (removed.indexOf(r[2]) !== -1 && r[4] !== "已寄送")
          queue.getRange(i + 2, 5).setValue("已取消");
      });
    if (changes.shows !== null)
      changes.shows
        .filter(function (s) {
          return (
            s.status === "next" &&
            !shows.some(function (old) {
              return old.id === s.id && old.status !== "draft";
            })
          );
        })
        .forEach(function (show) {
          liveQueuePublishedShow(book, show);
        });
  }
  SpreadsheetApp.flush();
  if (changes.shows !== null || changes.songs.length || changes.submissions.some(c=>c.action==="delete"))
    liveUpdateSongCounts(book);
  return {
    ok: true,
    shows: changes.shows,
    revision: liveRevision(
      liveRows(book, "歌曲主資料", 19),
      liveRows(book, "LIVE 演出資料", 3), book,
    ),
  };
}
function liveStable(value) {
  if (Array.isArray(value)) return "[" + value.map(liveStable).join(",") + "]";
  if (value && typeof value === "object") return "{" + Object.keys(value).sort().map(function (key) { return JSON.stringify(key) + ":" + liveStable(value[key]); }).join(",") + "}";
  return JSON.stringify(value);
}

function liveNotificationsEnabled() {
  return (
    PropertiesService.getScriptProperties().getProperty(
      "LIVE_NOTIFICATIONS_ENABLED",
    ) === "true"
  );
}
function liveShowRecord(show) {
  function escape(value) { return String(value || "").replace(/[&<>"']/g, function (c) { return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]; }); }
  const lines = ["Maxupport LIVE｜第 " + show.sequence + " 場演出紀錄", show.date.replace("T", " ") + "（台北）", show.location, ""];
  show.items.forEach(function (item, i) { lines.push((i + 1) + ". " + item.song.title); lines.push("   " + item.song.artist); });
  const wrapped = [];
  lines.forEach(function (line) { const chars = Array.from(String(line)); if (!chars.length) wrapped.push(""); for (let i = 0; i < chars.length; i += 25) wrapped.push(chars.slice(i, i + 25).join("")); });
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="' + (wrapped.length * 32 + 80) + '"><rect width="100%" height="100%" fill="#f6f4e9"/>' + wrapped.map(function (line, i) { return '<text x="28" y="' + (48 + i * 32) + '" font-family="sans-serif" font-size="22" fill="#153c47">' + escape(line) + '</text>'; }).join("") + '</svg>';
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
function liveSongKey(title, artist) {
  return JSON.stringify(
    [title, artist].map(function (value) {
      return String(value).normalize("NFKC").trim().toLowerCase();
    }),
  );
}
function liveUpdateSongCounts(book) {
  const sheet = book.getSheetByName("歌曲主資料");
  if (!sheet || sheet.getRange(1, 1).getValue() !== "歌曲 ID") return;
  const songs = liveRows(book, "歌曲主資料", 19),
    counts = {};
  liveRows(book, "互動原始紀錄", 15).forEach(function (r) {
    if (r[2] === "點歌") {
      const key = liveSongKey(r[7], r[8]);
      counts[key] = (counts[key] || 0) + 1;
    }
  });
  if (songs.length)
    sheet.getRange(2, 13, songs.length, 1).setValues(
      songs.map(function (r) {
        return [counts[liveSongKey(r[1], r[2])] || 0];
      }),
    );
}
function liveHash(text) {
  return Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    text,
    Utilities.Charset.UTF_8,
  )
    .map(function (b) {
      return ("0" + ((b + 256) % 256).toString(16)).slice(-2);
    })
    .join("");
}
function liveQueueNotice(book, type, submissionId, showId) {
  if (!liveNotificationsEnabled()) return;
  let sheet = book.getSheetByName("LIVE 通知佇列");
  if (!sheet) {
    sheet = book.insertSheet("LIVE 通知佇列");
    sheet
      .getRange(1, 1, 1, 9)
      .setValues([
        [
          "通知 ID",
          "對象",
          "提交 ID",
          "場次 ID",
          "狀態",
          "建立時間",
          "嘗試時間",
          "寄送時間",
          "處理說明",
        ],
      ]);
    sheet.setFrozenRows(1);
  }
  const id = liveHash(type + "." + submissionId + "." + showId);
  if (
    liveRows(book, "LIVE 通知佇列", 9).some(function (r) {
      return r[0] === id;
    })
  )
    return;
  sheet
    .getRange(sheet.getLastRow() + 1, 1, 1, 9)
    .setValues([
      [
        id,
        type,
        submissionId,
        showId,
        "待寄送",
        new Date().toISOString(),
        "",
        "",
        "",
      ],
    ]);
  if (type === "audience") {
    const raw = liveRows(book, "互動原始紀錄", 15),
      index = raw.findIndex(function (r) {
        return r[0] === submissionId;
      });
    if (index >= 0)
      book
        .getSheetByName("互動原始紀錄")
        .getRange(index + 2, 15)
        .setValue(
          raw[index][5]
            ? "Email 待寄送"
            : raw[index][6]
              ? "IG 待手動通知"
              : "無聯絡方式",
        );
  }
}
function liveNotificationOperation(request, book) {
  if (!liveNotificationsEnabled()) return { ok: true, mail: null };
  const queue = book.getSheetByName("LIVE 通知佇列");
  if (!queue) return { ok: true, mail: null };
  const rows = liveRows(book, "LIVE 通知佇列", 9);
  const rawSheet = book.getSheetByName("互動原始紀錄"),
    raw = liveRows(book, "互動原始紀錄", 15);
  if (request.operation === "notificationResult") {
    const index = rows.findIndex(function (r) {
      return r[0] === request.id;
    });
    if (
      index < 0 ||
      rows[index][4] !== "處理中" ||
      ["已寄送", "額度不足", "需人工確認"].indexOf(request.status) === -1
    )
      return { ok: false };
    queue.getRange(index + 2, 5).setValue(request.status);
    if (request.status === "已寄送")
      queue.getRange(index + 2, 8).setValue(new Date().toISOString());
    const rawIndex = raw.findIndex(function (r) {
      return r[0] === rows[index][2];
    });
    if (rawIndex >= 0 && rows[index][1] === "audience")
      rawSheet
        .getRange(rawIndex + 2, 15)
        .setValue(
          request.status === "已寄送" ? "Email 已寄送" : request.status,
        );
    if (rows[index][1] === "replay") {
      const i=liveRows(book,"LIVE 點歌進度",5).findIndex(r=>r[0]===rows[index][2]);
      if(i>=0)book.getSheetByName("LIVE 點歌進度").getRange(i+2,5).setValue(request.status);
    }
    if (rows[index][1] === "announcement") {
      const subscriber = liveRows(book, "LIVE 演出訂閱", 7).find(function (r) { return r[0] === rows[index][2]; });
      if (subscriber && subscriber[1]) raw.forEach(function (r, i) {
        if (["點歌", "提問"].indexOf(r[2]) !== -1 && String(r[5]).trim().toLowerCase() === String(subscriber[1]).toLowerCase())
          rawSheet.getRange(i + 2, 15).setValue(request.status === "已寄送" ? "演出預告已寄送" : request.status);
      });
    }
    return { ok: true };
  }
  const index = rows.findIndex(function (r) {
    return (
      r[4] === "待寄送" ||
      (r[4] === "額度不足" && Date.now() - Date.parse(r[6]) >= 86400000)
    );
  });
  if (index < 0) return { ok: true, mail: null };
  const row = rows[index],
    rawIndex = raw.findIndex(function (r) {
      return r[0] === row[2];
    });
  if (row[1] === "announcement") {
    const subscriber = liveRows(book, "LIVE 演出訂閱", 7).find(function (r) { return r[0] === row[2]; });
    const showRow = liveRows(book, "LIVE 演出資料", 3).find(function (r) { return r[0] === row[3]; });
    const show = showRow ? JSON.parse(showRow[1]) : null;
    if (!subscriber || !liveSubscriberActive(subscriber) || !show || ["next", "current"].indexOf(show.status) === -1) {
      queue.getRange(index + 2, 5).setValue("已取消");
      return { ok: true, mail: null };
    }
    const unsubscribe = "https://www.maxupport.space/api/live/unsubscribe?id=" + subscriber[0] + "&token=" + liveUnsubscribeToken(subscriber[0]);
    queue.getRange(index + 2, 5).setValue("處理中");
    queue.getRange(index + 2, 7).setValue(new Date().toISOString());
    SpreadsheetApp.flush();
    return { ok: true, mail: { id: row[0], to: subscriber[1], subject: "[Maxupport LIVE] 下一場演出預告｜第 " + show.sequence + " 場", body:
      "Max 的下一場街頭演出，邀請你一起來聽歌。\n\n日期時間（台北）：" + show.date.replace("T", " ") + "\n地點：" + show.location + "\n" + show.copy + "\n\n完整歌單：\n" + show.items.map(function (item, i) { return (i + 1) + ". " + item.song.title + " — " + item.song.artist; }).join("\n") + "\n\n你的 Email 已在互動後登記接收 Max 的街頭演出預告。若不希望再收到，請取消訂閱：\n" + unsubscribe } };
  }
  if (rawIndex < 0) {
    queue.getRange(index + 2, 5).setValue("已取消");
    return { ok: true, mail: null };
  }
  const submission = raw[rawIndex];
  let to = "maxupport@gmail.com",
    subject = "[Maxupport LIVE] 有新的觀眾互動",
    body =
      "有一則新的" +
      submission[2] +
      "互動。\n請登入 Maxupport LIVE 管理端閱讀與處理。\n提交 ID：" +
      submission[0];
  if (row[1] === "replay") {
    const receipt=liveReplayData(book,row[2],row[3]);
    if(!receipt || liveStageHash([receipt.url,receipt.address])!==row[8]){
      queue.getRange(index+2,5).setValue("已取消");
      const i=liveRows(book,"LIVE 點歌進度",5).findIndex(r=>r[0]===row[2]);
      if(i>=0)book.getSheetByName("LIVE 點歌進度").getRange(i+2,5).setValue("已取消，請核對");
      return {ok:true,mail:null};
    }
    to=receipt.address;
    subject="[Maxupport LIVE] 你點的歌唱好了";
    body="謝謝你點了〈"+submission[7]+"〉，這是第 "+receipt.sequence+" 場的演出影片。\n"+receipt.url+"\n\n謝謝你來聽歌！\n街頭擺渡人 Max";
  }
  if (row[1] === "audience") {
    if (submission[10] !== "live-reply-v1") {
      queue.getRange(index + 2, 5).setValue("已取消");
      return { ok: true, mail: null };
    }
    to = String(submission[5] || "");
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to)) {
      const status = submission[6] ? "IG 待手動通知" : "無聯絡方式";
      queue.getRange(index + 2, 5).setValue(status);
      rawSheet.getRange(rawIndex + 2, 15).setValue(status);
      return { ok: true, mail: null };
    }
    const showRow = liveRows(book, "LIVE 演出資料", 3).find(function (r) {
      return r[0] === row[3];
    });
    const show = showRow ? JSON.parse(showRow[1]) : null;
    if (!show || ["next", "current", "performed"].indexOf(show.status) === -1) {
      queue.getRange(index + 2, 5).setValue("已取消");
      return { ok: true, mail: null };
    }
    subject = "[Maxupport LIVE] 你點的歌已排入演出";
    body =
      "你點的「" +
      submission[7] +
      "」— " +
      submission[8] +
      "，已排入第 " +
      show.sequence +
      " 場演出。\n\n日期時間（台北）：" +
      show.date.replace("T", " ") +
      "\n地點：" +
      show.location +
      "\n" +
      show.copy +
      "\n\n完整歌單：\n" +
      show.items
        .map(function (item, i) {
          return i + 1 + ". " + item.song.title + " — " + item.song.artist;
        })
        .join("\n") +
      "\n\n這封信是你同意接受的本次點歌回覆，不代表加入長期訂閱。\n如需協助，請回覆 Max。";
  }
  queue.getRange(index + 2, 5).setValue("處理中");
  queue.getRange(index + 2, 7).setValue(new Date().toISOString());
  SpreadsheetApp.flush();
  return {
    ok: true,
    mail: { id: row[0], to: to, subject: subject, body: body },
  };
}

function liveSubscribe(book, email, submissionId) {
  email = String(email).trim().toLowerCase();
  let sheet = book.getSheetByName("LIVE 演出訂閱");
  if (!sheet) {
    sheet = book.insertSheet("LIVE 演出訂閱");
    sheet.getRange(1, 1, 1, 7).setValues([["訂閱 ID", "Email", "狀態", "告知／同意版本", "建立時間", "更新時間", "最近提交 ID"]]);
    sheet.setFrozenRows(1);
  }
  const id = liveHash("live-subscriber." + email);
  const rows = liveRows(book, "LIVE 演出訂閱", 7);
  const index = rows.findIndex(function (r) { return r[0] === id; });
  // An uncertain submission retry cannot reverse a later unsubscribe.
  if (index >= 0 && rows[index][6] === submissionId) return;
  const now = new Date().toISOString();
  const safeEmail = /^[=+@-]/.test(email) ? "'" + email : email;
  const explicit = index >= 0 && rows[index][2] === "訂閱中" && rows[index][3] === "live-updates-v1";
  sheet.getRange(index >= 0 ? index + 2 : sheet.getLastRow() + 1, 1, 1, 7).setValues([[id, safeEmail, explicit ? "訂閱中" : "預設接收（未回答）", explicit ? "live-updates-v1" : "live-updates-default-v1", index >= 0 ? rows[index][4] : now, now, submissionId]]);
}
function liveSubscriberActive(row) {
  return Boolean(row[1]) && ((row[2] === "訂閱中" && row[3] === "live-updates-v1") || (row[2] === "預設接收（未回答）" && row[3] === "live-updates-default-v1"));
}
function livePreferenceReceipt(book, email, submissionId) {
  const id = liveHash("live-subscriber." + String(email).trim().toLowerCase());
  const exists = liveRows(book, "LIVE 演出訂閱", 7).some(function (row) { return row[0] === id && row[6] === submissionId; });
  if (!exists) return null;
  const secret = PropertiesService.getScriptProperties().getProperty("LIVE_BRIDGE_SECRET");
  const token = Utilities.computeHmacSha256Signature("live-preference." + id + "." + submissionId, secret, Utilities.Charset.UTF_8).map(function (b) { return ("0" + ((b + 256) % 256).toString(16)).slice(-2); }).join("");
  return { id: id, submissionId: submissionId, token: token };
}
function liveSubscriptionPreference(request, book) {
  const rows = liveRows(book, "LIVE 演出訂閱", 7);
  const index = rows.findIndex(function (row) { return row[0] === request.id && row[6] === request.submissionId; });
  if (index < 0 || ["yes", "no"].indexOf(request.choice) === -1) return { ok: false };
  const receipt = livePreferenceReceipt(book, rows[index][1], request.submissionId);
  if (!receipt || receipt.token !== request.token) return { ok: false };
  const sheet = book.getSheetByName("LIVE 演出訂閱");
  const status = request.choice === "yes" ? "訂閱中" : "不同意";
  sheet.getRange(index + 2, 3).setValue(status);
  if (request.choice === "yes") sheet.getRange(index + 2, 4).setValue("live-updates-v1");
  sheet.getRange(index + 2, 6).setValue(new Date().toISOString());
  return { ok: true, status: status };
}
function liveUnsubscribeToken(id) {
  const secret = PropertiesService.getScriptProperties().getProperty("LIVE_BRIDGE_SECRET");
  return Utilities.computeHmacSha256Signature("live-unsubscribe." + id, secret, Utilities.Charset.UTF_8).map(function (b) { return ("0" + ((b + 256) % 256).toString(16)).slice(-2); }).join("");
}
function liveUnsubscribe(request, book) {
  if (!/^[a-f0-9]{64}$/.test(String(request.id)) || request.token !== liveUnsubscribeToken(request.id)) return { ok: false };
  const sheet = book.getSheetByName("LIVE 演出訂閱");
  const rows = liveRows(book, "LIVE 演出訂閱", 7);
  const index = rows.findIndex(function (r) { return r[0] === request.id; });
  if (index >= 0) {
    sheet.getRange(index + 2, 3).setValue("已取消訂閱");
    sheet.getRange(index + 2, 6).setValue(new Date().toISOString());
  }
  return { ok: true };
}

function liveSafeLyrics(value) {
  const text = String(value || "").trim();
  return text.length <= 2000 && /^https:\/\/[^\s/@:]+(?:\:[0-9]+)?(?:[/?#]|$)/i.test(text) ? text : "";
}

function liveServiceOperation(request, book) {
  const topics = ["點歌", "保險評估", "創業想法", "聲音優化", "人生職涯", "跟我說話"];
  const rows = liveRows(book, "LIVE 服務連結", 5);
  const revisionOf = function (values) {
    return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(values), Utilities.Charset.UTF_8).map(function (b) { return ("0" + ((b + 256) % 256).toString(16)).slice(-2); }).join("");
  };
  const revision = revisionOf(rows);
  const current = topics.map(function (topic) {
    const r = rows.find(function (r) { return r[0] === topic; }) || [];
    return {topic: topic, enabled: r[1] === "是", intro: String(r[2] || ""), label: String(r[3] || ""), url: String(r[4] || "")};
  });
  if (request.operation === "servicesRead") return {ok: true, services: current, revision: revision};
  if (request.operation !== "servicesSave") return {ok: false};
  if (request.revision !== revision) return {ok: false, conflict: true};
  if (!Array.isArray(request.services) || request.services.length !== 6) return {ok: false};
  const normalized = [];
  for (let i = 0; i < topics.length; i++) {
    const matches = request.services.filter(function (s) { return s && s.topic === topics[i]; });
    if (matches.length !== 1) return {ok: false};
    const s = matches[0];
    if (typeof s.enabled !== "boolean" || typeof s.intro !== "string" || s.intro.length > 300 || typeof s.label !== "string" || s.label.length > 60 || typeof s.url !== "string" || s.url.length > 2000) return {ok: false};
    const url = s.url.trim(), label = s.label.trim(), intro = s.intro.trim();
    if ((url && liveSafeLyrics(url) !== url) || (s.enabled && (!url || !label))) return {ok: false};
    normalized.push({topic: topics[i], enabled: s.enabled, intro: intro, label: label, url: url});
  }
  let sheet = book.getSheetByName("LIVE 服務連結");
  if (!sheet) { sheet = book.insertSheet("LIVE 服務連結"); sheet.setFrozenRows(1); }
  sheet.getRange(1, 1, 1, 5).setValues([["互動主題", "顯示", "引導文字", "按鈕文字", "HTTPS 網址"]]);
  sheet.getRange(2, 1, 6, 5).setValues(normalized.map(function (s) { return [s.topic, s.enabled ? "是" : "否", s.intro, s.label, s.url].map(function (v) { return /^[\s]*[=+@-]/.test(v) ? "'" + v : v; }); }));
  if (rows.length > 6) sheet.getRange(8, 1, rows.length - 6, 5).clearContent();
  SpreadsheetApp.flush();
  return {ok: true, services: normalized, revision: revisionOf(liveRows(book, "LIVE 服務連結", 5))};
}

function liveStageHash(value) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(value), Utilities.Charset.UTF_8).map(function (b) { return ("0" + ((b + 256) % 256).toString(16)).slice(-2); }).join("");
}
function liveStageTag(book, rawSheet, row) {
  const currentIds = liveRows(book,"LIVE 演出資料",3).filter(function(r){return r[0] && JSON.parse(r[1]).status === "current";}).map(function(r){return r[0];});
  const active = liveRows(book, "LIVE 演出工作台", 3).find(function (r) { return currentIds.indexOf(r[0]) >= 0 && JSON.parse(r[1]).capturing === true; });
  if (!active) return;
  const activeShow = liveRows(book, "LIVE 演出資料", 3).find(function (r) { return r[0] === active[0]; });
  if (!activeShow || JSON.parse(activeShow[1]).status === "performed") return;
  const header = rawSheet.getRange(1, 16).getValue();
  if (header && header !== "場次 ID") return;
  if (!header) rawSheet.getRange(1, 16).setValue("場次 ID");
  rawSheet.getRange(row, 16).setValue(active[0]);
}
function liveRecordSongs_(state, request) {
  // A review can send the original setlist order. Never reorder surviving marks.
  const kept = state.doneIds.filter(id => request.doneIds.includes(id));
  const added = request.doneIds.filter(id => !kept.includes(id));
  const now = Utilities.formatDate(new Date(), "Asia/Taipei", "yyyy-MM-dd HH:mm:ss");
  const previous = state.sungTimes || [];
  state.sungTimes = kept.map(id => previous[state.doneIds.indexOf(id)] || "")
    .concat(added.map(() => now));
  state.doneIds = kept.concat(added);
}

// Only the current show can change. Reconcile its trailing block under the write lock.
function liveSyncSongs_(book, show, state) {
  const sheet = book.getSheetByName("LIVE 實唱紀錄");
  if (!sheet || sheet.getRange(1,10).getValue() !== "場次 ID") throw Error("請檢查 LIVE 實唱紀錄");
  const last = sheet.getLastRow();
  const keys = last > 1 ? sheet.getRange(2,10,last-1,1).getValues().flat() : [];
  const start = keys.indexOf(show.id);
  if (start >= 0 && keys.slice(start).some(id => id !== show.id)) throw Error("本場紀錄不在末端，請檢查排序");
  const first = start < 0 ? last + 1 : start + 2;
  const rows = state.doneIds.map((id, i) => {
    const song = show.items.find(item => item.song.id === id).song;
    const at = (state.sungTimes || [])[i] || "";
    return [song.title, "第 " + show.sequence + " 場", show.location, show.date.slice(0,10),
      i+1, at, song.artist || "", at ? "已登記" : "未記時", id, show.id]
      .map(v => typeof v === "string" && /^\s*[=+@-]/.test(v) ? "'" + v : v);
  });
  while (rows.length < last - first + 1) rows.push(Array(10).fill(""));
  if (!rows.length) return;
  const extra = first + rows.length - 1 - sheet.getMaxRows();
  if (extra > 0) sheet.insertRowsAfter(sheet.getMaxRows(), Math.max(100, extra));
  sheet.getRange(first,1,rows.length,10).setValues(rows);
}

function liveStageOperation(request, book) {
  const shows = liveRows(book, "LIVE 演出資料", 3).filter(function (r) { return r[0]; }).map(function (r) { return JSON.parse(r[1]); });
  const show = request.showId ? shows.find(function (s) { return s.id === request.showId; }) : (shows.find(function (s) { return s.status === "current"; }) || shows.find(function (s) { return s.status === "next"; }) || shows[shows.length - 1]);
  if (!show) return {ok: false};
  const stateRows = liveRows(book, "LIVE 演出工作台", 3);
  const stateIndex = stateRows.findIndex(function (r) { return r[0] === show.id; });
  const stateRow = stateIndex < 0 ? [] : stateRows[stateIndex];
  const state = stateRow.length ? JSON.parse(stateRow[1]) : {songId: show.items[0] ? show.items[0].song.id : "", doneIds: [], overrides: {}, capturing: false};
  const revision = liveStageHash(stateRow);
  const active = stateRows.find(function (r) { return r[0] && shows.some(function (s) {return s.id === r[0] && s.status === "current";}) && JSON.parse(r[1]).capturing === true; });
  if (show.status !== "current") state.capturing = false;
  const raw = liveRows(book, "互動原始紀錄", 16).filter(function (r) { return r[0]; });
  const records = liveRows(book, "LIVE 現場留言處理", 5);
  if (request.operation === "stageRead") {
    const library = liveRows(book, "歌曲主資料", 19);
    return {ok: true, shows: shows.map(function (s) { return {id:s.id, sequence:s.sequence, status:s.status}; }),
      show: {id:show.id,theme:show.theme,sequence:show.sequence,date:show.date,location:show.location,status:show.status,songs:show.items.map(function (item) {
        const row = library.find(function (r) { return r[0] === item.song.id; });
        const urls = String(row ? row[9] || "" : "").split(/\s+/).filter(function (url) { return url && liveSafeLyrics(url) === url; });
        return {id:item.song.id,title:item.song.title,artist:item.song.artist,urls:urls,backingRevision:liveStageHash(row ? row[9] || "" : "")};
      })}, state:state, revision:revision, captureShowId:active ? active[0] : "", serverTime:new Date().toISOString(),
      messages:raw.filter(function (r) { return ["點歌","提問","鼓勵","聯絡"].indexOf(r[2]) >= 0; }).map(function (r) {
        const record = records.find(function (v) { return v[0] === r[0]; }) || [];
        return {id:r[0],showId:String(r[15] || ""),nickname:String(r[4] || "一位朋友"),kind:r[2],topic:String(r[3] || ""),title:String(r[7] || ""),artist:String(r[8] || ""),message:String(r[9] || ""),createdAt:r[1],hasContact:!!(r[5] || r[6]),action:r[13] === "已完成" ? "answered" : r[13] === "處理中" ? "followup" : record[2] === "later" ? "later" : "new",revision:liveStageHash([record,r[13]])};
      })};
  }
  if (request.operation !== "stageSave") return {ok:false};
  if (request.action === "message") {
    const itemIndex = raw.findIndex(function (r) { return r[0] === request.id; });
    if (itemIndex < 0 || ["new","later","followup","answered"].indexOf(request.status) < 0 || !/^[a-f0-9-]{36}$/.test(String(request.operationId))) return {ok:false};
    const i = records.findIndex(function (r) { return r[0] === request.id; }), old = i < 0 ? [] : records[i];
    if (old[3] === request.operationId && old[2] === request.status) return {ok:true,revision:liveStageHash([old,raw[itemIndex][13]])};
    if (request.revision !== liveStageHash([old,raw[itemIndex][13]])) return {ok:false,conflict:true};
    let sheet = book.getSheetByName("LIVE 現場留言處理");
    if (!sheet) {sheet=book.insertSheet("LIVE 現場留言處理");sheet.getRange(1,1,1,5).setValues([["提交 ID","操作場次 ID","現場狀態","操作 ID","更新時間"]]);sheet.setFrozenRows(1);}
    const row = [request.id,show.id,request.status,request.operationId,new Date().toISOString()];
    sheet.getRange(i < 0 ? sheet.getLastRow()+1 : i+2,1,1,5).setValues([row]);
    // Keep the ordinary inbox useful for later follow-up. Never send email here.
    const source = liveRows(book,"互動原始紀錄",16).findIndex(function (r) {return r[0] === request.id;});
    book.getSheetByName("互動原始紀錄").getRange(source+2,14).setValue(request.status === "answered" ? "已完成" : request.status === "followup" ? "處理中" : "待處理");
    return {ok:true,revision:liveStageHash([row,request.status === "answered" ? "已完成" : request.status === "followup" ? "處理中" : "待處理"])};
  }
  if (request.revision !== revision) return {ok:false,conflict:true};
  if (request.action === "capture") {
    if (typeof request.capturing !== "boolean" || (request.capturing && (show.status !== "current" || (active && active[0] !== show.id)))) return {ok:false,conflict:true};
    state.capturing = request.capturing;
  } else if (request.action === "backing") {
    if(show.status === "performed" || !show.items.some(function(item){return item.song.id === request.songId;}) || !request.url || liveSafeLyrics(request.url) !== request.url) return {ok:false};
    const library=liveRows(book,"歌曲主資料",19), index=library.findIndex(function(r){return r[0] === request.songId;});
    if(index<0)return {ok:false};
    const cell=library[index][9] || "", urls=String(cell).split(/\s+/).filter(Boolean);
    // A lost response can retry the same append; never replace another editor's new default.
    if(request.backingRevision !== liveStageHash(cell) && urls[0] !== request.url)return {ok:false,conflict:true};
    const merged=[request.url].concat(urls.filter(function(u){return u !== request.url;}));
    const value=merged.join("\n");
    book.getSheetByName("歌曲主資料").getRange(index+2,9,1,2).setValues([["是",value]]);
    state.overrides[request.songId]=request.url;
    // Update accompaniment presence (I) and URLs (J) together; other song fields, show snapshots and email queues stay untouched.
    let sheet=book.getSheetByName("LIVE 演出工作台");
    if(!sheet){sheet=book.insertSheet("LIVE 演出工作台");sheet.getRange(1,1,1,3).setValues([["場次 ID","工作台 JSON","更新時間"]]);sheet.setFrozenRows(1);}
    const row=[show.id,JSON.stringify(state),new Date().toISOString()];
    sheet.getRange(stateIndex<0?sheet.getLastRow()+1:stateIndex+2,1,1,3).setValues([row]);
    return {ok:true,state:state,revision:liveStageHash(row),songId:request.songId,urls:merged.filter(function(u){return liveSafeLyrics(u) === u;}),backingRevision:liveStageHash(value)};
  } else if (request.action === "progress") {
    const ids = show.items.map(function (item) {return item.song.id;});
    if (show.status === "performed" || typeof request.songId !== "string" || (request.songId && ids.indexOf(request.songId)<0) || !Array.isArray(request.doneIds) || request.doneIds.some(function(id){return ids.indexOf(id)<0;}) || !request.overrides || typeof request.overrides !== "object" || Array.isArray(request.overrides)) return {ok:false};
    if(Object.keys(request.overrides).some(function(id){return ids.indexOf(id)<0 || liveSafeLyrics(request.overrides[id]) !== request.overrides[id] || !request.overrides[id];}))return {ok:false};
    if (new Set(request.doneIds).size !== request.doneIds.length) return {ok:false};
    if (show.status === "current") liveRecordSongs_(state, request);
    else state.doneIds=request.doneIds;
    state.songId=request.songId; state.overrides=request.overrides;
  } else return {ok:false};
  let sheet = book.getSheetByName("LIVE 演出工作台");
  if(!sheet){sheet=book.insertSheet("LIVE 演出工作台");sheet.getRange(1,1,1,3).setValues([["場次 ID","工作台 JSON","更新時間"]]);sheet.setFrozenRows(1);}
  const row = [show.id,JSON.stringify(state),new Date().toISOString()];
  sheet.getRange(stateIndex < 0 ? sheet.getLastRow()+1 : stateIndex+2,1,1,3).setValues([row]);
  if (show.status === "current" && request.action === "progress") liveSyncSongs_(book,show,state);
  return {ok:true,state:state,revision:liveStageHash(row)};
}

// All mutations run under the existing bridge write lock.
function liveShowAction(request, book) {
  const rows = liveRows(book, "LIVE 演出資料", 3);
  const shows = rows.filter(function(r){return r[0];}).map(function(r){return JSON.parse(r[1]);});
  const show = shows.find(function(s){return s.id === request.showId;});
  if (!show) return {ok:false,error:"找不到場次，請返回管理頁重新載入。",code:"SHOW_NOT_FOUND"};
  const action = request.action;
  const allowed = {publish:["draft","next"],start:["next","current"],finish:["current","performed"],unpublish:["next","draft"]};
  if (!allowed[action] || allowed[action].indexOf(show.status)<0) return {ok:false,error:"場次狀態已改變，請重新載入；草稿需先發布預告，再開始演出。"};
  if (["publish","start","finish","unpublish"].indexOf(action)<0) return {ok:false,error:"不支援的場次操作。"};
  function blocked(other, message) {return {ok:false,code:"SHOW_BLOCKED",error:message,blockingShowId:other.id};}
  if (action === "publish" || action === "start") {
    const blocking = liveCycleBlocker(shows, book, show.id);
    if (blocking && show.status !== "current") return blocked(blocking.show,blocking.message);
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(show.date || "") || !isFinite(Date.parse(show.date + "+08:00"))) return {ok:false,code:"MISSING_DATE",error:"尚未設定有效日期與時間，請到管理頁的「演出預告」補上。"};
    if (!String(show.location || "").trim()) return {ok:false,code:"MISSING_LOCATION",error:"尚未設定演出地點，請到管理頁的「演出預告」補上。"};
    if (show.status === "performed") return {ok:false,error:"這場已演出並鎖定，請選擇新的草稿。"};
    const next = shows.find(function(s){return s.id !== show.id && s.status === "next";});
    if (next && (action === "publish" || show.status === "draft")) return blocked(next,"第 " + next.sequence + " 場仍是下一場預告。請先選取該場開始演出，或按「取消預告，回到草稿」，再回來操作。");
    if (action === "start") {
      const current = shows.find(function(s){return s.id !== show.id && s.status === "current";});
      if (current) return blocked(current,"第 " + current.sequence + " 場仍在演出中。請先選取該場結束演出，再開始這一場。");
    }
  }
  if (action === "finish" && ["current","performed"].indexOf(show.status)<0) return {ok:false,error:"請先開始這場演出，再結束演出及填寫結案紀錄。"};
  if (action === "unpublish" && ["next","draft"].indexOf(show.status)<0) return {ok:false,error:"只有尚未開始的預告可以回到草稿。"};
  const status = action === "publish" ? "next" : action === "start" ? "current" : action === "finish" ? "performed" : "draft";
  if (show.status !== status) {
    const updated = shows.map(function(s){return s.id === show.id ? Object.assign({},s,{status:status,overrideWarnings:[]}) : s;});
    const saved = liveAdminOperation({operation:"adminSave",revision:liveRevision(liveRows(book,"歌曲主資料",19),rows,book),changes:{songs:[],shows:updated,submissions:[]}},book);
    if (!saved.ok) return {ok:false,error:"場次保存未完成，請重新載入確認後重試。",conflict:!!saved.conflict};
  }
  // Repair stale capture flags, including flags belonging to deleted shows.
  let sheet = book.getSheetByName("LIVE 演出工作台");
  const states = liveRows(book,"LIVE 演出工作台",3);
  if (!sheet) {sheet=book.insertSheet("LIVE 演出工作台");sheet.getRange(1,1,1,3).setValues([["場次 ID","工作台 JSON","更新時間"]]);sheet.setFrozenRows(1);}
  let index=states.findIndex(function(r){return r[0]===show.id;});
  states.forEach(function(r,i){
    const state=JSON.parse(r[1]);
    if(state.capturing && (action === "start" || !shows.some(function(s){return s.id===r[0] && s.status!=="performed";}) || (r[0]===show.id && (action==="finish" || action==="unpublish")))) {
      state.capturing=false;sheet.getRange(i+2,2,1,2).setValues([[JSON.stringify(state),new Date().toISOString()]]);
    }
  });
  if(action==="start") {
    const state=index<0 ? {songId:show.items[0] ? show.items[0].song.id : "",doneIds:[],overrides:{},capturing:false} : JSON.parse(states[index][1]);
    if (show.status === "next" && state.doneIds.length) {
      state.rehearsalIds = state.doneIds;
      state.doneIds = [];
      state.sungTimes = [];
    }
    state.capturing=true;
    sheet.getRange(index<0?sheet.getLastRow()+1:index+2,1,1,3).setValues([[show.id,JSON.stringify(state),new Date().toISOString()]]);
  }
  SpreadsheetApp.flush();
  if(action==="publish")liveQueuePublishedShow(book,show);
  return {ok:true,status:status,capturing:action==="start",showId:show.id};
}

function liveCloseoutPrefix(show) {
  const date=String(show.date || "").replace(/[-:]/g,"").replace("T","-");
  const location=String(show.location || "地點未設定").normalize("NFKC").replace(/[\\/:*?"<>|\u0000-\u001f]/g,"_").trim().slice(0,70);
  return date + "_第" + String(show.sequence).padStart(3,"0") + "場_" + location;
}
function liveCloseoutOperation(request, book) {
  const showRow=liveRows(book,"LIVE 演出資料",3).find(function(r){return r[0]===request.showId;});
  if(!showRow)return {ok:false,error:"找不到這場演出。"};
  const show=JSON.parse(showRow[1]);
  const rows=liveRows(book,"LIVE 演出結案紀錄",14), index=rows.findIndex(function(r){return r[0]===show.id;});
  const row=index<0?[]:rows[index];
  const record={attendance:row[4] === "" || row[4] === undefined ? null : Number(row[4]),revenue:row[5] === "" || row[5] === undefined ? null : Number(row[5]),reflection:String(row[6] || ""),photos:row[7]?JSON.parse(row[7]):[],folderUrl:String(row[8] || ""),status:String(row[9] || "草稿"),closedAt:String(row[10] || ""),prefix:row[12] || liveCloseoutPrefix(show)};
  if(request.operation==="closeoutRead")return {ok:true,record:record,revision:liveStageHash(row)};
  if(request.operation==="closeoutSave" && request.operationId && row[13]===request.operationId) return {ok:true,record:record,revision:liveStageHash(row)};
  if(request.operation==="closeoutPhoto" && record.photos.some(function(p){return p.id===request.photoId;})) return {ok:true,record:record,revision:liveStageHash(row)};
  if(request.revision!==liveStageHash(row))return {ok:false,conflict:true,error:"結案紀錄已有其他修改，請重新載入後再試。"};
  function writeRecord(){
    let sheet=book.getSheetByName("LIVE 演出結案紀錄");
    if(!sheet){sheet=book.insertSheet("LIVE 演出結案紀錄");sheet.getRange(1,1,1,14).setValues([["場次 ID","場次編號","演出日期時間（台北）","演出地點","估計到場人數","收入（新台幣）","心得","照片清單 JSON","照片資料夾","結案狀態","結案時間","更新時間","檔名前綴","最後儲存操作 ID"]]);sheet.setFrozenRows(1);}
    function cell(v){return typeof v==="string" && /^[\s]*[=+@-]/.test(v)?"'"+v:v;}
    const values=[show.id,show.sequence,show.date,show.location,record.attendance===null?"":record.attendance,record.revenue===null?"":record.revenue,record.reflection,JSON.stringify(record.photos),record.folderUrl,record.status,record.closedAt,new Date().toISOString(),record.prefix,request.operation==="closeoutSave" ? request.operationId : row[13] || ""].map(cell);
    sheet.getRange(index<0?sheet.getLastRow()+1:index+2,1,1,14).setValues([values]);SpreadsheetApp.flush();
    return {ok:true,record:record,revision:liveStageHash(liveRows(book,"LIVE 演出結案紀錄",14)[index<0?liveRows(book,"LIVE 演出結案紀錄",14).length-1:index])};
  }
  if(request.operation==="closeoutSave") {
    if(!/^[a-f0-9-]{36}$/.test(request.operationId||"")) return {ok:false,error:"結案操作缺少識別碼，請重新載入。"};
    const c=request.record;
    if(!c || !(c.attendance===null || (Number.isSafeInteger(c.attendance)&&c.attendance>=0&&c.attendance<=1000000)) || !(c.revenue===null || (typeof c.revenue==="number"&&isFinite(c.revenue)&&c.revenue>=0&&c.revenue<=100000000&&Math.abs(c.revenue*100-Math.round(c.revenue*100))<0.000001)) || typeof c.reflection!=="string" || c.reflection.length>20000)return {ok:false,error:"人數需為非負整數，收入需為非負金額；心得最多 20,000 字。"};
    if(request.finalize && show.status!=="performed")return {ok:false,error:"請先結束演出，再完成結案。心得與照片可先保存。"};
    record.attendance=c.attendance;record.revenue=c.revenue;record.reflection=c.reflection;
    if(request.finalize){record.status="已結案";record.closedAt=record.closedAt || new Date().toISOString();}
    return writeRecord();
  }
  if(request.operation==="closeoutPhoto") {
    if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(show.date||"") || !show.location)return {ok:false,error:"請先補上演出日期、時間與地點，才能依規則命名照片。"};
    if(!/^[a-f0-9-]{36}$/.test(request.photoId||"") || typeof request.base64!=="string" || request.base64.length>3500000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(request.base64))return {ok:false,error:"照片資料格式不正確或過大。"};
    const existing=record.photos.find(function(p){return p.id===request.photoId;});
    if(existing)return {ok:true,record:record,revision:liveStageHash(row)};
    if(record.photos.length>=30)return {ok:false,error:"每場最多 30 張照片。"};
    try {
      const folderId=livePhotoFolder();
      const marker="maxupport-live-photo:"+show.id+":"+request.photoId;
      const found=liveDriveRequest("files?q="+encodeURIComponent("'"+folderId+"' in parents and trashed = false and appProperties has { key='photoId' and value='"+request.photoId+"' }")+"&fields=files(id,name,size)","get").files || [];
      let file=found[0];
      if(!file)file=liveDriveRequest("files?fields=id,name","post",{name:record.prefix+"_照片"+String(record.photos.length+1).padStart(2,"0")+".jpg",mimeType:"image/jpeg",parents:[folderId],description:marker,appProperties:{photoId:request.photoId,showId:show.id}});
      if(!Number(file.size))liveDriveRequest("files/"+file.id+"?uploadType=media&fields=id,name,size","patch",Utilities.base64Decode(request.base64),true);
      record.photos.push({id:request.photoId,fileId:file.id,name:file.name,url:"https://drive.google.com/file/d/"+file.id+"/view"});
      record.folderUrl="https://drive.google.com/drive/folders/"+folderId;
      return writeRecord();
    } catch(error){return {ok:false,error:"照片尚未確認歸檔。請保留檔案後重試；若持續失敗，請確認 Google Drive 照片歸檔權限已完成授權。",code:"PHOTO_ARCHIVE_FAILED"};}
  }
  return {ok:false,error:"不支援的結案操作。"};
}
// Only drive.file is required. Never reads arbitrary Drive files or changes sharing.
function liveDriveRequest(path, method, data, media) {
  const url=(media?"https://www.googleapis.com/upload/drive/v3/":"https://www.googleapis.com/drive/v3/")+path;
  const options={method:method,headers:{Authorization:"Bearer "+ScriptApp.getOAuthToken()},muteHttpExceptions:true};
  if(data!==undefined){options.contentType=media?"image/jpeg":"application/json";options.payload=media?data:JSON.stringify(data);}
  const response=UrlFetchApp.fetch(url,options);
  if(response.getResponseCode()<200 || response.getResponseCode()>=300) {
    let reason="UNKNOWN";
    try {const error=JSON.parse(response.getContentText()).error;reason=String((error.errors && error.errors[0] && error.errors[0].reason) || error.status || "UNKNOWN").replace(/[^A-Za-z0-9_]/g,"").slice(0,80);} catch(ignored) {}
    throw new Error("Drive request failed ("+response.getResponseCode()+", "+reason+")");
  }
  return JSON.parse(response.getContentText());
}
function livePhotoFolder() {
  const props=PropertiesService.getScriptProperties();
  const id=props.getProperty("LIVE_PHOTOS_FOLDER_ID");
  if(id){liveDriveRequest("files/"+id+"?fields=id","get");return id;}
  const files=liveDriveRequest("files?q="+encodeURIComponent("trashed = false and mimeType = 'application/vnd.google-apps.folder' and appProperties has { key='maxupportLivePhotos' and value='v1' }")+"&fields=files(id)","get").files || [];
  const folder=files[0] || liveDriveRequest("files?fields=id","post",{name:"Maxupport LIVE｜活動照片",mimeType:"application/vnd.google-apps.folder",appProperties:{maxupportLivePhotos:"v1"}});
  props.setProperty("LIVE_PHOTOS_FOLDER_ID",folder.id);return folder.id;
}
function liveAuthorizePhotoArchive() { return livePhotoFolder(); }

function liveCycleBlocker(shows, book, ownId) {
  const current=shows.find(function(s){return s.id!==ownId && s.status==="current";});
  if(current)return {show:current,message:"第 "+current.sequence+" 場仍在演出中，請先結束演出並完成結案。"};
  const last=shows.filter(function(s){return s.status==="performed";}).sort(function(a,b){return b.sequence-a.sequence;})[0];
  const closed=liveRows(book,"LIVE 演出結案紀錄",13).some(function(r){return last && r[0]===last.id && r[9]==="已結案";});
  if(last && !closed)return {show:last,message:"第 "+last.sequence+" 場尚未完成結案；人數、收入、心得與照片都可留白，按「完成結案」後即可安排下一場。"};
  return null;
}

function liveQueuePublishedShow(book,show) {
  if(!liveNotificationsEnabled())return;
          const subscribers = liveRows(book, "LIVE 演出訂閱", 7).filter(liveSubscriberActive);
          subscribers.forEach(function (r) { liveQueueNotice(book, "announcement", r[0], show.id); });
          liveRows(book, "互動原始紀錄", 15).forEach(function (r) {
            if (
              r[2] === "點歌" &&
              !subscribers.some(function (subscriber) { return String(subscriber[1]).toLowerCase() === String(r[5]).trim().toLowerCase(); }) &&
              (show.mode==="modules" ? (show.requestIds||[]).includes(r[0]) && show.items.some(i=>i.slot==="點歌") :
              show.items.some(function (item) {
                return (
                  liveSongKey(item.song.title, item.song.artist) ===
                  liveSongKey(r[7], r[8])
                );
              }))
            )
              liveQueueNotice(book, "audience", r[0], show.id);
          });
}


// Only the owner can enqueue a link, after checking the locked stage record.
// Keep contact data in the original intake row; no files or permissions change.
function liveReplayData(book,id,showId) {
  const raw=liveRows(book,"互動原始紀錄",15).find(r=>r[0]===id);
  const progress=liveRows(book,"LIVE 點歌進度",5).find(r=>r[0]===id);
  const record=liveRows(book,"LIVE 演出資料",3).find(r=>r[0]===showId);
  const stage=liveRows(book,"LIVE 演出工作台",3).find(r=>r[0]===showId);
  if(!raw||!progress||!record||!stage||raw[2]!=="點歌"||raw[10]!=="live-reply-v1"||
     !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(raw[5])||
     progress[2]!==true||!progress[3]||liveSafeLyrics(progress[3])!==progress[3])return null;
  const show=JSON.parse(record[1]);
  if(show.status!=="performed"||!(show.requestIds||[]).includes(id)||
     !show.items.some(i=>i.slot==="點歌"&&i.song.id===progress[1])||
     !JSON.parse(stage[1]).doneIds.includes(progress[1]))return null;
  return {address:raw[5],url:progress[3],sequence:show.sequence};
}
function liveReplay(request,book) {
  if(!liveNotificationsEnabled())return {ok:false,error:"寄信服務尚未啟用。"};
  const item=liveReplayData(book,request.id,request.showId);
  if(!item||item.url!==request.url||item.address!==request.address)return {ok:false,error:"請核對已儲存的影片、收件人和實唱紀錄。"};
  const list=liveRows(book,"LIVE 點歌進度",5);
  const i=list.findIndex(r=>r[0]===request.id);
  if(list[i][4])return {ok:false,error:"已有寄送紀錄，請重新載入。"};
  liveQueueNotice(book,"replay",request.id,request.showId);
  const q=liveRows(book,"LIVE 通知佇列",9);
  const index=q.findIndex(r=>r[1]==="replay"&&r[2]===request.id&&r[3]===request.showId);
  if(index<0||q[index][4]!=="待寄送")return {ok:false,error:"請核對寄送紀錄。"};
  book.getSheetByName("LIVE 通知佇列").getRange(index+2,9).setValue(liveStageHash([item.url,item.address]));
  book.getSheetByName("LIVE 點歌進度").getRange(i+2,5).setValue("待寄送");
  return {ok:true};
}
