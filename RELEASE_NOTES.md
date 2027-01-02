<!-- development-release-notes:start -->
# v1.7.0 — Surface possible test coverage gaps for executable-looking scenarios

Development notes for this release. The published upgrade notes are recorded in the generated history section below.

## English

**Added:** New audit plans identify scenarios with recognizable Given, When and Then steps and look for matching words in declarations in tracked test source files. The coverage and batch reports show possible title matches, no apparent test link, ambiguous matches or an incomplete search.

**Evidence limits:** A title match is a search lead, not proof that the test checks the required behavior. No match does not prove that no test exists; reviewers check for differently named or unsupported tests. If no suitable test exists, the result stays as insufficient evidence. The signal never confirms drift by itself and does not run tests.

**Upgrade:** Finish active audits with their recorded release, preserve their evidence and install exact tag v1.7.0 after publication. Start a new audit with an unused ID; the new plan and report include the scenario-to-test signal.

**Release preparation:** Maintainers can prepare this versioned development checkout through the existing publication workflow. Existing published tags and catalogue entries remain intact.

## Español

**Añadido:** Los planes de auditoría nuevos identifican escenarios con pasos Given, When y Then reconocibles y buscan palabras coincidentes en las declaraciones de pruebas versionadas en Git. Los informes de cobertura y de lote muestran posibles coincidencias de título, falta de un vínculo aparente, coincidencias ambiguas o una búsqueda incompleta.

**Límites de la evidencia:** Una coincidencia de título es una pista, no demuestra que la prueba compruebe el comportamiento requerido. No encontrar coincidencias no demuestra que no exista una prueba; quien revisa debe buscar pruebas con otro nombre o formatos no admitidos. Si no existe una prueba adecuada, el resultado sigue como evidencia insuficiente. La señal nunca confirma por sí sola una desviación y no ejecuta pruebas.

**Actualización:** Termina las auditorías activas con su versión registrada, conserva sus evidencias e instala la etiqueta exacta v1.7.0 cuando se publique. Inicia otra auditoría con un ID libre; el plan y el informe nuevos incluyen la señal de trazabilidad entre escenarios y pruebas.

**Preparación de la versión:** Quienes mantienen el proyecto pueden preparar esta copia de desarrollo ya versionada mediante el flujo de publicación existente. Se conservan las etiquetas y entradas del catálogo ya publicadas.

# v1.6.1 — Demonstrated test sensitivity

Development notes for this release. The published upgrade notes are recorded in the generated history section below.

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
<!-- development-release-notes:end -->

<!-- published-release-history:start -->
# v1.6.2 — Sync the version catalogue and release notes after publishing v1.6.1.

## English

[English guide](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.6.2/audit-openspec-drift-guide-en.md)

This patch improves release publishing and version documentation.  - Keeps the version catalogue synchronized with published releases and moves the bilingual release history into `RELEASE_NOTES.md`. - Updates the release workflow and documents validation with OpenSpec 2.3.0 and 2.5.0 across Windows, Linux, and macOS.

## Español

[Guía en español](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.6.2/audit-openspec-drift-guide-es.md)

Esta versión de parche mejora la publicación y la documentación de versiones.  - Mantiene el catálogo sincronizado con las versiones publicadas y traslada el historial bilingüe a `RELEASE_NOTES.md`. - Actualiza el flujo de publicación y documenta la validación con OpenSpec 2.3.0 y 2.5.0 en Windows, Linux y macOS.

# v1.6.1 — Require isolated mutation evidence for verified obligations and add Linux and macOS CI validation alongside Windows.

## English

[English guide](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.6.1/audit-openspec-drift-guide-en.md)

Changes - Fixed a verification gap: a passing test and a textual wouldFailIf explanation are no longer sufficient to verify an obligation in a new audit. - Added mutate, which negates a selected production Boolean expression in independent temporary copies. - Verification now requires an original pass, two mutant failures at the exact cited assertion, and another original pass. Test expectations remain unchanged. - Added separate mutation evidence records, source hashes and localized reports. - Surviving mutations, compilation/setup failures and inconsistent results remain unresolved. Deliberately induced failures never establish product drift. - Added Validate on Linux and Validate on MacOS alongside Windows validation. Release publication waits for all three checks. - Updated installation, documentation and preparation of already-versioned development releases. User impact  Verified verdicts now require demonstrated sensitivity to a specific broken rule. Previously passing tests may leave obligations unresolved if they cannot detect the selected mutation. This indicates insufficient evidence, not necessarily a product defect.  The initial mutation operator supports single-line JavaScript, TypeScript and C# Boolean expressions. Reviewers must confirm that the selected condition represents the obligation. Temporary copies isolate files, not processes or external services. Mutation checks require additional disk space and execution time.  Upgrade instructions 1. Complete active audits using their recorded release and preserve their reports. 2. Install or update to the exact v1.6.1 release, selecting your agent and output language. 3. Review and commit installation changes before establishing a clean audit baseline. 4. Start a new audit with an unused run ID. 5. Follow the installed mutation protocol and reference the captured mutation ID in each verified proof. Existing reports retain their original evidence rules and are not retroactively marked as mutation-verified.

## Español

[Guía en español](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.6.1/audit-openspec-drift-guide-es.md)

Cambios - Corregida una carencia de verificación: un test aprobado y una explicación textual wouldFailIf ya no bastan para verificar una obligación en una auditoría nueva. - Añadido mutate, que invierte una expresión booleana de producción en copias temporales independientes. - La verificación exige ahora un original aprobado, dos fallos con la mutación en la aserción exacta y un original aprobado de nuevo. Las expectativas del test permanecen iguales. - Añadidos registros separados de evidencia de mutación, hashes del código e informes localizados. - Las mutaciones no detectadas, los errores de compilación o preparación y los resultados inconsistentes quedan sin resolver. Los fallos provocados deliberadamente nunca confirman una deriva del producto. - Añadidos Validate on Linux y Validate on MacOS, junto a la validación de Windows. La publicación espera a que se aprueben los tres checks. - Actualizadas la instalación, la documentación y la preparación de versiones ya declaradas en el código de desarrollo. Impacto para el usuario  Las conclusiones verificadas exigen demostrar que el test detecta una infracción concreta de la regla. Los tests que antes se aprobaban pueden dejar obligaciones sin resolver si no detectan la mutación seleccionada. Esto indica evidencia insuficiente, no necesariamente un defecto del producto.  El operador inicial admite expresiones booleanas de una línea en JavaScript, TypeScript y C#. Quien revisa debe confirmar que la condición seleccionada representa la obligación. Las copias temporales aíslan archivos, no procesos ni servicios externos. Las comprobaciones por mutación requieren espacio en disco y tiempo de ejecución adicionales.  Instrucciones de actualización 1. Termina las auditorías activas con su versión registrada y conserva sus informes. 2. Instala o actualiza a la versión exacta v1.6.1, seleccionando agente e idioma de salida. 3. Revisa y confirma en Git los cambios de instalación antes de establecer una referencia limpia para la auditoría. 4. Inicia una auditoría nueva con un ID que no se haya utilizado. 5. Sigue el protocolo de mutación instalado y referencia el ID de la mutación registrada en cada prueba que respalde una obligación verificada. Los informes existentes conservan sus reglas originales de evidencia y no se marcan retroactivamente como verificados mediante mutación.

# v1.6.0 — Add readiness checks, obligation mapping, static audits, comparisons, public behavior review and Product follow-up tools.

## English

[English guide](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.6.0/audit-openspec-drift-guide-en.md)

**New functionality compared with v1.5.1**

1. **Readiness diagnostic (`doctor`).** Inspect tools, clean Git baseline, installation, output language, OpenSpec interfaces, likely test layouts and backup capacity before a long audit. Save a separate localized report with an optional ID; no application tests run during the diagnostic.
2. **Specific unresolved reasons.** Results and normalized cases distinguish missing tests/dependencies, unsupported or ambiguous layouts, skipped cases, environment/report failures, conflicting executions and unclear requirements. Failed attempts are kept separately from behavioral evidence. Raw test stdout/stderr remain suppressed.
3. **Business-obligation matrix.** Reviewers can split several effects on one source line into separate conditions, required/prohibited effects and proof mappings. Verification requires direct passing evidence for every declared obligation. Unmapped older-shaped submissions remain unresolved with explicit partial coverage; the matrix does not automatically prove complete natural-language interpretation.
4. **Saved static-only audits.** The `static` prompt prefix selects a frozen mode for a full, Spec or change audit. Reports and resumption remain available; the controller rejects observations, adapters and conclusive behavior verdicts in this mode.
5. **Completed-audit comparison.** Compare full or bounded saved audit folders, including original format-1 v1.5.x reports, without overwriting either run or rerunning tests. Changed rules, ambiguous matches and missing evidence are distinguished from new passing evidence. A missing result or removed rule is never called a demonstrated fix.
6. **Public-behavior inventory.** Review heuristic candidates for endpoints, screen routes, background jobs and events, add missed tracked locations, and record their relationship to in-scope requirements. Review events are append-only and uncertain or unspecified behavior remains visible.
7. **Improved Product handover.** The existing summary shows expected/observed behavior, supported impact or explicit uncertainty, evidence and next decisions. Obligation counts are per entry, not a compliance percentage or a unique defect count.
8. **Decisions and local task export.** Append user clarifications and follow-up decisions without editing original verdicts. Export Markdown task proposals for separate approval. These operations do not create remote issues or modify application files.

**Documentation and distribution:** the English and Spanish guides describe the new prompt routes and outputs. The former guide section 11 is removed from current guides; bilingual release history and upgrade notes now live centrally in RELEASE_NOTES.md, generated from releases.json; VERSIONS.md contains only the download and support table. The original v1.5.0/v1.5.1 tagged guides remain unchanged. The installer copies 18 core files plus the installed prompt, with the additional command wrapper for Claude. Existing prompt locations and original scope arguments remain valid.

**How to update and start:** use the [English guide](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.6.0/audit-openspec-drift-guide-en.md#1-prepare-the-project-and-tools), choose exact release `v1.6.0`, your agent and output language, preview and apply the update, then review and commit installation changes before establishing a clean audit baseline. Complete any active older audit with its recorded release before updating; keep its reports. Start a new run for v1.6.0. Readiness, static review, comparison and decision examples are in guide section 5.4; new outputs are explained in section 9.9.

**Compatibility and limits:** stable OpenSpec >= 2.3.0 remains required for auditing, with runtime interface checks and a frozen CLI version per run. Original audit commands and unresolved submission fields remain accepted. Existing format-1 reports can be read/rebuilt or compared without rewriting their submissions; new decision/export records require a v1.6 audit. Future features do not relax direct-evidence requirements. Heuristic inventory and source-inferred assertions still need agent and human review. Mixed old/new controller executions must not run concurrently in one working tree; v1.6 baseline-sensitive operations coordinate through a repository lock. No Docker or external issue-tracker service is required. v1.5.0 and v1.5.1 remain supported and downloadable.

## Español

[Guía en español](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.6.0/audit-openspec-drift-guide-es.md)

**Funcionalidad nueva respecto a v1.5.1**

1. **Diagnóstico de preparación (`doctor`).** Inspecciona herramientas, referencia Git limpia, instalación, idioma, interfaces de OpenSpec, posibles configuraciones de pruebas y capacidad para las copias antes de una auditoría larga. Guarda un informe localizado independiente con un ID opcional; el diagnóstico no ejecuta pruebas de la aplicación.
2. **Motivos específicos para resultados sin resolver.** Los resultados y casos normalizados distinguen pruebas o dependencias ausentes, configuraciones no admitidas o ambiguas, casos omitidos, fallos del entorno o del informe, ejecuciones contradictorias y requisitos poco claros. Los intentos fallidos se separan de la evidencia de comportamiento. Se sigue omitiendo la salida bruta del terminal de las pruebas.
3. **Matriz de obligaciones de negocio.** Quien revisa puede separar varios efectos de una misma línea en condiciones, efectos exigidos o prohibidos y correspondencias con las pruebas. La verificación exige evidencia directa aprobada para cada obligación declarada. Los envíos con formato anterior sin desglosar quedan sin resolver y con cobertura parcial explícita; la matriz no demuestra automáticamente que se haya interpretado todo el lenguaje natural.
4. **Auditorías solo estáticas guardadas.** El prefijo `static` del prompt fija ese modo para una auditoría completa, de Spec o de cambio. Se mantienen los informes y la reanudación; el controlador rechaza observaciones, adaptadores y conclusiones de comportamiento definitivas en ese modo.
5. **Comparación de auditorías terminadas.** Compara carpetas guardadas completas o acotadas, incluidos informes originales de formato 1 de v1.5.x, sin sobrescribir ninguna ejecución ni repetir pruebas. Distingue reglas modificadas, correspondencias ambiguas y falta de evidencia de la nueva evidencia aprobada. Un resultado ausente o una regla eliminada nunca se consideran una corrección demostrada.
6. **Inventario de comportamiento público.** Revisa candidatos detectados mediante patrones para endpoints, rutas de pantalla, tareas en segundo plano y eventos, añade ubicaciones versionadas omitidas y registra su relación con requisitos del alcance. Los eventos de revisión se añaden sin sustituir los anteriores; el comportamiento incierto o sin especificación sigue visible.
7. **Entrega mejorada a Producto.** El resumen existente muestra comportamiento esperado y observado, impacto respaldado o incertidumbre explícita, evidencia y siguientes decisiones. Las obligaciones se cuentan por entrada; no representan un porcentaje de cumplimiento ni un número de defectos únicos.
8. **Decisiones y exportación local de tareas.** Añade aclaraciones del usuario y decisiones de seguimiento sin editar las conclusiones originales. Exporta propuestas Markdown para aprobación independiente. Estas operaciones no crean incidencias remotas ni modifican archivos de la aplicación.

**Documentación y distribución:** las guías inglesa y española explican las rutas nuevas del prompt y sus salidas. Se elimina el antiguo apartado 11 de las guías actuales; el historial bilingüe y las instrucciones de actualización se centralizan ahora en RELEASE_NOTES.md, generado desde releases.json; VERSIONS.md contiene solo la tabla de descargas y soporte. Las guías etiquetadas originales de v1.5.0/v1.5.1 permanecen sin cambios. El instalador copia 18 archivos del núcleo y el prompt instalado, con el comando lanzador adicional de Claude. Se mantienen las ubicaciones de los prompts y los argumentos de alcance originales.

**Cómo actualizar y empezar:** utiliza la [guía española](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.6.0/audit-openspec-drift-guide-es.md#1-prepara-el-proyecto-y-las-herramientas), elige la versión exacta `v1.6.0`, tu agente y el idioma, simula y aplica la actualización y después revisa y confirma los archivos instalados antes de establecer una referencia de auditoría limpia. Termina cualquier auditoría anterior activa con su versión registrada antes de actualizar y conserva sus informes. Inicia otra ejecución para v1.6.0. Los ejemplos de diagnóstico, revisión estática, comparación y decisiones están en el apartado 5.4; las salidas nuevas se explican en el 9.9.

**Compatibilidad y límites:** se mantiene el requisito de OpenSpec estable >= 2.3.0 para auditar, con comprobación de interfaces y versión del CLI fijada por ejecución. Se siguen aceptando los comandos originales y los campos anteriores de los envíos sin resolver. Los informes de formato 1 existentes se pueden leer, reconstruir o comparar sin reescribir sus envíos; los nuevos registros de decisión y exportación requieren una auditoría v1.6. Las funciones nuevas no rebajan la exigencia de evidencia directa. El inventario por patrones y las aserciones deducidas del código siguen necesitando revisión del agente y del equipo. No ejecutes simultáneamente controladores antiguos y nuevos en un mismo directorio de trabajo; las operaciones sensibles a la referencia de v1.6 se coordinan mediante un bloqueo del repositorio. No se necesita Docker ni un servicio externo de incidencias. v1.5.0 y v1.5.1 siguen admitidas y disponibles para descargar.

# v1.5.1 — Correct assertion candidates and failed-start diagnostics; retain published releases and bilingual upgrade history.

## English

[English guide](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.5.1/audit-openspec-drift-guide-en.md)

**Corrections compared with v1.5.0**

- **More cautious test evidence.** A passing case no longer makes assertions inside recognizable nested helpers or callbacks usable as passing evidence by themselves. Those layouts remain inconclusive because the relevant check may not have executed. This reduces misleading candidates; it does not add runtime assertion-line coverage. Multiline and parameterized layouts retain their documented limits.
- **A clearer retry after a failed start.** Unsupported OpenSpec versions are rejected before tracked-file backups are created. After correcting that prerequisite, an unused ID can be retried if no backup folder exists. If another failure already left backups without a saved plan, the controller explains the incomplete initialization and asks for a new ID, preserving the existing folder instead of returning a generic `EEXIST` error.
- **Published versions remain available.** The catalogue and legacy support-status tools now prevent v1.5.0 and later releases from being declared obsolete. v1.5.1 is recommended; v1.5.0 remains supported, downloadable and documented. Historical decisions for older releases remain recorded.
- **Reliable bilingual release history.** Publication requires English release notes and their Spanish translation. It adds a new entry to each guide while preserving older entries, exact-version links and the retention policy. Earlier notes are no longer relabelled when the current walkthrough version changes.

**What this means for an audit:** some tests may now remain inconclusive instead of supplying a passing assertion candidate. Investigate the stated limitation; that change alone does not demonstrate a product regression. The patch keeps the existing audit scopes, selected output language, Git baseline safeguards and stable OpenSpec minimum of 2.3.0. It introduces no new audit commands or review modes.

**How to update:** follow steps 2 and 3 of this guide with release `v1.5.1`, selecting your agent and output language explicitly. Complete any pending v1.5.0 audit with its recorded release before updating. Keep its saved reports; after updating and establishing the normal clean Git baseline, start a new audit with an unused ID. Do not edit an old plan or overwrite earlier results to make it resume under another release.

[Exact source](https://github.com/aviejobueno/audit-openspec-drift/tree/v1.5.1) · [Download ZIP](https://github.com/aviejobueno/audit-openspec-drift/archive/refs/tags/v1.5.1.zip) · [Retained v1.5.0 guide](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.5.0/audit-openspec-drift-guide-en.md).

**Obsolescence reason:** Superseded by v1.6.2, which adds readiness diagnostics, structured obligation evidence, static audits, audit comparisons, public-behavior review and Product follow-up tools.

Recommended replacement: **v1.6.2**.

## Español

[Guía en español](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.5.1/audit-openspec-drift-guide-es.md)

**Correcciones respecto a v1.5.0**

- **Evidencia de pruebas más prudente.** Que un caso se apruebe ya no convierte, por sí solo, las aserciones dentro de funciones auxiliares o callbacks anidados reconocibles en evidencia aprobada utilizable. Esos formatos quedan inconclusos porque la comprobación relevante podría no haberse ejecutado. Esto reduce las candidatas engañosas; no incorpora medición de las líneas de aserción ejecutadas. Los formatos multilínea y parametrizados conservan sus límites documentados.
- **Reintento más claro después de un arranque fallido.** Las versiones de OpenSpec no admitidas se rechazan antes de crear copias de los archivos versionados. Tras corregir ese requisito, puedes reintentar con un ID libre si no existe una carpeta de copias. Si otro fallo ya dejó copias sin un plan guardado, el controlador explica la inicialización incompleta y pide otro ID, conservando la carpeta existente en lugar de devolver un error genérico `EEXIST`.
- **Las versiones publicadas siguen disponibles.** El catálogo y las herramientas históricas de soporte impiden ahora declarar obsoletas v1.5.0 y las versiones posteriores. Se recomienda v1.5.1; v1.5.0 sigue admitida, descargable y documentada. Las decisiones históricas de versiones anteriores permanecen registradas.
- **Historial bilingüe de versiones fiable.** La publicación exige notas en inglés y su traducción al español. Añade una entrada nueva a cada guía y conserva las anteriores, sus enlaces a versiones exactas y la política de conservación. Las notas históricas ya no cambian de número al actualizar la versión del recorrido actual.

**Qué significa para una auditoría:** algunas pruebas pueden quedar ahora inconclusas en lugar de aportar una aserción candidata aprobada. Investiga el límite indicado; ese cambio, por sí solo, no demuestra una regresión del producto. El parche conserva los alcances de auditoría, el idioma de salida elegido, las protecciones de la referencia Git y el mínimo de OpenSpec estable 2.3.0. No introduce comandos de auditoría ni modos de revisión nuevos.

**Cómo actualizar:** sigue los pasos 2 y 3 de esta guía con la versión `v1.5.1`, eligiendo explícitamente el agente y el idioma de salida. Termina cualquier auditoría pendiente de v1.5.0 con su versión registrada antes de actualizar. Conserva sus informes; después de actualizar y establecer la referencia Git limpia habitual, inicia otra auditoría con un ID libre. No edites un plan antiguo ni sobrescribas resultados anteriores para reanudarlo con otra versión.

[Código exacto](https://github.com/aviejobueno/audit-openspec-drift/tree/v1.5.1) · [Descargar ZIP](https://github.com/aviejobueno/audit-openspec-drift/archive/refs/tags/v1.5.1.zip) · [Guía conservada de v1.5.0](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.5.0/audit-openspec-drift-guide-es.md).

**Motivo de obsolescencia:** Sustituida por v1.6.2, que incorpora diagnósticos de preparación, evidencia estructurada de obligaciones, auditorías estáticas, comparaciones, revisión del comportamiento público y herramientas de seguimiento para Producto.

Reemplazo recomendado: **v1.6.2**.

# v1.5.0 — Accept stable OpenSpec versions from 2.3.0 with runtime CLI compatibility checks and actual version tracking.

## English

[English guide](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.5.0/audit-openspec-drift-guide-en.md)

This release established support for stable OpenSpec 2.3.0 or later, subject to runtime checks of the required CLI interfaces. It records the actual OpenSpec version and requires the same version when continuing an audit. It retains full historical, selected-Spec and selected-change audits, installed prompt entry points, resumable batches and the report language selected at installation.

[Exact source](https://github.com/aviejobueno/audit-openspec-drift/tree/v1.5.0) · [Download ZIP](https://github.com/aviejobueno/audit-openspec-drift/archive/refs/tags/v1.5.0.zip) · [Version-specific guide](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.5.0/audit-openspec-drift-guide-en.md).

**Obsolescence reason:** Superseded by v1.6.2, which adds readiness diagnostics, structured obligation evidence, static audits, audit comparisons, public-behavior review and Product follow-up tools.

Recommended replacement: **v1.6.2**.

## Español

[Guía en español](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.5.0/audit-openspec-drift-guide-es.md)

Esta versión estableció la compatibilidad con OpenSpec estable 2.3.0 o posterior, sujeta a comprobaciones de las interfaces necesarias del CLI durante la ejecución. Registra la versión real de OpenSpec y exige mantenerla al continuar una auditoría. Conserva las auditorías históricas completas, de una Spec o de un cambio, los prompts instalados como punto de entrada, los lotes reanudables y el idioma de los informes seleccionado en la instalación.

[Código exacto](https://github.com/aviejobueno/audit-openspec-drift/tree/v1.5.0) · [Descargar ZIP](https://github.com/aviejobueno/audit-openspec-drift/archive/refs/tags/v1.5.0.zip) · [Guía de esta versión](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.5.0/audit-openspec-drift-guide-es.md).

**Motivo de obsolescencia:** Sustituida por v1.6.2, que incorpora diagnósticos de preparación, evidencia estructurada de obligaciones, auditorías estáticas, comparaciones, revisión del comportamiento público y herramientas de seguimiento para Producto.

Reemplazo recomendado: **v1.6.2**.

# v1.4.0 — Obsolete / Obsoleta

## English

**Obsolescence reason:** Superseded by v1.5.0, which supports compatible stable OpenSpec versions from 2.3.0 onward and stops with clear CLI incompatibility errors.

Recommended replacement: **v1.6.2**. [Retained documentation](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.4.0/README.md).

## Español

**Motivo de obsolescencia:** Sustituida por v1.5.0, compatible con versiones estables de OpenSpec desde 2.3.0 y con errores claros de incompatibilidad.

Reemplazo recomendado: **v1.6.2**. [Documentación conservada](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.4.0/README.md).

# v1.3.2 — Obsolete / Obsoleta

## English

**Obsolescence reason:** Superseded by v1.4.0 with installed prompt entry points, explicit output-language selection and saved bounded Spec/change audits.

Recommended replacement: **v1.6.2**. [Retained documentation](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.3.2/README.md).

## Español

**Motivo de obsolescencia:** Sustituida por v1.4.0, con prompts instalados, selección explícita de idioma y auditorías acotadas guardadas.

Reemplazo recomendado: **v1.6.2**. [Documentación conservada](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.3.2/README.md).

# v1.3.1 — Obsolete / Obsoleta

## English

**Obsolescence reason:** Superseded by v1.3.2, which documents tagged ZIP installation and exposes the original Git checkout verification error.

Recommended replacement: **v1.6.2**. [Retained documentation](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.3.1/README.md).

## Español

**Motivo de obsolescencia:** Sustituida por v1.3.2, que documenta la instalación desde ZIP y muestra el error original de verificación de Git.

Reemplazo recomendado: **v1.6.2**. [Documentación conservada](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.3.1/README.md).

# v1.3.0 — Obsolete / Obsoleta

## English

**Obsolescence reason:** Superseded by v1.3.1, which fixes misleading installer errors for missing option values and removes hidden PowerShell session dependencies from installation instructions.

Recommended replacement: **v1.6.2**. [Retained documentation](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.3.0/README.md).

## Español

**Motivo de obsolescencia:** Sustituida por v1.3.1, que corrige mensajes del instalador y dependencias ocultas de sesión en las instrucciones de PowerShell.

Reemplazo recomendado: **v1.6.2**. [Documentación conservada](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.3.0/README.md).

# v1.2.0 — Obsolete / Obsoleta

## English

**Obsolescence reason:** Superseded by v1.3.0, which requires clear report writing and preserves readable narrative structure.

Recommended replacement: **v1.6.2**. [Retained documentation](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.2.0/README.md).

## Español

**Motivo de obsolescencia:** Sustituida por v1.3.0, que exige informes claros y conserva una estructura narrativa legible.

Reemplazo recomendado: **v1.6.2**. [Documentación conservada](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.2.0/README.md).

# v1.1.2 — Obsolete / Obsoleta

## English

**Obsolescence reason:** Superseded by v1.2.0 with branch, commit and tracked-file recovery checks.

Recommended replacement: **v1.6.2**. [Retained documentation](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.1.2/README.md).

## Español

**Motivo de obsolescencia:** Sustituida por v1.2.0, con comprobaciones de rama, commit y recuperación de archivos versionados.

Reemplazo recomendado: **v1.6.2**. [Documentación conservada](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.1.2/README.md).

# v1.1.1 — Obsolete / Obsoleta

## English

**Obsolescence reason:** Only v1.2.0 is supported; upgrade for branch, commit and tracked-file recovery checks.

Recommended replacement: **v1.6.2**. [Retained documentation](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.1.1/README.md).

## Español

**Motivo de obsolescencia:** En su momento se recomendó actualizar a v1.2.0 por las comprobaciones de rama, commit y recuperación de archivos versionados.

Reemplazo recomendado: **v1.6.2**. [Documentación conservada](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.1.1/README.md).

# v1.1.0 — Obsolete / Obsoleta

## English

**Obsolescence reason:** Only v1.2.0 is supported; upgrade for branch, commit and tracked-file recovery checks.

Recommended replacement: **v1.6.2**. [Retained documentation](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.1.0/README.md).

## Español

**Motivo de obsolescencia:** En su momento se recomendó actualizar a v1.2.0 por las comprobaciones de rama, commit y recuperación de archivos versionados.

Reemplazo recomendado: **v1.6.2**. [Documentación conservada](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.1.0/README.md).

# v1.0.1 — Obsolete / Obsoleta

## English

**Obsolescence reason:** Superseded by v1.1.0 with cross-platform installation and Python TRX processing.

Recommended replacement: **v1.6.2**. [Retained documentation](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.0.1/README.md).

## Español

**Motivo de obsolescencia:** Sustituida por v1.1.0, con instalación multiplataforma y lectura de TRX mediante Python.

Reemplazo recomendado: **v1.6.2**. [Documentación conservada](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.0.1/README.md).

# v1.0.0 — Obsolete / Obsoleta

## English

**Obsolescence reason:** Superseded by v1.0.1, which fixes Windows path resolution when comparing the project root with the OpenSpec root.

Recommended replacement: **v1.6.2**. [Retained documentation](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.0.0/README.md).

## Español

**Motivo de obsolescencia:** Sustituida por v1.0.1, que corrige la comparación de rutas entre el proyecto y OpenSpec en Windows.

Reemplazo recomendado: **v1.6.2**. [Documentación conservada](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.0.0/README.md).
<!-- published-release-history:end -->
