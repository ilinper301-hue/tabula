// Tabula · vista «Tareas»
import { store } from '../store.js';
import { h, icon, todayISO, diffDays, fromISO, toISO, DIAS, MESES, toast, openSheet } from '../ui.js';
import { pageHead } from '../ui-kit.js';
import {
  parseQuickInput, createTask, sortTasks, allTags, isOverdue, taskRow,
  getFolders, saveFolders, createFolder,
} from '../tasks-model.js';
import { renameFolder, removeFolder, tasksInFolder, pendingByFolder } from '../tasks-folders.js';

const VISTAS = [['hoy', 'Hoy'], ['proximas', 'Próximas'], ['todas', 'Todas']];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// La sección «Completadas» recuerda si está abierta mientras se navega.
let completedOpen = false;

/** Etiqueta de día para la vista «Próximas». */
function dayLabel(iso) {
  const diff = diffDays(iso, todayISO());
  if (diff === 1) return 'Mañana';
  const d = fromISO(iso);
  return `${cap(DIAS[d.getDay()])}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
}

/** Texto del aviso tras añadir una tarea. */
function addedMessage(t) {
  let m = 'Tarea añadida';
  if (t.due) {
    const diff = diffDays(t.due, todayISO());
    const d = fromISO(t.due);
    if (diff === 0) m = 'Añadida para hoy';
    else if (diff === 1) m = 'Añadida para mañana';
    else if (diff > 1 && diff < 7) m = `Añadida para el ${DIAS[d.getDay()]}`;
    else m = `Añadida para el ${d.getDate()} de ${MESES[d.getMonth()]}`;
  }
  if (t.time) m += ` a las ${t.time}`;
  return m;
}

/** Hoja con un campo de nombre (crear o renombrar carpeta). onSave(nombre) devuelve true para cerrar. */
function folderNameSheet(title, { value = '', action = 'Crear', onSave }) {
  const input = h('input', { class: 'input', id: 'tf-name', type: 'text', value, maxlength: 40, autocomplete: 'off',
    enterkeyhint: 'done', placeholder: 'Lengua, Matemáticas, Reuniones…' });
  let close = () => {};
  const save = (e) => {
    e.preventDefault();
    if (!input.value.trim()) { input.focus(); toast('Escribe un nombre para la carpeta'); return; }
    if (onSave(input.value)) close();
    else input.focus();
  };
  const form = h('form', { class: 'tf-form', novalidate: true, onsubmit: save },
    h('div', { class: 'field' }, h('label', { for: 'tf-name' }, 'Nombre'), input),
    h('div', { class: 'te-foot' }, h('span'), h('button', { type: 'submit', class: 'btn btn-primary' }, action)));
  close = openSheet(title, form);
  setTimeout(() => { input.focus(); input.select(); }, 60);
}

export function render(container, params = new URLSearchParams()) {
  const vista = VISTAS.some(([k]) => k === params.get('vista')) ? params.get('vista') : 'hoy';
  const tagFilter = (params.get('tag') || '').toLowerCase() || null;
  const asisFilter = params.get('asistente') === '1';
  const folderParam = params.get('carpeta') || null;
  /** Carpeta abierta (null si no hay o ya no existe). Se recalcula al pintar por si cambia en otro dispositivo. */
  const currentFolder = () => (folderParam && getFolders().find((f) => f.id === folderParam)) || null;

  /** Cambia vista/etiqueta/carpeta a través del hash (el router vuelve a pintar). */
  const go = (patch) => {
    const p = new URLSearchParams();
    const v = patch.vista ?? vista;
    const tg = 'tag' in patch ? patch.tag : tagFilter;
    const as = 'asistente' in patch ? patch.asistente : asisFilter;
    const cf = 'carpeta' in patch ? patch.carpeta : folderParam;
    p.set('vista', v);
    if (cf) p.set('carpeta', cf);
    if (tg) p.set('tag', tg);
    if (as) p.set('asistente', '1');
    location.hash = `#/tareas?${p}`;
  };

  // ---- Carpetas: crear, renombrar, eliminar
  const newFolder = () => folderNameSheet('Nueva carpeta', {
    onSave: (nombre) => {
      const r = createFolder(nombre);
      if (!r.folder) return false;
      toast(r.existed ? `Ya tenías la carpeta «${r.folder.nombre}»` : `Carpeta «${r.folder.nombre}» creada`);
      go({ carpeta: r.folder.id, tag: null });
      return true;
    },
  });
  const renameCurrent = () => {
    const f = currentFolder();
    if (!f) return;
    folderNameSheet('Renombrar carpeta', {
      value: f.nombre, action: 'Guardar',
      onSave: (nombre) => {
        const r = renameFolder(getFolders(), f.id, nombre);
        if (!r.ok) { toast(r.reason === 'existe' ? 'Ya hay una carpeta con ese nombre' : 'No se pudo renombrar'); return false; }
        saveFolders(r.folders);
        return true;
      },
    });
  };
  const deleteCurrent = () => {
    const f = currentFolder();
    if (!f) return;
    const n = tasksInFolder(store.list('tasks'), f.id).length;
    let close = () => {};
    const run = () => {
      const before = getFolders();
      const moved = tasksInFolder(store.list('tasks'), f.id).map((t) => t.id);
      moved.forEach((id) => store.update('tasks', id, { carpetaId: null }));
      saveFolders(removeFolder(before, f.id));
      close();
      go({ carpeta: null });
      toast(`Carpeta «${f.nombre}» eliminada`, {
        label: 'Deshacer',
        run: () => {
          // Vuelve a su sitio (si mientras tanto se creó otra igual, se conserva la lista actual y se añade).
          const now = getFolders();
          saveFolders(now.some((x) => x.id === f.id) ? now : [...now, f]);
          moved.forEach((id) => { if (store.get('tasks', id)) store.update('tasks', id, { carpetaId: f.id }); });
          go({ carpeta: f.id });
        },
      });
    };
    close = openSheet(`Eliminar «${f.nombre}»`, h('div', { class: 'tf-form' },
      h('p', { class: 'muted' }, n
        ? `Las ${n === 1 ? 'tarea' : `${n} tareas`} de esta carpeta no se borran: ${n === 1 ? 'pasa' : 'pasan'} a «Sin carpeta».`
        : 'La carpeta está vacía.'),
      h('div', { class: 'te-foot' }, h('button', { type: 'button', class: 'btn', onclick: () => close() }, 'Cancelar'),
        h('button', { type: 'button', class: 'btn btn-danger', id: 'tf-delete', onclick: run }, icon('trash', 16), 'Eliminar carpeta'))));
  };

  // ---- Cabecera (estática: el composer conserva el foco al re-renderizar la lista)
  const eyebrow = h('span');
  const startFolder = currentFolder();
  const input = h('input', {
    type: 'text', id: 'tareas-quick', autocomplete: 'off', enterkeyhint: 'done',
    placeholder: startFolder ? `Nueva tarea en ${startFolder.nombre}…` : 'Nueva tarea… ej. «corregir dictado mañana #lengua»',
    'aria-label': 'Nueva tarea',
  });
  const add = () => {
    const text = input.value.trim();
    if (!text) return;
    const p = parseQuickInput(text);
    // Con un filtro de etiqueta activo, la nueva tarea la hereda para que no «desaparezca».
    if (tagFilter && !p.tags.includes(tagFilter)) p.tags.push(tagFilter);
    // Dentro de una carpeta, la tarea nueva va a esa carpeta.
    const f = currentFolder();
    if (f) p.carpetaId = f.id;
    const task = createTask(p);
    input.value = '';
    toast(addedMessage(task));
    input.focus();
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); add(); } });
  const composer = h('form', { class: 'composer', onsubmit: (e) => { e.preventDefault(); add(); } },
    input,
    h('button', { type: 'submit', class: 'send', 'aria-label': 'Añadir tarea' }, icon('plus', 18)));

  const tabs = h('div', { class: 'segmented tareas-tabs', role: 'tablist', 'aria-label': 'Vista de tareas' },
    VISTAS.map(([k, label]) => h('button', {
      type: 'button', role: 'tab', id: `tab-${k}`, 'aria-selected': String(k === vista),
      'aria-controls': 'tareas-panel', tabindex: k === vista ? '0' : '-1',
      onclick: () => go({ vista: k }),
      onkeydown: (e) => {
        const i = VISTAS.findIndex(([x]) => x === vista);
        const j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
        if (j !== null && VISTAS[j]) { e.preventDefault(); go({ vista: VISTAS[j][0] }); }
      },
    }, label)));

  const panel = h('div', { id: 'tareas-panel', role: 'tabpanel', 'aria-labelledby': `tab-${vista}`, class: 'tareas-panel' });

  const head = pageHead({
    eyebrow, title: startFolder ? startFolder.nombre : 'Tareas',
    menu: () => {
      const f = currentFolder();
      return [
        { icon: 'folder', label: 'Nueva carpeta', run: newFolder },
        f ? { icon: 'edit', label: 'Renombrar carpeta', run: renameCurrent } : null,
        f ? { icon: 'trash', label: 'Eliminar carpeta', danger: true, run: deleteCurrent } : null,
      ].filter(Boolean);
    },
  });
  const titleEl = head.querySelector('h1');
  const folderRow = h('div', { class: 'tf-row', role: 'group', 'aria-label': 'Carpetas' });

  container.replaceChildren(h('div', { class: 'tareas-view' },
    head,
    composer,
    folderRow,
    tabs, panel));

  // ---- Parte dinámica: etiquetas + listas
  let showFolder = true;
  function group(label, tasks, { alert = false, showDate = true } = {}) {
    return h('section', { class: 'tareas-group' },
      h('h2', { class: `section-label${alert ? ' alert' : ''}` }, label),
      h('ul', { class: 'task-list' }, tasks.map((t) => taskRow(t, { showDate, showFolder }))));
  }

  /** Fila de carpetas: «Todas», una píldora por carpeta (con sus pendientes) y «+ Carpeta». */
  function paintFolders(all, folder) {
    const folders = getFolders();
    const counts = pendingByFolder(folders, all);
    const pill = (label, on, onclick, extra = {}) => h('button', {
      type: 'button', class: `tag-toggle tf-pill${on ? ' on' : ''}`, 'aria-pressed': String(on), onclick, ...extra,
    }, label);
    folderRow.replaceChildren(...[
      folders.length ? pill('Todas', !folder, () => go({ carpeta: null }), { id: 'tf-todas' }) : null,
      folders.map((f) => pill([icon('folder', 15), h('span', {}, f.nombre),
        counts.get(f.id) ? h('span', { class: 'tf-count' }, String(counts.get(f.id)), h('span', { class: 'sr-only' }, ' pendientes')) : null],
      folder?.id === f.id, () => go({ carpeta: folder?.id === f.id ? null : f.id }), { dataset: { carpeta: f.id } })),
      h('button', { type: 'button', class: 'tag-toggle tf-pill tf-add', id: 'tf-nueva', onclick: newFolder,
        'aria-label': 'Nueva carpeta' }, icon('plus', 15), folders.length ? 'Carpeta' : 'Nueva carpeta'),
    ].flat().filter(Boolean));
  }

  function paint() {
    const today = todayISO();
    const folder = currentFolder();
    const all = store.list('tasks');
    paintFolders(all, folder);
    titleEl.textContent = folder ? folder.nombre : 'Tareas';
    showFolder = !folder;
    const inScope = folder ? all.filter((t) => t.carpetaId === folder.id) : all;
    const tags = allTags();
    const byTag = (t) => (!tagFilter || (t.tags || []).includes(tagFilter)) && (!asisFilter || !!t.asistente);
    const anyAsis = asisFilter || inScope.some((t) => t.asistente);
    const visible = inScope.filter(byTag);
    const pending = visible.filter((t) => !t.done);
    const overdue = pending.filter(isOverdue);

    // Resumen
    eyebrow.textContent = pending.length
      ? `${plural(pending.length, 'pendiente', 'pendientes')}${overdue.length ? ` · ${plural(overdue.length, 'vencida', 'vencidas')}` : ''}`
      : 'Todo al día';

    // Filtro por etiqueta
    const tagNames = tagFilter && !tags.includes(tagFilter) ? [...tags, tagFilter] : tags;
    const tagRow = tagNames.length || anyAsis
      ? h('div', { class: 'tag-filter', role: 'group', 'aria-label': 'Filtrar por etiqueta' },
          anyAsis ? h('button', {
            type: 'button', class: `tag-toggle${asisFilter ? ' on' : ''}`, 'aria-pressed': String(asisFilter), id: 'tareas-filtro-asistente',
            onclick: () => go({ asistente: !asisFilter }),
          }, 'Del asistente') : null,
          tagNames.map((t) => h('button', {
            type: 'button', class: `tag-toggle${t === tagFilter ? ' on' : ''}`, 'aria-pressed': String(t === tagFilter),
            onclick: () => go({ tag: t === tagFilter ? null : t }),
          }, `#${t}`)))
      : null;

    // Grupos según la vista
    const groups = [];
    let emptyTitle, emptyHint, emptyIcon = 'tareas';
    if (vista === 'hoy') {
      const od = sortTasks(overdue);
      const td = sortTasks(pending.filter((t) => t.due === today));
      if (od.length) groups.push(group('Vencidas', od, { alert: true }));
      if (td.length) groups.push(group('Hoy', td, { showDate: false }));
      emptyTitle = 'Nada pendiente para hoy';
      emptyHint = 'Disfruta del respiro o apunta algo arriba.';
      emptyIcon = 'hoy';
    } else if (vista === 'proximas') {
      const future = sortTasks(pending.filter((t) => t.due && t.due > today));
      const days = new Map();
      future.forEach((t) => { if (!days.has(t.due)) days.set(t.due, []); days.get(t.due).push(t); });
      days.forEach((list, iso) => groups.push(group(dayLabel(iso), list, { showDate: false })));
      emptyTitle = 'No hay tareas próximas';
      emptyHint = 'Prueba con «examen el viernes» en la caja de arriba.';
      emptyIcon = 'calendario';
    } else {
      const od = sortTasks(overdue);
      const td = sortTasks(pending.filter((t) => t.due === today));
      const up = sortTasks(pending.filter((t) => t.due && t.due > today));
      const nd = sortTasks(pending.filter((t) => !t.due));
      if (od.length) groups.push(group('Vencidas', od, { alert: true }));
      if (td.length) groups.push(group('Hoy', td, { showDate: false }));
      if (up.length) groups.push(group('Próximas', up));
      if (nd.length) groups.push(group('Sin fecha', nd));
      emptyTitle = 'Todavía no hay tareas';
      emptyHint = 'Escribe la primera en la caja de arriba.';
    }
    if (asisFilter && !tagFilter) { emptyTitle = 'Sin tareas del asistente'; emptyHint = 'Quita el filtro para ver el resto.'; }
    if (tagFilter) { emptyTitle = `Sin tareas con #${tagFilter}`; emptyHint = 'Quita el filtro para ver el resto.'; }
    else if (folder && !inScope.some((t) => !t.done)) {
      emptyTitle = `«${folder.nombre}» está vacía`;
      emptyHint = 'Escribe arriba y la tarea se guardará en esta carpeta.';
      emptyIcon = 'folder';
    }

    const main = groups.length
      ? h('div', { class: 'card tareas-card' }, groups)
      : h('div', { class: 'card' }, h('div', { class: 'empty' }, icon(emptyIcon, 36), h('strong', {}, emptyTitle), emptyHint));

    // Completadas (en «Hoy», solo las de hoy)
    let done = visible.filter((t) => t.done);
    if (vista === 'hoy') done = done.filter((t) => t.doneAt && toISO(new Date(t.doneAt)) === today);
    done.sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
    let completed = null;
    if (done.length) {
      const list = h('ul', { class: 'task-list', id: 'tareas-done', hidden: !completedOpen }, done.map((t) => taskRow(t, { compact: true, showFolder })));
      const toggle = h('button', {
        type: 'button', class: 'completed-toggle', 'aria-expanded': String(completedOpen), 'aria-controls': 'tareas-done',
        onclick: () => {
          completedOpen = !completedOpen;
          toggle.setAttribute('aria-expanded', String(completedOpen));
          list.hidden = !completedOpen;
        },
      }, icon('chevronDown', 16, 'chev'), `Completadas (${done.length})`);
      completed = h('section', { class: 'tareas-completed' }, toggle, h('div', { class: 'card tareas-card' }, list));
    }

    panel.replaceChildren(...[tagRow, main, completed].filter(Boolean));
  }

  paint();
  const unsub = store.subscribe('tasks', paint);
  // Las carpetas viven en los ajustes (pueden cambiar desde otro dispositivo).
  let lastFolders = JSON.stringify(getFolders());
  const unsubSet = store.subscribe('settings', () => {
    const now = JSON.stringify(getFolders());
    if (now !== lastFolders) { lastFolders = now; paint(); }
  });

  // Atajo «n»: enfoca la caja de captura cuando no se está escribiendo.
  const onKey = (e) => {
    if (e.key !== 'n' || e.ctrlKey || e.metaKey || e.altKey) return;
    const el = e.target;
    if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return;
    if (document.querySelector('.overlay')) return; // hay una hoja abierta
    e.preventDefault();
    input.focus();
  };
  document.addEventListener('keydown', onKey);

  return () => { unsub(); unsubSet(); document.removeEventListener('keydown', onKey); };
}
