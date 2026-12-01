// Tabula · pruebas de las carpetas de Tareas (lógica pura).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanFolderName, normalizeFolders, findFolderByName, addFolder, renameFolder, removeFolder,
  folderOf, tasksInFolder, pendingByFolder,
} from '../js/tasks-folders.js';

const base = [{ id: 'a', nombre: 'Lengua' }, { id: 'b', nombre: 'Matemáticas' }];

test('carpetas: nombre limpio y lista válida', () => {
  assert.equal(cleanFolderName('  Tema   3  '), 'Tema 3');
  assert.equal(cleanFolderName('x'.repeat(60)).length, 40);
  assert.deepEqual(normalizeFolders(null), []);
  assert.deepEqual(normalizeFolders([{ id: 'a', nombre: 'Lengua' }, { id: 'c', nombre: 'lengua' }, { id: 'a', nombre: 'Otra' }, { nombre: 'Sin id' }, { id: 'd', nombre: '  ' }]),
    [{ id: 'a', nombre: 'Lengua' }]);
});

test('carpetas: crear sin duplicar (mayúsculas y tildes)', () => {
  const r = addFolder(base, 'Reuniones', 'c');
  assert.equal(r.existed, false);
  assert.deepEqual(r.folders.map((f) => f.nombre), ['Lengua', 'Matemáticas', 'Reuniones']);
  const dup = addFolder(base, '  matematicas ', 'z');
  assert.equal(dup.existed, true);
  assert.equal(dup.folder.id, 'b');
  assert.equal(dup.folders, base);
  assert.equal(addFolder(base, '   ', 'z').folder, null);
  assert.equal(findFolderByName(base, 'LENGUA').id, 'a');
  assert.equal(findFolderByName(base, 'Lengua', 'a'), null);
});

test('carpetas: renombrar y eliminar', () => {
  assert.deepEqual(renameFolder(base, 'a', 'Lengua castellana').folders[0], { id: 'a', nombre: 'Lengua castellana' });
  assert.equal(renameFolder(base, 'a', 'lengua').ok, true);          // misma carpeta, otras mayúsculas
  assert.equal(renameFolder(base, 'a', 'Matematicas').reason, 'existe');
  assert.equal(renameFolder(base, 'a', '').reason, 'vacio');
  assert.equal(renameFolder(base, 'x', 'Algo').reason, 'no-existe');
  assert.deepEqual(removeFolder(base, 'a'), [{ id: 'b', nombre: 'Matemáticas' }]);
});

test('carpetas: tareas de cada carpeta y pendientes', () => {
  const tasks = [
    { id: 1, carpetaId: 'a', done: false }, { id: 2, carpetaId: 'a', done: true },
    { id: 3, carpetaId: 'b', done: false }, { id: 4, carpetaId: 'borrada', done: false }, { id: 5, done: false },
  ];
  assert.equal(folderOf(base, tasks[0]).nombre, 'Lengua');
  assert.equal(folderOf(base, tasks[3]), null);   // carpeta borrada en otro dispositivo
  assert.equal(folderOf(base, tasks[4]), null);
  assert.deepEqual(tasksInFolder(tasks, 'a').map((t) => t.id), [1, 2]);
  assert.deepEqual([...pendingByFolder(base, tasks)], [['a', 1], ['b', 1]]);
});
