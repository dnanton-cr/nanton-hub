# Nanton Hub

Sitio estático (Vercel) con currículos de la familia guardados en Firestore.

## Estructura
- `index.html`: portada con apps y enlaces a cada persona.
- `daniel/`, `matias/`, `iker/`, `karin/`: una carpeta por persona; todas usan el mismo molde y `js/person.js`.
- `gestion/`: Gestión familiar (proyectos, activos, reuniones, clientes y pendientes). `index.html`, `app.js` y `gestion.css`.
- `js/meetings/`: módulo de **Reuniones**, independiente de Gestión (ver «Módulo de reuniones»).
- `editar/`: formulario para editar currículos (inicio de sesión con Google).
- `js/config.js`: datos del proyecto de Firebase y lista de personas.
- `js/store.js`: única capa que habla con Firebase.
- `js/render.js`: dibuja un currículo (JSON) como HTML.
- `data/<persona>.json`: contenido inicial y respaldo si Firestore no responde.
- `firestore.rules`: reglas de seguridad.

## Modelo de datos
- `people/{slug}`: currículo vigente (`current`), `version`, `updatedAt`. Lectura pública.
- `people/{slug}/versions/{id}`: historial. Solo editores; no se modifica ni se borra.
- `members/{correo}`: `{ slug, admin }`. Se crea a mano en la consola de Firebase.
- `gf_projects`, `gf_assets`, `gf_notes`, `gf_tasks`: Gestión familiar. Un documento por elemento; los ve y edita cualquier miembro.
- `gf_meetings`: reuniones. Un documento por reunión: `{ title, date: "AAAA-MM-DD", projectIds: [id], participants: [nombre], body: <Markdown>, schemaVersion, createdAt, updatedAt, createdBy, updatedBy }`. Los ve y edita cualquier miembro; las reglas validan la forma del documento.
- `gf_clients`: clientes con su historial de contactos y negocios. Solo miembros con `admin: true`.
- `gf_goals`, `gf_tx`, `gf_budget`, `gf_invest`, `gf_liab`: objetivos, movimientos de contabilidad, presupuestos mensuales, inversiones y pasivos de la familia. Solo miembros con `admin: true`. Después de actualizar `firestore.rules`, hay que publicarlas en la consola de Firebase (Firestore, Reglas).

## Agregar una persona
1. Copie una carpeta existente y cambie `data-slug` y el título en su `index.html`.
2. Agregue `["slug", "Nombre"]` en `PEOPLE` de `js/config.js`.
3. Cree el documento `members/<correo>` con `slug`.

## Agregar un PDF
Suba `cv.pdf` a la carpeta de la persona. El botón de descarga aparece solo.

## Gestión familiar
Después de actualizar el código, publique `firestore.rules` en Firebase (Firestore > Reglas); sin eso la aplicación no podrá leer ni guardar.
Para que otro familiar vea también los clientes, ponga `admin: true` en su documento de `members`, o cambie `isAdmin()` por `isMember()` en la regla de `gf_clients`.

## Módulo de reuniones (`js/meetings/`)
Notas de reuniones por familia: fecha, proyectos vinculados, participantes y un editor de texto tipo Notion sobre Markdown.
Se usa en Gestión (pestaña **Reuniones**, botones «+ Reunión» y «N reuniones» en cada proyecto, y «Reuniones recientes» en el Tablero).

**Qué hace el editor.** Teclee `/` para insertar títulos, listas, pendientes con casilla, cita, **resumen**, **desplegable**, nota destacada o la **fecha de hoy**.
Atajos: Ctrl+B, Ctrl+I, Ctrl+K, Tab y Shift+Tab (sangría), Ctrl+S. `@2026-12-20` se muestra como una etiqueta de fecha.
Las listas y los pendientes continúan solos con Enter. Se guarda solo 1,5 s después de dejar de escribir.
Tres vistas: **Escribir**, **Vista** (con casillas que se pueden marcar) y **Resumen** (resumen, pendientes abiertos y temas).
En la lista, el interruptor **Resumen / Completo** elige si cada reunión muestra su resumen o la nota entera.
El resumen es el bloque `:::resumen … :::`; si no existe, se toma el primer texto de la nota.

**Piezas (cada una depende solo de las anteriores):**
- `markdown.js`: Markdown → HTML seguro (todo se escapa), fechas, pendientes, resumen. Sin DOM.
- `textops.js`: operaciones del editor (Enter en listas, sangría, formato, menú `/`). Sin DOM.
- `model.js`: forma del documento, validación, filtros, plantillas. Sin DOM.
- `repo.js`: **la única pieza que conoce dónde se guardan los datos.** Interfaz `{ watch, save, remove }`, el adaptador `firestoreRepo` (Gestión), `localRepo` (navegador, para probar) y `createStore`.
- `ui.js` + `meetings.css`: la pantalla. No conocen Firebase ni la página que la aloja; reciben `store`, `projects()`, `people()`, `me()`, `canWrite()` y `toast()`.
- `demo/index.html`: prueba aislada con datos locales (`/js/meetings/demo/`).
- `test/`: pruebas del núcleo. Ejecutar con `node --test js/meetings/test/meetings.test.mjs`.

**Cómo se conecta Gestión** (`gestion/app.js`, unas 30 líneas): crea `createStore(firestoreRepo(store, "gf_meetings"))`, lo inicia al entrar, y monta `mountMeetings(elemento, { store, projects, people, me, canWrite, toast })`.

### Migrar a Faminanzas
1. Copie la carpeta `js/meetings/` tal cual (sin `demo/`, si no la quiere) y cargue `meetings.css`. Los colores salen de las variables `--brand`, `--surface`, `--ink`, `--line`… de Faminanzas; si no existen usa los mismos valores de Gestión.
2. Escriba **un** adaptador de datos para el espacio de cada familia, con la misma interfaz que `firestoreRepo`. Ejemplo (Firestore, una subcolección por familia):
   ```js
   const repo = {
     watch: (next, err) => fs.onSnapshot(fs.collection(db, "families", familyId, "meetings"),
       (s) => next(s.docs.map((d) => ({ id: d.id, ...d.data() })), s.metadata.fromCache), err),
     save: async (id, body) => { const r = id ? fs.doc(db, "families", familyId, "meetings", id)
       : fs.doc(fs.collection(db, "families", familyId, "meetings")); await fs.setDoc(r, body); return r.id; },
     remove: (id) => fs.deleteDoc(fs.doc(db, "families", familyId, "meetings", id))
   };
   const store = createStore(repo); store.start();
   ```
   El documento **no guarda el id de la familia**: lo da la ruta. Por eso el mismo modelo sirve en los dos sitios y los datos de una familia nunca se mezclan con los de otra.
3. Monte la pantalla con los proyectos, participantes y permisos de Faminanzas: `mountMeetings(el, { store, projects, people, me, canWrite, toast })`.
4. Reglas: copie `validMeeting()` de `firestore.rules` y use una regla por familia, por ejemplo
   `match /families/{fid}/meetings/{id} { allow read, delete: if isFamilyMember(fid); allow create, update: if isFamilyMember(fid) && validMeeting(); }`
   (`isFamilyMember` es la función que Faminanzas ya use para saber si alguien pertenece a la familia).
5. Para llevar las reuniones ya escritas en Gestión: copie los documentos de `gf_meetings` a `families/{familiaId}/meetings`. No hace falta transformar nada: el formato es el mismo y `schemaVersion` está en 1.
Si cambia el formato en el futuro, súbale `SCHEMA_VERSION` en `model.js` y migre al leer en `normalize()`.

**Límites a tener presente:** si dos personas editan la misma reunión a la vez gana el último que guarda (la página avisa y pide confirmación antes de reemplazar). Una reunión admite hasta 60 000 caracteres.
