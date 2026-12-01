// Tabula · «Mostrar en Fori»: prepara los documentos y abre Fori (pizarra, mismo origen: ../Fori/).
// Contrato y lógica pura en js/fori-model.js. Todo se hace en el dispositivo; no se sube nada.
import { toast } from './ui.js';
import { fichaAPaginas } from './fori-raster.js';
import { abrirCharta, hojasDeFicha } from './charta-hojas.js';
import { CHARTA_URL } from './charta.js';
import { fetchBlob } from './views/documentos/common.js';
import { FORI_DB, FORI_STORE, FORI_KEY, FORI_NO, foriModo, planFori, tituloEnvio, envioFori, urlForiDocs, svgConFuentes } from './fori-model.js';

export { canSendFori, FORI_NO } from './fori-model.js';

function guardarEnvio(rec) {
  return new Promise((resolve, reject) => {
    const q = indexedDB.open(FORI_DB, 1);
    q.onupgradeneeded = () => { if (!q.result.objectStoreNames.contains(FORI_STORE)) q.result.createObjectStore(FORI_STORE); };
    q.onerror = () => reject(q.error);
    q.onsuccess = () => {
      const db = q.result;
      const t = db.transaction(FORI_STORE, 'readwrite');
      t.objectStore(FORI_STORE).put(rec, FORI_KEY); // sustituye (y borra) el envío anterior
      t.oncomplete = () => { db.close(); resolve(); };
      t.onerror = t.onabort = () => { db.close(); reject(t.error || new Error('envío')); };
    };
  });
}

const aDataUrl = (blob) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(fr.error); fr.readAsDataURL(blob); });

// ---------- Charta (varias o junto a otros documentos): sus hojas SVG con las fuentes dentro ----------
async function fuentesCharta(rules) {
  const base = new URL(`${CHARTA_URL}dist/index.html`, location.href);
  const out = [];
  for (const r of rules) {
    let t = r, ok = true;
    for (const [, q, u] of [...r.matchAll(/url\((['"]?)([^'")]+)\1\)/g)]) {
      if (u.startsWith('data:')) continue;
      try { t = t.replace(u, await aDataUrl(await (await fetch(new URL(u, base))).blob())); } catch { ok = false; }
    }
    if (ok) out.push(t);
  }
  return out.join('\n');
}

const svgBlob = (svg) => new Blob([svg], { type: 'image/svg+xml' });

/**
 * Manda los documentos a Fori (en este orden) y lo abre en otra pestaña.
 * Llamar directamente desde el toque (para que el navegador deje abrir la pestaña).
 */
export async function mostrarEnFori(docs) {
  const plan = planFori(docs);
  if (!plan.docs.length) { toast(FORI_NO); return false; }
  // La pestaña se abre ya (desde el toque); si el navegador no deja, se va en esta misma.
  let win = null;
  try { win = window.open('', '_blank'); } catch {}
  if (win) { try { win.document.title = 'Fori'; win.document.body.innerHTML = '<p style="font:18px system-ui,sans-serif;padding:24px;color:#555">Preparando para Fori…</p>'; } catch {} }
  const ir = (url) => { if (win && !win.closed) win.location.href = url; else location.href = url; };

  if (plan.via === 'charta') { ir(plan.url); return true; }

  const archivos = [];
  let charta = null, fonts = '';
  const fallos = [];
  try {
    for (let i = 0; i < plan.docs.length; i++) {
      const d = plan.docs[i];
      if (plan.docs.length > 1) toast(`Preparando ${i + 1} de ${plan.docs.length}: ${d.titulo}`);
      try {
        const modo = foriModo(d);
        if (modo === 'charta') {
          if (!charta) { charta = await abrirCharta(); fonts = await fuentesCharta(charta.fonts); }
          hojasDeFicha(charta.api, d).forEach((svg, n) => archivos.push({ nombre: `${d.titulo} ${n + 1}.svg`, tipo: 'image/svg+xml', blob: svgBlob(svgConFuentes(svg, fonts)) }));
          continue;
        }
        const blob = await fetchBlob(d);
        if (!blob) { fallos.push(d.titulo); continue; }
        if (modo === 'pdf') archivos.push({ nombre: d.nombreArchivo || `${d.titulo}.pdf`, tipo: 'application/pdf', blob });
        else if (modo === 'imagen') archivos.push({ nombre: d.nombreArchivo || d.titulo, tipo: blob.type && blob.type.startsWith('image/') ? blob.type : (d.tipo || 'image/png'), blob });
        else if (modo === 'ficha') (await fichaAPaginas(await blob.text())).forEach((jpg, n) => archivos.push({ nombre: `${d.titulo} ${n + 1}.jpg`, tipo: 'image/jpeg', blob: jpg }));
      } catch (e) { console.warn(e); fallos.push(d.titulo); }
    }
  } finally { if (charta) charta.cerrar(); }

  if (!archivos.length) {
    if (win) try { win.close(); } catch {}
    toast(fallos.length ? `No se pudo preparar «${fallos[0]}» para Fori` : FORI_NO);
    return false;
  }
  try { await guardarEnvio(envioFori(tituloEnvio(plan.docs), archivos)); } catch (e) {
    console.warn(e);
    if (win) try { win.close(); } catch {}
    toast('No se pudo pasar a Fori (falta espacio en el dispositivo)');
    return false;
  }
  const avisos = [];
  if (plan.saltados) avisos.push(`${plan.saltados} no se ${plan.saltados === 1 ? 'puede' : 'pueden'} mostrar en Fori`);
  if (fallos.length) avisos.push(`no se pudo preparar «${fallos[0]}»${fallos.length > 1 ? ` y ${fallos.length - 1} más` : ''}`);
  if (avisos.length) toast(`Abriendo Fori (${avisos.join('; ')})`);
  ir(urlForiDocs());
  return true;
}
