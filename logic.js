/* Calculs purs : programme, assiduité, statistiques */
const PLAN = ['run', null, 'muscu', null, 'run', 'bad', null]; // index = Date.getDay(), 0 = dimanche
const NAMES = { muscu: 'Muscu', run: 'Run', bad: 'Bad' };
const GOAL = 750;
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1, 12); };
const planned = s => PLAN[parse(s).getDay()];
const days = mk => { const d = parse(mk), n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return Array.from({ length: n }, (_, i) => `${mk}-${pad(i + 1)}`); };
const shift = (mk, k) => { const d = parse(mk); d.setMonth(d.getMonth() + k); return iso(d).slice(0, 7); };
const runsOn = (db, s) => db.runs.filter(r => r.date === s);
const isDone = (db, s) => !!planned(s) && (!!db.days[s]?.done || (planned(s) === 'run' && runsOn(db, s).length > 0));
const extras = (db, s) => {
  const x = new Set(db.days[s]?.extra || []);
  if (runsOn(db, s).length) x.add('run');
  x.delete(planned(s));
  return [...x];
};
function stats(db, mk, today) {
  const r = { total: 0, due: 0, kept: 0, missed: 0, extra: 0, runSessions: 0 };
  const tracked = mk >= db.start;
  for (const s of days(mk)) {
    const p = planned(s), ok = isDone(db, s), x = extras(db, s);
    r.extra += x.length;
    r.runSessions += (ok && p === 'run' ? 1 : 0) + (x.includes('run') ? 1 : 0);
    if (!p || !tracked) continue;
    r.total++;
    if (ok) { r.kept++; r.due++; }
    else if (s < today) { r.missed++; r.due++; }
  }
  r.score = r.due ? Math.round(100 * r.kept / r.due) : null;
  r.own = days(mk).reduce((n, s) => n + Object.keys(db.days[s]?.acts || {}).length, 0);
  r.sessions = r.kept + r.extra + r.own;
  const runs = db.runs.filter(x => x.date.startsWith(mk));
  r.km = runs.reduce((a, x) => a + x.km, 0);
  r.outings = runs.length;
  r.avg = runs.length ? r.km / runs.length : 0;
  r.longest = Math.max(0, ...runs.map(x => x.km));
  r.push = db.push.filter(x => x.date.startsWith(mk)).reduce((a, x) => a + x.n, 0);
  return r;
}
/* Activités personnalisées */
const dayNo = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const firstDate = r => addDays(r.start, (r.dow - parse(r.start).getDay() + 7) % 7);
const ruleHit = (r, s) => { const n = dayNo(s) - dayNo(firstDate(r)); return n >= 0 && (r.every === 0 ? n === 0 : n % (7 * r.every) === 0 && (!r.end || s <= r.end)); };
const ruleAt = (a, s) => a.versions.filter(v => v.from <= s).pop() || a.versions[0];
const scheduled = (a, s) => !(a.deleted && s >= a.deleted) && !a.pauses.some(([f, t]) => s >= f && (!t || s < t)) && ruleHit(ruleAt(a, s), s);
function actsOn(db, s) {
  const rec = db.days[s]?.acts || {};
  const ids = new Set([...db.acts.filter(a => scheduled(a, s)).map(a => a.id), ...Object.keys(rec)]);
  return [...ids].map(id => ({ id, done: !!rec[id], name: rec[id] || ruleAt(db.acts.find(a => a.id === id), s).name }));
}
function editAct(db, id, rule, all, today) {
  const a = db.acts.find(x => x.id === id);
  if (all) {
    a.versions = [{ from: '', ...rule }];
    for (const d of Object.values(db.days)) if (d.acts?.[id]) d.acts[id] = rule.name;
  } else a.versions = [...a.versions.filter(v => v.from < today), { from: today, ...rule }];
}

/* Données : validation, migration v1 -> v2 sans perte */
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s);
const valid = d => !!d && (d.v === 1 || d.v === 2) && /^\d{4}-\d{2}$/.test(d.start) && !!d.days && Array.isArray(d.runs) && Array.isArray(d.push)
  && d.runs.every(r => isDate(r.date) && Number.isFinite(r.km)) && d.push.every(p => isDate(p.date) && Number.isFinite(p.n))
  && (d.v === 1 || (Array.isArray(d.acts) && d.acts.every(a => /^a\d+$/.test(a.id) && Array.isArray(a.pauses) && a.versions?.length
    && a.versions.every(v => typeof v.name === 'string' && isDate(v.start) && v.dow >= 0 && v.dow <= 6 && Number.isInteger(v.every) && v.every >= 0))));
const upgrade = d => d.v === 2 ? d : { ...d, v: 2, acts: [] };
function loadData(st, key) {
  const get = k => { try { return st.getItem(k); } catch { return null; } };
  const read = k => { try { const d = JSON.parse(get(k)); return valid(d) ? d : null; } catch { return null; } };
  const source = read(key) ? key : key + '-backup';
  const old = read(source);
  if (!old) return { db: null, locked: !!get(key) };
  if (old.v === 2) return { db: old, locked: false };
  const raw = get(source), next = upgrade(old);
  try {
    let copy = key + '-avant-v2';
    if (get(copy) && get(copy) !== raw) copy += '-' + Date.now();
    st.setItem(copy, raw);
    if (get(copy) !== raw) throw new Error('copie');
    st.setItem(key, JSON.stringify(next));
    const check = read(key);
    if (!check || ['start', 'days', 'runs', 'push', 'exported'].some(k => JSON.stringify(check[k]) !== JSON.stringify(old[k]))) throw new Error('vérification');
    return { db: next, locked: false };
  } catch {
    try { if (get(key) !== raw) st.setItem(key, raw); } catch {}
    return { db: next, locked: true, failed: true };
  }
}

if (typeof module !== 'undefined') module.exports = { iso, parse, planned, days, shift, isDone, extras, stats, actsOn, editAct, loadData, upgrade, valid, firstDate, scheduled };
