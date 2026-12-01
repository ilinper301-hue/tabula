// Tabula · «Mostrar en Fori»: lógica pura (sin DOM), probada con Node.
//
// Contrato con Fori (ver ECOSISTEMA.md, «Puentes»):
//   - Una sola ficha de Charta → se abre Fori con ?ficha=ID o ?comp=… (Fori se la pide a Charta y llega con «Solución»).
//   - Lo demás → Tabula guarda el envío en su base IndexedDB «tabula-afori» (almacén «envio», clave «ultimo») y abre
//     Fori con ?tabula=docs:  { v:1, app:'tabula', ts, titulo, archivos:[{ nombre, tipo, blob }] }
//     tipo 'application/pdf' (cada página → una página de Fori) o 'image/…' (una página; las fichas HTML y las de
//     Charta van ya convertidas en imágenes de A4: JPEG las fichas, SVG con sus fuentes las de Charta).
import { kindOf } from './documents.js';
import { b64urlCodificar } from './charta.js';

export const FORI_URL = '../Fori/';
export const FORI_DB = 'tabula-afori';
export const FORI_STORE = 'envio';
export const FORI_KEY = 'ultimo';
export const FORI_MAX_COMP = 8000; // Fori recorta ?comp= a 8000 caracteres

// A4 a 96 ppp con márgenes de 14 mm (igual que «Imprimir juntos»)
export const A4 = { w: 794, h: 1123, m: 53 };

/** Cómo se manda un documento a Fori: 'pdf' | 'imagen' | 'ficha' | 'charta' | null (no se puede). */
export function foriModo(doc) {
  if (!doc) return null;
  if (doc.charta) return doc.charta.id || (doc.charta.comp && Array.isArray(doc.charta.comp.actividades)) ? 'charta' : null;
  const k = kindOf(doc);
  return ['pdf', 'imagen', 'ficha'].includes(k) ? k : null;
}
export const canSendFori = (doc) => !!foriModo(doc);
export const FORI_NO = 'Fori muestra PDF, imágenes, fichas y fichas de Charta. Para Word, hojas de cálculo o presentaciones, guárdalas como PDF y súbelas.';

/** Dirección de Fori para una sola ficha de Charta (con «Solución»), o null si la composición es demasiado larga. */
export function urlForiCharta(doc) {
  const c = (doc && doc.charta) || {};
  if (c.id) return `${FORI_URL}?ficha=${encodeURIComponent(c.id)}`;
  if (!c.comp) return null;
  const comp = b64urlCodificar(JSON.stringify(c.comp));
  return comp.length <= FORI_MAX_COMP ? `${FORI_URL}?comp=${comp}` : null;
}
export const urlForiDocs = () => `${FORI_URL}?tabula=docs`;

/**
 * Plan de envío. docs en el orden elegido.
 * → { via: 'charta', url } si es una sola ficha de Charta que Fori puede pedir a Charta;
 *   { via: 'docs', docs, saltados } en otro caso (saltados: los que no se pueden mandar).
 */
export function planFori(docs) {
  const list = (docs || []).filter(Boolean);
  const ok = list.filter(canSendFori);
  if (ok.length === 1 && foriModo(ok[0]) === 'charta') {
    const url = urlForiCharta(ok[0]);
    if (url) return { via: 'charta', url, docs: ok, saltados: list.length - 1 };
  }
  return { via: 'docs', docs: ok, saltados: list.length - ok.length };
}

/** Título del envío: «Ficha 1», «Ficha 1 + 2 más». */
export function tituloEnvio(docs) {
  const t = (docs[0] && docs[0].titulo) || 'Documento';
  return docs.length > 1 ? `${t} + ${docs.length - 1} más` : t;
}

/** Registro que lee Fori. */
export const envioFori = (titulo, archivos, ts = Date.now()) => ({ v: 1, app: 'tabula', ts, titulo: String(titulo || '').slice(0, 120), archivos });

/**
 * Dónde cortar una ficha larga en páginas sin partir líneas de texto ni imágenes.
 * @param alto altura total (px) · @param pagina altura útil de una página
 * @param bloques [[arriba, abajo]] de cada línea de texto, imagen… (no se cortan por dentro)
 * @returns cortes [0, …, alto]; cada página va de cortes[i] a cortes[i+1] (como mucho `pagina`)
 */
export function cortesFicha(alto, pagina, bloques = []) {
  const H = Math.max(1, Math.ceil(Number(alto) || 0));
  const P = Math.max(50, Number(pagina) || 1000);
  const bs = (bloques || []).filter((b) => Array.isArray(b) && b[1] > b[0]);
  const corta = (y) => bs.some(([a, b]) => a < y - 0.5 && b > y + 0.5);
  const out = [0];
  let y0 = 0;
  while (H - y0 > P + 1) {
    let y = y0 + P;
    // el corte más bajo posible que no parta nada, sin bajar de 60 % de la página
    const cand = [y, ...bs.map(([, b]) => Math.ceil(b)).filter((b) => b > y0 + P * 0.6 && b < y0 + P)].sort((a, b) => b - a);
    y = cand.find((c) => !corta(c)) ?? y0 + P;
    out.push(y); y0 = y;
  }
  out.push(H);
  return out;
}

/** Mete las fuentes (@font-face ya con data:) dentro de un SVG de Charta y le da tamaño en px si no lo tiene. */
export function svgConFuentes(svg, fontsCss = '') {
  let s = String(svg || '');
  if (!/^<svg[\s>]/.test(s)) return s;
  if (!/^<svg[^>]*\sxmlns=/.test(s)) s = s.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
  if (fontsCss) s = s.replace(/^(<svg[^>]*>)/, `$1<defs><style>${fontsCss.replace(/</g, '\\3C ')}</style></defs>`);
  return s;
}
