# v1.6.1 — Demonstrated test sensitivity

Development changes prepared for the next patch release. The published catalogue remains unchanged until the release workflow creates and validates the tag.

## English

**Fixed:** a passing test and a textual `wouldFailIf` explanation could previously support a verified verdict without demonstrating that the test detects a broken rule. New audits now require a matching controller-captured mutation for every verified obligation, including requirement-level obligations.

**Added:** `mutate` negates a selected production Boolean expression in independent temporary copies. It requires an original pass, two failures of the same test at the exact cited assertion with the condition negated, and another original pass. Test expectations remain unchanged. Mutation source hashes, baseline revision, obligation binding and execution reports are saved separately in `mutations/<id>.json`; localized `mutations.md` and batch links make the evidence reviewable.

**Correct classification:** surviving mutations, compilation/setup failures, ambiguous reports, unstable originals and changed snapshot files leave obligations unresolved. Deliberate mutant failures never establish product drift or contaminate normal execution conflicts. Static audits reject mutations; status and rebuild do not execute tests.

**Protection and limits:** tracked files and explicit existing support assets are copied without shared links. Normal completion and handled errors remove temporary copies; abrupt process termination may leave scratch folders. No packages are installed during audits. Initially supported mutation sources are single-line JavaScript/TypeScript and C# Boolean expressions. Internal dependency links are rebound inside each copy; links outside the selected assets and absolute checkout paths can remain inconclusive. The copies isolate files, not processes or external services. Reviewers must confirm that the selected condition represents the actual obligation. Detection of one mutation is not proof against every possible defect.

**Upgrade:** install exact tag v1.6.1 after publication, selecting your agent and output language, and commit installation changes before establishing a clean audit baseline. The installer now manages 19 core files plus the prompt (and the additional Claude launcher). Complete active older audits with their recorded release, preserve their evidence and start a new audit ID with v1.6.1. Older saved verdicts retain their original evidence rules; they are not retroactively called mutation-verified. Existing approved local tests and sufficient disk/runtime capacity for four independent snapshots are required for new verified verdicts. The installed protocol documents the JSON request and `proof.mutation` field.

**Release preparation:** maintainers can prepare this already-versioned development checkout through the existing publication workflow. Existing published tags and catalogue entries remain intact.

## Español

**Corregido:** antes se podía aceptar una conclusión verificada con un test aprobado y una explicación textual `wouldFailIf`, sin demostrar que el test detectaba la regla rota. Las auditorías nuevas exigen una mutación ejecutada y registrada por el controlador para cada obligación verificada, incluidas las obligaciones del requisito completo.

**Añadido:** `mutate` invierte una expresión booleana de producción en copias temporales independientes. Exige original aprobado, dos fallos del mismo test en la aserción exacta con la condición invertida y original aprobado de nuevo. Las expectativas del test permanecen iguales. Guarda hashes del código, revisión de referencia, vínculo con la obligación e informes de ejecución en `mutations/<id>.json`, separados de los resultados normales. `mutations.md` y los enlaces de los lotes muestran esta evidencia en el idioma configurado.

**Clasificación correcta:** las mutaciones no detectadas, los errores de compilación o preparación, los informes ambiguos, los originales inestables y los cambios de archivos de la copia dejan la obligación sin resolver. Los fallos provocados nunca confirman una deriva del producto ni contaminan los conflictos de ejecuciones normales. El modo estático rechaza mutaciones; consultar y reconstruir informes no ejecuta pruebas.

**Protección y límites:** copia archivos versionados y recursos locales existentes seleccionados expresamente, sin enlaces compartidos. Elimina las copias al terminar normalmente o ante errores controlados; una interrupción abrupta puede dejar carpetas temporales. No instala dependencias durante la auditoría. Inicialmente admite expresiones booleanas de una línea en JavaScript/TypeScript y C#. Los enlaces internos se redirigen dentro de cada copia; los enlaces fuera de los recursos seleccionados y las rutas absolutas al directorio original pueden dejar la comprobación inconcluyente. Las copias aíslan archivos, no procesos ni servicios externos. La persona o agente que revisa debe comprobar que la condición corresponde a la obligación real. Detectar una mutación no demuestra detectar cualquier defecto posible.

**Actualización:** instala la etiqueta exacta v1.6.1 cuando esté publicada, eligiendo agente e idioma, y confirma la instalación antes de fijar una referencia limpia. El instalador gestiona ahora 19 archivos del núcleo y el prompt, además del lanzador de Claude. Termina las auditorías anteriores con su versión registrada, conserva sus evidencias e inicia otro ID con v1.6.1. Las conclusiones antiguas mantienen sus reglas originales; no se presentan retroactivamente como verificadas mediante mutación. Las conclusiones nuevas requieren pruebas locales autorizadas y capacidad para cuatro copias y sus ejecuciones. El protocolo instalado explica la solicitud JSON y el campo `proof.mutation`.

**Preparación de la versión:** se puede publicar esta copia de desarrollo, que ya declara 1.6.1, mediante el procedimiento existente. Se conservan las etiquetas y entradas del catálogo ya publicadas.
