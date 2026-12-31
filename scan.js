/* Paper sheets for Boser Gym: where every box sits on a printed sheet, and how a photo of one is read.
   Everything here runs on the device. Photos are never uploaded or saved. */
var Sheets = (function() {
  /* The moves as printed on version 1 of the sheets. Never change these: printed paper can't change. */
  var CALF = ["Right Bent-Knee Calf Stretch", "Left Bent-Knee Calf Stretch"], ANKLE = ["Right Banded Ankle Dorsiflexion", "Right Banded Ankle Eversion", "Right Banded Ankle Inversion"];
  var TYPES = {
    1: { k: "P1", moves: ["Kneeling Hip Flexor Stretch", "Flamingo with Table", "Forward Step-Down", "Sit-to-Stand", "Quad Stretch", "Single-Leg Calf Raise"].concat(CALF, ["Wall-Supported Partial Squat"], ANKLE, ["Legs-Up Breathing", "Banded Bridge", "Banded Clamshell", "Figure 4 Stretch"]) },
    2: { k: "A", moves: ["Sit-to-Stand", "Machine Chest Press", "Glute Bridge", "Band Pull-Apart", "Dead Bug Heel Taps"], wt: [1] },
    3: { k: "P2", moves: ["Pelvic Tilt", "Forward Step-Down", "Sit-to-Stand", "Single-Leg Calf Raise", "Wall-Supported Partial Squat"].concat(CALF, ["Standing Groin Stretch", "Standing Hip Abduction"], ANKLE, ["Banded Bridge", "Standing Bird Dog", "Heel Slides", "Legs-Up Breathing"]) },
    4: { k: "B", moves: ["Low Step-Up", "Lat Pulldown (light)", "Side-Lying Leg Raise", "Seated DB Curl (light)", "Standing Bird Dog"], wt: [1, 3] },
    5: { k: "P3", moves: ["Standing Hip Abduction", "Flamingo with Table", "Forward Step-Up", "Single-Leg Calf Raise", "Sit-to-Stand", "Right Side-Lying Leg Raise", "Left Side-Lying Leg Raise"].concat(CALF, ["Shoulder Blade Squeeze"], ANKLE, ["Banded Bridge", "Glute Bridge Hold", "Kneeling Hip Flexor Stretch", "Legs-Up Breathing"]) },
    6: { k: "C", moves: ["Wall-Supported Partial Squat", "Incline Push-Up", "Standing Hip Extension", "Rope Pushdown (light)", "Heel Slides"], wt: [3] },
    7: { k: "CHECK", moves: [] }
  };
  var W = 612, H = 792, F = 21; /* page in points, corner square size */
  var CORNERS = [[39, 39], [573, 39], [573, 753], [39, 753]], MIDS = [[39, 396], [573, 396]];
  var STRIP = { x: 408, y: 28, c: 8, n: 18 };
  var MINUTES = [15, 20, 25, 30, 35], WEIGHTS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 5, 2.5], EFFORT = ["Too easy", "About right", "Too hard"], FEEL = ["before", "after", "next"];
  var NEXT = ["Ease off", "Stay at this level", "Ask about adding a little"];

  /* ---- page code: 2 bits version, 4 week, 3 workout, 9 check ---- */
  function check9(v) { var c = 0x155; for (var i = 8; i >= 0; i--) { var b = ((v >> i) & 1) ^ ((c >> 8) & 1); c = (c << 1) & 0x1ff; if (b) c ^= 0x119; } return c; }
  function encode(week, type) { var v = (1 << 7) | (week << 3) | type, all = (v << 9) | check9(v), out = []; for (var i = 17; i >= 0; i--) out.push((all >> i) & 1); return out; }
  function decode(bits) {
    var all = 0; bits.forEach(function(b) { all = (all << 1) | b; });
    var v = all >> 9, week = (v >> 3) & 15, type = v & 7;
    if (check9(v) !== (all & 0x1ff) || (v >> 7) !== 1 || week < 1 || week > 12 || !TYPES[type]) return null;
    return { week: week, type: type };
  }

  /* ---- where things sit, in points from the top left ---- */
  function layout(type) {
    var t = TYPES[type], m = [], a = [], rows = [], y, i;
    function mark(id, x, yy, s) { m.push({ id: id, x: x, y: yy, s: s || 11 }); }
    function area(id, x, yy, w, h, skip) { a.push({ id: id, x: x, y: yy, w: w, h: h, skip: skip || 0 }); } /* skip: a printed label at the top */
    if (type === 7) {
      for (i = 0; i <= 5; i++) mark('weeks-' + i, 300 + i * 40, 118, 12);
      for (i = 0; i < 6; i++) area('answer-' + i, 60, 164 + i * 80, 492, 56);
      for (i = 0; i < 3; i++) mark('next-' + i, 60 + [0, 100, 240][i], 654, 14);
      area('notes', 60, 690, 492, 44);
      return { marks: m, areas: a, rows: rows };
    }
    MINUTES.forEach(function(v, j) { mark('min-' + v, 108 + j * 42, 79); });
    area('date', 432, 76, 120, 17);
    FEEL.forEach(function(f, r) { for (var n = 0; n <= 10; n++) mark('feel-' + f + '-' + n, 200 + n * 32, 108 + r * 15); });
    var lift = t.k.length === 1;
    if (lift) { mark('warm', 60, 160, 12); y = 238; } else y = 171;
    t.moves.forEach(function(n, j) {
      var w = (t.wt || []).indexOf(j) >= 0, h = lift ? (w ? 62 : 32) : 25;
      rows.push({ y: y, h: h, w: w });
      if (lift) {
        mark('set-' + j + '-0', 385, y + 9, 13); mark('set-' + j + '-1', 435, y + 9, 13); mark('flag-' + j, 502, y + 9, 13);
        if (w) { WEIGHTS.forEach(function(v, q) { mark('wt-' + j + '-' + v, 122 + q * 30, y + 46); }); area('wt-' + j, 488, y + 38, 60, 20); }
      } else { mark('set-' + j + '-0', 432, y + 6, 13); mark('flag-' + j, 502, y + 6, 13); }
      y += h;
    });
    var end = y;
    if (lift) { mark('stretch', 60, y + 10, 12); mark('glide', 60, y + 76, 13); mark('flag-glide', 502, y + 76, 13); y += 102; }
    EFFORT.forEach(function(v, j) { mark('effort-' + j, 130 + j * 110, y + 9, 12); });
    mark('swap', 432, y + 9, 12);
    area('notes', 60, y + 30, 492, 730 - (y + 30), 13);
    return { marks: m, areas: a, rows: rows, end: end, foot: y };
  }

  /* small printed extras on some sheets, week-type: ink inside one is print, not a note */
  var EXTRA = {'1-5': 'br', '1-6': 'tr', '2-1': 'br', '2-3': 'bl', '2-6': 'br', '3-2': 'tr', '3-4': 'bl', '3-5': 'br', '4-2': 'br', '4-3': 'tr', '4-6': 'bl', '5-1': 'br', '5-3': 'tr', '5-4': 'br', '5-7': 'head', '6-1': 'br', '6-4': 'tr', '6-5': 'br', '7-2': 'br', '7-6': 'br', '8-1': 'tr', '8-3': 'bl', '8-5': 'br', '9-2': 'tr', '9-4': 'br', '9-6': 'bl', '10-1': 'br', '10-3': 'tr', '10-5': 'br', '11-2': 'br', '11-4': 'br', '11-6': 'tr', '12-1': 'bl', '12-4': 'br', '12-6': 'tr'}, EW = 190, EH = 46;
  var COINS = ["1-6", "2-3", "3-5", "4-2", "5-4", "5-7", "6-1", "7-6", "8-3", "9-2", "10-5", "11-4", "12-6"]; /* sheets with a coin flip */
  function extra(week, type) {
    var s = EXTRA[week + '-' + type], n; if (!s) return null;
    if (s === 'head') return { x: 440, y: 64, w: 112, h: 46 };
    n = layout(type).areas.filter(function(a) { return a.id === 'notes'; })[0];
    return { x: s === 'bl' ? n.x + 5 : n.x + n.w - EW - 5, y: s === 'tr' ? n.y + 5 : n.y + n.h - EH - 5, w: EW, h: EH };
  }

  /* ---- geometry ---- */
  function homography(src, dst) { /* 4 point pairs, src -> dst */
    var A = [], i, j, k;
    for (i = 0; i < 4; i++) {
      var x = src[i][0], y = src[i][1], u = dst[i][0], v = dst[i][1];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]); A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
    }
    for (i = 0; i < 8; i++) {
      var p = i; for (j = i + 1; j < 8; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j;
      if (Math.abs(A[p][i]) < 1e-9) return null;
      var tmp = A[i]; A[i] = A[p]; A[p] = tmp;
      for (j = 0; j < 8; j++) if (j !== i) { var f = A[j][i] / A[i][i]; for (k = i; k < 9; k++) A[j][k] -= f * A[i][k]; }
    }
    var h = []; for (i = 0; i < 8; i++) h.push(A[i][8] / A[i][i]);
    return function(x, y) { var d = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / d, (h[3] * x + h[4] * y + h[5]) / d]; };
  }

  /* ---- image: { w, h, g: grey Uint8 } ---- */
  function fromRGBA(d, w, h) { var g = new Uint8Array(w * h); for (var i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (d[j] * 77 + d[j+1] * 150 + d[j+2] * 29) >> 8; return { w: w, h: h, g: g }; }
  function at(im, x, y) {
    var x0 = Math.floor(x), y0 = Math.floor(y);
    if (x0 < 0 || y0 < 0 || x0 >= im.w - 1 || y0 >= im.h - 1) return 255;
    var fx = x - x0, fy = y - y0, i = y0 * im.w + x0, g = im.g;
    return (g[i] * (1 - fx) + g[i+1] * fx) * (1 - fy) + (g[i+im.w] * (1 - fx) + g[i+im.w+1] * fx) * fy;
  }
  function binary(im, win, drop) {
    var w = im.w, h = im.h, S = new Float64Array((w + 1) * (h + 1)), x, y, out = new Uint8Array(w * h), r = win >> 1;
    for (y = 0; y < h; y++) { var row = 0; for (x = 0; x < w; x++) { row += im.g[y*w+x]; S[(y+1)*(w+1)+x+1] = S[y*(w+1)+x+1] + row; } }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var a = Math.max(0, x - r), b = Math.min(w, x + r + 1), c = Math.max(0, y - r), d = Math.min(h, y + r + 1);
      var mean = (S[d*(w+1)+b] - S[c*(w+1)+b] - S[d*(w+1)+a] + S[c*(w+1)+a]) / ((b - a) * (d - c));
      out[y*w+x] = im.g[y*w+x] < mean * drop ? 1 : 0;
    }
    return out;
  }
  function blobs(bin, w, h) {
    var lab = new Int32Array(w * h), par = [0], x, y;
    function find(i) { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var i = y * w + x; if (!bin[i]) continue;
      var l = x ? lab[i-1] : 0, u = y ? lab[i-w] : 0;
      if (l && u) { lab[i] = l; var a = find(l), b = find(u); if (a !== b) par[Math.max(a, b)] = Math.min(a, b); }
      else if (l || u) lab[i] = l || u; else { par.push(par.length); lab[i] = par.length - 1; }
    }
    var B = {};
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var q = lab[y*w+x]; if (!q) continue; q = find(q);
      var o = B[q] || (B[q] = { x0: x, x1: x, y0: y, y1: y, n: 0, sx: 0, sy: 0 });
      if (x < o.x0) o.x0 = x; if (x > o.x1) o.x1 = x; if (y < o.y0) o.y0 = y; if (y > o.y1) o.y1 = y;
      o.n++; o.sx += x; o.sy += y;
    }
    return Object.keys(B).map(function(k) { return B[k]; });
  }
  /* corner squares: a dark ring with a solid square in the middle of it */
  function finders(im) {
    var bin = binary(im, Math.round(Math.max(im.w, im.h) / 9), 0.8), min = Math.max(im.w, im.h) * 0.008, max = Math.max(im.w, im.h) * 0.07, out = [];
    var B = blobs(bin, im.w, im.h).filter(function(b) { b.w = b.x1 - b.x0 + 1; b.h = b.y1 - b.y0 + 1; b.cx = (b.x0 + b.x1) / 2; b.cy = (b.y0 + b.y1) / 2; b.s = (b.w + b.h) / 2; return b.s >= min * 0.4 && b.s <= max && b.w / b.h < 1.8 && b.h / b.w < 1.8; });
    B.forEach(function(o) {
      if (o.s < min) return;
      B.forEach(function(q) {
        if (q === o || q.s > o.s * 0.62 || q.s < o.s * 0.28 || q.n < q.w * q.h * 0.42) return;
        if (Math.abs(q.cx - o.cx) > o.s * 0.13 || Math.abs(q.cy - o.cy) > o.s * 0.13) return;
        out.push({ x: q.sx / q.n, y: q.sy / q.n, s: o.s });
      });
    });
    out.sort(function(a, b) { return b.s - a.s; });
    return out.slice(0, 14);
  }
  function readStrip(im, map) {
    var bits = [], c = STRIP.c;
    for (var i = 0; i < STRIP.n; i++) {
      var v = [0, 0];
      for (var r = 0; r < 2; r++) for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) { var p = map(STRIP.x + (i + 0.5) * c + a * 1.6, STRIP.y + (r + 0.5) * c + b * 1.6); v[r] += at(im, p[0], p[1]); }
      if (Math.min(v[0], v[1]) > Math.max(v[0], v[1]) * 0.8) return null;
      bits.push(v[0] < v[1] ? 1 : 0);
    }
    return decode(bits);
  }
  function convex(q) { var s = 0; for (var i = 0; i < 4; i++) { var a = q[i], b = q[(i+1)%4], c = q[(i+2)%4], z = (b[0]-a[0])*(c[1]-b[1]) - (b[1]-a[1])*(c[0]-b[0]); if (!z || (s && (z > 0) !== (s > 0))) return 0; s = z; } return s; }
  function locate(im) {
    var f = finders(im), best = null, n = f.length, i, j, k, l;
    function attempt(set) {
      var cx = 0, cy = 0; set.forEach(function(p) { cx += p.x / 4; cy += p.y / 4; });
      var q = set.slice().sort(function(a, b) { return Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx); }).map(function(p) { return [p.x, p.y]; });
      if (!(convex(q) > 0)) return;
      var area = 0; for (var e = 0; e < 4; e++) area += q[e][0] * q[(e+1)%4][1] - q[(e+1)%4][0] * q[e][1];
      if (best && area / 2 <= best.area) return;
      for (var r = 0; r < 4; r++) {
        var pts = [0, 1, 2, 3].map(function(z) { return q[(z + r) % 4]; }), map = homography(CORNERS, pts);
        if (!map) continue;
        var id = readStrip(im, map); if (id) { best = { id: id, pts: pts, map: map, area: area / 2 }; return; }
      }
    }
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) for (k = j + 1; k < n; k++) for (l = k + 1; l < n; l++) if (f[l].s > f[i].s * 0.4) attempt([f[i], f[j], f[k], f[l]]);
    if (!best) return { found: n };
    /* the two middle squares take out a bend in the paper */
    var unit = Math.sqrt(best.area / (534 * 714)), mid = MIDS.map(function(m) {
      var p = best.map(m[0], m[1]), hit = null;
      f.forEach(function(c) { var d = Math.hypot(c.x - p[0], c.y - p[1]); if (d < 22 * unit && (!hit || d < hit.d)) hit = { d: d, p: [c.x, c.y] }; });
      return hit && hit.p;
    });
    if (mid[0] && mid[1]) {
      var top = homography([CORNERS[0], CORNERS[1], MIDS[1], MIDS[0]], [best.pts[0], best.pts[1], mid[1], mid[0]]), low = homography([MIDS[0], MIDS[1], CORNERS[2], CORNERS[3]], [mid[0], mid[1], best.pts[2], best.pts[3]]);
      if (top && low) best.map = function(x, y) { return y < 396 ? top(x, y) : low(x, y); };
    }
    best.unit = unit; best.mids = !!(mid[0] && mid[1]);
    return best;
  }
  function readMark(im, map, m) {
    /* settle on the printed outline first: paper is never quite flat */
    var best = null, s = m.s, x, y, i;
    function edge(dx, dy) {
      var v = 0, n = 0;
      for (i = 1; i < 8; i++) [[i/8*s, 0], [i/8*s, s], [0, i/8*s], [s, i/8*s]].forEach(function(e) { var p = map(m.x + dx + e[0], m.y + dy + e[1]); v += at(im, p[0], p[1]); n++; });
      return v / n;
    }
    for (x = -4; x <= 4; x++) for (y = -4; y <= 4; y++) { var v = edge(x, y) + (Math.abs(x) + Math.abs(y)) * 1.2; if (!best || v < best.v) best = { v: v, x: x, y: y }; }
    for (x = -0.5; x <= 0.5; x += 0.5) for (y = -0.5; y <= 0.5; y += 0.5) { var v2 = edge(best.x + x, best.y + y) + (Math.abs(best.x + x) + Math.abs(best.y + y)) * 1.2; if (v2 < best.v) best = { v: v2, x: best.x + x, y: best.y + y }; }
    var out = [], ins = 0, n = 0, X = m.x + best.x, Y = m.y + best.y, pad = s * 0.24;
    for (i = 0; i <= 10; i++) [[i/10*s, -3.2], [i/10*s, s + 3.2], [-3.2, i/10*s], [s + 3.2, i/10*s]].forEach(function(e) { var p = map(X + e[0], Y + e[1]); out.push(at(im, p[0], p[1])); });
    out.sort(function(a, b) { return a - b; });
    var white = Math.max(40, out[Math.floor(out.length * 0.7)]);
    for (x = 0; x <= 10; x++) for (y = 0; y <= 10; y++) { var p = map(X + pad + (s - 2 * pad) * x / 10, Y + pad + (s - 2 * pad) * y / 10); ins += Math.min(1, at(im, p[0], p[1]) / white); n++; }
    return Math.max(0, 1 - ins / n);
  }
  function readArea(im, map, a, hole) {
    var v = [], i, j, nx = Math.round(a.w / 1.2), ny = Math.round((a.h - a.skip) / 1.2);
    for (i = 3; i < nx - 3; i++) for (j = 3; j < ny - 3; j++) { var p = map(a.x + i * 1.2, a.y + a.skip + j * 1.2); v.push(at(im, p[0], p[1])); }
    /* compare each point with its own neighbourhood so a shadow is not ink */
    var cols = nx - 6, rows = ny - 6, dark = 0;
    for (i = 0; i < cols; i++) for (j = 0; j < rows; j++) {
      var me = v[i*rows+j], top = 0, px = a.x + (i + 3) * 1.2, py = a.y + a.skip + (j + 3) * 1.2;
      if (hole && px > hole.x - 5 && px < hole.x + hole.w + 5 && py > hole.y - 5 && py < hole.y + hole.h + 5) continue;
      for (var q = -6; q <= 6; q += 3) { var a1 = i + q, b1 = j + q; if (a1 >= 0 && a1 < cols) top = Math.max(top, v[a1*rows+j]); if (b1 >= 0 && b1 < rows) top = Math.max(top, v[i*rows+b1]); }
      if (me < top * 0.72) dark++;
    }
    return dark;
  }
  var ON = 0.085, MAYBE = 0.045;
  function read(im) {
    var L = locate(im); if (!L.id) return { ok: false, found: L.found };
    var lay = layout(L.id.type), hole = extra(L.id.week, L.id.type), marks = {}, areas = {}, unsure = [];
    lay.marks.forEach(function(m) { var v = readMark(im, L.map, m); marks[m.id] = v; if (v >= MAYBE && v < ON) unsure.push(m.id); });
    lay.areas.forEach(function(a) { areas[a.id] = readArea(im, L.map, a, hole) >= 14; });
    return { ok: true, week: L.id.week, type: L.id.type, marks: marks, areas: areas, unsure: unsure, map: L.map, unit: L.unit, mids: L.mids, on: function(id) { return (marks[id] || 0) >= ON; } };
  }
  return { TYPES: TYPES, W: W, H: H, F: F, CORNERS: CORNERS, MIDS: MIDS, STRIP: STRIP, MINUTES: MINUTES, WEIGHTS: WEIGHTS, EFFORT: EFFORT, FEEL: FEEL, NEXT: NEXT, ON: ON, MAYBE: MAYBE,
    EXTRA: EXTRA, COINS: COINS, extra: extra, encode: encode, decode: decode, layout: layout, fromRGBA: fromRGBA, at: at, read: read, homography: homography };
})();
if (typeof module !== 'undefined') module.exports = Sheets;
