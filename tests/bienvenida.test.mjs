// Asistente de primer uso: la marca «hecho» viaja con la cuenta (ajuste sincronizado)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leer = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('onboardingDone es un ajuste sincronizado (no local)', () => {
  const m = leer('js/store.js').match(/LOCAL_ONLY_SETTINGS = new Set\(\[([^\]]*)\]/);
  assert.ok(m);
  assert.ok(!m[1].includes('onboardingDone'));
  assert.ok(m[1].includes("'onboarding'"));   // el progreso paso a paso sigue siendo local
});

test('al terminar o saltar se guarda la marca de cuenta', () => {
  const c = leer('js/views/bienvenida/common.js');
  assert.match(c, /ONBOARDING_DONE = 'onboardingDone'/);
  assert.match(c, /st\.done \|\| st\.skipped/);
});

test('needsOnboarding respeta la marca antes que nada', () => {
  const b = leer('js/views/bienvenida.js');
  assert.ok(b.indexOf("getSetting('onboardingDone')") > -1);
  assert.ok(b.indexOf("getSetting('onboardingDone')") < b.indexOf("getSetting('onboarding', null)"));
});

test('tras iniciar sesión se espera a los ajustes de la cuenta', () => {
  assert.match(leer('js/views/entrada.js'), /st\.ajustesListos/);
  const s = leer('js/sync.js');
  assert.match(s, /ajustesListos: true/);
  assert.match(s, /ajustesListos: false/);
  assert.match(s, /setSetting\('onboardingDone', true\)/);   // migra dispositivos que ya lo habían hecho
});
