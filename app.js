const KEY = 'monsport-v1';
const $ = s => document.querySelector(s);
const today = () => iso(new Date());
const fresh = () => ({ v: 2, start: today().slice(0, 7), days: {}, runs: [], push: [], exported: null, acts: [] });
let db = fresh(), tab = 'home', month = today().slice(0, 7), cmp = shift(month, -1), locked = false, failed = false;
(function load() {
  const r = loadData(localStorage, KEY);
  if (r.db) db = r.db;
  locked = r.locked; failed = !!r.failed; // en cas de problème : ne rien écraser
})();
function save() {
  if (locked) return toast('Données illisibles : importe une sauvegarde');
  const first = [...db.runs, ...db.push].map(x => x.date).concat(Object.keys(db.days).filter(k => ['done', 'extra', 'note'].some(f => f in db.days[k]))).sort()[0];
  if (first && first.slice(0, 7) < db.start) db.start = first.slice(0, 7);
  try { const s = JSON.stringify(db); localStorage.setItem(KEY, s); localStorage.setItem(KEY + '-backup', s); }
  catch { toast('Échec de l’enregistrement'); }
}
function toast(t) { const e = $('#toast'); e.textContent = t; e.className = 'on'; setTimeout(() => e.className = '', 2200); }
const fmt = (s, o) => parse(s).toLocaleDateString('fr-FR', o);
const mName = mk => { const t = fmt(mk, { month: 'long', year: 'numeric' }); return t[0].toUpperCase() + t.slice(1); };
const num = n => (Math.round(n * 100) / 100).toLocaleString('fr-FR');
const pc = v => v === null ? '–' : v + ' %';
const esc = t => t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const tile = (v, l) => `<div class="tile"><b>${v}</b><span>${l}</span></div>`;
const bars = (items, unit) => { const max = Math.max(1, ...items.map(i => i[1] || 0));
  return `<div class="bars">${items.map(([l, v]) => `<div><em>${v === null ? '–' : num(Math.round(v * 10) / 10)}</em><i style="height:${90 * (v || 0) / max}px"></i><span>${l}</span></div>`).join('')}</div><small>${unit}</small>`; };
const lastMonths = () => [-5, -4, -3, -2, -1, 0].map(k => shift(today().slice(0, 7), k));
const mShort = mk => fmt(mk, { month: 'short' });
function weeks() {
  const m = parse(today()); m.setDate(m.getDate() - (m.getDay() + 6) % 7);
  return [7, 6, 5, 4, 3, 2, 1, 0].map(k => {
    const a = new Date(m); a.setDate(a.getDate() - 7 * k); const b = new Date(a); b.setDate(b.getDate() + 6);
    return [`${a.getDate()}/${a.getMonth() + 1}`, db.runs.filter(r => r.date >= iso(a) && r.date <= iso(b)).reduce((x, r) => x + r.km, 0)];
  });
}
function home() {
  const t = today(), mk = t.slice(0, 7), s = stats(db, mk, t), prev = stats(db, shift(mk, -1), t), p = planned(t);
  const pct = Math.round(100 * s.push / GOAL);
  const diff = (a, b, u) => `${a >= b ? '+' : '−'}${num(Math.abs(a - b))} ${u}`;
  return `<h1>${fmt(t, { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
  <button class="today ${isDone(db, t) ? 'ok' : ''}" data-day="${t}"><b>${p ? NAMES[p] : 'Repos'}</b>
  <span>${p ? (isDone(db, t) ? '✓ Séance faite' : 'Toucher pour valider') : 'Toucher pour noter une séance'}</span></button>${actChecks(t)}
  <section><h2>Pompes</h2><p class="big">${s.push}<small> / ${GOAL}</small></p>
  <div class="meter"><i style="width:${Math.min(100, pct)}%"></i></div>
  <p>${pct} % · ${s.push >= GOAL ? 'objectif atteint !' : `encore ${GOAL - s.push}`}</p>
  <div class="row">${[10, 25, 50].map(n => `<button data-push="${n}">+${n}</button>`).join('')}</div>
  <div class="row"><input id="pn" type="number" inputmode="numeric" min="1" placeholder="Autre nombre"><button data-act="push">Ajouter</button></div>
  ${db.push.some(x => x.date.startsWith(mk)) ? '<button class="link" data-act="undo">Annuler le dernier ajout</button>' : ''}</section>
  <section><h2>Ce mois-ci</h2><div class="tiles">${tile(s.sessions, 'séances faites')}${tile(num(s.km), 'km courus')}${tile(pc(s.score), 'assiduité')}${tile(`${s.kept}/${s.total}`, 'prévues respectées')}</div>
  <button class="main" data-act="newrun">Ajouter une sortie run</button></section>
  <section><h2>Kilomètres par semaine</h2>${bars(weeks(), 'km, semaines du lundi indiqué')}</section>
  <section><h2>Face au mois dernier</h2>${shift(mk, -1) < db.start ? '<p>La comparaison apparaîtra le mois prochain.</p>' :
    `<p>${diff(s.km, prev.km, 'km')}<br>${diff(s.sessions, prev.sessions, 'séances')}<br>${diff(s.push, prev.push, 'pompes')}</p><small>Mois en cours comparé au mois précédent complet.</small>`}</section>`;
}
const nav = () => `<div class="month"><button data-move="-1" aria-label="Mois précédent">‹</button><h1>${mName(month)}</h1><button data-move="1" aria-label="Mois suivant">›</button></div>`;
function calendar() {
  const t = today(), blank = (parse(month).getDay() + 6) % 7;
  return nav() + `<div class="cal">${'LMMJVSD'.split('').map(d => `<u>${d}</u>`).join('')}${'<span></span>'.repeat(blank)}${days(month).map(s => {
    const p = planned(s), ok = isDone(db, s), miss = p && !ok && s < t && month >= db.start, x = extras(db, s), own = actsOn(db, s);
    return `<button data-day="${s}" class="${p || 'rest'} ${ok ? 'ok' : miss ? 'miss' : ''} ${s === t ? 'now' : ''}"><b>${+s.slice(8)}</b><span>${p ? NAMES[p] : ''}</span><i>${ok ? '✓' : miss ? '✕' : p ? '○' : ''}</i>${x.length ? `<em>+${x.map(k => NAMES[k]).join(' ')}</em>` : ''}${own.map(a => `<small class="${a.done ? 'did' : ''}">${a.done ? '✓' : s < t ? '✕' : '○'}${esc(a.name)}</small>`).join('')}</button>`;
  }).join('')}</div><p class="legend">✓ faite · ✕ manquée · ○ à faire · + séance en plus</p>`;
}
function statsView() {
  const t = today(), a = stats(db, month, t), b = stats(db, cmp, t), ms = lastMonths();
  const all = ms.map(m => [m, stats(db, m, t)]);
  const chart = (title, f, u) => `<section><h2>${title}</h2>${bars(all.map(([m, s]) => [mShort(m), m < db.start ? null : f(s)]), u)}</section>`;
  const known = [...new Set([...ms, cmp, ...db.runs.map(r => r.date.slice(0, 7)), ...db.push.map(r => r.date.slice(0, 7)), ...Object.keys(db.days).map(k => k.slice(0, 7))])].sort().reverse();
  const rows = [['Assiduité', s => pc(s.score)], ['Respectées', s => s.kept], ['Manquées', s => s.missed], ['En plus', s => s.extra], ['Activités perso', s => s.own], ['Séances au total', s => s.sessions], ['Séances run', s => s.runSessions], ['Kilomètres', s => num(s.km)], ['Pompes', s => s.push]];
  const runs = db.runs.filter(r => r.date.startsWith(month)).sort((x, y) => y.date.localeCompare(x.date));
  return nav() + `<section><div class="tiles">${tile(pc(a.score), 'assiduité')}${tile(num(a.km), 'km')}${tile(a.outings, 'sorties')}${tile(num(a.avg), 'km en moyenne')}${tile(num(a.longest), 'km au plus long')}${tile(a.push, `pompes / ${GOAL}`)}</div></section>
  <section><h2>Sorties</h2>${runs.map(r => `<button class="run" data-run="${r.id}"><span>${fmt(r.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span><b>${num(r.km)} km</b></button>`).join('') || '<p>Aucune sortie ce mois-ci.</p>'}<button class="main" data-act="newrun">Ajouter une sortie run</button></section>
  ${actSummary(month)}
  <section><h2>Comparer</h2><select id="cmp" aria-label="Mois à comparer">${known.map(m => `<option value="${m}" ${m === cmp ? 'selected' : ''}>${mName(m)}</option>`).join('')}</select>
  <table><tr><th></th><th>${mShort(month)}</th><th>${mShort(cmp)}</th></tr>${rows.map(([l, f]) => `<tr><th>${l}</th><td>${f(a)}</td><td>${f(b)}</td></tr>`).join('')}</table></section>
  ${chart('Kilomètres par mois', s => s.km, 'km')}${chart('Assiduité', s => s.score, '%')}${chart('Pompes', s => s.push, 'par mois')}${chart('Séances', s => s.sessions, 'programme, en plus et perso')}
  <section><h2>Mes données</h2><p>Dernier export : ${db.exported ? fmt(db.exported, { day: 'numeric', month: 'long' }) : 'jamais'}. Exporte une copie de temps en temps et garde-la hors de l’application.</p>
  <button class="main" data-act="export">Exporter mes données</button><label class="main">Importer une sauvegarde<input type="file" id="imp" accept=".json,application/json" hidden></label></section>`;
}
function render() {
  $('#view').innerHTML = (failed ? '<p class="alert">La mise à jour des données a échoué. Tes anciennes données sont conservées et rien ne sera écrasé. Exporte-les depuis Statistiques, libère de l’espace, puis rouvre l’application.</p>' : '') + { home, cal: calendar, add: actsView, stats: statsView }[tab]();
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
}
const dlg = () => $('#dlg');
function open(html) { dlg().innerHTML = html + '<button class="link" data-act="close">Fermer</button>'; if (!dlg().open) dlg().showModal(); }
function openDay(s) {
  const p = planned(s), d = db.days[s] || {}, future = s > today(), rs = runsOn(db, s), auto = p === 'run' && rs.length;
  const box = (attr, on, label, off) => `<label class="check"><input type="checkbox" ${attr} ${on ? 'checked' : ''} ${off ? 'disabled' : ''}>${label}</label>`;
  open(`<h2>${fmt(s, { weekday: 'long', day: 'numeric', month: 'long' })}</h2><p>Prévu : <b>${p ? NAMES[p] : 'Repos'}</b></p>
  ${future ? '<p>La validation s’ouvrira ce jour-là.</p>' : `${p ? box(`data-done="${s}"`, isDone(db, s), 'Séance prévue effectuée', auto) : ''}
  <h3>Séance en plus ou en décalé</h3>${Object.keys(NAMES).filter(k => k !== p).map(k => box(`data-extra="${s}" value="${k}"`, extras(db, s).includes(k), NAMES[k], k === 'run' && rs.length)).join('')}
  ${rs.map(r => `<button class="run" data-run="${r.id}"><span>Sortie</span><b>${num(r.km)} km</b></button>`).join('')}
  <button class="main" data-newrun="${s}">Enregistrer une distance run</button>`}
  ${actChecks(s)}
  <label>Note<textarea data-note="${s}" rows="3">${esc(d.note || '')}</textarea></label>`);
}
function runForm(id, date) {
  const r = db.runs.find(x => x.id === id) || { date: date || today(), km: '' };
  open(`<h2>${id ? 'Modifier la sortie' : 'Nouvelle sortie'}</h2><label>Date<input type="date" id="rd" value="${r.date}" max="${today()}"></label>
  <label>Distance (km)<input id="rk" inputmode="decimal" value="${String(r.km).replace('.', ',')}"></label>
  <button class="main" data-saverun="${id || ''}">Enregistrer la sortie</button>${id ? `<button class="link danger" data-delrun="${id}">Supprimer la sortie</button>` : ''}`);
}
function addPush(n) {
  if (!Number.isInteger(n) || n < 1 || n > 5000) return toast('Entre un nombre entre 1 et 5000');
  db.push.push({ date: today(), n }); save(); render(); toast(`+${n} pompes`);
}
let pending = null;
document.addEventListener('click', e => {
  const el = e.target.closest('button'); if (!el) return; const d = el.dataset;
  if (d.tab) { tab = d.tab; month = today().slice(0, 7); render(); scrollTo(0, 0); }
  else if (d.move) { month = shift(month, +d.move); render(); }
  else if (d.day) openDay(d.day);
  else if (d.push) addPush(+d.push);
  else if (d.run) runForm(d.run);
  else if (d.newrun) runForm(null, d.newrun);
  else if ('saverun' in d) {
    const date = $('#rd').value, km = Math.round(parseFloat($('#rk').value.replace(',', '.')) * 100) / 100;
    if (!date || date > today() || !(km > 0 && km < 500)) return toast('Vérifie la date et la distance');
    db.runs = db.runs.filter(r => r.id !== d.saverun);
    db.runs.push({ id: d.saverun || String(Date.now()), date, km });
    save(); dlg().close(); render(); toast('Sortie enregistrée');
  } else if (d.delrun) {
    if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Toucher encore pour supprimer'; return; }
    db.runs = db.runs.filter(r => r.id !== d.delrun); save(); dlg().close(); render();
  } else if (d.act === 'newrun') runForm();
  else if (d.act === 'push') addPush(Number($('#pn').value));
  else if (d.act === 'undo') { const i = db.push.findLastIndex(x => x.date.startsWith(today().slice(0, 7))); db.push.splice(i, 1); save(); render(); }
  else if (d.act === 'close') dlg().close();
  else if (d.act === 'export') {
    db.exported = today(); save(); const json = JSON.stringify(db);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    a.download = `mon-sport-${today()}.json`; a.click(); render();
  } else if (d.act === 'confirm') { locked = false; try { localStorage.setItem(KEY + '-avant-import', JSON.stringify(db)); } catch {} db = pending; failed = false; save(); dlg().close(); render(); toast('Données importées'); }
});
document.addEventListener('change', async e => {
  const el = e.target, d = el.dataset;
  if (el.id === 'cmp') { cmp = el.value; render(); }
  else if (el.id === 'imp') {
    try { pending = JSON.parse(await el.files[0].text()); if (!valid(pending)) throw 0;
      pending = upgrade(pending);
      open('<h2>Remplacer tes données ?</h2><p>La sauvegarde choisie remplacera l’historique actuel.</p><button class="main" data-act="confirm">Remplacer</button>');
    } catch { toast('Ce fichier n’est pas une sauvegarde valide'); }
    el.value = '';
  } else if (d.done || d.extra || 'note' in d) {
    const s = d.done || d.extra || d.note, o = db.days[s] ||= {};
    if (d.done) o.done = el.checked;
    else if (d.extra) o.extra = el.checked ? [...new Set([...(o.extra || []), el.value])] : (o.extra || []).filter(k => k !== el.value);
    else o.note = el.value;
    save(); render();
  }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && !dlg().open) render(); });
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
if (locked) toast('Données illisibles : importe une sauvegarde');
