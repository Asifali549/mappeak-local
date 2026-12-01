/*
  Fix Daam Ledger - Sync script (Google Apps Script). Paste this whole file into a NEW Apps Script project.
  It keeps the ledger in a Google Drive folder "Fix Daam Ledger":
    current.txt            the latest copy (sealed with your Sync password, unreadable without it)
    copy-YYYY-MM-DD.txt    one copy per day; after 60 days only the last copy of each month is kept (forever)
  The app can read and write current.txt and read the daily copies. It can never delete a daily copy.
*/
var FOLDER = "Fix Daam Ledger";
var KEEP_DAYS = 60;

function folder_(){
  var it = DriveApp.getFoldersByName(FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER);
}
function find_(f, name){ var it = f.getFilesByName(name); return it.hasNext() ? it.next() : null; }
function write_(f, name, text){
  var x = find_(f, name);
  if(x) x.setContent(text); else f.createFile(name, text, MimeType.PLAIN_TEXT);
}
function out_(text){ return ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.TEXT); }
function today_(){ return Utilities.formatDate(new Date(), "Asia/Karachi", "yyyy-MM-dd"); }

function doGet(e){
  var p = (e && e.parameter) || {}, f = folder_();
  if(p.list){
    var names = [], it = f.getFiles();
    while(it.hasNext()){ var m = /^copy-(\d{4}-\d\d-\d\d)\.txt$/.exec(it.next().getName()); if(m) names.push(m[1]); }
    names.sort().reverse();
    return out_(JSON.stringify(names));
  }
  if(p.copy){
    if(!/^\d{4}-\d\d-\d\d$/.test(p.copy)) return out_("");
    var c = find_(f, "copy-" + p.copy + ".txt");
    return out_(c ? c.getBlob().getDataAsString() : "");
  }
  var cur = find_(f, "current.txt");
  return out_(cur ? cur.getBlob().getDataAsString() : "");
}

function doPost(e){
  var body = (e && e.postData && e.postData.contents) || "";
  if(body.indexOf("fd1:") !== 0 || body.length > 45000000) return out_("refused");
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try{
    var f = folder_();
    write_(f, "current.txt", body);
    write_(f, "copy-" + today_() + ".txt", body);
    prune_(f);
  } finally { lock.releaseLock(); }
  return out_("ok");
}

/* Old daily copies: keep every copy of the last 60 days; older than that, keep only the newest copy of each month. */
function pruneList_(dates, today){
  var cut = new Date(today + "T00:00:00Z"); cut.setUTCDate(cut.getUTCDate() - KEEP_DAYS);
  var cutS = cut.toISOString().slice(0, 10), newest = {}, drop = [];
  dates.forEach(function(d){ var m = d.slice(0, 7); if(!newest[m] || d > newest[m]) newest[m] = d; });
  dates.forEach(function(d){ if(d < cutS && newest[d.slice(0, 7)] !== d) drop.push(d); });
  return drop;
}
function prune_(f){
  var files = {}, it = f.getFiles();
  while(it.hasNext()){ var x = it.next(), m = /^copy-(\d{4}-\d\d-\d\d)\.txt$/.exec(x.getName()); if(m) files[m[1]] = x; }
  pruneList_(Object.keys(files), today_()).forEach(function(d){ files[d].setTrashed(true); });
}
