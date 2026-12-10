# YALLA! — يلّا

YALLA! es una aplicación local de iniciación al árabe para hispanohablantes. La práctica conversacional usa levantino y la lectura y el alfabeto usan Fusha. Cada ficha indica su variante.

Esta primera entrega es utilizable a diario. Incluye 39 fichas de palabras o expresiones, el alfabeto de 28 letras, ocho unidades de iniciación entre A0 y A2, dos microhistorias y cinco grabaciones humanas. Los niveles son orientativos. La cobertura y las verificaciones por funcionalidad figuran en [ESTADO.md](ESTADO.md).

## Ejecutar

Requisitos de desarrollo: Node.js 24 y npm. El micrófono, la instalación y el almacenamiento offline requieren HTTPS o un origen local considerado seguro por el navegador.

```sh
npm ci
npm run dev
```

Abre la URL local que imprime Vite. Para probar la aplicación instalable y su caché, sirve la compilación de producción.

```sh
npm run build
npm run preview -- --port 3000 --strictPort
```

Abre http://localhost:3000/. Desde Chrome o Edge, usa **Instalar** en el menú del navegador. En Safari para iOS, usa **Compartir → Añadir a pantalla de inicio**. La disponibilidad del comando varía por navegador. Abre la aplicación en línea al menos una vez y usa **Curso → Descargar** para comprobar el acceso a una unidad antes de salir de línea.

### Pruebas

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Para ejecutar Playwright con Chromium ya instalado, establece `YALLA_CHROMIUM` en su ruta. La suite inicia un servidor en el puerto 3000 o reutiliza la vista de producción que ya esté disponible allí. Los casos de importación construyen archivos APKG de prueba con SQLite real. Consulta [ESTADO.md](ESTADO.md) para distinguir pruebas ejecutadas de compatibilidad esperada.

### Despliegue gratuito

La carpeta `dist/` es el sitio estático. El archivo ZIP de entrega incluye una compilación lista para servir.

1. Compila con `npm ci && npm run build`.
2. Para GitHub Pages, coloca el **contenido** de `dist/` en la raíz de la rama de publicación del repositorio que elijas. Incluye `.nojekyll` en esa rama.
3. En **Settings → Pages → Build and deployment**, elige **Deploy from a branch** y la rama de publicación con la carpeta **/(root)**.
4. Abre la URL HTTPS asignada por Pages. Verifica que responde `manifest.webmanifest` y que la página se puede recargar sin conexión.

La base relativa permite servir desde un subdirectorio. Las secciones usan fragmentos de URL, por ejemplo `#curso` y `#feed?unidad=saludos`. Cualquier host estático HTTPS puede servir los mismos archivos. Un origen distinto tiene su propio almacenamiento. Para migrar entre orígenes, exporta y restaura el progreso desde **Perfil y progreso**.

## Uso

- **Feed.** Cambia de ficha con un gesto vertical, la rueda, las flechas o los controles de avance. Abre **Aprendizaje diario** para elegir otro modo. El feed conserva la posición por modo y unidad.
- **Curso.** Selecciona un nivel, abre una unidad y consulta las historias donde estén disponibles. Las fichas del alfabeto incluyen formas contextuales y práctica de trazado con puntero.
- **Repaso.** Valora la recuperación con Repetir, Difícil, Bien o Fácil. Gestiona mazos, tarjetas personales, suspensiones, reinicios e historial.
- **Biblioteca.** Busca en árabe, español o transliteración. Abre una ficha para ver detalles, escuchar audio disponible y añadir competencias independientes al repaso.
- **Progreso.** Los aciertos corresponden a respuestas corregidas. Las valoraciones FSRS se registran en el historial, y la pronunciación se practica mediante autoevaluación. El tiempo es una estimación por actividad completada.
- **Escucha continua.** Reproduce las fichas con audio disponible. Ajusta velocidad, pausas, repeticiones y subtítulos. Esta sesión no suma aciertos ni modifica FSRS.

## Arquitectura

| Área | Implementación |
| --- | --- |
| Aplicación y navegación | React, TypeScript estricto, Vite, rutas por fragmento en `src/main.tsx` |
| Diseño | CSS de la aplicación, Lucide, Manrope, Noto Sans Arabic y Amiri en local |
| Interfaz de estudio | `src/Activity.tsx`, `src/ui.tsx`, `src/Reading.tsx`, `src/Sections.tsx` |
| Lingüística y currículo | `src/content.ts`, `src/model.ts`, `src/packs/`, `public/sources.json` |
| Generación y adaptación | `src/engine.ts`; plantillas por tipo, selección según nivel, variante, disponibilidad, fecha de repaso y errores |
| Repaso y estado personal | `src/store.ts`; Dexie sobre IndexedDB, ts-fsrs 6, puntuaciones y transacciones |
| Multimedia | `src/audio.ts`; HTML Audio, Web Speech local para Fusha, MediaRecorder, Web Audio y Canvas |
| Transferencias | `src/transfer.ts`, `src/anki-media.ts`; Papa Parse, JSZip, SQL.js y Zstandard |
| PWA | `vite.config.ts`; manifest, service worker y precaché con Workbox |
| Pruebas | `tests/`; Vitest, fake-indexeddb, Playwright y axe-core |
| Recursos | `scripts/fetch-audio.mjs`, `public/audio/`, `public/sources.json` y [FUENTES.md](FUENTES.md) |

### Motor de aprendizaje

El feed organiza una sesión estable hasta cambiar de modo, unidad o nivel. Su patrón prioriza repasos vencidos y alterna contenido nuevo, ejercicios de escucha, gramática y recuperación. Cuando falta una clase de actividad, las demás ocupan el espacio. Cada actividad se genera con requisitos de datos y frena la repetición de una ficha consecutiva. Los distractores se ordenan por unidad, categoría y nivel, se deduplican e incluyen la respuesta correcta. La comparación árabe conserva las letras y las formas de hamza y admite ausencia de marcas vocálicas en los ejercicios que usan esa comparación.

El cálculo FSRS usa la biblioteca directamente. IndexedDB conserva fechas de revisión, dificultad, estabilidad, intervalo, fase, repeticiones, lapsos, historial y suspensión. El identificador de repaso individualiza reconocimiento, producción y escucha. El límite diario se aplica en la cola **Repaso**. La retención deseada se aplica al valorar una tarjeta. Las valoraciones y las fechas de siguiente práctica se guardan de forma atómica.

### Modelo de datos

El curso está compuesto por unidades y fichas con identificadores estables. Una ficha tiene variante, nivel, categoría, formas de representación, ejemplo, alternativas, etiquetas y referencias opcionales a multimedia y procedencia. Los diálogos por unidad y las microhistorias con glosas contienen preguntas revisables. Las tablas personales son:

| Tabla | Datos |
| --- | --- |
| `custom` | Fichas importadas o creadas, organizadas por la clave de mazo `deck:<nombre>` |
| `cards` | Identidad de ficha y competencia, estado FSRS, creación y suspensión |
| `reviews` | Historial FSRS por tarjeta y fecha |
| `attempts` | Actividad, destreza, corrección objetiva o práctica sin puntuación y segundos estimados |
| `favorites` | Identificadores de fichas favoritas |
| `prefs` | Ajustes locales y configuración inicial |
| `downloads` | Unidades marcadas después de comprobar el acceso a sus recursos |
| `recordings`, `assets` | Blobs locales de voz propia y multimedia importada |

La base define migraciones de versión. Las copias versionadas contienen datos personales y los archivos asociados. La restauración valida la estructura antes de sustituir el contenido en una transacción. Conviene guardar una copia antes de cambiar de navegador o limpiar sus datos. Para importar una copia entre instalaciones, usa la misma versión o una posterior compatible.

### Importar y exportar mazos

CSV y TSV requieren encabezados. JSON admite una matriz de objetos o un objeto con una matriz `items`. Empareja los campos mediante el asistente y elige nivel y variante para el mazo. CSV, TSV y JSON permiten asociar columnas de etiquetas, notas, audio e imagen. Para multimedia portátil, usa una URI `data:` de formato permitido o un APKG con sus binarios. La app evita cargar URLs externas aportadas por un mazo.

```csv
arabic,spanish,latin
كِتَاب,Libro,kitāb
```

APKG lee las tablas de notas de `collection.anki2`, `collection.anki21` y `collection.anki21b`. Empareja los campos numerados en la vista previa. Reconoce índices multimedia JSON clásicos y el índice Protobuf bajo Zstandard. Admite audio e imágenes de los tipos enumerados en `mediaType`. Las notas se convierten en texto y los formatos incompatibles quedan reflejados en el informe. El modelo de tarjetas, las plantillas, el historial de Anki y la estructura de submazos quedan fuera de la transferencia. Los duplicados se comparan por árabe, traducción y variante.

Usa **Repaso → Mazos → Exportar TSV** para exportar tarjetas personales e importarlas como notas en Anki. Asigna las columnas mediante el asistente de Anki. Para conservar también los medios y el historial propios de YALLA!, usa **Exportar copia** en Progreso.

## Ampliar el curso

Añade un archivo JSON en `src/packs/`. El paquete `movilidad.json` es un ejemplo funcional. Vite descubre los paquetes al compilar y aplica el esquema de `src/model.ts`.

```json
{
  "version": 1,
  "units": [
    {"id":"ejemplo","title":"En casa","level":"A1","variant":"Fusha","description":"Presenta objetos de casa."}
  ],
  "items": [
    {"id":"house-table","arabic":"طَاوِلَة","latin":"ṭāwila","spanish":"Mesa","level":"A1","variant":"Fusha","unit":"ejemplo","category":"Sustantivo"}
  ]
}
```

Mantén los ID existentes al corregir una ficha para preservar los repasos. Añade `example` con campos `arabic` y `spanish`, `alternatives` para variantes válidas en preguntas escritas, `note` para contexto y `media` para archivos autorizados. Para integrar nuevo audio local, guarda el archivo en `public/audio/`, añade su licencia y hash al registro y referencia `"./audio/nombre.wav"` en la ficha. Mantén la variante regional y el origen explícitos. Para nuevas conversaciones e historias revisadas, amplía `dialogues` y `readings` con sus preguntas y respuestas.

La transliteración marca vocales largas con ā, ī y ū, la hamza con ʾ, la ʿayn con ʿ y las consonantes enfáticas con ṣ, ḍ, ṭ y ẓ. `sh` representa ش, `kh` representa خ y `gh` representa غ. La lectura levantina se transcribe según la variante ilustrada, incluida la realización urbana de ق como ʾ cuando corresponde.

## Privacidad y almacenamiento

El servidor entrega archivos estáticos. La aplicación guarda progreso y grabaciones en el navegador y solicita acceso al micrófono al iniciar una grabación. Solicita síntesis solo a voces declaradas locales por el sistema. La PWA almacena en caché la compilación, incluidas las grabaciones pequeñas de esta edición. La descarga de una unidad comprueba disponibilidad y conserva un marcador personal. Borrar un marcador conserva los recursos que pertenecen a la instalación general. Usa **Perfil y progreso → Borrar datos personales** para eliminar información personal. El navegador puede purgar su almacenamiento y el uso privado puede impedir la instalación.

[Registro de fuentes](FUENTES.md) · [Estado de la entrega](ESTADO.md)

## Importar un módulo PDF con audio

En **Biblioteca → Importar → Importar módulo (PDF y audio)**, carga el companion y las pistas de una lección. Puedes acotar la lección con los números físicos del PDF. El valor inicial abarca todo el documento. El motor renderiza páginas escaneadas y busca filas bilingües por posición. El caso comprobado es el *Syrian Course, Module 1* del DLI. Para la lección 1, las páginas 13–15 contienen explicaciones y 16–17 contienen el primer ejercicio bilingüe. El PDF contiene cuatro lecciones y la pista entregada corresponde a la primera según su nombre.

Pulsa **Generar tarjetas automáticamente** para transcribir las pistas en árabe, buscar las frases del PDF en el audio y recortarlas con sus marcas de tiempo. YALLA traduce los enunciados en inglés al español y adjunta las notas del libro que contienen una referencia textual a la ficha. Al terminar, puedes **Exportar APKG** o **Añadir a Repaso** de una vez. El resultado indica cuántas fichas quedaron sin audio cuando la transcripción y el PDF no coincidieron.

La primera generación automática necesita conexión para descargar los modelos Whisper y OPUS de Hugging Face (aproximadamente 350 MB). Los PDFs y audios se procesan dentro del navegador. Las pistas largas pueden tardar varios minutos. Para trabajar a mano, pulsa **Extraer tarjetas del PDF** y sigue estos pasos.

1. Extrae candidatos y consulta la imagen de la página para confirmar cada línea. Edita el árabe y escribe la respuesta en español. Para ejercicios sin una pareja recuperable, añade una tarjeta manual.
2. Puedes copiar una nota OCR de la sección de explicaciones y editarla o resumirla. El inglés de origen y las páginas quedan anotados. Los errores de OCR y los emparejamientos por posición requieren revisión.
3. Escoge una pista. «Detectar pausas» propone rangos de audio; también puedes marcar inicio y fin desde el reproductor o introducir segundos. Escucha el fragmento y confirma la tarjeta. El motor no identifica por contenido a qué frase pertenece un corte.
4. «Añadir a Repaso» crea tarjetas FSRS de reconocimiento y producción, además de escucha si hay un recorte. «Exportar APKG» descarga un mazo de Anki con notas, plantillas y clips WAV; en Anki se abre con **Archivo → Importar**.

El OCR se ejecuta en el navegador con PDF.js y Tesseract. La primera vez requiere servir los recursos OCR desde el mismo origen. En la PWA se conservan en caché cuando se solicitan. El paquete del proyecto no incluye el material del curso. Los ejercicios cuya respuesta no aparece en el PDF siguen admitiendo la creación manual de fichas.

Para ejecutar la prueba con los archivos originales configura `YALLA_MODULE_PDF` y `YALLA_MODULE_AUDIO` con sus rutas y ejecuta `npm run test:e2e -- tests/module.e2e.spec.ts`.

## Activar Supabase

YALLA puede guardar una copia privada de los mazos, las fichas, los favoritos, el historial de práctica y repaso y los audios e imágenes que adjuntaste a las fichas. Los PDF y las pistas originales se siguen procesando en el navegador. Las grabaciones personales, los ajustes y las descargas sin conexión se quedan en el dispositivo.

1. Crea un proyecto **Free** en el [panel de Supabase](https://supabase.com/dashboard).
2. En **SQL Editor → New query**, pega todo el archivo [supabase/setup.sql](supabase/setup.sql) y pulsa **Run**. Crea la tabla `yalla_study`, el bucket privado `yalla-media` y las políticas para que cada usuario acceda únicamente a su copia y a sus archivos.
3. En **Authentication → URL Configuration**, pon la URL publicada de YALLA como **Site URL**. Añade la URL local exacta, por ejemplo `http://localhost:5173/`, y la publicada a **Redirect URLs**. Si tu aplicación está bajo una ruta, incluye esa ruta. Mantén habilitado el proveedor **Email**. Si la confirmación de correo está habilitada, abre el enlace que Supabase envía al registrarte.
4. Copia `.env.example` a `.env.local`. Desde **Connect** en Supabase copia **Project URL** en `VITE_SUPABASE_URL` y la clave **Publishable** (empieza por `sb_publishable_`) en `VITE_SUPABASE_PUBLISHABLE_KEY`. Usa únicamente esa clave pública en el frontend. Para publicar, define esas mismas variables en el entorno de compilación y vuelve a ejecutar el build. Para desarrollo local, inicia o reinicia con `npm run dev`.
5. En el navegador con tus fichas, abre **Perfil y progreso → Cuenta y nube**, crea una cuenta o inicia sesión y pulsa **Guardar en la nube**. Esta primera copia vincula el navegador a tu cuenta. En otro dispositivo, inicia sesión en la misma cuenta y pulsa **Cargar desde la nube**. Esta acción sustituye los mazos, favoritos e historial de estudio locales por la copia descargada. Si el dispositivo ya tiene datos que quieras conservar, exporta una copia local antes.
6. En un navegador vinculado y con sesión activa, **Añadir a Repaso** intenta actualizar la copia después de guardar un módulo. Espera el aviso **Mazo guardado en la nube**. Para publicar cambios posteriores de estudio, pulsa **Guardar en la nube**. Si modificaste la copia desde otro dispositivo, YALLA rechaza la escritura antigua. Exporta una copia local si necesitas conservar los cambios de ambos dispositivos antes de elegir la versión que quieres cargar.

El parámetro de configuración se aplica al recompilar Vite. Con las variables vacías, YALLA funciona en modo local. El plan gratuito de Supabase admite hasta 50 MB por archivo y 1 GB de archivos en total. Si falla la subida, el mazo sigue en IndexedDB. Guardar una copia nueva actualiza la referencia a los archivos del mazo. Los archivos de versiones anteriores se conservan en el bucket y pueden seguir ocupando espacio.

### Publicar en GitHub Pages

En el repositorio, selecciona **Settings → Pages → Source → GitHub Actions**. El flujo **Publicar YALLA en GitHub Pages** compila y publica los cambios de `main`. La configuración pública de este despliegue está en `.env.production`. Para usar otro proyecto de Supabase, configura las dos variables de Vite en el entorno de compilación o sustituye esos valores públicos. Supabase debe permitir la URL publicada completa en **Authentication → URL Configuration**.
