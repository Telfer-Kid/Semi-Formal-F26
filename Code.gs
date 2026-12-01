/**
 * BLACKOUT — Google Sheet backend (Google Apps Script)
 *
 * Paste this whole file into Extensions → Apps Script in your Google Sheet.
 * Then run "setup" once, set the admin password, and deploy as a Web app.
 * Full steps are in README.md.
 */

// ===== SETTINGS =====
var TICKET_PRICE = 11;            // keep in sync with price in config.js
var MAX_TICKETS_PER_RSVP = 2;     // you + one date
var SESSION_HOURS = 12;           // how long an admin login lasts

var RSVP_SHEET = 'RSVPs';
var COSTS_SHEET = 'Costs';
var HEADERS = ['ID', 'Reserved at', 'Name', 'Email', 'Date name', 'Tickets', 'Amount owed', 'Status', 'Last updated'];
var STATUSES = ['unpaid', 'paid', 'removed'];

// ===== ONE-TIME SETUP (run from the Apps Script editor) =====
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var rsvp = ss.getSheetByName(RSVP_SHEET) || ss.insertSheet(RSVP_SHEET);
  if (rsvp.getLastRow() === 0) {
    rsvp.appendRow(HEADERS);
    rsvp.setFrozenRows(1);
    rsvp.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  var costs = ss.getSheetByName(COSTS_SHEET) || ss.insertSheet(COSTS_SHEET);
  if (costs.getLastRow() === 0) {
    costs.appendRow(['Item', 'Amount']);
    costs.appendRow(['Venue', 0]);
    costs.appendRow(['DJ', 0]);
    costs.appendRow(['Decorations', 0]);
    costs.setFrozenRows(1);
    costs.getRange(1, 1, 1, 2).setFontWeight('bold');
  }
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('TOKEN_SECRET')) {
    props.setProperty('TOKEN_SECRET', Utilities.getUuid() + Utilities.getUuid());
  }
  if (!props.getProperty('ADMIN_PASSWORD')) {
    Logger.log('Now set your admin password: Project Settings → Script properties → add ADMIN_PASSWORD.');
  }
  Logger.log('Setup done.');
}

// ===== WEB APP ENTRY POINTS =====
function doGet() {
  return json({ ok: true, message: 'BLACKOUT API is running.' });
}

function doPost(e) {
  var req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json({ ok: false, error: 'Bad request.' });
  }
  try {
    switch (req.action) {
      case 'rsvp':      return json(handleRsvp(req));
      case 'login':     return json(handleLogin(req));
      case 'list':      requireAdmin(req); return json(handleList());
      case 'setStatus': requireAdmin(req); return json(handleSetStatus(req));
      default:          return json({ ok: false, error: 'Unknown action.' });
    }
  } catch (err) {
    if (err && err.code === 'AUTH') return json({ ok: false, code: 'AUTH', error: 'Please log in again.' });
    if (err && err.userMessage) return json({ ok: false, error: err.userMessage });
    console.error(err);
    return json({ ok: false, error: 'Something went wrong. Please try again.' });
  }
}

// ===== PUBLIC: RESERVE A TICKET =====
function handleRsvp(req) {
  var name = clean(req.name, 80);
  var email = clean(req.email, 120).toLowerCase();
  var dateName = clean(req.dateName, 80);

  if (name.length < 2) throw userError('Please enter your full name.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw userError('Please enter a valid email address.');

  var tickets = dateName ? 2 : 1;
  if (tickets > MAX_TICKETS_PER_RSVP) tickets = MAX_TICKETS_PER_RSVP;
  var amount = tickets * TICKET_PRICE;
  var now = new Date();

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = getSheet(RSVP_SHEET);
    var data = sheet.getDataRange().getValues();
    // Same email again → update that reservation instead of adding a duplicate.
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][3]).toLowerCase() === email) {
        var status = String(data[i][7] || 'unpaid');
        if (status === 'removed') status = 'unpaid';
        // Already paid for 1 ticket and now adding a date → owes more, so back to unpaid.
        if (status === 'paid' && tickets > Number(data[i][5] || 1)) status = 'unpaid';
        sheet.getRange(i + 1, 3, 1, 7).setValues([[safe(name), safe(email), safe(dateName), tickets, amount, status, now]]);
        return { ok: true, id: data[i][0], name: name, tickets: tickets, amount: amount, status: status, updated: true };
      }
    }
    var id = 'R' + Utilities.getUuid().slice(0, 8).toUpperCase();
    sheet.appendRow([id, now, safe(name), safe(email), safe(dateName), tickets, amount, 'unpaid', now]);
    return { ok: true, id: id, name: name, tickets: tickets, amount: amount, status: 'unpaid', updated: false };
  } finally {
    lock.releaseLock();
  }
}

// ===== ADMIN =====
function handleLogin(req) {
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('login_fails') || 0);
  if (fails >= 8) throw userError('Too many attempts. Wait 10 minutes and try again.');

  var expected = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD');
  if (!expected) throw userError('Admin password not set yet (see README).');
  if (String(req.password || '') !== expected) {
    cache.put('login_fails', String(fails + 1), 600);
    Utilities.sleep(800);
    throw userError('Wrong password.');
  }
  cache.remove('login_fails');
  return { ok: true, token: makeToken() };
}

function handleList() {
  var data = getSheet(RSVP_SHEET).getDataRange().getValues();
  var rows = [];
  for (var i = 1; i < data.length; i++) {
    var r = data[i];
    if (!r[0]) continue;
    rows.push({
      id: String(r[0]),
      reservedAt: r[1] instanceof Date ? r[1].toISOString() : String(r[1]),
      name: String(r[2]),
      email: String(r[3]),
      dateName: String(r[4] || ''),
      tickets: Number(r[5]) || 1,
      status: STATUSES.indexOf(String(r[7])) >= 0 ? String(r[7]) : 'unpaid'
    });
  }
  var costData = getSheet(COSTS_SHEET).getDataRange().getValues();
  var costs = [];
  for (var j = 1; j < costData.length; j++) {
    if (!costData[j][0]) continue;
    costs.push({ item: String(costData[j][0]), amount: Number(costData[j][1]) || 0 });
  }
  return { ok: true, rows: rows, costs: costs, price: TICKET_PRICE };
}

function handleSetStatus(req) {
  var status = String(req.status || '');
  if (STATUSES.indexOf(status) < 0) throw userError('Invalid status.');
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = getSheet(RSVP_SHEET);
    var ids = sheet.getRange(1, 1, sheet.getLastRow(), 1).getValues();
    for (var i = 1; i < ids.length; i++) {
      if (String(ids[i][0]) === String(req.id)) {
        sheet.getRange(i + 1, 8, 1, 2).setValues([[status, new Date()]]);
        return { ok: true, id: req.id, status: status };
      }
    }
    throw userError('That reservation no longer exists. Refresh the page.');
  } finally {
    lock.releaseLock();
  }
}

// ===== SESSION TOKENS (signed, expire after SESSION_HOURS) =====
function makeToken() {
  var exp = Date.now() + SESSION_HOURS * 3600 * 1000;
  return exp + '.' + sign(String(exp));
}
function requireAdmin(req) {
  var parts = String(req.token || '').split('.');
  var ok = parts.length === 2 && Number(parts[0]) > Date.now() && sign(parts[0]) === parts[1];
  if (!ok) { var e = new Error('auth'); e.code = 'AUTH'; throw e; }
}
function sign(text) {
  var secret = PropertiesService.getScriptProperties().getProperty('TOKEN_SECRET');
  if (!secret) throw userError('Run setup() first (see README).');
  var bytes = Utilities.computeHmacSha256Signature(text, secret);
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '');
}

// ===== HELPERS =====
function getSheet(name) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sheet) throw userError('Sheet "' + name + '" is missing. Run setup() (see README).');
  return sheet;
}
function clean(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
// Stop names like "=HYPERLINK(...)" from running as formulas in the Sheet
function safe(v) {
  v = String(v);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}
function userError(msg) { var e = new Error(msg); e.userMessage = msg; return e; }
function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
