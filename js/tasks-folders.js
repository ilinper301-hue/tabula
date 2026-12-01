// Tabula · carpetas de Tareas (lógica pura, sin DOM ni store: se prueba con Node).
//
// Las carpetas se guardan en el ajuste sincronizado `taskFolders` como [{ id, nombre }]
// (en el orden de creación) y cada tarea apunta a la suya con `carpetaId`.
// Una tarea cuyo `carpetaId` ya no existe (carpeta borrada en otro dispositivo) cuenta como «sin carpeta».

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Nombre escrito por el usuario → nombre limpio (sin espacios sobrantes, 40 caracteres como mucho). */
export function cleanFolderName(text) {
  return String(text || '').trim().replace(/\s+/g, ' ').slice(0, 40);
}

/** Lista guardada → lista válida (descarta entradas rotas y nombres repetidos). */
export function normalizeFolders(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set(), ids = new Set(), out = [];
  for (const f of list) {
    if (!f || typeof f.id !== 'string' || !f.id || ids.has(f.id)) continue;
    const nombre = cleanFolderName(f.nombre);
    if (!nombre || seen.has(norm(nombre))) continue;
    seen.add(norm(nombre)); ids.add(f.id);
    out.push({ id: f.id, nombre });
  }
  return out;
}

/** Carpeta con ese nombre (sin distinguir mayúsculas ni tildes), o null. */
export function findFolderByName(folders, nombre, exceptId = null) {
  const n = norm(cleanFolderName(nombre));
  return n ? folders.find((f) => f.id !== exceptId && norm(f.nombre) === n) || null : null;
}

/**
 * Añade una carpeta. Si ya existe una igual, devuelve esa (no duplica «Lengua» y «lengua»).
 * @returns {{ folders, folder, existed }}  folder = null si el nombre está vacío
 */
export function addFolder(folders, nombre, id) {
  const clean = cleanFolderName(nombre);
  if (!clean) return { folders, folder: null, existed: false };
  const prev = findFolderByName(folders, clean);
  if (prev) return { folders, folder: prev, existed: true };
  const folder = { id, nombre: clean };
  return { folders: [...folders, folder], folder, existed: false };
}

/**
 * Cambia el nombre de una carpeta.
 * @returns {{ folders, ok, reason? }}  reason: 'vacio' | 'existe' | 'no-existe'
 */
export function renameFolder(folders, id, nombre) {
  const clean = cleanFolderName(nombre);
  if (!clean) return { folders, ok: false, reason: 'vacio' };
  if (!folders.some((f) => f.id === id)) return { folders, ok: false, reason: 'no-existe' };
  if (findFolderByName(folders, clean, id)) return { folders, ok: false, reason: 'existe' };
  return { folders: folders.map((f) => (f.id === id ? { ...f, nombre: clean } : f)), ok: true };
}

/** Quita una carpeta de la lista (las tareas se tratan aparte con tasksInFolder). */
export const removeFolder = (folders, id) => folders.filter((f) => f.id !== id);

/** Carpeta de una tarea, o null si no tiene o ya no existe. */
export function folderOf(folders, task) {
  const id = task && task.carpetaId;
  return id ? folders.find((f) => f.id === id) || null : null;
}

/** Tareas que están en la carpeta `id`. */
export const tasksInFolder = (tasks, id) => tasks.filter((t) => t.carpetaId === id);

/** Pendientes por carpeta: Map id → número. */
export function pendingByFolder(folders, tasks) {
  const m = new Map(folders.map((f) => [f.id, 0]));
  for (const t of tasks) if (!t.done && m.has(t.carpetaId)) m.set(t.carpetaId, m.get(t.carpetaId) + 1);
  return m;
}
