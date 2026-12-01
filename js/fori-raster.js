// Tabula · convierte una ficha HTML en imágenes de página A4 para Fori, dibujándola en un lienzo.
// (No se usa <foreignObject>: el navegador marcaría el lienzo como «contaminado» y Fori no podría exportarlo.)
// Se dibuja lo habitual en una ficha: fondos, bordes (también redondeados y discontinuos), texto, viñetas
// y números de listas, imágenes y dibujos SVG. Sombras, degradados, transformaciones y recortes se omiten.
import { sanitizeHtml } from './fichas.js';
import { A4, cortesFicha } from './fori-model.js';

const px = (v) => parseFloat(v) || 0;
const visible = (c) => c && c !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(c);

function cargarImg(src) {
  return new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
}
const aDataUrl = (blob) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(fr.error); fr.readAsDataURL(blob); });

/** Ficha HTML → [Blob JPEG de cada página A4]. */
export async function fichaAPaginas(html) {
  const cw = A4.w - 2 * A4.m, ch = A4.h - 2 * A4.m;
  const doc = new DOMParser().parseFromString(sanitizeHtml(html), 'text/html');
  doc.querySelectorAll('script, iframe, object, embed').forEach((e) => e.remove());
  doc.querySelectorAll('style').forEach((s) => { s.textContent = s.textContent.replace(/@page[^{]*\{(?:[^{}]|\{[^{}]*\})*\}/gi, ''); });
  // Imágenes de fuera → dentro (si se puede), para poder dibujarlas sin contaminar el lienzo
  for (const img of doc.querySelectorAll('img[src]')) {
    const src = img.getAttribute('src') || '';
    if (src.startsWith('data:')) continue;
    try { img.setAttribute('src', await aDataUrl(await (await fetch(src)).blob())); } catch { img.removeAttribute('src'); }
  }
  const base = doc.createElement('style');
  base.textContent = 'html{background:#fff}body{margin:0}';
  doc.head.prepend(base);

  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true'); frame.tabIndex = -1;
  frame.setAttribute('sandbox', 'allow-same-origin'); // sin scripts
  frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${cw}px;height:${ch}px;border:0;visibility:hidden`;
  try {
    await new Promise((resolve) => { frame.onload = resolve; frame.srcdoc = '<!doctype html>' + doc.documentElement.outerHTML; document.body.append(frame); });
    const d = frame.contentDocument, w = frame.contentWindow;
    await Promise.all([...d.images].map((im) => (im.complete ? null : new Promise((r) => { im.onload = im.onerror = r; }))));
    try { await d.fonts.ready; } catch {}
    await new Promise((r) => setTimeout(r, 150));

    const alto = Math.max(1, Math.ceil(Math.max(d.documentElement.scrollHeight, d.body.scrollHeight)));
    const s = Math.min(2, Math.sqrt(15e6 / (cw * alto))); // escala (sin pasarse del tamaño máximo de un lienzo en iPad)
    const cv = d.createElement('canvas'); // en el documento de la ficha, para usar sus fuentes
    cv.width = Math.round(cw * s); cv.height = Math.round(alto * s);
    const ctx = cv.getContext('2d');
    ctx.scale(s, s);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, alto);
    const bloques = await dibujar(d, w, ctx, cw, alto, ch);

    const cortes = cortesFicha(alto, ch, bloques);
    const out = [];
    for (let i = 0; i + 1 < cortes.length; i++) {
      const y = cortes[i], hh = cortes[i + 1] - y;
      const pg = document.createElement('canvas');
      pg.width = Math.round(A4.w * s); pg.height = Math.round(A4.h * s);
      const p = pg.getContext('2d');
      p.fillStyle = '#fff'; p.fillRect(0, 0, pg.width, pg.height);
      p.drawImage(cv, 0, Math.round(y * s), cv.width, Math.round(hh * s), Math.round(A4.m * s), Math.round(A4.m * s), cv.width, Math.round(hh * s));
      out.push(await new Promise((r) => pg.toBlob(r, 'image/jpeg', 0.9)));
      pg.width = pg.height = 0;
    }
    cv.width = cv.height = 0;
    return out.filter(Boolean);
  } finally { frame.remove(); }
}

function camino(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (r > 0 && ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); else ctx.rect(x, y, w, h);
}

// Dibuja el documento de la ficha en ctx. Devuelve los bloques [arriba, abajo] que no conviene partir.
async function dibujar(d, w, ctx, cw, alto, ch) {
  const bloques = [];
  const add = (r) => { if (r.height > 0 && r.height < alto) bloques.push([r.top, r.bottom]); };
  const bg = w.getComputedStyle(d.body).backgroundColor;
  if (visible(bg)) { ctx.fillStyle = bg; ctx.fillRect(0, 0, cw, alto); }
  const range = d.createRange();
  const contador = new WeakMap(); // número de cada <li> en su <ol>

  const recorrer = async (el, oculto) => {
    const cs = w.getComputedStyle(el);
    if (cs.display === 'none') return;
    const hid = oculto || cs.visibility === 'hidden' || px(cs.opacity) === 0 && cs.opacity !== '';
    const r = el.getBoundingClientRect();
    const tag = el.tagName.toLowerCase();
    if (!hid && el !== d.body && el !== d.documentElement && r.width > 0 && r.height > 0) {
      const rad = px(cs.borderTopLeftRadius);
      if (visible(cs.backgroundColor)) { ctx.fillStyle = cs.backgroundColor; camino(ctx, r.left, r.top, r.width, r.height, rad); ctx.fill(); }
      bordes(ctx, cs, r, rad);
      // cajas con borde o fondo (y filas de tabla) que caben de sobra en una página: mejor no partirlas
      if (r.height < ch * 0.4 && (tag === 'tr' || visible(cs.backgroundColor) || ['Top', 'Bottom'].some((k) => px(cs[`border${k}Width`]) > 0 && cs[`border${k}Style`] !== 'none'))) add(r);
      if (cs.display === 'list-item') vineta(ctx, el, cs, r, contador);
    }
    if (tag === 'img') {
      add(r);
      if (!hid && el.complete && el.naturalWidth) { try { ctx.drawImage(el, r.left, r.top, r.width, r.height); } catch {} }
      return;
    }
    if (tag === 'svg') {
      add(r);
      if (!hid && r.width && r.height) {
        const c = el.cloneNode(true);
        c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        c.setAttribute('width', r.width); c.setAttribute('height', r.height);
        if (!c.getAttribute('color')) c.setAttribute('color', cs.color);
        const im = await cargarImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c)));
        if (im) { try { ctx.drawImage(im, r.left, r.top, r.width, r.height); } catch {} }
      }
      return;
    }
    if (tag === 'canvas' || tag === 'video') { add(r); return; }
    if (tag === 'input' || tag === 'textarea' || tag === 'select') {
      add(r);
      const v = tag === 'select' ? (el.selectedOptions[0]?.textContent || '') : el.value;
      if (!hid && v && el.type !== 'checkbox' && el.type !== 'radio') {
        ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; ctx.fillStyle = cs.color; ctx.textBaseline = 'middle';
        ctx.fillText(v, r.left + px(cs.paddingLeft) + px(cs.borderLeftWidth), r.top + r.height / 2, r.width);
      }
      return;
    }
    for (const n of el.childNodes) {
      if (n.nodeType === 1) await recorrer(n, hid);
      else if (n.nodeType === 3 && n.textContent.trim()) texto(n, cs, hid);
    }
  };

  const texto = (n, cs, hid) => {
    const t = n.textContent;
    ctx.font = `${cs.fontStyle} ${cs.fontVariant === 'small-caps' ? 'small-caps ' : ''}${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.fillStyle = cs.color;
    ctx.textBaseline = 'alphabetic';
    const tr = cs.textTransform;
    const subrayado = /underline/.test(cs.textDecorationLine || cs.textDecoration);
    const tachado = /line-through/.test(cs.textDecorationLine || cs.textDecoration);
    for (const m of t.matchAll(/\S+/g)) {
      range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
      const rects = [...range.getClientRects()].filter((x) => x.width > 0);
      if (!rects.length) continue;
      rects.forEach((x) => add(x));
      if (hid) continue;
      let word = m[0];
      if (tr === 'uppercase') word = word.toUpperCase(); else if (tr === 'lowercase') word = word.toLowerCase();
      else if (tr === 'capitalize') word = word[0].toUpperCase() + word.slice(1);
      if (rects.length > 1) { // palabra partida (guion): cada trozo en su línea
        let i = 0;
        for (const x of rects) {
          let j = i + 1;
          while (j < word.length && ctx.measureText(word.slice(i, j + 1)).width <= x.width + 1) j++;
          pinta(word.slice(i, j), x, subrayado, tachado); i = j;
        }
      } else pinta(word, rects[0], subrayado, tachado);
    }
  };
  const pinta = (word, x, sub, tach) => {
    const mt = ctx.measureText(word);
    const asc = mt.fontBoundingBoxAscent ?? mt.actualBoundingBoxAscent ?? x.height * 0.8;
    const des = mt.fontBoundingBoxDescent ?? mt.actualBoundingBoxDescent ?? x.height * 0.2;
    const y = x.top + (x.height - (asc + des)) / 2 + asc;
    ctx.fillText(word, x.left, y, Math.max(x.width * 1.05, 1));
    if (sub || tach) {
      const yy = sub ? y + Math.max(1, des * 0.4) : y - asc * 0.3;
      ctx.fillRect(x.left, yy, Math.min(mt.width, x.width * 1.05), Math.max(1, x.height / 18));
    }
  };

  await recorrer(d.documentElement, false);
  return bloques;
}

function bordes(ctx, cs, r, rad) {
  const lados = ['Top', 'Right', 'Bottom', 'Left'].map((k) => ({ w: px(cs[`border${k}Width`]), st: cs[`border${k}Style`], c: cs[`border${k}Color`] }));
  const hay = lados.filter((l) => l.w > 0 && l.st !== 'none' && l.st !== 'hidden' && visible(l.c));
  if (!hay.length) return;
  const dash = (l) => (l.st === 'dashed' ? [l.w * 3, l.w * 2] : l.st === 'dotted' ? [l.w, l.w * 1.5] : []);
  const iguales = hay.length === 4 && hay.every((l) => l.w === hay[0].w && l.c === hay[0].c && l.st === hay[0].st);
  ctx.save();
  if (iguales) {
    const l = hay[0];
    ctx.strokeStyle = l.c; ctx.lineWidth = l.w; ctx.setLineDash(dash(l));
    camino(ctx, r.left + l.w / 2, r.top + l.w / 2, r.width - l.w, r.height - l.w, Math.max(0, rad - l.w / 2));
    ctx.stroke();
  } else {
    const [t, ri, b, le] = lados;
    const linea = (l, x1, y1, x2, y2) => {
      if (!(l.w > 0 && l.st !== 'none' && l.st !== 'hidden' && visible(l.c))) return;
      ctx.strokeStyle = l.c; ctx.lineWidth = l.w; ctx.setLineDash(dash(l));
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    };
    linea(t, r.left, r.top + t.w / 2, r.right, r.top + t.w / 2);
    linea(b, r.left, r.bottom - b.w / 2, r.right, r.bottom - b.w / 2);
    linea(le, r.left + le.w / 2, r.top, r.left + le.w / 2, r.bottom);
    linea(ri, r.right - ri.w / 2, r.top, r.right - ri.w / 2, r.bottom);
  }
  ctx.restore();
}

// Viñeta o número de un <li> (los ::marker no se pueden leer)
function vineta(ctx, el, cs, r, contador) {
  const tipo = cs.listStyleType;
  if (!tipo || tipo === 'none' || cs.listStyleImage !== 'none') return;
  const ol = el.parentElement;
  let n = 1;
  if (ol) {
    const prev = contador.get(ol);
    n = prev == null ? (parseInt(ol.getAttribute('start'), 10) || 1) : prev + 1;
    if (el.hasAttribute('value')) n = parseInt(el.getAttribute('value'), 10) || n;
    contador.set(ol, n);
  }
  const abc = (k, may) => { let s = ''; for (; k > 0; k = Math.floor((k - 1) / 26)) s = String.fromCharCode(97 + ((k - 1) % 26)) + s; return may ? s.toUpperCase() : s; };
  const txt = { disc: '•', circle: '◦', square: '▪', decimal: `${n}.`, 'lower-alpha': `${abc(n)}.`, 'lower-latin': `${abc(n)}.`, 'upper-alpha': `${abc(n, true)}.`, 'upper-latin': `${abc(n, true)}.` }[tipo];
  if (!txt || cs.listStylePosition === 'inside') return;
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  ctx.fillStyle = cs.color; ctx.textBaseline = 'alphabetic';
  const mt = ctx.measureText(txt);
  const asc = mt.fontBoundingBoxAscent ?? px(cs.fontSize) * 0.8;
  const des = mt.fontBoundingBoxDescent ?? px(cs.fontSize) * 0.2;
  const lh = cs.lineHeight === 'normal' ? (asc + des) * 1.15 : px(cs.lineHeight);
  const y = r.top + px(cs.paddingTop) + px(cs.borderTopWidth) + (lh - (asc + des)) / 2 + asc;
  ctx.fillText(txt, r.left - mt.width - px(cs.fontSize) * 0.4, y);
}
