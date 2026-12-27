/* Auto sync for Boser Gym. Keeps this device's data in step with your other devices through
   a small private service. Nothing syncs until you turn it on in the Sync tab. The sync key is
   stored only on your devices; the server keeps a hash of it. */
var SYNC_URL = 'https://gym-sync-production-2c3b135d.up.railway.app/v1/vault';
var SYNC_KEYS = ['bgym_history', 'bgym_draft', 'bgym_trips', 'bgym_custom', 'bgym_macros', 'bgym_body', 'bgym_schedule'];
var syncBusy = false, syncTimer = null, syncAgain = false, syncApplying = false, syncMsg = '';
var rawSet = Storage.prototype.setItem, rawRemove = Storage.prototype.removeItem;

function syncState() {
  try { var s = JSON.parse(localStorage.getItem('bgym_sync') || '{}'); return s && typeof s === 'object' ? s : {}; } catch (e) { return {}; }
}
function syncSave(s) { try { rawSet.call(localStorage, 'bgym_sync', JSON.stringify(s)); } catch (e) {} }
function entryId(e) { return String(e && e.timestamp ? e.timestamp : (e && e.date) + '|' + (e && e.day)); }
function parseHist(text) {
  try { var h = JSON.parse(text || '[]'); return Array.isArray(h) ? h.filter(function(e) { return e && typeof e === 'object'; }) : []; } catch (e) { return []; }
}

/* Every local save of synced data is stamped with the time, so the newest change wins */
function syncTouched(key, oldText) {
  if (syncApplying || SYNC_KEYS.indexOf(key) < 0) return;
  var s = syncState();
  s.meta = s.meta || {}; s.meta[key] = Date.now();
  if (key === 'bgym_history') {
    /* remember deleted workouts so they stay deleted on the other device */
    var now = {}; parseHist(localStorage.getItem(key)).forEach(function(e) { now[entryId(e)] = 1; });
    s.tomb = s.tomb || {};
    parseHist(oldText).forEach(function(e) { var id = entryId(e); if (!now[id]) s.tomb[id] = Date.now(); });
  }
  syncSave(s);
  if (s.key) syncSoon(2500);
}
/* a save that changes nothing (the draft autosave rewrites the same content) is not a change */
function syncSame(k, a, b) {
  if (a === b) return true;
  if (k !== 'bgym_draft' || a === null || b === null) return false;
  try { var x = JSON.parse(a), y = JSON.parse(b); delete x.savedAt; delete y.savedAt; return JSON.stringify(x) === JSON.stringify(y); } catch (e) { return false; }
}
Storage.prototype.setItem = function(k, v) {
  var mine = this === localStorage && SYNC_KEYS.indexOf(k) >= 0, old = mine ? this.getItem(k) : null;
  rawSet.call(this, k, v);
  if (mine && !syncSame(k, old, String(v))) syncTouched(k, old);
};
Storage.prototype.removeItem = function(k) {
  var mine = this === localStorage && SYNC_KEYS.indexOf(k) >= 0, old = mine ? this.getItem(k) : null;
  rawRemove.call(this, k);
  if (mine && old !== null) syncTouched(k, old);
};

function syncLocal(unstamped) {
  var s = syncState(), meta = s.meta || {}, items = {};
  SYNC_KEYS.forEach(function(k) {
    var v = localStorage.getItem(k);
    if (v === null && !meta[k]) return;
    items[k] = { t: meta[k] || unstamped, val: v };
  });
  return { v: 1, items: items, tomb: s.tomb || {} };
}

/* Newest change wins per item. Workout history is combined entry by entry instead. */
function syncMerge(local, remote) {
  var out = { v: 1, items: {}, tomb: {} }, apply = {}, push = false;
  var L = local.items || {}, R = (remote && remote.items) || {};
  var lt = local.tomb || {}, rt = (remote && remote.tomb) || {};
  Object.keys(lt).concat(Object.keys(rt)).forEach(function(id) { out.tomb[id] = Math.max(lt[id] || 0, rt[id] || 0); });
  if (Object.keys(out.tomb).length !== Object.keys(rt).length) push = true;
  SYNC_KEYS.forEach(function(k) {
    var a = L[k], b = R[k];
    if (!a && !b) return;
    if (k === 'bgym_history') {
      var la = parseHist(a && a.val), rb = parseHist(b && b.val), map = {}, localNewer = (a ? a.t : 0) >= (b ? b.t : 0);
      (localNewer ? rb : la).forEach(function(e) { map[entryId(e)] = e; });
      (localNewer ? la : rb).forEach(function(e) { map[entryId(e)] = e; });
      var list = Object.keys(map).filter(function(id) { return !out.tomb[id]; }).map(function(id) { return map[id]; });
      list.sort(function(x, y) { return (x.timestamp || 0) - (y.timestamp || 0); });
      var text = JSON.stringify(list), t = Math.max(a ? a.t : 0, b ? b.t : 0);
      out.items[k] = { t: t, val: text };
      if (text !== JSON.stringify(la)) apply[k] = out.items[k];
      if (text !== JSON.stringify(rb) || !b) push = true;
      return;
    }
    if (a && (!b || a.t > b.t)) { out.items[k] = a; push = true; }
    else { out.items[k] = b; if (!a || a.val !== b.val) apply[k] = b; }
  });
  return { data: out, apply: apply, push: push };
}

function syncApply(apply, tomb) {
  var s = syncState(), changed = false;
  s.meta = s.meta || {}; s.tomb = tomb;
  syncApplying = true;
  try {
    Object.keys(apply).forEach(function(k) {
      /* a workout being logged on this device is never replaced from elsewhere */
      if (k === 'bgym_draft' && typeof currentWorkoutKey !== 'undefined' && currentWorkoutKey) { s.meta[k] = Date.now(); return; }
      if (apply[k].val === null) rawRemove.call(localStorage, k); else rawSet.call(localStorage, k, apply[k].val);
      s.meta[k] = apply[k].t; changed = true;
    });
  } finally { syncApplying = false; }
  syncSave(s);
  return changed;
}

function syncCall(method, key, body) {
  return fetch(SYNC_URL + (method === 'GET' ? '?t=' + Date.now() : ''), {
    method: method, cache: 'no-store',
    headers: body ? { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' } : { Authorization: 'Bearer ' + key },
    body: body ? JSON.stringify(body) : undefined
  }).then(function(r) { return r.json().catch(function() { return {}; }).then(function(j) { return { status: r.status, body: j }; }); });
}

function syncSoon(ms) { clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, ms); }

function syncNow() {
  var s = syncState();
  if (!s.key) return Promise.resolve(false);
  if (syncBusy) { syncAgain = true; return Promise.resolve(false); }
  syncBusy = true; syncAgain = false;
  var changed = false;
  function round(remote, version, tries) {
    var m = syncMerge(syncLocal(1), remote);
    if (syncApply(m.apply, m.data.tomb)) changed = true;
    if (!m.push) return Promise.resolve(version);
    return syncCall('PUT', s.key, { baseVersion: version, data: m.data }).then(function(r) {
      if (r.status === 200) return r.body.version;
      if (r.status === 409 && tries > 0) return round(r.body.data, r.body.version, tries - 1);
      throw new Error('save ' + r.status);
    });
  }
  return syncCall('GET', s.key).then(function(r) {
    if (r.status === 404 || r.status === 401) throw new Error('key');
    if (r.status !== 200) throw new Error('get ' + r.status);
    return round(r.body.data, r.body.version, 3);
  }).then(function(version) {
    var n = syncState(); n.version = version; n.last = Date.now(); delete n.err; syncSave(n);
    return true;
  }).catch(function(e) {
    var n = syncState(); n.err = e.message === 'key' ? 'key' : (navigator.onLine === false ? 'offline' : 'server'); syncSave(n);
    return false;
  }).then(function(ok) {
    syncBusy = false;
    if (changed && typeof renderHome === 'function' && !currentWorkoutKey) renderHome(); else syncPaint();
    if (syncAgain) syncSoon(500);
    return ok;
  });
}

/* ---- Sync tab card ---- */
function syncStatusText() {
  var s = syncState();
  if (!s.key) return 'Off on this device.';
  if (s.err === 'key') return 'This sync key was not accepted. Turn sync off and enter the key again.';
  var when = s.last ? new Date(s.last).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'not yet';
  if (s.err === 'offline') return 'On. Offline right now; last synced ' + when + '.';
  if (s.err) return 'On. Could not reach the sync service; last synced ' + when + '. It will retry.';
  return 'On. Last synced ' + when + '.';
}
function syncPaint() {
  var el = document.getElementById('autosync-status');
  if (el) el.textContent = syncStatusText();
}
function syncCard() {
  var s = syncState();
  var h = '<div class="sync-section autosync"><div class="sync-title">Auto Sync</div>';
  h += '<div class="sync-desc">Keeps workouts, goals, meal times, trips and workout edits the same on every device you add.</div>';
  h += '<div class="autosync-status" id="autosync-status" role="status">' + syncStatusText() + '</div>';
  if (syncMsg) h += '<div class="autosync-msg">' + syncMsg + '</div>';
  if (s.key) {
    h += '<div class="sync-btns"><button class="sync-btn export" onclick="syncNowClick()">Sync now</button><button class="sync-btn" onclick="syncShowKey()">Show sync key</button></div>';
    h += '<div class="autosync-key hidden" id="autosync-key"><div class="sync-hint">Enter this key on your other device. Anyone with it can read and change your gym data, so treat it like a password.</div><textarea class="sync-textarea" id="autosync-keytext" aria-label="Your sync key" readonly rows="2"></textarea><button class="sync-btn" onclick="syncCopyKey()">Copy key</button></div>';
    h += '<button class="sync-btn autosync-off" onclick="syncOff()">Turn off on this device</button>';
  } else {
    h += '<button class="sync-btn export autosync-wide" onclick="syncStart()">Turn on (first device)</button>';
    h += '<label class="autosync-label" for="autosync-enter">Already on another device? Paste its sync key:</label>';
    h += '<input class="warmup-input" id="autosync-enter" aria-label="Sync key from your other device" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Sync key">';
    h += '<button class="sync-btn autosync-wide" onclick="syncJoin()">Connect this device</button>';
  }
  return h + '</div>';
}
function syncSay(msg) { syncMsg = msg; if (typeof renderHome === 'function') renderHome(); }
function syncNewKey() {
  var b = new Uint8Array(32); crypto.getRandomValues(b);
  return btoa(String.fromCharCode.apply(null, b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function syncBegin(key, firstDevice) {
  var s = syncState(), now = Date.now();
  s.key = key; s.version = 0; s.meta = s.meta || {};
  /* on the first device everything here is current; on a joining device the synced copy wins ties */
  SYNC_KEYS.forEach(function(k) {
    if (!firstDevice) delete s.meta[k];
    else if (localStorage.getItem(k) !== null && !s.meta[k]) s.meta[k] = now;
  });
  delete s.err; syncSave(s);
  return syncNow();
}
function syncStart() {
  var key = syncNewKey();
  syncSay('Setting up\u2026');
  syncCall('POST', key).then(function(r) {
    if (r.status === 201) return syncBegin(key, true).then(function() { syncSay('Sync is on. Tap \u201cShow sync key\u201d to add your other device.'); });
    if (r.status === 403) return syncSay('Sync is already set up on another device. Paste that device\u2019s sync key below.');
    syncSay('Could not set up sync (error ' + r.status + '). Try again in a minute.');
  }).catch(function() { syncSay('Could not reach the sync service. Check your connection and try again.'); });
}
function syncJoin() {
  var key = (document.getElementById('autosync-enter').value || '').trim();
  if (!/^[A-Za-z0-9_-]{40,100}$/.test(key)) return syncSay('That doesn\u2019t look like a sync key. Copy it from \u201cShow sync key\u201d on your other device.');
  syncSay('Connecting\u2026');
  syncCall('GET', key).then(function(r) {
    if (r.status === 200) return syncBegin(key, false).then(function() { syncSay('Connected. This device now matches your other one.'); });
    if (r.status === 404 || r.status === 401) return syncSay('That key wasn\u2019t recognized. Check it and try again.');
    syncSay('Could not connect (error ' + r.status + '). Try again in a minute.');
  }).catch(function() { syncSay('Could not reach the sync service. Check your connection and try again.'); });
}
function syncNowClick() { syncMsg = ''; syncNow().then(function(ok) { syncSay(ok ? 'Synced.' : ''); }); }
function syncShowKey() {
  var box = document.getElementById('autosync-key');
  box.classList.toggle('hidden');
  document.getElementById('autosync-keytext').value = syncState().key || '';
}
function syncCopyKey() {
  var t = document.getElementById('autosync-keytext'); t.select();
  try { navigator.clipboard.writeText(t.value); } catch (e) { try { document.execCommand('copy'); } catch (x) {} }
}
function syncOff() {
  if (!confirm('Turn off sync on this device? Your data stays here, and your other devices keep syncing.')) return;
  var s = syncState(); delete s.key; delete s.version; delete s.err; delete s.last; syncSave(s);
  syncSay('Sync is off on this device.');
}

window.addEventListener('load', function() { if (syncState().key) syncSoon(800); });
window.addEventListener('online', function() { if (syncState().key) syncSoon(500); });
document.addEventListener('visibilitychange', function() { if (document.visibilityState === 'visible' && syncState().key) syncSoon(300); });
setInterval(function() { if (document.visibilityState === 'visible' && syncState().key) syncNow(); }, 90000);
