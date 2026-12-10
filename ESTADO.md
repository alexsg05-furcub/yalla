# Estado de la entrega

## Disponible

| Área | Cobertura |
| --- | --- |
| Feed | Scroll Snap vertical, rueda, toque, flechas, botones, posición de sesión, modos de estudio, datos de progreso y precarga cercana |
| Curso | Ocho unidades de iniciación A0–A2, 39 fichas de palabras o expresiones y 28 letras con formas contextuales. Dos microhistorias con glosarios y preguntas |
| Práctica | Flashcards, selección, asociación con imagen importada, traducción hacia el árabe, elección por audio, dictado, escritura en lienzo, ordenación por toque o arrastre, cloze, lectura y diálogos iniciales |
| Audio | Cinco grabaciones humanas autorizadas, control de velocidad, volumen y repetición en ficha detallada, síntesis local opcional en Fusha, grabación y comparación manual |
| Repaso | Integración real con ts-fsrs, competencias independientes, tarjetas personales, mazos, suspensiones, reinicio, fechas e historial |
| Datos | IndexedDB y migraciones, favoritos, biblioteca filtrable, exportación TSV, importación CSV/TSV/JSON/APKG, copias versionadas con medios |
| PWA | Manifest, iconos de instalación, service worker, caché de producción y estado sin conexión |
| Progreso | Meta, racha opcional, actividad semanal, aciertos registrados, tiempo estimado, competencias, errores e itinerario practicado |
| Extensión | Esquema validado, paquetes curriculares JSON y script de restauración de audio autorizado |

## Alcance pendiente

- Currículo completo A0–C1, objetivos de vocabulario por nivel, noticias, literatura y usos profesionales. Las unidades actuales son de iniciación y B1–C1 aparecen sin lecciones publicadas.
- Revisión lingüística, fonética y sanitaria independiente. El contenido de consulta cubre expresiones introductorias de dolor, alergia y duración, con un diálogo breve.
- Mayor diversidad regional y de voces humanas. El repertorio disponible consta de cinco palabras grabadas. Las microhistorias enlazan audio por ficha disponible; la narración íntegra queda pendiente.
- Clase de pares mínimos con grabaciones comparables, programa de trazos animados y validación geométrica, lectura con análisis léxico y raíces, diálogo de ramificación más rica y conversación de voz.
- Inmersión completamente en árabe, recomendaciones que ajusten sus proporciones de forma persistente por competencia y programación de recuperación contextual a más largo plazo.
- Métricas de retención agregadas, evaluaciones integradoras, logros y retos configurables. Los datos disponibles describen actividad y aciertos.
- Compartimentación de paquetes grandes descargables. Para esta edición se precachea el conjunto pequeño y se guardan marcadores locales por unidad.
- Dictado continuo, reconocimiento automático y evaluación fonética validada. La práctica de pronunciación es por autoevaluación y puede funcionar con grabación exclusivamente local.
- Pruebas en iOS, Android y hardware físico. Los controles usan estándares web y la instalación depende del navegador.
- Conservación de todas las variantes de esquemas propietarios de Anki, plantillas, planificación original y jerarquías. La importación reporta incompatibilidades multimedia y preserva el texto reconocible.

## Verificación ejecutada

Resultado comprobado el 9 de diciembre de 2026: cuatro pruebas unitarias y ocho pruebas de navegador aprobadas. La compilación de producción incluye comprobación TypeScript y precaché. Las pruebas unitarias validan intervalos FSRS, persistencia, límites de la cola, alfabeto, corrección y generación de actividades. Las pruebas Chromium cubren navegación, corrección, reproducción y transcripción, importación, copia y restauración, descarga, reapertura offline, RTL, evaluación de instalabilidad, layout del viewport móvil, historia, lienzo y comprobaciones automatizadas de accesibilidad. La grabación se verificó con un micrófono simulado. Una sesión persistente de Chromium devolvió cero errores de instalabilidad. La reproducción y grabación dependen de permisos y dispositivos del usuario.

## Importador de módulos PDF y audio

Implementado y comprobado con el companion escaneado del módulo 1 del DLI y un MP3 de la lección 1. Conserva procedencia por página, muestra el original, propone parejas y notas OCR, permite corregir árabe y redactar respuestas en español, separa audio tras confirmar los límites y crea tarjetas FSRS o APKG. Se verificó que el backend de Anki importa las plantillas y el archivo WAV de una prueba. La compensación de errores del OCR, la selección de la nota aplicable y la correspondencia entre una frase y su recorte se revisan manualmente.
