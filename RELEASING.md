# Publishing versions / Publicación de versiones

[English](#english) · [Español](#español)

## English

### Publish a version step by step

This guide is for Product and anyone coordinating a release. GitHub Actions runs checks and preparation automatically. A *workflow* is a sequence of steps; a *check* is a visible result of a validation.

**Three separate moments:** prepare changes in `develop`, merge them into `main` through a pull request (PR), then start publication. A green development PR or merged changes do not by themselves publish a downloadable version.

#### 1. Prepare and review changes

1. The team prepares code, tests and documentation on `develop` and pushes the changes to GitHub.
2. Review the improvement or fix, its impact and how users will upgrade. Prepare a one-line English summary and release notes in English and Spanish. Draft notes can be kept in [RELEASE_NOTES.md](RELEASE_NOTES.md).
3. Choose the next number. In `v1.6.1`, the last number indicates a fix, the middle number an improvement, and the first a major change. The workflow accepts only the next major, minor or patch increment and rejects reused versions. Always include the **v**, for example `v1.6.1`.
4. Open a GitHub PR from `develop` into `main`. The PR presents the changes for review before merging.

#### 2. Review checks and merge

1. Wait for **Validate on Windows**, **Validate on Linux** and **Validate on MacOS** in the PR. Each validates specifications, the catalogue and tests on its system; Linux and macOS also run the TRX reader tests.
2. A **queued** check is waiting for a GitHub machine. **In progress** means it is running. If a check fails, open **Details**, inspect the failed step and error, fix the cause and check again.
3. **Prepare and publish selected version** is **skipped** in a PR because it is reserved for manual publication. This does not indicate a PR error.
4. Green checks show that the validations passed. Merging does not necessarily happen automatically: once the `main` rules are satisfied, select **Merge pull request** and confirm, unless auto-merge is configured.
5. After merging, the changes are in `main`, but the version is not yet published. GitHub runs the validations configured for changes to `main`.

To require all three checks before merging, a repository administrator must configure these exact names in the `main` ruleset: **Validate on Windows**, **Validate on Linux** and **Validate on MacOS**. Their appearance on the PR does not automatically make them mandatory.

#### 3. Preview publication

1. Open [Actions → Publish version](https://github.com/aviejobueno/audit-openspec-drift/actions/workflows/publish-version.yml) and select **Run workflow**.
2. Under **Branch**, select `main`.
3. Enter:
   - **version**: the exact number with `v`, for example `v1.6.1`.
   - **summary**: a one-line English summary.
   - **notes_en**: changes, impact and upgrade instructions in English.
   - **notes_es**: the same information in Spanish.
   - **dry_run**: leave it enabled for this first run.
4. Select **Run workflow**. The three checks run again. When they pass, **Prepare and publish selected version** starts. It prepares and validates the release on a temporary machine and creates a preview; it may take longer than the PR checks.
5. Open the run from the Actions list. Once green, find **Artifacts** and download **release-preview**. It shows the changes prepared for publication; ask Engineering to help review it if needed.
6. With `dry_run` enabled, the public catalogue and published tags do not change. A successful preview does not create the release PR or prove that Actions can create it and publish tags.

#### 4. Publish and verify

1. Once the preview is satisfactory and publication is approved, start **Run workflow** again on `main` with the same version, summary and notes.
2. Disable **dry_run** and select **Run workflow**. This run prepares and validates the current `main` again; it does not reuse the previous temporary copy.
3. Wait for **Prepare and publish selected version**. It pushes `release/vX.Y.Z` and opens a release PR targeting `main`; it does not push directly to `main`. GitHub Actions must have contents and pull-request write permissions, and repository settings must allow Actions to create pull requests. If GitHub asks, select **Approve workflows to run** on the PR. The checks use a local-only preview tag; the real tag does not exist until the PR is merged. Review the PR and merge it only after its required checks succeed. If the branch was pushed but PR creation failed, open a PR manually from that branch after correcting the permission issue.
4. After the merge, **Tag merged release** creates the tag on the actual merged commit. A *tag* identifies a specific code snapshot, such as `v1.6.1`. Wait for that job to finish, then check [VERSIONS.md](VERSIONS.md), [releases.json](releases.json), the README and the guides at the tag. The catalogue should show the new version, its notes and download link. Earlier supported releases remain available.
5. This workflow publishes a Git tag and its source ZIP. **It does not automatically create a GitHub Releases page.**
6. Before the next change, ask Engineering to synchronize `develop` with the `main` updated by publication, reviewing changes and conflicts using the team's normal process.

#### 5. If something fails

- **Missing `v` or invalid summary:** start a new run with corrected inputs. **Re-run jobs** uses the previous inputs.
- **Version already exists:** do not reuse a published tag. Review the catalogue and coordinate the next number.
- **A check fails:** open the job and red step; ask Engineering to investigate before retrying. A queued job has not started running tests.
- **Preview passes but publication fails:** inspect the final step and `main` protection. Check whether Actions can create PRs and write the release branch and tag, and whether the PR needs workflow approval. Ask an administrator to review these settings. A preview does not grant permission to publish.
- **`main` changed during preparation:** the push can be rejected to avoid publishing from an outdated baseline. Review the result and retry from the updated `main`.
- **Before retrying:** check the catalogue and tags to see whether the version was published. If it was not, retry the same number after fixing the cause; an existing tag must not be replaced.

#### Other Actions workflows

**Validate multiplatform skill** checks Windows, Linux and macOS with OpenSpec 2.3.0 and 2.5.0. It starts on pushes to `main`, `multiplatform-validation` or `git-baseline-validation`, or manually; a PR alone does not start it. To run it manually, open [Actions → Validate multiplatform skill](https://github.com/aviejobueno/audit-openspec-drift/actions/workflows/multiplatform-validation.yml), select **Run workflow**, choose the branch and confirm. Open the run and review all six combinations. It does not publish releases.

**Legacy support status (before v1.5.0)** only marks an existing supported release earlier than `v1.5.0` obsolete. It cannot retire `v1.5.0` or later. To use it:

1. Open [Actions → Legacy support status](https://github.com/aviejobueno/audit-openspec-drift/actions/workflows/obsolete-version.yml), select **Run workflow** and choose `main`.
2. Enter the old tag in **version**, a different supported version in **replacement**, and a one-line English **reason**.
3. Leave **dry_run** enabled, run it and review the result and **obsolete-preview** artifact.
4. Once approved, start another run with the same inputs and **dry_run** disabled. Check `VERSIONS.md`, the README and guides for the expected status.
5. This changes the catalogue and current instructions on `main`; it does not change or delete old tags. The rules must also allow the workflow to update `main`.

#### Technical notes for maintainers

The repository uses SHA-256 Git objects. Release jobs are serialized. The publisher checks the clean baseline, unused tag and catalogue, updates the current version files, records both translations in `releases.json`, regenerates `VERSIONS.md`, prepares a commit and annotated tag, runs validation again and uploads the preview. When `dry_run` is disabled, it pushes a release branch and opens a PR. GitHub may require approval before running checks on a PR created with `GITHUB_TOKEN`. After a same-repository release PR is merged, a separate job checks the merged commit and publishes its tag. If tagging fails, inspect and rerun that job; rerunning is safe when the tag already points to the same commit, but never replaces a different tag. Rules and permissions may prevent branch, PR or tag creation. Concurrent queued release runs can supersede earlier queued runs.

An exact next development version may already appear in the source while the published catalogue still points to the previous version. Use the notes in `RELEASE_NOTES.md` as inputs; do not add a downloadable entry before the tag exists. The live catalogue on `main` is authoritative for support status; historical tags retain their own documentation. The legacy workflow can update replacement notices, but never changes existing tags.

For trusted local preparation, start on a clean `main` synchronized with `origin/main`, with Git, Node.js, PowerShell 7 and stable OpenSpec 2.3.0 or later. Set `RELEASE_VERSION`, `RELEASE_SUMMARY`, `RELEASE_NOTES_EN` and `RELEASE_NOTES_ES`, then run `node scripts/publish-version.mjs prepare`. Validate with `node scripts/update-versions.mjs check`, `openspec validate --all --strict --json` and `node --test`. `node scripts/publish-version.mjs publish` pushes only the release branch; open its PR, run checks and merge it before the tag job runs. For the legacy process use `OBSOLETE_VERSION`, `REPLACEMENT_VERSION` and `OBSOLETE_REASON`, followed by `node scripts/obsolete-version.mjs prepare` and, after review, `node scripts/obsolete-version.mjs publish`.

## Español

### Publicar una versión paso a paso

Esta guía está dirigida a Producto y a quien coordina la publicación. GitHub Actions es el servicio que ejecuta automáticamente las comprobaciones y la preparación. Un *workflow* es una secuencia de pasos de ese servicio; un *check* es el resultado visible de una comprobación.

**Tres momentos diferentes:** primero se preparan los cambios en `develop`; después se incorporan a `main` mediante una solicitud de cambios o *pull request* (PR); finalmente se lanza la publicación. Que la PR esté en verde o que sus cambios estén en `main` no publica por sí solo una versión descargable.

#### 1. Preparar y revisar los cambios

1. El equipo prepara el código, las pruebas y la documentación en `develop` y sube los cambios a GitHub.
2. Revisa qué mejora o corrección se va a entregar, su impacto y cómo se actualizarán los usuarios. Prepara el resumen en inglés y las notas en inglés y español. Las notas pueden prepararse en [RELEASE_NOTES.md](RELEASE_NOTES.md).
3. Decide el siguiente número. En `v1.6.1`, el último número representa una corrección; el central, una mejora; el primero, un cambio mayor. El workflow solo acepta el siguiente incremento mayor, menor o de corrección, y no permite reutilizar una versión. Escribe siempre la **v**, por ejemplo `v1.6.1`.
4. Abre en GitHub una PR con `develop` como origen y `main` como destino. La PR presenta los cambios para revisarlos antes de incorporarlos.

#### 2. Revisar los checks y hacer el merge

1. En la PR, espera los resultados de **Validate on Windows**, **Validate on Linux** y **Validate on MacOS**. Cada uno valida las especificaciones, el catálogo y las pruebas en su sistema; Linux y macOS también ejecutan las pruebas del lector TRX.
2. Si un check está **queued**, espera: GitHub está buscando una máquina. Si está **in progress**, todavía se está ejecutando. Si falla, abre **Details** y revisa el paso y su error; corrige la causa y vuelve a comprobar antes de continuar.
3. El paso **Prepare and publish selected version** aparece como **skipped** en una PR: está reservado para la publicación manual. No indica un error de la PR.
4. Los checks verdes indican que las comprobaciones han terminado bien. El merge no ocurre necesariamente solo: cuando se cumplan las reglas de `main`, utiliza **Merge pull request** y confirma, salvo que se haya configurado la fusión automática.
5. Tras el merge, los cambios están en `main`, pero la versión todavía no está publicada. GitHub ejecuta las validaciones configuradas para los cambios en `main`.

Para exigir los tres checks antes del merge, una persona administradora debe configurar los nombres exactos en la regla de `main`: **Validate on Windows**, **Validate on Linux** y **Validate on MacOS**. Que aparezcan en la PR no los convierte automáticamente en obligatorios.

#### 3. Probar la publicación sin publicar

1. Abre [Actions → Publish version](https://github.com/aviejobueno/audit-openspec-drift/actions/workflows/publish-version.yml) y selecciona **Run workflow**.
2. En **Branch**, selecciona `main`.
3. Completa los campos:
   - **version**: número exacto con `v`, por ejemplo `v1.6.1`.
   - **summary**: resumen de una sola línea en inglés.
   - **notes_en**: cambios, impacto e instrucciones de actualización en inglés.
   - **notes_es**: los mismos apartados en español.
   - **dry_run**: déjalo activado para esta primera ejecución.
4. Pulsa **Run workflow**. Se vuelven a ejecutar los tres checks; al aprobarse, comienza **Prepare and publish selected version**. El proceso prepara la versión en una máquina temporal, la valida y crea una vista previa. Puede tardar más que la PR.
5. Abre la ejecución desde la lista de Actions. Cuando termine en verde, busca **Artifacts** y descarga **release-preview**. Es un archivo que muestra los cambios que se prepararían para publicar; pide ayuda a Ingeniería para revisarlo si es necesario.
6. Con `dry_run` activado, el catálogo público y las etiquetas publicadas siguen igual. La simulación no crea la PR de versión ni demuestra que Actions pueda crearla y publicar etiquetas.

#### 4. Publicar y comprobar

1. Si la simulación es correcta y se ha aprobado la publicación, abre de nuevo **Run workflow**, selecciona `main` y utiliza la misma versión, resumen y notas.
2. Desactiva **dry_run** y pulsa **Run workflow**. Esta ejecución vuelve a preparar y validar desde el `main` vigente; no reutiliza la copia temporal anterior.
3. Espera a **Prepare and publish selected version**. Subirá `release/vX.Y.Z` y abrirá una PR de versión hacia `main`, sin escribir directamente en `main`. GitHub Actions necesita permisos de escritura de contenido y PR; la configuración debe permitirle crear PR. Si GitHub lo solicita, pulsa **Approve workflows to run** en la PR. Los checks usan una etiqueta provisional solo local; la etiqueta real no existe hasta integrar la PR. Revisa la PR e intégrala solo cuando pasen los checks obligatorios. Si se subió la rama pero falló la creación de la PR, abre manualmente una PR desde esa rama tras corregir los permisos.
4. Tras el merge, **Tag merged release** crea la etiqueta sobre el commit realmente fusionado. Una *etiqueta* o *tag* identifica una copia concreta del código, por ejemplo `v1.6.1`. Espera a que termine el job y comprueba [VERSIONS.md](VERSIONS.md), [releases.json](releases.json), el README y las guías de la etiqueta. El catálogo debe mostrar la versión nueva, sus notas y el enlace de descarga. Las versiones admitidas anteriores permanecen disponibles.
5. Este workflow publica la etiqueta Git y el archivo ZIP de código asociado. **No crea automáticamente una página de GitHub Releases.**
6. Antes de empezar el siguiente cambio, pide al equipo técnico que sincronice `develop` con el `main` actualizado por la publicación, revisando los cambios y posibles conflictos según su flujo habitual.

#### 5. Si algo falla

- **La versión no tiene `v` o el resumen no es válido:** inicia una ejecución nueva con los datos corregidos. **Re-run jobs** reutiliza los datos anteriores.
- **La versión ya existe:** no reutilices una etiqueta publicada. Revisa el catálogo y coordina el siguiente número.
- **Un check falla:** abre el job y el paso marcado en rojo. Pide a Ingeniería que investigue el mensaje antes de repetirlo. Un job en cola no ha empezado a ejecutar las pruebas.
- **La simulación pasa, pero falla la publicación:** comprueba el paso final y la protección de `main`. Comprueba que Actions puede crear la rama, la PR y la etiqueta y que la PR no esté esperando aprobación de workflows. Pide a una persona administradora que revise la configuración; la simulación no concede permisos de publicación.
- **Se ha cambiado `main` durante la preparación:** el envío puede rechazarse para evitar publicar sobre una referencia antigua. Revisa el resultado y vuelve a lanzar desde el `main` actualizado.
- **Antes de repetir:** comprueba en el catálogo y en las etiquetas si la versión llegó a publicarse. Si no se publicó, puede repetirse con el mismo número tras corregir la causa; si ya existe, no debe sustituirse.

#### Otros workflows de Actions

**Validate multiplatform skill** comprueba combinaciones de Windows, Linux y macOS con OpenSpec 2.3.0 y 2.5.0. Se inicia al subir cambios a `main`, `multiplatform-validation` o `git-baseline-validation`, o manualmente; no se inicia por una PR por sí sola. Para lanzarlo manualmente, entra en [Actions → Validate multiplatform skill](https://github.com/aviejobueno/audit-openspec-drift/actions/workflows/multiplatform-validation.yml), pulsa **Run workflow**, elige la rama y confirma. Abre la ejecución y revisa las seis combinaciones. No publica versiones.

**Legacy support status (before v1.5.0)** solo sirve para marcar como obsoleta una versión admitida anterior a `v1.5.0`. No se usa para retirar `v1.5.0` ni ninguna versión posterior. Para utilizarlo:

1. Abre [Actions → Legacy support status](https://github.com/aviejobueno/audit-openspec-drift/actions/workflows/obsolete-version.yml), pulsa **Run workflow** y selecciona `main`.
2. En **version**, escribe la etiqueta antigua; en **replacement**, una versión distinta y admitida; y en **reason**, el motivo en una línea en inglés.
3. Deja **dry_run** activado, ejecuta y revisa el resultado y el artefacto **obsolete-preview**.
4. Si la decisión está aprobada, inicia otra ejecución con los mismos datos y **dry_run** desactivado. Comprueba en `VERSIONS.md`, el README y las guías que aparece el estado esperado.
5. Este proceso cambia el catálogo y las instrucciones actuales de `main`; no modifica ni elimina las etiquetas antiguas. También necesita que las reglas permitan al workflow actualizar `main`.

#### Notas técnicas para mantenimiento

El repositorio usa objetos Git SHA-256. Las publicaciones se ejecutan de forma serializada. El publicador comprueba la referencia limpia, que la etiqueta no exista y el catálogo; actualiza los archivos de versión; guarda ambas traducciones en `releases.json`; regenera `VERSIONS.md`; prepara un commit y una etiqueta anotada; vuelve a validar y sube la vista previa. Cuando `dry_run` está desactivado, sube una rama de versión y abre una PR. GitHub puede exigir aprobación antes de ejecutar los checks de una PR creada con `GITHUB_TOKEN`. Tras integrar una PR de versión del mismo repositorio, un job separado comprueba el commit fusionado y publica su etiqueta. Si falla, revisa y vuelve a ejecutar ese job; repetirlo es seguro si la etiqueta ya apunta al mismo commit, pero nunca sustituye una etiqueta que apunte a otro. Las reglas y permisos pueden impedir la creación de la rama, la PR o la etiqueta. Las ejecuciones de publicación posteriores en cola pueden sustituir a otras pendientes.

La versión de desarrollo siguiente puede aparecer ya en el código mientras el catálogo publicado mantiene la anterior. Utiliza las notas de `RELEASE_NOTES.md` como datos de entrada; no añadas un enlace de descarga antes de que exista la etiqueta. El catálogo vigente en `main` es la referencia para el soporte; las etiquetas históricas conservan su propia documentación. El workflow histórico puede actualizar avisos de reemplazo, pero nunca cambia etiquetas existentes.

Para preparar una versión localmente, parte de un `main` limpio y sincronizado con `origin/main`, con Git, Node.js, PowerShell 7 y OpenSpec estable 2.3.0 o posterior. Define `RELEASE_VERSION`, `RELEASE_SUMMARY`, `RELEASE_NOTES_EN` y `RELEASE_NOTES_ES` y ejecuta `node scripts/publish-version.mjs prepare`. Valida con `node scripts/update-versions.mjs check`, `openspec validate --all --strict --json` y `node --test`. `node scripts/publish-version.mjs publish` sube solo la rama de versión; abre su PR, ejecuta los checks e intégrala antes de que se ejecute el job de etiqueta. Para el proceso histórico utiliza `OBSOLETE_VERSION`, `REPLACEMENT_VERSION` y `OBSOLETE_REASON`, seguido de `node scripts/obsolete-version.mjs prepare` y, tras la revisión, `node scripts/obsolete-version.mjs publish`.
