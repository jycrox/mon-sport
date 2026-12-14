/* Écran « + » : création et gestion des activités personnalisées */
const DOW = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
let editing = null;
const short = s => fmt(s, { day: 'numeric', month: 'short', year: 'numeric' });
function actChecks(s) {
  const list = actsOn(db, s);
  return list.length ? `<h3>Mes activités</h3>${list.map(a => `<label class="check"><input type="checkbox" data-act-day="${s}" value="${a.id}" ${a.done ? 'checked' : ''} ${s > today() ? 'disabled' : ''}>${esc(a.name)}</label>`).join('')}` : '';
}
function actSummary(mk) {
  const sum = {};
  days(mk).forEach(s => actsOn(db, s).forEach(a => { const x = sum[a.name] ||= [0, 0]; x[1]++; if (a.done) x[0]++; }));
  const rows = Object.entries(sum).map(([n, [d, t]]) => `<tr><th>${esc(n)}</th><td>${d} sur ${t}</td></tr>`).join('');
  return rows ? `<section><h2>Mes activités ce mois-ci</h2><table>${rows}</table></section>` : '';
}
function actsView() {
  const a = db.acts.find(x => x.id === editing), t = today();
  const r = a ? a.versions.at(-1) : { name: '', dow: parse(t).getDay(), every: 1, start: t, end: '' };
  const opts = [[0, 'Une seule fois'], [1, 'Toutes les semaines'], [2, 'Toutes les deux semaines'], [3, 'Toutes les trois semaines'], [4, 'Toutes les quatre semaines'], ['x', 'Personnalisée']];
  const custom = r.every > 4, sel = custom ? 'x' : r.every;
  const list = db.acts.filter(x => !x.deleted).map(x => { const v = x.versions.at(-1), off = x.pauses.some(p => !p[1]);
    return `<div class="act"><b>${esc(v.name)}</b><small>${v.every === 0 ? 'le ' + short(firstDate(v)) : `le ${DOW[v.dow]}, ${v.every === 1 ? 'chaque semaine' : `toutes les ${v.every} semaines`}, dès le ${short(v.start)}`}${v.end && v.every ? `, jusqu’au ${short(v.end)}` : ''}${off ? ' (en pause)' : ''}</small>
    <div class="row"><button data-edit="${x.id}">Modifier</button><button data-pause="${x.id}">${off ? 'Reprendre' : 'Pause'}</button><button data-del="${x.id}">Supprimer</button></div></div>`; }).join('');
  return `<h1>${a ? 'Modifier l’activité' : 'Nouvelle activité'}</h1>
  <label>Nom<input id="an" maxlength="30" placeholder="Natation, vélo, gainage…" value="${esc(r.name)}"></label>
  <label>Jour<select id="ad">${[1, 2, 3, 4, 5, 6, 0].map(i => `<option value="${i}" ${i === r.dow ? 'selected' : ''}>${DOW[i]}</option>`).join('')}</select></label>
  <label>Fréquence<select id="af">${opts.map(([v, l]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  <label id="axl" ${custom ? '' : 'hidden'}>Nombre de semaines entre deux séances<input id="ax" type="number" min="1" max="52" value="${custom ? r.every : 5}"></label>
  <label>Date de début<input id="as" type="date" value="${r.start}"></label>
  <label>Date de fin (facultative)<input id="ae" type="date" value="${r.end}"></label>
  <button class="main" data-act="saveact">${a ? 'Enregistrer les changements' : 'Créer l’activité'}</button>${a ? '<button class="link" data-act="cancel">Annuler</button>' : ''}
  <section><h2>Mes activités</h2>${list || '<p>Aucune activité pour l’instant. Crée la première avec le formulaire.</p>'}</section>`;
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
  else if (d.act === 'saveact') {
    const name = $('#an').value.trim(), start = $('#as').value, end = $('#ae').value;
    const every = $('#af').value === 'x' ? Number($('#ax').value) : Number($('#af').value);
    if (!name || !start) return toast('Indique un nom et une date de début');
    if (!Number.isInteger(every) || every < 0 || every > 52) return toast('Entre 1 et 52 semaines');
    draft = { name, dow: Number($('#ad').value), every, start, end: every ? end : '' };
    if (draft.end && draft.end < firstDate(draft)) return toast('La date de fin précède la première séance');
    if (editing && db.acts.find(a => a.id === editing).versions.at(-1).every + every > 0)
      open('<h2>Appliquer le changement à…</h2><button class="main" data-act="future">Aux prochaines occurrences, dès aujourd’hui</button><button class="main" data-act="all">À toutes, passées comprises</button><p><small>Les séances déjà cochées restent à leur date.</small></p>');
    else commit(draft, true);
  } else if (d.act === 'future' || d.act === 'all') commit(draft, d.act === 'all');
  else if (d.act === 'cancel') { editing = null; render(); }
  else if (d.edit) { editing = d.edit; render(); scrollTo(0, 0); }
  else if (d.pause) {
    const a = db.acts.find(x => x.id === d.pause), p = a.pauses.find(x => !x[1]);
    if (p) p[1] = today(); else a.pauses.push([today(), null]);
    save(); render();
  } else if (d.del) {
    if (!d.sure) { d.sure = 1; el.textContent = 'Confirmer ?'; return; }
    db.acts.find(x => x.id === d.del).deleted = today(); if (editing === d.del) editing = null; save(); render(); toast('Supprimée, historique conservé');
  }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'af') $('#axl').hidden = el.value !== 'x';
  else if (el.id === 'as' && el.value) $('#ad').value = parse(el.value).getDay();
  else if (el.dataset.actDay) {
    const s = el.dataset.actDay, a = actsOn(db, s).find(x => x.id === el.value), o = db.days[s] ||= {};
    o.acts ||= {};
    if (el.checked) o.acts[a.id] = a.name; else delete o.acts[a.id];
    save(); render();
  }
});
