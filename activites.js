/* Gestion de toutes les activités */
const DOW = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
let editing = null;
const short = s => fmt(s, { day: 'numeric', month: 'short', year: 'numeric' });
const actBox = (s, i) => `<label class="check"><input type="checkbox" data-act-day="${s}" value="${i.id}" ${i.done ? 'checked' : ''} ${s > today() || i.auto ? 'disabled' : ''}>${esc(i.name)}${i.auto ? ' (sortie enregistrée)' : ''}</label>`;
function actSummary(mk) {
  const sum = {};
  days(mk).forEach(s => dayItems(db, s).forEach(a => { const x = sum[a.name] ||= [0, 0, 0]; if (a.planned) x[1]++; if (a.done) x[a.planned ? 0 : 2]++; }));
  const rows = Object.entries(sum).map(([n, [d, t, x]]) => `<tr><th>${esc(n)}</th><td>${d} sur ${t}${x ? `, +${x}` : ''}</td></tr>`).join('');
  return rows ? `<section><h2>Par activité ce mois-ci</h2><table>${rows}</table></section>` : '';
}
const nextHit = c => { if (c.every) for (let k = 0, s = today(); k < 800; k++, s = addDays(s, 1)) if (slotHit(c, s)) return s; return c.anchor; };
const sel = (cls, opts, v) => `<select class="${cls}">${opts.map(([k, l]) => `<option value="${k}" ${String(k) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
const FREQ = [['0w', 'Une seule fois'], ['1w', 'Toutes les semaines'], ['2w', 'Toutes les deux semaines'], ['3w', 'Toutes les trois semaines'], ['4w', 'Toutes les quatre semaines'], ['1m', 'Tous les mois'], ['x', 'Personnalisée']];
function slotForm(c) {
  const n = c || { dow: parse(today()).getDay(), every: 1, unit: 'w', end: '' };
  const code = n.every + n.unit, custom = !FREQ.some(f => f[0] === code), date = c ? nextHit(c) : today();
  return `<fieldset data-orig='${c ? JSON.stringify({ c, date }) : ''}'><legend>Créneau</legend>
  <label>Jour${sel('cd', [1, 2, 3, 4, 5, 6, 0].map(i => [i, DOW[i]]), n.dow)}</label>
  <label>Fréquence${sel('cf', FREQ, custom ? 'x' : code)}</label>
  <div class="row cx" ${custom ? '' : 'hidden'}><label>Tous les<input class="cn" type="number" min="1" max="52" value="${custom ? n.every : 5}"></label><label>Unité${sel('cu', [['w', 'semaines'], ['m', 'mois']], n.unit)}</label></div>
  <label>À partir du<input class="cs" type="date" value="${date}"></label><label>Date de fin (facultative)<input class="ce" type="date" value="${n.end}"></label>
  <button class="link danger" data-act="rmslot">Supprimer ce créneau</button></fieldset>`;
}
function readSlot(f) {
  const q = x => f.querySelector(x).value, code = q('.cf');
  const every = code === 'x' ? Number(q('.cn')) : parseInt(code), unit = code === 'x' ? q('.cu') : code.slice(-1);
  const dow = Number(q('.cd')), date = q('.cs'), end = every ? q('.ce') : '';
  if (!date || !Number.isInteger(every) || every < 0 || every > 52 || (code === 'x' && !every)) return null;
  const o = f.dataset.orig ? JSON.parse(f.dataset.orig) : null;
  const same = o && o.c.dow === dow && o.c.every === every && o.c.unit === unit;
  if (same && date === o.date) return { ...o.c, end }; // créneau inchangé : cadence conservée
  const anchor = firstDate(date, dow);
  return end && end < anchor ? null : { dow, every, unit, start: o && date === o.date ? o.c.start : date, anchor, end };
}
const label = c => !c.every ? 'le ' + short(c.anchor) : `${DOW[c.dow]}, ${c.every === 1 ? (c.unit === 'w' ? 'chaque semaine' : 'chaque mois') : `toutes les ${c.every} ${c.unit === 'w' ? 'semaines' : 'mois'}`}${c.end ? ` jusqu’au ${short(c.end)}` : ''}`;
function actsView() {
  const a = db.acts.find(x => x.id === editing), r = a ? a.versions.at(-1) : { name: '', prog: false, slots: [null] };
  const list = db.acts.filter(x => !x.deleted).map(x => { const v = x.versions.at(-1), off = x.pauses.some(p => !p[1]);
    return `<div class="act"><b>${esc(v.name)}${off ? ' (en pause)' : ''}</b><small>${v.slots.map(label).join(' · ') || 'Aucun créneau'}</small>
    <div class="row"><button data-edit="${x.id}">Modifier</button><button data-pause="${x.id}">${off ? 'Reprendre' : 'Pause'}</button><button data-del="${x.id}">Supprimer</button></div></div>`; }).join('');
  return `<h1>${a ? 'Modifier l’activité' : 'Nouvelle activité'}</h1>
  <label>Nom<input id="an" maxlength="30" placeholder="Natation, vélo, gainage…" value="${esc(r.name)}"></label>
  <label class="check"><input type="checkbox" id="ap" ${r.prog ? 'checked' : ''}>Compte dans le score d’assiduité</label>
  <div id="slots">${r.slots.map(slotForm).join('')}</div><button class="main alt" data-act="addslot">Ajouter un créneau</button>
  <button class="main" data-act="saveact">${a ? 'Enregistrer les changements' : 'Créer l’activité'}</button>${a ? '<button class="link" data-act="cancel">Annuler</button>' : ''}
  <section id="manage"><h2>Gérer mes activités</h2>${list || '<p>Aucune activité. Crée-en une avec le formulaire.</p>'}</section>`;
}
function commit(rule, all) {
  if (editing) editAct(db, editing, rule, all, today());
  else db.acts.push({ id: 'a' + Date.now(), versions: [{ from: '', ...rule }], pauses: [], deleted: null });
  editing = null; save(); if (dlg().open) dlg().close(); render(); scrollTo(0, 0); toast('Activité enregistrée');
}
let draft = null;
document.addEventListener('click', e => {
  const el = e.target.closest('button'); if (!el) return; const d = el.dataset;
  if (d.tab) { if (editing) { editing = null; render(); } }
  else if (d.act === 'manage') { tab = 'add'; render(); $('#manage').scrollIntoView?.(); }
  else if (d.act === 'addslot') $('#slots').insertAdjacentHTML('beforeend', slotForm(null));
  else if (d.act === 'rmslot') el.closest('fieldset').remove();
  else if (d.act === 'saveact') {
    const name = $('#an').value.trim(), slots = [...document.querySelectorAll('#slots fieldset')].map(readSlot);
    if (!name) return toast('Indique un nom');
    if (slots.includes(null)) return toast('Vérifie les dates et la fréquence des créneaux');
    draft = { name, prog: $('#ap').checked, slots };
    if (editing) open('<h2>Appliquer le changement à…</h2><button class="main" data-act="future">Aux dates à partir d’aujourd’hui</button><button class="main alt" data-act="all">Aussi au passé</button><p><small>« Aussi au passé » recalcule l’assiduité. Les séances cochées sont conservées.</small></p>');
    else commit(draft, true);
  } else if (d.act === 'future' || d.act === 'all') commit(draft, d.act === 'all');
  else if (d.act === 'cancel') { editing = null; render(); }
  else if (d.edit) { editing = d.edit; render(); scrollTo(0, 0); }
  else if (d.pause) {
    const a = db.acts.find(x => x.id === d.pause), p = a.pauses.find(x => !x[1]);
    if (p) p[1] = today(); else a.pauses.push([today(), null]);
    save(); render();
  } else if (d.del) {
    open(`<h2>Supprimer cette activité ?</h2><p>Elle disparaît du planning à partir d’aujourd’hui. Ton historique est conservé.</p><button class="main" data-confirmdel="${d.del}">Supprimer</button>`);
  } else if (d.confirmdel) {
    db.acts.find(x => x.id === d.confirmdel).deleted = today(); if (editing === d.confirmdel) editing = null;
    save(); dlg().close(); render(); toast('Supprimée, historique conservé');
  }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.matches('.cf')) el.closest('fieldset').querySelector('.cx').hidden = el.value !== 'x';
  else if (el.matches('.cs') && el.value) el.closest('fieldset').querySelector('.cd').value = parse(el.value).getDay();
  else if (el.dataset.actDay) {
    const s = el.dataset.actDay, o = db.days[s] ||= {};
    o.acts ||= {};
    if (el.checked) o.acts[el.value] = ruleAt(db.acts.find(a => a.id === el.value), s).name; else delete o.acts[el.value];
    save(); render();
  }
});
