/* Calculs purs : programme, assiduité, statistiques */
const GOAL = 750;
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1, 12); };
const days = mk => { const d = parse(mk), n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return Array.from({ length: n }, (_, i) => `${mk}-${pad(i + 1)}`); };
const shift = (mk, k) => { const d = parse(mk); d.setMonth(d.getMonth() + k); return iso(d).slice(0, 7); };
const runsOn = (db, s) => db.runs.filter(r => r.date === s);
/* Toutes les activités (Bad, Muscu, Run et les autres) suivent les mêmes règles */
const dayNo = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const firstDate = (start, dow) => addDays(start, (dow - parse(start).getDay() + 7) % 7);
/* créneau : {dow, every (0 = une fois), unit 'w'|'m', start (borne), anchor (cadence), end} */
function slotHit(c, s) {
  if (c.every === 0) return s === c.anchor;
  const d = parse(s);
  if (s < c.start || (c.end && s > c.end) || d.getDay() !== c.dow) return false;
  if (c.unit === 'w') return (dayNo(s) - dayNo(c.anchor)) % (7 * c.every) === 0;
  const a = parse(c.anchor), rank = Math.ceil(a.getDate() / 7);
  if (((d.getFullYear() - a.getFullYear()) * 12 + d.getMonth() - a.getMonth()) % c.every !== 0) return false;
  return rank === 5 ? parse(addDays(s, 7)).getMonth() !== d.getMonth() : Math.ceil(d.getDate() / 7) === rank;
}
const ruleAt = (a, s) => a.versions.filter(v => v.from <= s).pop() || a.versions[0];
const scheduled = (a, s) => !(a.deleted && s >= a.deleted) && !a.pauses.some(([f, t]) => s >= f && (!t || s < t)) && ruleAt(a, s).slots.some(c => slotHit(c, s));
/* activités d'un jour : prévues ou cochées */
function dayItems(db, s) {
  const rec = db.days[s]?.acts || {}, ran = runsOn(db, s).length > 0;
  return db.acts.map(a => {
    const auto = !!a.run && ran, planned = scheduled(a, s), v = ruleAt(a, s);
    return { id: a.id, name: rec[a.id] || v.name, prog: v.prog, run: !!a.run, planned, auto, done: auto || !!rec[a.id] };
  }).filter(i => i.planned || i.done);
}
function stats(db, mk, today) {
  const r = { total: 0, due: 0, kept: 0, missed: 0, extra: 0, own: 0, runSessions: 0 };
  const tracked = mk >= db.start;
  for (const s of days(mk)) for (const i of dayItems(db, s)) {
    if (i.done && i.run) r.runSessions++;
    if (!i.prog) { if (i.done) r.own++; }
    else if (!i.planned) r.extra++;
    else if (tracked) {
      r.total++;
      if (i.done) { r.kept++; r.due++; } else if (s < today) { r.missed++; r.due++; }
    }
  }
  r.score = r.due ? Math.round(100 * r.kept / r.due) : null;
  r.sessions = r.kept + r.extra + r.own;
  const runs = db.runs.filter(x => x.date.startsWith(mk));
  r.km = runs.reduce((a, x) => a + x.km, 0);
  r.outings = runs.length;
  r.avg = runs.length ? r.km / runs.length : 0;
  r.longest = Math.max(0, ...runs.map(x => x.km));
  r.push = db.push.filter(x => x.date.startsWith(mk)).reduce((a, x) => a + x.n, 0);
  return r;
}
function editAct(db, id, rule, all, today) {
  const a = db.acts.find(x => x.id === id);
  if (all) {
    a.versions = [{ from: '', ...rule }];
    for (const d of Object.values(db.days)) if (d.acts?.[id]) d.acts[id] = rule.name;
  } else a.versions = [...a.versions.filter(v => v.from < today), { from: today, ...rule }];
}

/* Migration v1/v2 -> v3 : les anciens champs sont conservés, rien n'est supprimé */
const LEGACY = { muscu: ['a1', 'Muscu', [2]], run: ['a2', 'Run', [4, 0]], bad: ['a3', 'Bad', [5]] };
const PLAN = ['run', null, 'muscu', null, 'run', 'bad', null];
const slot = (dow, every, start, end = '') => ({ dow, every, unit: 'w', start, anchor: firstDate(start, dow), end });
function upgrade(d) {
  if (d.v === 3) return d;
  const core = Object.entries(LEGACY).map(([k, [id, name, dows]]) => ({ id, run: k === 'run', pauses: [], deleted: null,
    versions: [{ from: '', name, prog: true, slots: dows.map(w => slot(w, 1, '2000-01-01')) }] }));
  const custom = (d.acts || []).map(a => ({ ...a, versions: a.versions.map(v => ({ from: v.from, name: v.name, prog: false, slots: [slot(v.dow, v.every, v.start, v.every ? v.end : '')] })) }));
  const all = JSON.parse(JSON.stringify(d.days));
  for (const [s, o] of Object.entries(all)) {
    const p = PLAN[parse(s).getDay()], rec = { ...o.acts };
    for (const k of [...(o.done && p ? [p] : []), ...(o.extra || []).filter(x => x !== p)]) if (LEGACY[k]) rec[LEGACY[k][0]] = LEGACY[k][1];
    if (Object.keys(rec).length) o.acts = rec;
  }
  return { ...d, v: 3, days: all, acts: [...core, ...custom] };
}
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s);
const okAct = (a, v3) => /^a\d+$/.test(a.id) && Array.isArray(a.pauses) && a.versions?.length > 0 && a.versions.every(v => typeof v.name === 'string'
  && (v3 ? v.slots : [v]).every(c => c.dow >= 0 && c.dow <= 6 && Number.isInteger(c.every) && c.every >= 0 && isDate(c.start) && (!v3 || (isDate(c.anchor) && 'wm'.includes(c.unit)))));
const valid = d => !!d && [1, 2, 3].includes(d.v) && /^\d{4}-\d{2}$/.test(d.start) && !!d.days && Array.isArray(d.runs) && Array.isArray(d.push)
  && d.runs.every(r => isDate(r.date) && Number.isFinite(r.km)) && d.push.every(p => isDate(p.date) && Number.isFinite(p.n))
  && (d.v === 1 || (Array.isArray(d.acts) && d.acts.every(a => okAct(a, d.v === 3))));
function loadData(st, key) {
  const get = k => { try { return st.getItem(k); } catch { return null; } };
  const read = k => { try { const d = JSON.parse(get(k)); return valid(d) ? d : null; } catch { return null; } };
  const source = read(key) ? key : key + '-backup';
  const old = read(source);
  if (!old) return { db: null, locked: !!get(key) };
  if (old.v === 3) return { db: old, locked: false };
  const raw = get(source);
  let next = null;
  try {
    next = upgrade(old);
    let copy = key + '-avant-v3';
    if (get(copy) && get(copy) !== raw) copy += '-' + Date.now();
    st.setItem(copy, raw);
    if (get(copy) !== raw) throw new Error('copie');
    st.setItem(key, JSON.stringify(next));
    const check = read(key);
    const lost = !check || ['start', 'runs', 'push', 'exported'].some(k => JSON.stringify(check[k]) !== JSON.stringify(old[k]))
      || Object.entries(old.days).some(([s, o]) => Object.entries(o).some(([f, v]) => f === 'acts'
        ? Object.keys(v).some(id => check.days[s]?.acts?.[id] !== v[id]) : JSON.stringify(check.days[s]?.[f]) !== JSON.stringify(v)));
    if (lost) throw new Error('vérification');
    return { db: next, locked: false };
  } catch {
    try { if (get(key) !== raw) st.setItem(key, raw); } catch {}
    return { db: next, locked: true, failed: true };
  }
}
if (typeof module !== 'undefined') module.exports = { iso, parse, days, shift, stats, dayItems, editAct, loadData, upgrade, valid, scheduled };
