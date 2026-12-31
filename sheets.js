/* Add paper sheets: photos of printed sheets in, checked workouts out.
   Photos are read on this device and dropped. Only what you save goes into History, and it is always added, never replaced. */
var sheetPages = [], sheetFailed = [], sheetBusy = '', sheetMsg = '', sheetAdded = 0, sheetInput = null;
var SHEET_GROUPS = { min: Sheets.MINUTES, 'feel-before': null, 'feel-after': null, 'feel-next': null, effort: Sheets.EFFORT, weeks: null, next: Sheets.NEXT };

function pickSheets() {
  if (sheetBusy) return;
  sheetInput = document.createElement('input');
  sheetInput.type = 'file'; sheetInput.accept = 'image/*'; sheetInput.multiple = true; sheetInput.style.display = 'none';
  sheetInput.onchange = function() { var f = [].slice.call(sheetInput.files || []); if (sheetInput.parentNode) sheetInput.parentNode.removeChild(sheetInput); if (f.length) readSheetFiles(f); };
  document.body.appendChild(sheetInput);
  sheetInput.click();
}
function loadSheetPhoto(file) {
  return new Promise(function(ok, no) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function() { ok({ img: img, w: img.naturalWidth, h: img.naturalHeight, done: function() { URL.revokeObjectURL(url); } }); };
    img.onerror = function() { URL.revokeObjectURL(url); no(new Error('not a photo')); };
    img.src = url;
  });
}
function sheetPixels(p, long) {
  var k = Math.min(1, long / Math.max(p.w, p.h)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(p.w * k)); c.height = Math.max(1, Math.round(p.h * k));
  var x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(p.img, 0, 0, c.width, c.height);
  var im = Sheets.fromRGBA(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
  c.width = c.height = 1;
  return im;
}
/* a flattened piece of the page, for reading your own handwriting beside the field */
function sheetCut(im, map, a, scale) {
  var c = document.createElement('canvas'), w = c.width = Math.round(a.w * scale), h = c.height = Math.round(a.h * scale), x = c.getContext('2d'), d = x.createImageData(w, h);
  for (var j = 0, o = 0; j < h; j++) for (var i = 0; i < w; i++, o += 4) { var p = map(a.x + i / scale, a.y + j / scale), v = Sheets.at(im, p[0], p[1]); d.data[o] = d.data[o+1] = d.data[o+2] = v; d.data[o+3] = 255; }
  x.putImageData(d, 0, 0);
  return c.toDataURL('image/jpeg', 0.75);
}
function readSheetFiles(files) {
  var n = 0; sheetMsg = ''; sheetFailed = [];
  function step() {
    if (n >= files.length) {
      sheetBusy = '';
      sheetPages.sort(function(a, b) { return a.week - b.week || a.type - b.type; });
      renderHome(); return;
    }
    var f = files[n++];
    sheetBusy = 'Reading photo ' + n + ' of ' + files.length + '\u2026'; renderHome();
    return loadSheetPhoto(f).then(function(p) {
      return new Promise(function(r) { setTimeout(r, 20); }).then(function() {
        var im, r, sizes = [1800, 2600, 1200];
        for (var i = 0; i < sizes.length; i++) { im = sheetPixels(p, sizes[i]); r = Sheets.read(im); if (r.ok) break; }
        p.done();
        if (r.ok) sheetPages.push(sheetPage(im, r));
        else sheetFailed.push({ name: f.name, why: r.found >= 4 ? 'The checkered code at the top right didn\u2019t read. Retake it closer and sharper.' : 'I couldn\u2019t find all the corner squares. Retake it flat, in even light, with the whole page in view.' });
      });
    }).catch(function() { sheetFailed.push({ name: f.name, why: 'This file didn\u2019t open as a photo. Use a JPG or PNG.' }); }).then(step);
  }
  return Promise.resolve(step());
}

/* turn a reading into something you can check and change */
function sheetPage(im, r) {
  var t = Sheets.TYPES[r.type], lay = Sheets.layout(r.type), d = new Date(PLAN_START), pg = { week: r.week, type: r.type, on: {}, wt: {}, text: {}, cut: {}, check: {}, notes: '' };
  d.setDate(d.getDate() + (r.week - 1) * 7 + (r.type === 7 ? 5 : r.type - 1)); pg.date = iso(d);
  lay.marks.forEach(function(m) { if (r.on(m.id)) pg.on[m.id] = true; });
  r.unsure.forEach(function(id) { pg.check[id] = true; });
  Object.keys(SHEET_GROUPS).forEach(function(g) {
    var hits = lay.marks.filter(function(m) { return sheetGroup(m.id) === g && pg.on[m.id]; });
    if (hits.length > 1) hits.forEach(function(m) { delete pg.on[m.id]; pg.check[m.id] = true; });
  });
  (t.wt || []).forEach(function(j) {
    var sum = 0; Sheets.WEIGHTS.forEach(function(v) { if (pg.on['wt-' + j + '-' + v]) sum += v; if (pg.check['wt-' + j + '-' + v]) { delete pg.check['wt-' + j + '-' + v]; pg.check['wt-' + j] = true; } });
    pg.wt[j] = sum ? String(sum) : '';
    if (r.areas['wt-' + j]) pg.check['wt-' + j] = true;
  });
  lay.areas.forEach(function(a) { if (r.areas[a.id] || a.id === 'notes') pg.cut[a.id] = sheetCut(im, r.map, a, a.w > 200 ? 1.7 : 2.6); });
  pg.view = sheetCut(im, r.map, { x: 14, y: 14, w: Sheets.W - 28, h: Sheets.H - 28 }, 1.6);
  return pg;
}
function sheetGroup(id) { var m = /^(min|effort|weeks|next)-/.exec(id) || /^(feel-(?:before|after|next))-/.exec(id); return m ? m[1] : null; }
function sheetKey(pg) { return pg.week + '-' + pg.type; }
function sheetTitle(pg) {
  if (pg.type === 7) return '30-day check-in';
  var w = WORKOUTS[sheetDay(pg)]; return w.name + ' \u2014 ' + w.sub;
}
function sheetDay(pg) { var k = Sheets.TYPES[pg.type].k; return pg.type === 7 ? 'CHECK' : k.length === 1 ? 'G' + (phaseOf(pg.week) + 1) + k : k; }

/* ---- changes on the review card ---- */
function sheetTap(id) {
  var pg = sheetPages[0], g = sheetGroup(id), was = pg.on[id];
  if (g) Object.keys(pg.on).concat(Object.keys(pg.check)).forEach(function(k) { if (sheetGroup(k) === g) { delete pg.on[k]; delete pg.check[k]; } });
  delete pg.check[id];
  if (was) delete pg.on[id]; else pg.on[id] = true;
  var y = window.scrollY; renderHome(); window.scrollTo(0, y);
  var b = document.getElementById('ps-' + id); if (b) b.focus({ preventScroll: true });
}
function sheetSet(field, key, v) { var pg = sheetPages[0]; if (key === null) pg[field] = v; else pg[field][key] = v; }
function sheetSkip() { sheetPages.shift(); sheetMsg = 'Skipped. That page was not saved.'; renderHome(); sheetTop(); }
function sheetTop() { var e = document.getElementById('paper-sheets'); if (e && e.scrollIntoView) e.scrollIntoView(); }

/* ---- saving ---- */
function sheetEntry(pg) {
  var t = Sheets.TYPES[pg.type], on = pg.on, bits = [], data = [], missed = [], flagged = [], one = function(g, list) { var r = ''; list.forEach(function(v) { if (on[g + '-' + v]) r = String(v); }); return r; };
  var typed = String(pg.notes || '').trim(), eff = ['0', '1', '2'].filter(function(i) { return on['effort-' + i]; })[0], nx = ['0', '1', '2'].filter(function(i) { return on['next-' + i]; })[0], nums = [0,1,2,3,4,5,6,7,8,9,10];
  var e = { day: sheetDay(pg), plan: PLAN_ID, week: pg.week, date: dateStr(fromIso(pg.date)), duration: '', warmup: '', notes: '', data: data, timestamp: 0, sheet: sheetKey(pg) };
  if (pg.type === 7) {
    var wk = one('weeks', nums); if (wk) bits.push('Weeks finished: ' + wk + '.');
    if (nx !== undefined) bits.push('Next: ' + Sheets.NEXT[nx] + '.');
    for (var i = 0; i < 6; i++) if (String(pg.text['answer-' + i] || '').trim()) bits.push('\n' + (i + 1) + '. ' + pg.text['answer-' + i].trim());
  } else {
    t.moves.forEach(function(n, j) {
      var sets = [0, 1].filter(function(s) { return on['set-' + j + '-' + s]; }).map(function() { return { weight: String(pg.wt[j] || '').trim() }; });
      if (sets.length) data.push({ exercise: n, sets: sets }); else missed.push(n);
      if (on['flag-' + j]) flagged.push(n);
    });
    if (on['flag-glide']) flagged.push('Lower body nerve glide');
    var m = one('min', Sheets.MINUTES); if (m) e.duration = m + (m === '35' ? '+' : '') + ' min';
    e.warmup = [on.warm && 'Warm-up done', on.stretch && 'Stretch done', on.glide && 'Glide done'].filter(Boolean).join(', ');
    var f = [['before', 'before'], ['after', 'after'], ['next', 'next morning']].map(function(x) { var v = one('feel-' + x[0], nums); return v === '' ? '' : x[1] + ' ' + v; }).filter(Boolean);
    if (f.length) bits.push('Felt (0 good, 10 worst): ' + f.join(', ') + '.');
    if (eff !== undefined) bits.push(Sheets.EFFORT[eff] + '.');
    if (flagged.length) bits.push('Bothered me: ' + flagged.join(', ') + '.');
    if (on.swap) bits.push('Used a swap.');
    if (missed.length && data.length) bits.push('Not done: ' + missed.join(', ') + '.');
  }
  e.notes = (typed ? typed + '\n' : '') + bits.join(' ').replace(/ \n/g, '\n');
  e.notes = e.notes.trim();
  return e;
}
function sheetSave() {
  var pg = sheetPages[0], hist = loadHistory();
  if (!/^\d{4}-\d\d-\d\d$/.test(pg.date) || isNaN(fromIso(pg.date))) { sheetMsg = 'Pick the date first.'; renderHome(); return; }
  if (hist.some(function(h) { return h.sheet === sheetKey(pg); }) && !confirm('You already added this page. Save a second copy?')) return;
  var e = sheetEntry(pg), left = Object.keys(pg.check).length;
  if (pg.type !== 7 && !e.data.length && !confirm('No moves are marked as done. Save this page anyway?')) return;
  if (left && !confirm((left === 1 ? 'One highlighted spot hasn\u2019t' : left + ' highlighted spots haven\u2019t') + ' been checked. Save as shown?')) return;
  /* noon on that day, moved on until no other workout, saved or deleted, has the same time */
  var d = fromIso(pg.date); d.setHours(12, pg.type, 0, 0);
  var used = {}, tomb = typeof syncState === 'function' ? syncState().tomb || {} : {};
  hist.forEach(function(h) { used[h.timestamp] = true; });
  e.timestamp = d.getTime(); while (used[e.timestamp] || tomb[e.timestamp]) e.timestamp += 1000;
  var before = hist.length;
  hist.push(e); hist.sort(function(a, b) { return (a.timestamp || 0) - (b.timestamp || 0); }); saveHistory(hist);
  var now = loadHistory();
  if (now.length !== before + 1 || !now.some(function(h) { return h.timestamp === e.timestamp; })) { sheetMsg = 'That didn\u2019t save. This device may be out of storage. Nothing was changed.'; renderHome(); return; }
  sheetPages.shift(); sheetAdded++;
  sheetMsg = 'Saved ' + sheetTitle(pg) + ', ' + e.date + '.' + (sheetPages.length ? '' : ' All done: ' + sheetAdded + ' added to your History.');
  if (!sheetPages.length) sheetAdded = 0;
  renderHome(); sheetTop();
}

/* ---- screen ---- */
function sheetChip(pg, id, label, name) {
  return '<button type="button" id="ps-' + id + '" class="ps-chip' + (pg.on[id] ? ' on' : '') + (pg.check[id] ? ' ask' : '') + '" aria-pressed="' + !!pg.on[id] + '" aria-label="' + esc((name ? name + ', ' : '') + label + (pg.check[id] ? ', please check' : '')) + '" onclick="sheetTap(\'' + id + '\')">' + esc(label) + '</button>';
}
function sheetCard() {
  var h = '<div class="sync-section" id="paper-sheets"><div class="sync-title">Paper Sheets</div>';
  h += '<div class="sync-desc">Take a photo of each filled-in sheet, one page to a photo, with all six black squares in view. Photos stay on this device and aren\u2019t kept.</div>';
  if (sheetBusy) return h + '<div class="sync-status" role="status">' + sheetBusy + '</div></div>';
  if (sheetMsg) h += '<div class="sync-status success" role="status">' + esc(sheetMsg) + '</div>';
  if (sheetFailed.length) {
    h += '<div class="ps-fail" role="alert"><strong>' + sheetFailed.length + (sheetFailed.length === 1 ? ' photo' : ' photos') + ' didn\u2019t read</strong>';
    sheetFailed.forEach(function(f) { h += '<p>' + esc(f.name) + ': ' + f.why + '</p>'; });
    h += '</div>';
  }
  if (!sheetPages.length) return h + '<div class="sync-btns"><button class="sync-btn export" onclick="pickSheets()">Add paper sheets</button></div></div>';
  return h + sheetReview(sheetPages[0]) + '</div>';
}
function sheetReview(pg) {
  var t = Sheets.TYPES[pg.type], left = sheetPages.length, dup = loadHistory().some(function(e) { return e.sheet === sheetKey(pg); });
  function cut(id, alt) { return pg.cut[id] ? '<img class="ps-cut" src="' + pg.cut[id] + '" alt="' + alt + '">' : ''; }
  function group(label, chips, ask) { return '<div class="ps-row"><span class="ps-label">' + label + '</span><div class="ps-chips">' + chips + '</div></div>'; }
  var h = '<div class="ps-card"><div class="ps-count">' + (left > 1 ? left + ' pages to check' : 'Last page to check') + '</div>';
  h += '<div class="ps-title">Week ' + pg.week + ' \u2022 ' + esc(sheetTitle(pg)) + '</div>';
  if (dup) h += '<div class="ps-fail">You already added this page. Skip it, or save it as a second copy.</div>';
  if (Object.keys(pg.check).length) h += '<div class="ps-ask">Check the highlighted spots. Tap a box to change it.</div>';
  h += '<details class="ps-view"><summary>See the page</summary><img src="' + pg.view + '" alt="Your photo of this page, straightened"></details>';
  h += '<div class="ps-row"><label class="ps-label" for="ps-date">Date</label><input id="ps-date" type="date" value="' + esc(pg.date) + '" onchange="sheetSet(\'date\',null,this.value)">' + cut('date', 'The date you wrote') + '</div>';
  if (pg.type === 7) {
    h += group('Weeks finished', [0,1,2,3,4,5].map(function(n) { return sheetChip(pg, 'weeks-' + n, String(n), 'Weeks finished'); }).join(''));
    for (var i = 0; i < 6; i++) h += '<div class="ps-row"><label class="ps-label" for="ps-a' + i + '">Question ' + (i + 1) + '</label>' + cut('answer-' + i, 'Your answer to question ' + (i + 1)) + '<textarea id="ps-a' + i + '" placeholder="Type your answer" oninput="sheetSet(\'text\',\'answer-' + i + '\',this.value)">' + esc(pg.text['answer-' + i] || '') + '</textarea></div>';
    h += group('What\u2019s next', Sheets.NEXT.map(function(n, i) { return sheetChip(pg, 'next-' + i, n, 'Next'); }).join(''));
  } else {
    h += group('Minutes', Sheets.MINUTES.map(function(m) { return sheetChip(pg, 'min-' + m, m + (m === 35 ? '+' : ''), 'Minutes'); }).join(''));
    [['before', 'Before'], ['after', 'After'], ['next', 'Next morning']].forEach(function(f) {
      var c = ''; for (var n = 0; n <= 10; n++) c += sheetChip(pg, 'feel-' + f[0] + '-' + n, String(n), f[1]);
      h += group(f[1] + ' <small>0 good, 10 worst</small>', c);
    });
    var lift = t.k.length === 1;
    if (lift) h += group('Warm-up and stretch', sheetChip(pg, 'warm', 'Warm-up') + sheetChip(pg, 'stretch', 'Stretch') + sheetChip(pg, 'glide', 'Glide') + sheetChip(pg, 'flag-glide', 'Glide bothered me'));
    t.moves.forEach(function(n, j) {
      h += '<div class="ps-row ps-move"><span class="ps-label">' + esc(n) + '</span><div class="ps-chips">' + (lift ? sheetChip(pg, 'set-' + j + '-0', 'Set 1', n) + sheetChip(pg, 'set-' + j + '-1', 'Set 2', n) : sheetChip(pg, 'set-' + j + '-0', 'Done', n)) + sheetChip(pg, 'flag-' + j, 'Bothered me', n) + '</div>';
      if ((t.wt || []).indexOf(j) >= 0) h += '<div class="ps-wt"><label for="ps-wt' + j + '">Weight, lb</label><input id="ps-wt' + j + '" class="' + (pg.check['wt-' + j] ? 'ask' : '') + '" inputmode="decimal" autocomplete="off" value="' + esc(pg.wt[j]).replace(/"/g, '&quot;') + '" oninput="sheetSet(\'wt\',' + j + ',this.value);sheetSeen(' + j + ',this)">' + cut('wt-' + j, 'The weight you wrote') + '</div>';
      h += '</div>';
    });
    h += group('Overall', Sheets.EFFORT.map(function(n, i) { return sheetChip(pg, 'effort-' + i, n, 'Overall'); }).join('') + sheetChip(pg, 'swap', 'Used a swap'));
  }
  h += '<div class="ps-row"><label class="ps-label" for="ps-notes">Notes</label>' + cut('notes', 'Your handwritten notes') + '<textarea id="ps-notes" placeholder="Type what you want to keep" oninput="sheetSet(\'notes\',null,this.value)">' + esc(pg.notes) + '</textarea></div>';
  return h + '<div class="sync-btns"><button class="sync-btn" onclick="sheetSkip()">Skip</button><button class="sync-btn export" onclick="sheetSave()">Save</button></div></div>';
}
/* typing a weight settles everything highlighted about it */
function sheetSeen(j, el) { var pg = sheetPages[0]; delete pg.check['wt-' + j]; el.className = ''; }
