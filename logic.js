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
  r.sessions = r.kept + r.extra;
  const runs = db.runs.filter(x => x.date.startsWith(mk));
  r.km = runs.reduce((a, x) => a + x.km, 0);
  r.outings = runs.length;
  r.avg = runs.length ? r.km / runs.length : 0;
  r.longest = Math.max(0, ...runs.map(x => x.km));
  r.push = db.push.filter(x => x.date.startsWith(mk)).reduce((a, x) => a + x.n, 0);
  return r;
}
if (typeof module !== 'undefined') module.exports = { iso, parse, planned, days, shift, isDone, extras, stats };
