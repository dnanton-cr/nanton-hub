# Nanton Hub

Sitio estático (Vercel) con currículos de la familia guardados en Firestore.

## Estructura
- `index.html`: portada con apps y enlaces a cada persona.
- `daniel/`, `matias/`, `iker/`, `karin/`: una carpeta por persona; todas usan el mismo molde y `js/person.js`.
- `gestion/`: Gestión familiar (proyectos, activos, notas, clientes y pendientes). `index.html`, `app.js` y `gestion.css`.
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
