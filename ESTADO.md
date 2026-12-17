# Estado de Tabula

Documento vivo. **Cada chat que trabaje en Tabula lo lee al empezar y lo actualiza al terminar**
(sección «Últimos cambios» arriba del todo, y «Pendiente» / «Problemas conocidos» si cambian).

_Última actualización: 2026-12-17_

## Resumen

Cuaderno docente (PWA, HTML + JS sin compilación) para maestros de Primaria en Andalucía.
Publicada con GitHub Pages desde `main` (raíz). Datos en el dispositivo (IndexedDB/localStorage) y,
con sesión de Google, en Firebase (proyecto `mis-apps-educativas`, compartido con Barri, Lectori, Charta…).
Módulos y estructura: ver `README.md`.

## Últimos cambios

- **2026-12-17 · Para imprimir en ordenador**. Desde 1000 px, lista y visor con páginas, ampliación,
  copias y color por encargo. En el visor se marca como impreso por separado. Confirmar las opciones
  en el diálogo del sistema. Se conserva la selección múltiple y el diseño móvil.
  `js/views/documentos/queue.js`, `visor.js`, `css/documentos.css` y caché v62. Prueba en Chromium
  con PDF.js 3.11.174 local (`tests/visor.py`). Pendiente probar con impresora física.

- **2026-12-17 · Bienvenida y diseño**. Solo se abre automáticamente con cuenta si Firebase confirma
  un alta nueva. Se descartan rutas antiguas y al salir se limpia la preferencia de invitado.
  Cambios en `js/sync.js`, `js/app.js` y vistas de entrada y bienvenida. Pruebas con Firebase simulado
  en `tests/acceso.py`. Entrada, Hoy, Más y navegación en `css/app.css` y `css/extra.css`. Caché v61.

- **2026-12-03 · «Para imprimir»: seleccionar e imprimir juntos · Charta respeta «más ejercicios»**
  - La cola ya tiene selección como la biblioteca: pulsación larga en una tarjeta (o «⋯ → Seleccionar» estando en esa
    pestaña), se tocan los demás en orden y la barra ofrece «Impresos» (marcar) e «Imprimir juntos». Tras imprimir, pregunta
    si marcarlos como impresos. Archivos: `js/views/documentos/queue.js`, `js/views/documentos.js`.
  - Fichas de Charta en «Imprimir juntos» (y Fori): `chartaOpciones()` no pasaba `cantidad: 'mas'` («más ejercicios»),
    así que salían menos ejercicios que en Charta. Ahora coincide con `opcionesDeComp` de Charta (test de contrato de Charta OK).
    Prueba nueva en `tests/combinar.test.mjs`. `sw.js` → `tabula-v60`. **Sin probar en navegador** (Chrome sin cabeza no permitido en este chat).
  - **A probar en el móvil:** en «Para imprimir», mantener pulsada una tarjeta, tocar otra e «Imprimir juntos»; y una ficha
    de Charta con «más ejercicios» impresa junto a otra (debe salir igual que en Charta).

- **2026-12-01 · Documentos: «Para imprimir» con tarjetas como la biblioteca**
  - La cola deja de ser una lista con miniaturas pequeñas: cada documento es una tarjeta igual que en Biblioteca (miniatura
    grande, título, copias/caras/color, fecha y grupo, nota), con «⋯» arriba a la derecha y el botón «Imprimir»/«Abrir» abajo.
    Se mantienen las secciones (Atrasados, Hoy, Mañana…) y «Imprimir lo de hoy».
  - Archivos: `js/views/documentos/queue.js`, `css/documentos.css` (fuera los estilos `.dc-rows`/`.dc-row`; nuevos `.dc-qcard*`).
    `sw.js` → `tabula-v59`. Probado en Chrome sin cabeza a 360 y 390 px.
  - **A probar en el móvil:** pestaña «Para imprimir»: ver las tarjetas, imprimir una y usar «⋯».

- **2026-12-01 · Tareas: carpetas**
  - Fila de carpetas bajo la caja de captura: «Todas», una píldora por carpeta (con sus pendientes) y «+ Carpeta».
    Al abrir una carpeta, el título pasa a ser su nombre, las pestañas Hoy/Próximas/Todas solo muestran sus tareas y lo que
    se escribe arriba se guarda en ella. «⋯»: Nueva carpeta, Renombrar y Eliminar (las tareas no se borran: pasan a
    «Sin carpeta»; toast con «Deshacer»). En el editor de la tarea, campo «Carpeta» (con «Carpeta nueva…»). Fuera de la
    carpeta (y en «Hoy»), cada tarea lleva un indicador con el nombre de su carpeta.
  - Datos: ajuste sincronizado `taskFolders` = `[{ id, nombre }]`; cada tarea guarda `carpetaId`. Nombres sin duplicar
    (mayúsculas/tildes). Una tarea cuya carpeta ya no existe cuenta como «sin carpeta». URL `#/tareas?carpeta=ID`.
  - Archivos: `js/tasks-folders.js` (lógica pura, `tests/tareas-carpetas.test.mjs`), `js/tasks-model.js`, `js/views/tareas.js`,
    `css/tareas.css`. `sw.js` → `tabula-v58`. **Sin probar en navegador** (no se pudo abrir Chrome sin cabeza en este chat).
  - **A probar en el móvil:** crear «Lengua», escribir una tarea dentro, mover otra desde su editor, renombrar y eliminar
    (con «Deshacer»); comprobar que las carpetas aparecen en otro dispositivo con la misma cuenta.

- **2026-12-01 · Documentos: «Mostrar en Fori»**
  - En la ficha de un documento («⋯ → Mostrar en Fori») y en la selección (botón «Fori», en el orden elegido). Abre Fori en otra
    pestaña y cada página llega como página de la pizarra para escribir encima. Vale para PDF, imágenes, fichas HTML y fichas de
    Charta; Word, hojas, presentaciones y enlaces no (la opción sale desactivada con la explicación).
  - Una sola ficha de Charta va por Charta (`?ficha=ID` / `?comp=…`) y llega con «Solución». Lo demás: Tabula lo guarda en su
    IndexedDB `tabula-afori` y abre `../Fori/?tabula=docs` (contrato en `ECOSISTEMA.md`). Las fichas HTML se dibujan en un lienzo
    (`js/fori-raster.js`: fondos, bordes, texto, listas, imágenes y SVG; sin sombras ni degradados) y se cortan en A4 sin partir
    líneas ni cajas (`cortesFicha`). Las de Charta van como SVG con sus fuentes dentro.
  - Archivos: `js/fori-model.js` (lógica pura, `tests/fori.test.mjs`), `js/fori.js`, `js/fori-raster.js`, icono `pizarra`;
    en Fori, `src/js/05j-tabula-docs.js` (+ `pdfToPages` en `05d-insertar.js`). Probado en Chrome con imagen, ficha larga y
    Charta real; el PDF no (pdf.js necesita conexión). `sw.js` → `tabula-v57`.
  - **A probar en el móvil/PDI:** Tabula y Fori en el **mismo navegador** (por ejemplo, Tabula abierto en la PDI): un PDF,
    una ficha de Claude y una de Charta, solos y seleccionando varios.

- **2026-11-27 · Asistente de primer uso: solo una vez por cuenta**
  - Antes «hecho/saltado» estaba solo en el dispositivo (`onboarding`, local), así que en cada dispositivo o tras cerrar
    sesión volvía a salir. Ahora hay un ajuste sincronizado `onboardingDone` (sube a `meta/settings` de la cuenta):
    lo guarda `saveState` al terminar o saltar; `needsOnboarding()` lo mira primero. Al iniciar sesión, un dispositivo que ya
    lo había hecho sube la marca (`js/sync.js`), y `entrada.js` espera a `ajustesListos` (ajustes de la nube aplicados)
    antes de decidir. Pruebas: `tests/bienvenida.test.mjs`. `sw.js` → `tabula-v56`.
  - **A probar en el móvil:** entrar con tu cuenta en un dispositivo/navegador nuevo → no debe salir el asistente.

- **2026-11-18 · Documentos: «Mover» a carpeta en la selección**
  - Nueva acción «Mover» en la barra de selección: hoja con las carpetas existentes (un toque mueve), «Carpeta nueva»
    («Crear y mover») y «Sacar de la carpeta». Toast con «Deshacer». Si se escribe una carpeta que ya existe con otras
    mayúsculas o sin tildes, se usa la existente. Al cerrar con Escape, el foco vuelve a «Mover».
  - Lógica pura `folderName` y `moveToFolderPlan` (`js/documents.js`); pruebas en `tests/documentos.test.mjs`;
    `tests/desbordamiento.py` mide también la hoja. Vista en `js/views/documentos/library.js`, estilos `.dc-move-*`.
    `sw.js` → `tabula-v55`.

- **2026-11-15 · Reglas de Firestore: bloque de Lexi**
  - `firestore.rules`: bloque nuevo `lexico/{uid}` y `lexico/{uid}/alu/{id}` (solo el dueño, sin sesiones anónimas, campos y
    tamaño limitados). No cambia ninguna regla de las otras apps. Prueba de estructura en `tests/reglas.test.mjs`.
  - **Pendiente de Iván:** publicarlas en Firebase → Firestore → Reglas (hasta entonces Lexi no puede sincronizar).

- **2026-11-12 · Charta (su fase 1): «Mis frases» una sola vez y enlaces largos**
  - Charta guarda ahora «Mis frases» una vez en la composición (`comp.misFrases`) y no en cada actividad (el enlace de vuelta
    pasa de hasta 36 KB a unos 4 KB; antes Tabula rechazaba los de más de 20 KB). `chartaOpciones()` (`js/combine-model.js`)
    las reparte por las actividades al dibujar en «Imprimir juntos»; las composiciones antiguas siguen igual.
  - Si aun así el enlace pasara de 6 KB, llega `compLocal: true` y la composición viene en `localStorage['charta:aTabula']`:
    `compDeCharta()` en `js/charta.js` (comprueba el título) y `recibirDeCharta()` en `js/app.js`. Pruebas en
    `tests/charta.test.mjs` y `tests/combinar.test.mjs`. `sw.js` → `tabula-v54`.
- **2026-11-12 · Calendario (mes) y Charta en «Imprimir juntos»**
  - *Calendario, vista Mes*: el mes y el año son ahora el título grande («Julio 2026»; «Calendario» pasa a la línea pequeña).
    Los días de meses vecinos que se ven en la rejilla (p. ej. 29 y 30 de junio) se pueden tocar y muestran su información
    (en el móvil, el detalle de abajo; en pantallas anchas, la hoja del día). Antes, al tocarlos volvía al día 1 del mes.
  - *Documentos*: las fichas de Charta (con su composición guardada) ya se pueden elegir en «Imprimir juntos» y en «Imprimir
    lo de hoy → Todo junto», mezcladas con PDF, imágenes y fichas. Se dibujan con el motor de Charta (`js/charta-hojas.js`
    abre `../Charta/dist/` en un iframe oculto y usa `Charta.generar`/`Charta.hojas`): una variante, sin nombres, una copia
    en blanco (las copias se eligen al imprimir). Lógica pura `chartaOpciones`/`chartaPages`/`isChartaComb` en `js/combine-model.js`.
    «Uno a uno» sigue sin incluirlas (se abren en Charta). Probado en Chrome con Charta real (PDF de 2 páginas, tipografía correcta).
    `sw.js` → `tabula-v53`.
- **2026-11-12 · Rediseño, fase 6 (repaso final)**
  - Medidas en Chrome (claro y oscuro; 390, 768 y 1280 px; 16 rutas): sin desbordes ni errores de JS. Foco y Escape de
    hojas y menús (Añadir, contexto, «⋯») comprobados: el foco entra, se cierra con Escape y vuelve al botón.
  - Borradas 23 reglas CSS de clases que ya no usa ningún archivo (`brand-*`, `nav-sep`, `side-spacer`, `list-item`,
    `gr-back`, `pg-back`, `cb-informes-btn`, `cb-inf-back`, `au-hoy-*`, `tu-banner*`, `tu-cover-top/pct`).
  - `README.md`: sección «Diseño de la interfaz». `sw.js` → `tabula-v52`. **Rediseño terminado.**
- **2026-11-12 · Rediseño, fase 5 (resto de pantallas)**
  - *Calendario*: «‹ Hoy ›» y Semana/Mes/Horario en una sola fila en el móvil; el aviso del calendario escolar es una línea
    «Falta el calendario escolar… Cargarlo» (desaparece al cargarlo); fuera el «+ Evento» de cada día: se toca la cabecera del día.
  - *En clase*: al entrar (sin `?herramienta=`) hay una rejilla de 6 herramientas con icono; dentro, «‹ Herramientas» + nombre
    (las pestañas solo se ven en pantallas anchas y en modo pizarra). Dictar y Modo pizarra ya estaban en «⋯».
  - *Tutoría → Familias*: el filtro es una píldora «Sin tutoría · N» (activa/desactiva) y el resumen una línea con barra fina.
  - *Hoy*: sin cambios (ya no tiene botón de reloj; En clase está en «⋯»).
  - Estados vacíos más cortos en Programas, Códigos, Alumnado, Diario y Resultados de Encuestas. Programas, Encuestas, Códigos,
    Grupos y Tareas ya usaban la cabecera única desde la fase 1.
  - Archivos: `js/views/calendario.js`, `js/views/aula.js`, `js/views/tutoria/familias.js`, `js/views/ajustes/calendario-escolar.js`,
    `css/calendario.css`, `css/aula.css`, `css/tutoria.css`. `sw.js` → `tabula-v51`. Sin ruta que desborde a 360/390.
- **2026-11-12 · Rediseño, fase 4 (Ajustes y «Más»)**
  - *Ajustes* es ahora un índice de 7 filas con subpantallas en `#/ajustes/<seccion>` (Perfil · Apariencia · Evaluación ·
    Curso · Seguridad · Cuenta y datos · Ayuda), cada una con «‹ Ajustes» para volver. Cada sección crea solo lo suyo
    (y limpia sus suscripciones). Apariencia incluye la barra inferior; Curso, calendario escolar y nuevo curso;
    Seguridad, bloqueo y acceso de asistente; Cuenta y datos, sesión, estado de tus datos y restaurar copia.
    El router (`parseHash` en `js/app.js`) pasa la subsección como `?seccion=`; la búsqueda y los enlaces
    (Encuestas «Ir a Ajustes», «Revisar» del asistente, «Ir a Cuenta…») van directos a su sección.
    Lógica pura en `js/ajustes-model.js`; vista en `js/views/ajustes.js`.
  - *Más*: cuadrícula de 2 columnas con icono y nombre (sin descripciones), apps amigas en fila de 4, y «Ajustes» + «Barra
    inferior» al final; cabe entera en 390 × 844 con la barra inferior visible.
  - *Recordatorio de copia*: desaparece el aviso flotante; ahora es una línea discreta en «Hoy» («Aún no tienes copia… ·
    Hacer copia» → `#/ajustes/cuenta`, con ✕ que lo silencia una semana). Mismas condiciones que antes (sin cuenta, con
    datos, más de 30 días sin copia).
  - Pruebas: `tests/ajustes.test.mjs`; `tests/desbordamiento.py` mide también las 7 subpantallas de Ajustes.
    `sw.js` → `tabula-v50`.
- **2026-11-12 · Rediseño, fase 3 (Cuaderno y Planificación)**
  - *Barra de contexto compartida*: una sola fila «1º Demo · Matemáticas · 1.ª ev. ▾» en la línea superior de la cabecera
    (no ocupa piso propio). Abre una hoja con Grupo · Evaluación · Área (primero las áreas con cuaderno/situaciones);
    cada toque se aplica al momento y «Listo» queda fijo abajo. Sustituye al desplegable de grupo, las píldoras de área
    (y su «+ Área») y el selector de trimestre. La última elección se comparte entre ambas vistas.
    Archivos: `js/contexto-model.js` (lógica pura), `js/views/contexto.js` (barra y hoja), estilos `.ctx-*` y `.ph-ctx` en `css/app.css`.
  - *Cuaderno*: «+ Actividad» y «⋯» (Configurar, Importar notas de Calculi, Exportar a CSV, Informes del grupo,
    «Anotar con niveles / con notas» con Deshacer). Bajo la cabecera solo el segmentado Actividades / Criterios / Competencias.
    Con los datos de ejemplo a 390 px la tabla sube de 243 a 164 px: 10 filas visibles en vez de 8.
  - *Planificación*: «Nueva situación» como acción principal; segmentado Situaciones / Programación. La evaluación de la
    barra manda en la línea de tiempo (fuera su selector propio) y en las tarjetas («Situaciones · 1.ª evaluación», con
    enlaces a las otras evaluaciones que tengan situaciones). La URL lleva `ev`; una situación nueva nace en esa evaluación.
    Programación (semana/mes) no cambia. Fuera `openAreaPicker`.
  - Pruebas: `tests/contexto.test.mjs`; `tests/desbordamiento.py` mide también la hoja de contexto y el «⋯» del Cuaderno.
    `sw.js` → `tabula-v49`.
- **2026-11-11 · Rediseño, fase 2 (Documentos)**
  - Cabecera: una sola acción «Añadir» que abre una hoja (Subir archivo · Google Drive · Enlace · Crear ficha (Charta) ·
    Pegar de Claude, cada una con su icono y explicación); el estado vacío usa el mismo botón. «⋯» → Seleccionar.
    Arrastrar, pegar y «Compartir → Tabula» siguen igual.
  - Biblioteca: buscador + «Filtros» (con contador) que abre una hoja con orden, favoritos, carpeta, etiqueta, tipo y grupo;
    bajo el buscador solo las píldoras de filtros activos con ✕. Fuera el desplegable de orden, la impresora y la fila de píldoras.
  - Selección: pulsación larga en una tarjeta (sin menú del sistema; desplazar no selecciona) o «⋯ → Seleccionar».
    Barra con «Imprimir juntos» y «Eliminar» (con confirmación y «Deshacer»); acciones en `SEL_ACTIONS`. Sale con ✕ o Escape.
  - Ficha: principal «Imprimir» (o «Abrir enlace» / «Abrir»; Charta: «Imprimir» que abre Charta), secundario «Programar»,
    y en «⋯» Abrir, Descargar, Ver en Drive y Eliminar. Carpeta, etiquetas, grupo, área, copias y notas plegados en «Detalles».
  - Para imprimir: un único «Imprimir lo de hoy» (si hay varios combinables pregunta «Uno a uno» / «Todo junto (doble cara)»;
    con uno, directo). Cada fila: «Imprimir» (o «Abrir») + «⋯» (Marcar como impreso, Editar, Quitar de la cola).
  - Lógica pura: `activeFilters`, `clearFilter`, `toggleOrdered`, `queueItemsOf` (`js/documents.js`), `printTodayPlan`
    (`js/combine-model.js`); pruebas en `tests/documentos.test.mjs`. `tests/desbordamiento.py` mide también las hojas abiertas.
    Iconos nuevos `clipboard` y `filter` en `js/ui.js`. `sw.js` → `tabula-v48`.
- **2026-11-11 · Rediseño, fase 1 (piezas comunes y cabecera única)**
  - Piezas nuevas en `js/ui-kit.js`: `pageHead` (línea superior + título; a la derecha solo acción principal y «⋯»),
    `openMenu` (menú «⋯» accesible) y `openActionSheet` (hoja de acciones sobre `openSheet`). Todas las vistas usan
    `pageHead`; lo que sobraba en las cabeceras va al «⋯» (Documentos: Crear ficha, Pegar de Claude, Drive, Enlace;
    Cuaderno: Configurar, Calculi, Exportar; Hoy: En clase; En clase: Dictar y Modo pizarra; Grupo y Programa: Editar…).
    Documentos ya no desborda a 390 px.
  - Guía rápida: ya no es una tarjeta; es «¿Cómo funciona?» en la cabecera (o en «⋯») y abre una hoja. Sin
    «Entendido / Desactivar»; el interruptor de Ajustes sigue mandando. `js/guide.js`, `js/views/ajustes/guia.js`.
  - `css/app.css`: escala `--s-1…--s-6`, botón normal con relleno suave sin borde (`btn-outline` para contorno),
    lista sin tarjeta (`.list`), estilos de menú y hoja de acciones.
  - Pruebas: `tests/diseno.test.mjs`; comprobación en navegador `tests/desbordamiento.py` (ninguna ruta desborda a 360/390).
- **2026-11-11 · Plan de rediseño**: análisis de la interfaz en móvil y plan por fases en `PLAN-DISENO.md`
  (más minimalista: una acción principal por pantalla, menos botones, Documentos primero). Sin cambios de código.
- **2026-11-11 · Borrados que reaparecían y cambio de cuenta**
  - *Marcas de borrado*: lo borrado con la cuenta asociada pero sin conexión con la nube se apunta
    (`tabula:v1:borrados`) y al reconectar se borra también de la nube (salvo que allí se editara después).
    Deshacer quita la marca. Además se guarda desde cuándo hay cambios sin enviar (`tabula:v1:dirtySince`,
    con 10 min de margen): lo que no está en la nube y es anterior se borró en otro dispositivo y ya no revive.
    Al combinar se pregunta al servidor (`getDocsFromServer`, 8 s); si no responde, se usa la caché y se sube
    todo lo que falte (más vale que algo reviva que perderlo). Restaurar una copia sin conexión sube todo.
    Lógica pura en `planCombinar` / `nuevoDesde` (`js/datos-model.js`); `js/store.js`, `js/sync.js`.
  - *Entrar con otra cuenta*: si el dispositivo tiene cambios sin subir de la cuenta anterior, ya no se borran:
    no entra y Ajustes → Cuenta avisa con «Descargar copia», «Entrar con la cuenta anterior», «Cancelar» o
    «Borrar y entrar» (con doble confirmación). Sin cambios pendientes, todo sigue igual. Se guarda el correo
    de la cuenta (`syncEmail`, solo local). Archivos: `js/sync.js` (`resolverCambioCuenta`),
    `js/views/ajustes/cambio-cuenta.js`, `js/views/ajustes.js`.
  - Probado en Chrome sin cabeza con un Firebase simulado (reconectar con borrados, otra cuenta, forzar).
- **2026-11-11 · Seguridad de los datos (auditoría)**
  - *Cerrar sesión ya no borra a ciegas*: `signOutAndClear` espera `waitForPendingWrites` (8 s máx.) y revisa red,
    estado de error, cambios sin combinar y archivos sin subir. Si no puede asegurar que todo está en la nube, no cierra
    sesión ni borra: avisa con los motivos y ofrece «Descargar copia», «Volver a comprobar», «Cancelar» o
    «Borrar de todos modos». En la pantalla de bloqueo igual, pero sin copia (saltaría el PIN) y el PIN solo se quita
    si de verdad se borra. Archivos: `js/datos-model.js` (lógica pura), `js/sync.js` (`pendingStatus`),
    `js/views/ajustes/cerrar-sesion.js`, `js/views/ajustes/copia.js`, `tests/datos.test.mjs`.
    De paso: se veía la palabra «null» en Ajustes → Cuenta con sesión iniciada; corregido.
  - *IndexedDB que falla ya no deja la app «vacía»*: `store.ready()` distingue «no existe» (modo antiguo en
    localStorage, sin aviso) de «existe pero falló» (`decidirAlmacen`). Si este dispositivo ya guardaba en IndexedDB
    (marca `tabula:v1:almacen`), la app no arranca ni sincroniza ni escribe: pantalla «No puedo leer tus datos.
    No añadas nada y reintenta» con botón Reintentar. Si nunca la usó, sigue en localStorage con una franja de aviso.
    Además: tiempo límite de 10 s al abrir, y franja «No puedo guardar tus cambios» si un guardado falla a mitad de
    sesión (antes solo iba a la consola). Estado en `store.almacen`, `store.onAlmacen`, `store.reintentar()`.
    Archivos: `js/store.js`, `js/views/almacen-aviso.js`, `js/datos-model.js`, `css/extra.css`.
  - *Ajustes → «Estado de tus datos»*: última copia, almacenamiento protegido (sí/no, con «Pedir protección»),
    espacio usado, sincronización y cambios por subir («Ninguno» / «Sí» / «Sin confirmar»), con «Hacer copia ahora».
    La tarjeta «Copia de seguridad» queda solo para restaurar. Al arrancar se pide `navigator.storage.persist()`
    sin molestar (en Firefox, que pregunta, solo desde el botón). Archivos: `js/views/ajustes/estado-datos.js`,
    `js/datos-model.js` (`filasEstado`), `js/app.js`, `css/app.css`.
- **2026-11-11 · Documentos → «Imprimir juntos»**: elegir varios documentos (PDF, imágenes, fichas HTML)
  e imprimirlos en un solo trabajo, en el orden elegido; con «Doble cara» en la ventana de impresión salen
  uno por delante y otro por detrás del mismo folio. Opción «Cada documento en una hoja nueva» (añade blancas).
  Desde la Biblioteca (botón «Imprimir juntos», selección por toques) y desde «Para imprimir» (lo de hoy).
  Archivos: `js/combine-model.js` (lógica pura, probada), `js/views/documentos/combine.js` (hoja e impresión).
  Los PDF se rasterizan con pdf.js a ~200 ppp; las fichas HTML van en shadow DOM declarativo dentro de un iframe sin scripts.
- **Antes**: integración con Charta (crear fichas desde Tabula y recibirlas como documentos), notas de Calculi
  en el Cuaderno, códigos cifrados, informe para la Junta de evaluación, apps amigas (Barri, Lectori, Fori),
  Drive en Documentos, dictado por voz, pruebas automáticas. Detalle en `git log`.

## Pendiente / ideas

- **Rediseño**: terminado (fases 1 a 6).
  Fase 3: la vista «Informes» del Cuaderno conserva su propio desplegable de grupo y segmentado (sin tocar). Pendiente de la fase 1: la guía «desplegada dentro de los estados vacíos»
  (tampoco se puso en los de Documentos). Documentos: la pulsación larga solo está probada en Chrome con toque simulado;
  falta probarla en iPhone/iPad y Android reales.
- **Datos (de la auditoría, sin hacer)**:
  - La copia de seguridad se arma entera en memoria (`createBackup`/`makeZip`/`readZip`): con muchos archivos puede
    agotar la memoria del móvil. Escribirla y leerla por partes (streams). *Opus.*
  - Cifrado opcional de la copia con contraseña, reutilizando `js/codigos-crypto.js`. *Opus o Sonnet.*
- «Imprimir juntos»: no probado aún en iPad/iPhone ni con impresora real. Con fichas de Charta hace falta que Charta esté publicada en `../Charta/dist/` (mismo origen); sin conexión la primera vez puede tardar o fallar con un aviso. Se imprimen con la letra y opciones guardadas, sin variantes A/B ni nombres: para eso, imprimir desde Charta.
- «Mostrar en Fori»: copiar `ECOSISTEMA.md` (nuevo puente Tabula → Fori) a Lectori, Barri, Calculi y Charta. Solo funciona en el mismo navegador; entre el móvil y la PDI haría falta la nube (como la fase 4). *Sonnet / Opus.*
- Tareas → carpetas: mover varias tareas a la vez (selección como en Documentos), reordenar carpetas y buscar por carpeta. *Sonnet.*
- App con QR para que el profesorado envíe evidencias de STEAM 4.0 y lleguen a Tabula (idea del usuario).

## Problemas conocidos

- Las marcas de borrado solo cubren lo borrado *sin conexión con la nube*; si dos dispositivos editan y borran
  el mismo elemento a la vez, gana la edición. Sin probar aún con Firebase real ni en iPhone/iPad.
- «Estado de tus datos» y los avisos del almacén solo están probados en Chrome (simulando los fallos); falta iPhone/iPad.
- pdf.js se carga desde cdnjs: sin conexión la primera vez no hay miniaturas de PDF ni «Imprimir juntos» con PDF.
- Las fichas de Charta solo se imprimen desde Tabula «todo junto» (sin nombres ni variantes); una a una se abren en Charta.
