// Vista de escritorio. El visor conserva la página al editar una impresión.
import { h, icon } from '../../ui.js';
import { store } from '../../store.js';
import { kindOf, canPrint } from '../../documents.js';
import { getFile, loadPdfJs } from '../../files.js';
import { printDoc, openDoc, thumb } from './common.js';

function control(label, glyph, onclick) {
  return h('button', { type: 'button', class: 'icon-btn', title: label, 'aria-label': label, onclick }, icon(glyph, 18));
}

function preview(doc) {
  let task, pdf, page = 1, disposed = false, rendering = false, url;
  const stage = h('div', { class: 'dv-stage', role: 'status' }, 'Cargando vista previa…');
  const prev = control('Página anterior', 'chevronLeft', () => draw(page - 1));
  const next = control('Página siguiente', 'chevronRight', () => draw(page + 1));
  const count = h('span', { 'aria-live': 'polite' });
  const zoom = h('button', { type: 'button', class: 'link-btn', hidden: true, onclick: () => {
    if (dialog.open) dialog.close();
    else { dialog.append(view); dialog.showModal(); zoom.textContent = 'Reducir'; zoom.focus(); }
  } }, 'Ampliar');
  const bar = h('div', { class: 'dv-bar' }, prev, count, next, zoom);
  const view = h('div', { class: 'dv-view' }, stage, bar);
  const dialog = h('dialog', { class: 'dv-large', 'aria-label': 'Documento ampliado', onclose: () => {
    frame.prepend(view); zoom.textContent = 'Ampliar'; zoom.focus();
  } });
  const frame = h('div', { class: 'dv-frame' }, view, dialog);
  prev.hidden = next.hidden = true;

  function failed() {
    stage.replaceChildren(h('span', {}, 'Vista previa no disponible'),
      h('button', { class: 'btn', onclick: () => openDoc(doc) }, 'Abrir documento'));
    prev.hidden = next.hidden = zoom.hidden = true;
    count.textContent = '';
    if (dialog.open) dialog.close();
  }

  async function draw(n) {
    if (rendering || !pdf || n < 1 || n > pdf.numPages) return;
    rendering = prev.disabled = next.disabled = true;
    try {
      const sheet = await pdf.getPage(n);
      const size = sheet.getViewport({ scale: 1 });
      const viewport = sheet.getViewport({ scale: 1800 / Math.max(size.width, size.height) });
      const canvas = h('canvas', { width: Math.ceil(viewport.width), height: Math.ceil(viewport.height),
        'aria-label': doc.titulo + ' · Página ' + n });
      await sheet.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
      sheet.cleanup();
      if (disposed) return;
      stage.replaceChildren(canvas);
      page = n;
      count.textContent = page + ' de ' + pdf.numPages;
      prev.hidden = next.hidden = zoom.hidden = false;
      prev.disabled = page === 1;
      next.disabled = page === pdf.numPages;
    } catch { if (!disposed) failed(); }
    finally { rendering = false; }
  }

  async function load() {
    const kind = kindOf(doc);
    if (!['pdf', 'imagen'].includes(kind)) {
      stage.replaceChildren(thumb(doc), h('button', { class: 'btn', onclick: () => openDoc(doc) }, 'Abrir documento'));
      return;
    }
    const blob = await getFile(doc.fileId);
    if (disposed) return;
    if (!blob) return failed();
    if (kind === 'imagen') {
      url = URL.createObjectURL(blob);
      stage.replaceChildren(h('img', { src: url, alt: doc.titulo, onerror: failed }));
      zoom.hidden = false;
      return;
    }
    const lib = await loadPdfJs();
    const data = await blob.arrayBuffer();
    if (disposed) return;
    task = lib.getDocument({ data, isEvalSupported: false });
    pdf = await task.promise;
    if (!disposed) await draw(1);
  }
  load().catch(() => { if (!disposed) failed(); });
  return { frame, destroy() {
    disposed = true;
    if (dialog.open) dialog.close();
    if (url) URL.revokeObjectURL(url);
    task?.destroy().catch(() => {});
  } };
}

export function printPanel(onOpen, onMark) {
  const el = h('aside', { class: 'dv-panel', 'aria-label': 'Vista previa de impresión', hidden: true });
  let active, viewer, file;
  const title = h('button', { type: 'button', class: 'dv-title', title: 'Ver ficha', onclick: () => onOpen(active.documentoId) });
  const save = patch => store.update('impresiones', active.id, patch);
  function setCopies(value) {
    const n = Math.min(99, Math.max(1, Math.round(Number(value) || active.copias || 1)));
    copies.value = n;
    if (n !== active.copias) save({ copias: n });
  }
  const copies = h('input', { type: 'number', min: 1, max: 99, 'aria-label': 'Copias',
    onchange: e => setCopies(e.target.value), onkeydown: e => { if (e.key === 'Enter') e.target.blur(); } });
  const color = h('select', { class: 'input', 'aria-label': 'Color', onchange: e => save({ color: e.target.value === 'color' }) },
    h('option', { value: 'mono' }, 'Blanco y negro'), h('option', { value: 'color' }, 'Color'));
  const settings = h('div', { class: 'dv-settings' }, 'Copias',
    h('div', { class: 'dv-step' }, control('Una copia menos', 'minus', () => setCopies(Math.max(1, +copies.value - 1))),
      copies, control('Una copia más', 'plus', () => setCopies(+copies.value + 1))), color);
  const print = h('button', { class: 'btn btn-primary', onclick: async () => {
    const doc = store.get('documentos', active.documentoId);
    if (!doc) return;
    print.disabled = true;
    // El navegador no distingue cancelar de imprimir. Se marca por separado.
    try { await (canPrint(doc) ? printDoc(doc) : openDoc(doc)); }
    finally { print.disabled = false; }
  } });
  const mark = h('button', { class: 'btn', onclick: () => onMark(active) }, icon('check', 17), 'Marcar como impreso');
  const hint = h('small', {}, 'Confirma las copias y el color en la ventana de impresión.');
  const footer = h('div', { class: 'dv-footer' }, settings, hint, h('div', { class: 'dv-actions' }, print, mark));

  function show(item, doc) {
    if (!item) {
      viewer?.destroy(); viewer = active = null;
      el.hidden = true; el.replaceChildren();
      return;
    }
    if (active?.id !== item.id || file !== doc.fileId) {
      viewer?.destroy();
      viewer = preview(doc);
      file = doc.fileId;
      el.replaceChildren(title, viewer.frame, footer);
    }
    active = item;
    el.hidden = false;
    title.replaceChildren(h('span', {}, doc.titulo || doc.nombreArchivo || 'Documento'), h('span', {}, 'Ver ficha'));
    copies.value = item.copias || 1;
    color.value = item.color ? 'color' : 'mono';
    mark.hidden = settings.hidden = hint.hidden = item.estado === 'impreso';
    print.replaceChildren(icon(canPrint(doc) ? 'printer' : 'external', 17), doc.charta ? 'Imprimir en Charta' : canPrint(doc) ? 'Imprimir' : 'Abrir');
  }
  return { el, show };
}
