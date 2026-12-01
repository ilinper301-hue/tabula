import test from 'node:test';
import assert from 'node:assert/strict';
import { foriModo, canSendFori, planFori, urlForiCharta, tituloEnvio, envioFori, cortesFicha, svgConFuentes, FORI_MAX_COMP } from '../js/fori-model.js';

const pdf = { id: 'a', titulo: 'Sumas', tipo: 'application/pdf', fileId: 'f1' };
const img = { id: 'b', titulo: 'Foto', tipo: 'image/jpeg', fileId: 'f2' };
const ficha = { id: 'c', titulo: 'Ficha', tipo: 'text/html', fileId: 'f3' };
const word = { id: 'd', titulo: 'Acta', nombreArchivo: 'acta.docx', fileId: 'f4' };
const enlace = { id: 'e', titulo: 'Web', enlace: 'https://ejemplo.es' };
const chId = { id: 'g', titulo: 'Restas', charta: { id: 'ch1', tipos: [] } };
const chComp = { id: 'h', titulo: 'Letras', charta: { comp: { actividades: [{ tipo: 'x' }] } } };

test('qué documentos se pueden mandar a Fori', () => {
  assert.equal(foriModo(pdf), 'pdf');
  assert.equal(foriModo(img), 'imagen');
  assert.equal(foriModo(ficha), 'ficha');
  assert.equal(foriModo(chId), 'charta');
  assert.equal(foriModo(chComp), 'charta');
  assert.equal(foriModo({ charta: {} }), null);
  assert.equal(canSendFori(word), false);
  assert.equal(canSendFori(enlace), false);
  assert.equal(canSendFori(null), false);
});

test('una sola ficha de Charta va por Charta (con «Solución»)', () => {
  assert.deepEqual(planFori([chId]).url, '../Fori/?ficha=ch1');
  assert.equal(planFori([chId]).via, 'charta');
  assert.match(planFori([chComp]).url, /^\.\.\/Fori\/\?comp=[A-Za-z0-9_-]+$/);
  // con otros documentos, todo junto por la base compartida
  const p = planFori([pdf, chId, word]);
  assert.equal(p.via, 'docs');
  assert.deepEqual(p.docs.map((d) => d.id), ['a', 'g']);
  assert.equal(p.saltados, 1);
  // composición demasiado larga para la dirección
  const largo = { titulo: 'L', charta: { comp: { actividades: [{ t: 'x'.repeat(FORI_MAX_COMP) }] } } };
  assert.equal(urlForiCharta(largo), null);
  assert.equal(planFori([largo]).via, 'docs');
  assert.equal(planFori([word]).docs.length, 0);
});

test('título y registro del envío', () => {
  assert.equal(tituloEnvio([pdf]), 'Sumas');
  assert.equal(tituloEnvio([pdf, img, ficha]), 'Sumas + 2 más');
  const r = envioFori('T', [], 5);
  assert.deepEqual(r, { v: 1, app: 'tabula', ts: 5, titulo: 'T', archivos: [] });
});

test('cortes de una ficha larga sin partir líneas', () => {
  assert.deepEqual(cortesFicha(500, 1000), [0, 500]);
  assert.deepEqual(cortesFicha(2500, 1000), [0, 1000, 2000, 2500]);
  // una línea de 990 a 1010: se corta antes de ella
  assert.deepEqual(cortesFicha(1500, 1000, [[980, 990], [990, 1010]]), [0, 990, 1500]);
  // nada que deje cortar por encima del 60 %: se corta a la altura de la página
  assert.deepEqual(cortesFicha(1500, 1000, [[100, 1200]]), [0, 1000, 1500]);
  // ninguna página pasa de la altura útil
  const cs = cortesFicha(5000, 1017, Array.from({ length: 250 }, (_, i) => [i * 20, i * 20 + 18]));
  cs.slice(1).forEach((c, i) => assert.ok(c - cs[i] <= 1017 && c > cs[i]));
  assert.equal(cs.at(-1), 5000);
});

test('fuentes dentro del SVG de Charta', () => {
  const s = svgConFuentes('<svg viewBox="0 0 10 10"><text>a</text></svg>', '@font-face{font-family:A;src:url(data:x)}');
  assert.match(s, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 10 10"><defs><style>@font-face/);
  assert.equal(svgConFuentes('no', 'x'), 'no');
});
