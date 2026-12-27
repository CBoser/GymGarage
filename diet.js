/* Diet tab for Boser Gym. Uses the app's currentTab, renderHome and #print-area.
   Macro goals are typed in the app and saved only in this browser. */
var DIET = {
  schedule: [ // workday, weekend, meal, food
    ["3:30 AM","7:00 AM","Wake","16 oz water"],
    ["4:00 AM","7:30 AM","Before training","Smoothie: 1 scoop protein, banana, 5 g creatine, 1 tbsp honey, water"],
    ["6:00 AM","9:30 AM","Recovery","Protein shake or Greek yogurt, \u00bd cup oats, berries"],
    ["8:30 AM","11:00 AM","Breakfast","3 eggs or ground elk scramble, spinach, peppers, mushrooms, 2 slices whole-grain toast"],
    ["11:00 AM","(skip)","Snack","1 oz mixed nuts and a piece of fruit"],
    ["12:30 PM","1:30 PM","Lunch","6-8 oz protein, 1 cup rice or sweet potato, vegetables, olive oil or avocado"],
    ["3:30 PM","4:00 PM","Snack","1 cup Greek yogurt with berries and chia"],
    ["6:00 PM","6:00 PM","Dinner","6-8 oz protein, roasted vegetables, \u00bd cup quinoa or a potato, side salad"],
    ["8:00 PM","8:00 PM","Before bed","\u00be cup cottage cheese with 1 tbsp natural peanut butter"],
    ["8:30 PM","8:30 PM","Bed",""]
  ],
  scheduleNote: "Same meals on lift, PT and rest days. On rest days, skip the pre-training smoothie but still take the creatine.",
  week: [ // day, lunch, dinner
    ["Monday","Elk burger bowl, brown rice, broccoli","Salmon burgers, wild long grain rice, broccoli"],
    ["Tuesday","Chicken, rice, carrots and broccoli","Elk tacos, avocado, salsa, side salad"],
    ["Wednesday","Elk chili (batch from Sunday)","Chicken, roasted Brussels sprouts, quinoa"],
    ["Thursday","Turkey salad wrap with hummus","Elk steak, baked potato, green salad"],
    ["Friday","Elk chili","Salmon burgers, wild long grain rice, broccoli"],
    ["Saturday","Chicken or fish tacos","Elk roast, potatoes, carrots"],
    ["Sunday","Elk steak salad with sweet potato","Pork tenderloin or chicken, cauliflower, rice"]
  ],
  cookNote: "Cook ground elk to 160\u00b0F. Cook steaks and roasts to at least 145\u00b0F and rest them 3 minutes.",
  options: [
    ["Breakfast","Overnight oats with protein powder and berries; elk sausage, egg and potato skillet; egg muffins with spinach and peppers; Greek yogurt bowl with fruit and nuts; smoked salmon and eggs on toast"],
    ["Lunch","Elk meatballs with rice and green beans; chicken burrito bowl with black beans and salsa; tuna salad wrap; elk and vegetable soup; turkey and avocado sandwich with fruit"],
    ["Dinner","Elk stir-fry with broccoli and wild rice; elk meat sauce over whole-grain pasta; sheet-pan chicken and vegetables; elk stuffed peppers; baked cod with potatoes and green beans; shrimp tacos with slaw; elk shepherd\u2019s pie with sweet potato top"],
    ["Snack","Hard-boiled eggs and fruit; hummus with carrots and cucumber; apple with peanut butter; elk jerky and nuts; protein shake with banana"]
  ],
  grocery: [
    ["Meat and fish","Elk from the freezer (3-4 lbs), chicken 2 lbs, salmon burgers (4), turkey \u00bd lb, pork tenderloin 1 lb"],
    ["Dairy and eggs","2 dozen eggs, Greek yogurt 2 \u00d7 32 oz, cottage cheese 3 \u00d7 16 oz"],
    ["Produce","Spinach, salad greens, broccoli, Brussels sprouts, cauliflower, carrots, peppers, mushrooms, tomatoes, 3 avocados, onions"],
    ["Fruit","7 bananas, 6 apples, berries (2 bags frozen), lemons"],
    ["Carbs","Oats, brown rice, wild long grain rice, quinoa, sweet potatoes, potatoes, whole-grain bread, tortillas"],
    ["Pantry","Natural peanut butter, mixed nuts, chia, honey, olive oil, salsa, hummus, canned beans and tomatoes for chili, spices"],
    ["Powders","Protein powder, creatine monohydrate"]
  ],
  prep: [
    "Sunday: make elk chili, cook rice and quinoa, roast vegetables, boil eggs. Freeze cooked food you won\u2019t eat within 3-4 days.",
    "Water: 80-100 oz a day, more if you sweat hard.",
    "Creatine 5 g daily and protein powder.",
    "Starting portions: adjust after two weeks by energy, strength, hunger and fit."
  ]
};

var MACROS = [["cal","Calories","kcal"],["protein","Protein","g"],["carbs","Carbs","g"],["fat","Fat","g"]];

function loadMacros() {
  try { return JSON.parse(localStorage.getItem('bgym_macros') || '{}') || {}; } catch(e) { return {}; }
}
function saveMacro(key, value) {
  var m = loadMacros(); m[key] = value;
  try { localStorage.setItem('bgym_macros', JSON.stringify(m)); } catch(e) {}
}

/* ---- Calorie and portion calculator. Everything typed here stays in this browser (bgym_body). ---- */
var ACTIVITY = [["1.375","Desk job, plus this plan\u2019s workouts"],["1.55","On your feet part of the day, plus workouts"],["1.725","Physical job, plus workouts"],["1.2","Desk job, not training right now"]];
var GOALS = [["-500","Lose about 1 lb a week"],["-250","Lose about \u00bd lb a week"],["0","Hold my weight"],["250","Gain slowly"]];
/* Rough food values for the fixed snacks in the schedule: [schedule row, kcal, protein, carbs, fat]. Dropped last-first when calories are tight. */
var SNACKS = [[1,280,25,45,2],[2,300,30,35,5],[6,220,22,20,6],[8,250,22,9,13],[4,260,6,25,15]];

function loadBody() {
  try { return JSON.parse(localStorage.getItem('bgym_body') || '{}') || {}; } catch(e) { return {}; }
}
function saveBody(key, value) {
  var b = loadBody(); b[key] = value;
  try { localStorage.setItem('bgym_body', JSON.stringify(b)); } catch(e) {}
  var out = document.getElementById('tdee-out');
  if (out) out.innerHTML = tdeeOutput();
}
function tdeeCalc() {
  var b = loadBody(), age = +b.age, ft = +b.ft, inch = +b.inch || 0, lb = +b.lb;
  if (!(age >= 18 && age <= 90) || !(ft >= 4 && ft <= 7) || !(inch >= 0 && inch < 12) || !(lb >= 90 && lb <= 500)) return null;
  var kg = lb / 2.2046, cm = (ft * 12 + inch) * 2.54, male = b.sex !== 'f';
  var bmr = 10 * kg + 6.25 * cm - 5 * age + (male ? 5 : -161);
  var tdee = bmr * (+b.act || 1.375), floor = male ? 1500 : 1200;
  var raw = tdee + (b.goal === undefined ? -500 : +b.goal || 0), cal = Math.round(Math.max(floor, raw) / 50) * 50;
  var protein = Math.round(Math.min(220, lb * 0.9) / 5) * 5;
  var fat = Math.round(cal * 0.27 / 9 / 5) * 5;
  var carbs = Math.max(0, Math.round((cal - protein * 4 - fat * 9) / 4 / 5) * 5);
  return { bmr: Math.round(bmr), tdee: Math.round(tdee / 10) * 10, cal: cal, protein: protein, carbs: carbs, fat: fat, floored: raw < floor };
}
function tdeeOutput() {
  var r = tdeeCalc();
  if (!r) return '<p style="margin:8px 0">Fill in age, height and weight to see your numbers. Adults only.</p>';
  return '<p style="margin:8px 0">You burn about <strong>' + r.tdee + '</strong> kcal a day (TDEE). At rest: ' + r.bmr + '.</p>' +
    '<p style="margin:8px 0"><strong>Target: ' + r.cal + ' kcal</strong> \u2022 Protein ' + r.protein + ' g \u2022 Carbs ' + r.carbs + ' g \u2022 Fat ' + r.fat + ' g</p>' +
    (r.floored ? '<p style="margin:8px 0">Held at a safe minimum instead of the full cut.</p>' : '') +
    '<button class="nav-tab" style="width:100%;min-height:48px;border:1px solid #999" onclick="useTdee()">Use these as my daily goals</button>' +
    '<p style="margin:8px 0;font-size:13px">These are starting estimates. Recheck after two weeks: if your weight is not moving the way you want, change calories by 100\u2013200. Follow any limits from your doctor first.</p>';
}
function useTdee() {
  var r = tdeeCalc(); if (!r) return;
  try { localStorage.setItem('bgym_macros', JSON.stringify({ cal: r.cal, protein: r.protein, carbs: r.carbs, fat: r.fat })); } catch(e) {}
  renderHome();
}
function tdeeCard() {
  var b = loadBody();
  function num(key, label, min, max) {
    var v = String(b[key] === undefined ? '' : b[key]).replace(/[^0-9.]/g, '');
    return '<label style="display:flex;justify-content:space-between;align-items:center;margin:8px 0">' + label +
      '<input type="number" inputmode="decimal" min="' + min + '" max="' + max + '" value="' + v + '" onchange="saveBody(\'' + key + '\', this.value)" style="width:110px;min-height:44px;font-size:16px;padding:6px"></label>';
  }
  function pick(key, label, opts, dflt) {
    var cur = String(b[key] === undefined ? dflt : b[key]);
    return '<label style="display:block;margin:8px 0">' + label + '<select onchange="saveBody(\'' + key + '\', this.value)" style="display:block;width:100%;min-height:44px;font-size:16px;margin-top:4px">' +
      opts.map(function(o) { return '<option value="' + o[0] + '"' + (o[0] === cur ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>';
  }
  return '<details class="warmup-card"' + (loadMacros().cal ? '' : ' open') + '><summary class="warmup-label" style="min-height:32px;cursor:pointer">Work out my goals (TDEE)</summary>' +
    pick('sex', 'Sex', [["m","Male"],["f","Female"]], 'm') + num('age', 'Age', 18, 90) + num('ft', 'Height (feet)', 4, 7) + num('inch', 'Height (inches)', 0, 11) + num('lb', 'Weight (lb)', 90, 500) +
    pick('act', 'Activity', ACTIVITY, '1.375') + pick('goal', 'Goal', GOALS, '-500') +
    '<div id="tdee-out">' + tdeeOutput() + '</div><p style="margin:8px 0;font-size:13px">Saved only on this phone.</p></details>';
}
function frac(x, step) {
  var n = Math.round(x / step) * step, whole = Math.floor(n + 1e-9), part = Math.round((n - whole) * 4);
  var f = ['', '\u00bc', '\u00bd', '\u00be'][part] || '';
  return (whole || !f ? whole : '') + f;
}
/* Turns the daily goals into portions for the three main meals, after the schedule's snacks */
function portionPlan() {
  var m = loadMacros(), cal = +m.cal, P = +m.protein, C = +m.carbs, F = +m.fat;
  if (!(cal > 0 && P > 0 && C >= 0 && F > 0)) return null;
  var keep = SNACKS.slice(), left;
  function remaining() {
    var r = { cal: cal, p: P, c: C, f: F };
    keep.forEach(function(s) { r.cal -= s[1]; r.p -= s[2]; r.c -= s[3]; r.f -= s[4]; });
    return r;
  }
  left = remaining();
  while (keep.length && left.cal < 1050) { keep.pop(); left = remaining(); }
  var p = Math.max(0, left.p / 3), c = Math.max(0, left.c / 3), f = Math.max(0, left.f / 3);
  var oz = Math.max(3, Math.round((p - 4) / 7.5 * 2) / 2);
  var cups = Math.max(0, (c - 10) / 45);
  var tsp = Math.max(0, Math.round((f - oz * 1.2) / 4.5));
  return { keep: keep.map(function(s) { return s[0]; }), dropped: SNACKS.filter(function(s) { return keep.indexOf(s) < 0; }).map(function(s) { var r = sched()[s[0]]; return r[2] + ' (' + r[0] + ')'; }),
    oz: oz, cups: frac(cups, 0.25), cupsNum: cups, tsp: tsp, p: Math.round(p), c: Math.round(c), f: Math.round(f), kcal: Math.round(left.cal / 3 / 10) * 10 };
}
function refreshPortions() {
  var out = document.getElementById('portion-out');
  if (out) out.innerHTML = portionSection();
}
function portionSection() {
  var r = portionPlan();
  if (!r) return '<p>Set all four daily goals above and your portions show here.</p>';
  var carb = r.cupsNum < 0.2 ? 'Skip the rice or potato; fill up on vegetables' : r.cups + ' cup cooked rice or quinoa, or the same amount of potato';
  var h = '<p>For breakfast, lunch and dinner, each about <strong>' + r.kcal + ' kcal</strong> (' + r.p + ' g protein, ' + r.c + ' g carbs, ' + r.f + ' g fat):</p>' +
    dietTable(["Food","Each meal"], [
      ["Meat, fish or eggs", r.oz + ' oz cooked (1 egg counts as 1 oz)'],
      ["Rice, potato, oats, bread", carb],
      ["Vegetables", "1\u20132 cups, more if you are hungry"],
      ["Oil, avocado, nuts", r.tsp ? r.tsp + ' tsp oil, or ' + frac(r.tsp / 4, 0.25) + ' avocado' : 'None added; the meat covers it']
    ]);
  h += '<p>Snacks and shakes stay as written in the daily schedule' + (r.dropped.length ? ', except: skip ' + r.dropped.join(', ') + ' to fit your calories' : '') + '.</p>';
  return h + '<p style="font-size:13px">Estimates from typical food values. Weigh meat cooked. Lean meats like elk have less fat, so the oil makes up the difference.</p>';
}

/* Meals for one calendar day: the schedule with that day's lunch and dinner, weekend times, and your portions */
function dayMeals(id, trip, rest) {
  var p = id.split('-'), date = new Date(+p[0], p[1] - 1, +p[2]), dow = date.getDay(), weekend = dow === 0 || dow === 6;
  var menu = DIET.week[(dow + 6) % 7], plan = portionPlan(), skipped = [];
  var rows = [];
  byTime(sched(), weekend ? 1 : 0).forEach(function(r) {
    var i = r[4];
    var time = weekend ? r[1] : r[0], food = r[3];
    if (!food || time === '(skip)') return;
    if (plan && SNACKS.some(function(s) { return s[0] === i; }) && plan.keep.indexOf(i) < 0) { skipped.push(r[2] + ' (' + time + ')'); return; }
    if (r[2] === 'Lunch') food = trip ? 'Eating out: a protein, vegetables and one starch' : menu[1];
    if (r[2] === 'Dinner') food = trip ? 'Eating out: a protein, vegetables and one starch' : menu[2];
    if (r[2] === 'Before training' && rest) food = '5 g creatine in water. No smoothie on a rest day.';
    rows.push([time, '<strong>' + r[2] + '</strong><br>' + food]);
  });
  var h = '<div class="card" style="margin-bottom:16px"><div class="card-title">Meals \u2022 ' + menu[0] + (trip ? ' \u2022 out of town' : '') + '</div>';
  if (plan) h += '<p style="font-size:14px;margin-bottom:8px">Breakfast, lunch and dinner: <strong>' + plan.oz + ' oz</strong> meat, fish or eggs' + (plan.cupsNum < 0.2 ? ', no starch' : ', <strong>' + plan.cups + ' cup</strong> rice or potato') + ', vegetables' + (plan.tsp ? ', ' + plan.tsp + ' tsp oil' : '') + '.</p>';
  else h += '<p style="font-size:14px;margin-bottom:8px">Set your daily goals in the Diet tab to see portions here.</p>';
  h += dietTable(["Time","Meal"], rows);
  if (skipped.length) h += '<p style="font-size:13px;margin-top:8px">Skipped to fit your calories: ' + skipped.join(', ') + '.</p>';
  if (trip) h += '<p style="font-size:13px;margin-top:8px">Pack protein powder and creatine. Snacks depend on what you can find.</p>';
  return h + '</div>';
}

/* ---- Your own meal times and foods. Saved only in this browser (bgym_schedule). ---- */
var dietEditing = false;
function loadSched() {
  try { var s = JSON.parse(localStorage.getItem('bgym_schedule') || '{}'); return s && typeof s === 'object' ? s : {}; } catch(e) { return {}; }
}
function dietText(t, max) { return String(t || '').replace(/[<>&"\\]/g, '').trim().slice(0, max); }
/* "3:30 PM" <-> "15:30"; anything else (like "(skip)") is no time */
function to24(t) {
  var m = String(t).match(/^(\d{1,2}):(\d{2}) ([AP])M$/);
  if (!m) return '';
  var h = +m[1] % 12 + (m[3] === 'P' ? 12 : 0);
  return ('0' + h).slice(-2) + ':' + m[2];
}
function to12(t) {
  var m = String(t).match(/^(\d{2}):(\d{2})$/);
  if (!m || +m[1] > 23 || +m[2] > 59) return '(skip)';
  var h = +m[1];
  return ((h + 11) % 12 + 1) + ':' + m[2] + (h < 12 ? ' AM' : ' PM');
}
function mins(t) { var x = to24(t); return x ? +x.slice(0, 2) * 60 + +x.slice(3) : 9999; }
/* The schedule with your changes applied: [workday, weekend, meal, food, row number] */
function sched() {
  var o = loadSched();
  return DIET.schedule.map(function(r, i) {
    var c = o[i] || {};
    return [c.wd ? to12(c.wd) : r[0], c.we !== undefined ? to12(c.we) : r[1], r[2], c.food !== undefined ? dietText(c.food, 160) : r[3], i];
  });
}
function byTime(rows, col) { return rows.slice().sort(function(a, b) { return mins(a[col]) - mins(b[col]) || a[4] - b[4]; }); }
function saveSched(i, field, value) {
  var o = loadSched(); o[i] = o[i] || {};
  if (field === 'food') o[i].food = dietText(value, 160);
  else if (field === 'wd') { if (/^\d{2}:\d{2}$/.test(value)) o[i].wd = value; else delete o[i].wd; }
  else if (field === 'we') o[i].we = /^\d{2}:\d{2}$/.test(value) ? value : '';
  try { localStorage.setItem('bgym_schedule', JSON.stringify(o)); } catch(e) {}
}
function editSched(on) { dietEditing = on; if (!on) window.mealTimesOpen = false; renderHome(); }
function resetSched() {
  if (!confirm('Put every meal time and food back to the original schedule?')) return;
  try { localStorage.removeItem('bgym_schedule'); } catch(e) {}
  dietEditing = false; renderHome();
}
function schedEditor() {
  var box = 'min-height:44px;font-size:16px;padding:6px;border:1.5px solid #999;border-radius:8px';
  var h = '<p style="font-size:13px;margin:8px 0">Changes save as you go, on this phone only. Leave the weekend time empty to skip that meal on weekends.</p>';
  sched().forEach(function(r) {
    var i = r[4];
    h += '<div style="border-top:1px solid #ccc;padding:10px 0"><strong>' + r[2] + '</strong>' +
      '<div style="display:flex;gap:10px;margin-top:6px"><label style="flex:1;font-size:13px">Workday<input type="time" value="' + to24(r[0]) + '" onchange="saveSched(' + i + ',\'wd\',this.value)" style="display:block;width:100%;' + box + '"></label>' +
      '<label style="flex:1;font-size:13px">Weekend<input type="time" value="' + to24(r[1]) + '" onchange="saveSched(' + i + ',\'we\',this.value)" style="display:block;width:100%;' + box + '"></label></div>' +
      (DIET.schedule[i][3] ? '<label style="display:block;font-size:13px;margin-top:6px">What to eat<textarea rows="3" maxlength="160" onchange="saveSched(' + i + ',\'food\',this.value)" style="display:block;width:100%;font-family:inherit;' + box + '">' + r[3] + '</textarea></label>' : '') + '</div>';
  });
  var btn = 'min-height:48px;border:1px solid #999;margin-top:8px';
  return h + '<button class="nav-tab" style="width:100%;' + btn + ';background:var(--accent);color:#fff" onclick="editSched(false)">Done</button>' +
    '<button class="nav-tab" style="width:100%;' + btn + '" onclick="resetSched()">Reset to original</button>' +
    '<p style="font-size:13px;margin:8px 0">Portions are still worked out from the original snacks.</p>';
}

function dietTable(head, rows) {
  return '<table style="width:100%;border-collapse:collapse;font-size:14px"><tr>' +
    head.map(function(c) { return '<th style="text-align:left;padding:6px;border-bottom:2px solid #999">' + c + '</th>'; }).join('') + '</tr>' +
    rows.map(function(r) {
      return '<tr>' + r.map(function(c) { return '<td style="vertical-align:top;padding:6px;border-bottom:1px solid #ccc">' + c + '</td>'; }).join('') + '</tr>';
    }).join('') + '</table>';
}

function dietSections(plain) {
  return [
    ["Your portions", '<div id="portion-out">' + portionSection() + '</div>'],
    ["Daily schedule", dietEditing && !plain ? schedEditor() : dietTable(["Time","Meal","What to eat"], byTime(sched(), 0).map(function(r) {
      return [r[0] + '<br><small>wknd ' + r[1] + '</small>', r[2], r[3]]; })) + '<p>' + DIET.scheduleNote + '</p>' +
      (plain ? '' : '<button class="nav-tab" style="width:100%;min-height:48px;border:1px solid #999" onclick="editSched(true)">Edit times and meals</button>')],
    ["This week", dietTable(["Day","Lunch","Dinner"], DIET.week) + '<p>' + DIET.cookNote + '</p>'],
    ["Extra options", dietTable(["Meal","Options"], DIET.options)],
    ["Grocery list", dietTable(["Section","Buy"], DIET.grocery)],
    ["Prep and hydration", '<ul style="padding-left:18px">' + DIET.prep.map(function(p) { return '<li>' + p + '</li>'; }).join('') + '</ul>']
  ];
}

function renderDietTab() {
  var m = loadMacros();
  var h = '<div class="warmup-card"><div class="warmup-label">Daily goals</div>';
  MACROS.forEach(function(x) {
    var v = String(m[x[0]] || '').replace(/[^0-9]/g, '');
    h += '<label style="display:flex;justify-content:space-between;align-items:center;margin:8px 0">' + x[1] + ' (' + x[2] + ')' +
      '<input type="number" inputmode="numeric" min="0" value="' + v + '" onchange="saveMacro(\'' + x[0] + '\', this.value); refreshPortions()" style="width:110px;min-height:44px;font-size:16px;padding:6px"></label>';
  });
  h += '</div>' + tdeeCard();
  dietSections().forEach(function(s, i) {
    h += '<details class="warmup-card"' + (i === 0 || (dietEditing && s[0] === 'Daily schedule') ? ' open' : '') + '><summary class="warmup-label" style="min-height:32px;cursor:pointer">' + s[0] + '</summary>' + s[1] + '</details>';
  });
  [["meals","Print this week\u2019s meals"],["grocery","Print grocery list"],["all","Print full diet plan"]].forEach(function(b) {
    h += '<button class="nav-tab" style="width:100%;min-height:48px;margin-top:12px;border:1px solid #999" onclick="printDiet(\'' + b[0] + '\')">' + b[1] + '</button>';
  });
  return h;
}

/* Grocery list as a tick-off sheet: one box per item, grouped by store section */
function groceryChecklist() {
  return DIET.grocery.map(function(g) {
    return '<h2>' + g[0] + '</h2><ul style="list-style:none;padding:0;columns:2;font-size:10.5pt;line-height:1.6;margin:0">' +
      g[1].split(', ').map(function(item) { return '<li style="break-inside:avoid">\u2610 ' + item.charAt(0).toUpperCase() + item.slice(1) + '</li>'; }).join('') + '</ul>';
  }).join('') + '<h2>Also need</h2><div style="box-sizing:border-box;width:99%;border:1px solid #000;height:1.1in"></div>';
}

function printDiet(which) {
  var m = loadMacros();
  var goals = MACROS.map(function(x) { return x[1] + ': ' + (String(m[x[0]] || '').replace(/[^0-9]/g, '') || '____'); }).join(' &nbsp; ');
  var all = dietSections(true), body, title;
  function pick(names) { return all.filter(function(s) { return names.indexOf(s[0]) >= 0; }).map(function(s) { return '<h2>' + s[0] + '</h2>' + s[1]; }).join(''); }
  if (which === 'grocery') { title = 'Grocery list'; body = '<p>Week of ________</p>' + groceryChecklist(); }
  else if (which === 'meals') { title = 'This week\u2019s meals'; body = '<p>Week of ________ &nbsp; ' + goals + '</p>' + pick((portionPlan() ? ["Your portions"] : []).concat(["This week", "Daily schedule"])); }
  else { title = 'Boser Gym diet plan'; body = '<p>' + goals + '</p>' + all.map(function(s) { return '<h2>' + s[0] + '</h2>' + s[1]; }).join(''); }
  document.getElementById('print-area').innerHTML = '<div style="font-size:10pt"><h1>' + title + '</h1>' + body + '</div>';
  window.print();
}
