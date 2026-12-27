# OpenSpec Drift Audit

[English](#english) · [Español](#español)

## English

[Full English guide](audit-openspec-drift-guide-en.md) · [Español](#español)

Find discrepancies between the product behavior agreed in Git-tracked OpenSpec specifications and its implementation. The skill guides an AI coding agent through every tracked requirement and scenario, reviews existing code and tests, captures approved test results, and produces evidence-based findings for Product, Engineering and QA.

<!-- release-status:start -->
**Latest supported release on main — [v1.3.0](https://github.com/aviejobueno/audit-openspec-drift/tree/v1.3.0)** · [Download ZIP](https://github.com/aviejobueno/audit-openspec-drift/archive/refs/tags/v1.3.0.zip) · [All versions and their documentation](VERSIONS.md)

Viewing a tagged snapshot? Check the [live version catalogue](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md) for the latest supported release and any obsolete versions.
<!-- release-status:end -->

<!-- obsolete-notices:start -->
Currently supported releases: **v1.3.0**.

> [!WARNING]
> Obsolete releases. Check the [live version catalogue](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md).
> - **v1.2.0 is obsolete.** Recommended release: **v1.3.0**. Recorded reason: Superseded by v1.3.0, which requires clear report writing and preserves readable narrative structure.
> - **v1.1.2 is obsolete.** Recommended release: **v1.3.0**. Recorded reason: Superseded by v1.2.0 with branch, commit and tracked-file recovery checks.
> - **v1.1.1 is obsolete.** Recommended release: **v1.3.0**. Recorded reason: Only v1.2.0 is supported; upgrade for branch, commit and tracked-file recovery checks.
> - **v1.1.0 is obsolete.** Recommended release: **v1.3.0**. Recorded reason: Only v1.2.0 is supported; upgrade for branch, commit and tracked-file recovery checks.
> - **v1.0.1 is obsolete.** Recommended release: **v1.3.0**. Recorded reason: Superseded by v1.1.0 with cross-platform installation and Python TRX processing.
> - **v1.0.0 is obsolete.** Recommended release: **v1.3.0**. Recorded reason: Superseded by v1.0.1, which fixes Windows path resolution when comparing the project root with the OpenSpec root.
<!-- obsolete-notices:end -->

### What v1.3.0 does

The audit starts only at the Git repository root, on an attached branch and commit, with no tracked or staged changes. It records that branch and commit and backs up the supported tracked files. It checks the baseline before tests and batches, restores tracked modifications or deletions after executions, and verifies it again when saving batches. Interrupted executions leave a recovery marker so recovery can be attempted before continuing.

A test that changes tracked files is inconclusive: restoring the files does not make that test result valid. Changed content is retained under the run's `recovery/` directory. Branch, commit or index changes, damaged backups and unverifiable restoration stop the audit; the controller does not switch branches or reset the index.

**This is recovery after execution, not write prevention or a sandbox.** A file may change temporarily. Untracked and ignored files, databases, services and files outside the tracked baseline are not restored. Reserve the local checkout for the audit: do not edit it concurrently. A remote `origin/main` update alone does not affect the local baseline.

### Read the walkthrough

| I need to… | English | Español |
| --- | --- | --- |
| Understand the purpose and results | [Before starting](audit-openspec-drift-guide-en.md#understand-the-result-before-you-start) | [Antes de empezar](audit-openspec-drift-guide-es.md#entiende-el-resultado-antes-de-empezar) |
| Install or update for any agent | [Installation](audit-openspec-drift-guide-en.md#3-install-or-update-the-skill) | [Instalación](audit-openspec-drift-guide-es.md#3-instala-o-actualiza-la-skill) |
| Prepare the clean branch and commit | [Audit baseline](audit-openspec-drift-guide-en.md#4-establish-the-audit-scope-and-baseline) | [Referencia de auditoría](audit-openspec-drift-guide-es.md#4-fija-el-alcance-y-la-referencia-de-la-auditoría) |
| Understand the complete audit workflow | [Workflow](audit-openspec-drift-guide-en.md#how-a-complete-audit-runs) | [Flujo completo](audit-openspec-drift-guide-es.md#cómo-se-desarrolla-una-auditoría-completa) |
| Copy the full audit prompt | [Prompt and agents](audit-openspec-drift-guide-en.md#5-start-the-agent-and-request-the-audit) | [Prompt y agentes](audit-openspec-drift-guide-es.md#5-inicia-el-agente-y-solicita-la-auditoría) |
| Resume an interrupted audit | [Recovery](audit-openspec-drift-guide-en.md#7-resume-an-interrupted-audit) | [Recuperación](audit-openspec-drift-guide-es.md#7-reanuda-una-auditoría-interrumpida) |
| Check completion and read findings | [Reports](audit-openspec-drift-guide-en.md#8-confirm-completion-and-read-the-reports) | [Informes](audit-openspec-drift-guide-es.md#8-confirma-la-finalización-y-lee-los-informes) |

### Requirements and installation

Use OpenSpec **2.3.0**, Git, Node.js **22.20.0 or later**, and an approved GitHub Copilot, Codex or Claude Code environment. Python 3 is needed for .NET VSTest TRX results. Test execution requires the project's installed dependencies and an approved local test target. Source access by the AI must comply with your organization's policies.

Open PowerShell 7 at the application root. The following installs a specific release outside the application. If `$Source` already exists, use a new path or inspect the existing checkout before proceeding.

```powershell
$Project = (Get-Location).Path
$Release = 'v1.3.0'
$Source = Join-Path $env:TEMP 'audit-openspec-drift-v1.3.0'
git clone --branch $Release --single-branch https://github.com/aviejobueno/audit-openspec-drift.git $Source
if ($LASTEXITCODE -ne 0) { throw 'Could not clone the selected release.' }
$Agent = 'copilot'  # copilot, codex or claude
node (Join-Path $Source 'Install-Skill.mjs') --project $Project --release $Release --agent $Agent --update --dry-run
if ($LASTEXITCODE -ne 0) { throw 'The preview failed.' }
```

Check the displayed destination, then install:

```powershell
node (Join-Path $Source 'Install-Skill.mjs') --project $Project --release $Release --agent $Agent --update
if ($LASTEXITCODE -ne 0) { throw 'Installation failed.' }
```

Use `.github/skills/audit-openspec-drift/` for Copilot, `.agents/skills/audit-openspec-drift/` for Codex and `.claude/skills/audit-openspec-drift/` for Claude Code. The installer selects the folder from `--agent`. macOS/Linux instructions and verification commands are in the guides. Installation and updates deliberately replace the nine managed skill files; complete that step before recording the clean audit baseline.

### Run and interpret an audit

Start a fresh session in the project root and invoke the skill: `/audit-openspec-drift` for Copilot or Claude Code, `$audit-openspec-drift` in Codex chat. Use the complete prompt linked above and a new run ID such as `baseline-01`. The agent reviews batches, uses `observe` for approved tests and saves the final cross-capability review. Do not have agents work concurrently on the same run.

Report writing is a mandatory part of the review: use clear, concise English for Product and technical readers, explain behavior, supported impact, evidence, uncertainty and next action, and review the prose before every save. The generator preserves narrative paragraphs and separates additional finding details. Structural validation does not certify writing quality.

Reports and backups stay under `.audit-openspec-runs/<run-id>/`, which must remain untracked and ignored by Git. The controller creates an internal ignore rule and rejects tracked audit artifacts. The folder can contain confidential source and evidence; apply your organization's storage and retention rules.

Start with `summary.md`, use `coverage.md` for each requirement and scenario, and read `remediation.md` for proposed actions. `batches/` holds detailed reviews, `evidence/` captured executions and `tracked-baseline/` the recovery copies. A completed audit may still have missing evidence or decisions. It does not automatically implement product fixes.

**Completion requires both reviewed batches and a verified tracked baseline.** Check matching reviewed totals, no `nextBatch`, `baselineCheckPending: false` and `batches/final-review.md`. Verify the original branch and commit and a clean tracked Git status using the guide's final commands. Do not infer completion from an agent message alone.

### Scope and limitations

- Only tracked specifications are included; excluded untracked specs are reported as a coverage limitation.
- Separate OpenSpec stores, submodules, tracked symbolic links and special Git index flags are rejected when safe restoration cannot be established.
- Test runners cover .NET VSTest, compatible Angular CLI/Vitest workspaces and direct Vitest. Unsupported runners or missing assertions leave evidence gaps.
- The restoration/installation matrix passed Windows, macOS and Linux checks before release. A synthetic historical audit was completed with Codex. Interactive end-to-end testing with Copilot and Claude Code remains pending.
- No snapshot can reverse network operations or changes to external data. Only trusted, approved tests with synthetic data should run; never production or real Azure operations.

### Repository map

The [English guide](audit-openspec-drift-guide-en.md#repository-files) and [Spanish guide](audit-openspec-drift-guide-es.md#archivos-del-repositorio) explain every source group. The skill entry point is [SKILL.md](.github/skills/audit-openspec-drift/SKILL.md); [historical.md](.github/skills/audit-openspec-drift/references/historical.md) describes the saved batch protocol and [baseline.mjs](.github/skills/audit-openspec-drift/scripts/baseline.mjs) implements tracked-file backup and recovery. Installers copy nine managed files, while repository tests and release tools remain in this repository.

### Release versioning

The current skill release is **v1.3.0**. Always select an exact supported tag from [VERSIONS.md](VERSIONS.md). `main` contains current development documentation; each immutable tag preserves its own documents. Existing tags are never moved or rewritten. OpenSpec 2.3.0, skill v1.3.0 and the audit ID `baseline-01` are separate identifiers.

Versions follow `MAJOR.MINOR.PATCH`: major changes increase the first number, functional improvements the middle number, and bug fixes the last. [RELEASING.md](RELEASING.md) explains publication and declaring a release obsolete. [releases.json](releases.json) is the catalogue source. Obsolete versions lose catalogue download links while their tags and documentation are retained. The live catalogue is authoritative when reading an older snapshot.

---

## Español

[Guía completa en español](audit-openspec-drift-guide-es.md) · [English](#english)

Encuentra discrepancias entre el comportamiento acordado en las especificaciones OpenSpec versionadas en Git y su implementación. La Skill guía a un agente de IA por todos los requisitos y escenarios versionados, revisa código y pruebas existentes, captura resultados de pruebas autorizadas y genera hallazgos con evidencias para Producto, Ingeniería y Calidad.

<!-- release-status-es:start -->
**Última versión admitida en main — [v1.3.0](https://github.com/aviejobueno/audit-openspec-drift/tree/v1.3.0)** · [Descargar ZIP](https://github.com/aviejobueno/audit-openspec-drift/archive/refs/tags/v1.3.0.zip) · [Todas las versiones y su documentación](VERSIONS.md)

¿Estás leyendo una etiqueta? Consulta el [catálogo vigente](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md) para conocer la última versión admitida y las obsoletas.
<!-- release-status-es:end -->

<!-- obsolete-notices-es:start -->
Versiones admitidas actualmente: **v1.3.0**.

> [!WARNING]
> Versiones obsoletas. Consulta el [catálogo vigente](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md).
> - **v1.2.0 está obsoleta.** Versión recomendada: **v1.3.0**. Motivo registrado: Superseded by v1.3.0, which requires clear report writing and preserves readable narrative structure.
> - **v1.1.2 está obsoleta.** Versión recomendada: **v1.3.0**. Motivo registrado: Superseded by v1.2.0 with branch, commit and tracked-file recovery checks.
> - **v1.1.1 está obsoleta.** Versión recomendada: **v1.3.0**. Motivo registrado: Only v1.2.0 is supported; upgrade for branch, commit and tracked-file recovery checks.
> - **v1.1.0 está obsoleta.** Versión recomendada: **v1.3.0**. Motivo registrado: Only v1.2.0 is supported; upgrade for branch, commit and tracked-file recovery checks.
> - **v1.0.1 está obsoleta.** Versión recomendada: **v1.3.0**. Motivo registrado: Superseded by v1.1.0 with cross-platform installation and Python TRX processing.
> - **v1.0.0 está obsoleta.** Versión recomendada: **v1.3.0**. Motivo registrado: Superseded by v1.0.1, which fixes Windows path resolution when comparing the project root with the OpenSpec root.
<!-- obsolete-notices-es:end -->

### Qué hace v1.3.0

La auditoría solo empieza en la raíz del repositorio Git, en una rama asociada a un commit y sin cambios versionados ni preparados. Registra esa rama y commit y copia los archivos versionados admitidos. Comprueba la referencia antes de pruebas y lotes, restaura modificaciones o eliminaciones de archivos versionados después de las ejecuciones y vuelve a verificar al guardar los lotes. Una ejecución interrumpida deja un marcador para intentar la recuperación antes de continuar.

Una prueba que cambia archivos versionados es inconcluyente: restaurarlos no convierte su resultado en válido. Los contenidos cambiados se conservan en `recovery/` dentro de la ejecución. Los cambios de rama, commit o índice, las copias dañadas y una restauración no verificable detienen la auditoría; el controlador no cambia de rama ni restablece el índice.

**Es recuperación después de ejecutar, no prevención de escritura ni un entorno aislado.** Un archivo puede cambiar temporalmente. No se restauran archivos no versionados o ignorados, bases de datos, servicios ni archivos fuera de la referencia. Reserva la copia local para la auditoría: no la edites simultáneamente. Una actualización remota de `origin/main` por sí sola no afecta a la referencia local.

### Consulta el recorrido completo

| Necesito… | Español | English |
| --- | --- | --- |
| Entender el objetivo y los resultados | [Antes de empezar](audit-openspec-drift-guide-es.md#entiende-el-resultado-antes-de-empezar) | [Before starting](audit-openspec-drift-guide-en.md#understand-the-result-before-you-start) |
| Instalar o actualizar para cualquier agente | [Instalación](audit-openspec-drift-guide-es.md#3-instala-o-actualiza-la-skill) | [Installation](audit-openspec-drift-guide-en.md#3-install-or-update-the-skill) |
| Preparar la rama limpia y el commit | [Referencia de auditoría](audit-openspec-drift-guide-es.md#4-fija-el-alcance-y-la-referencia-de-la-auditoría) | [Audit baseline](audit-openspec-drift-guide-en.md#4-establish-the-audit-scope-and-baseline) |
| Entender el flujo completo de la auditoría | [Flujo completo](audit-openspec-drift-guide-es.md#cómo-se-desarrolla-una-auditoría-completa) | [Workflow](audit-openspec-drift-guide-en.md#how-a-complete-audit-runs) |
| Copiar el prompt completo | [Prompt y agentes](audit-openspec-drift-guide-es.md#5-inicia-el-agente-y-solicita-la-auditoría) | [Prompt and agents](audit-openspec-drift-guide-en.md#5-start-the-agent-and-request-the-audit) |
| Reanudar una auditoría interrumpida | [Recuperación](audit-openspec-drift-guide-es.md#7-reanuda-una-auditoría-interrumpida) | [Recovery](audit-openspec-drift-guide-en.md#7-resume-an-interrupted-audit) |
| Comprobar el cierre y leer hallazgos | [Informes](audit-openspec-drift-guide-es.md#8-confirma-la-finalización-y-lee-los-informes) | [Reports](audit-openspec-drift-guide-en.md#8-confirm-completion-and-read-the-reports) |

### Requisitos e instalación

Usa OpenSpec **2.3.0**, Git, Node.js **22.20.0 o posterior** y un entorno autorizado de GitHub Copilot, Codex o Claude Code. Python 3 es necesario para los resultados TRX de .NET VSTest. Ejecutar pruebas requiere las dependencias instaladas del proyecto y una prueba local autorizada. El acceso de la IA al código debe cumplir las políticas de la organización.

Abre PowerShell 7 en la raíz de la aplicación. El ejemplo instala una versión concreta desde una descarga fuera de la aplicación. Si `$Source` ya existe, elige otra ruta o revisa la descarga existente antes de seguir.

```powershell
$Project = (Get-Location).Path
$Release = 'v1.3.0'
$Source = Join-Path $env:TEMP 'audit-openspec-drift-v1.3.0'
git clone --branch $Release --single-branch https://github.com/aviejobueno/audit-openspec-drift.git $Source
if ($LASTEXITCODE -ne 0) { throw 'Could not clone the selected release.' }
$Agent = 'copilot'  # copilot, codex or claude
node (Join-Path $Source 'Install-Skill.mjs') --project $Project --release $Release --agent $Agent --update --dry-run
if ($LASTEXITCODE -ne 0) { throw 'The preview failed.' }
```

Comprueba el destino mostrado y después instala:

```powershell
node (Join-Path $Source 'Install-Skill.mjs') --project $Project --release $Release --agent $Agent --update
if ($LASTEXITCODE -ne 0) { throw 'Installation failed.' }
```

Las carpetas son `.github/skills/audit-openspec-drift/` para Copilot, `.agents/skills/audit-openspec-drift/` para Codex y `.claude/skills/audit-openspec-drift/` para Claude Code. El instalador selecciona la carpeta mediante `--agent`. Las guías incluyen macOS/Linux y comandos de verificación. Instalar o actualizar sustituye expresamente los nueve archivos gestionados de la Skill; termina ese paso antes de fijar la referencia limpia de la auditoría.

### Ejecuta e interpreta una auditoría

Abre una sesión nueva en la raíz del proyecto e invoca la Skill: `/audit-openspec-drift` en Copilot o Claude Code y `$audit-openspec-drift` en el chat de Codex. Usa el prompt completo enlazado arriba y un identificador libre, como `baseline-01`. El agente revisa los lotes, usa `observe` para pruebas autorizadas y guarda la revisión final entre capacidades. No ejecutes varios agentes simultáneamente sobre la misma auditoría.

La redacción es una parte obligatoria de la revisión: usa inglés claro y conciso para Producto y lectores técnicos, explica comportamiento, impacto respaldado, evidencia, incertidumbre y siguiente acción, y revisa el texto antes de cada envío. El generador conserva los párrafos narrativos y separa los detalles de los hallazgos adicionales. La validación estructural no certifica la calidad de redacción.

Los informes y copias permanecen en `.audit-openspec-runs/<run-id>/`, que debe estar ignorada y fuera del seguimiento de Git. El controlador crea una regla interna de exclusión y rechaza artefactos de auditoría versionados. La carpeta puede contener código confidencial y evidencias: aplica las normas de almacenamiento y conservación de la organización.

Empieza por `summary.md`, consulta `coverage.md` para cada requisito y escenario y lee `remediation.md` para las acciones propuestas. `batches/` contiene revisiones detalladas, `evidence/` las ejecuciones capturadas y `tracked-baseline/` las copias de recuperación. Una auditoría terminada puede dejar evidencias o decisiones pendientes. No aplica automáticamente correcciones al producto.

**El cierre exige lotes revisados y una referencia versionada verificada.** Comprueba los totales revisados, que no haya `nextBatch`, que `baselineCheckPending` sea `false` y que exista `batches/final-review.md`. Verifica la rama y el commit originales y el estado limpio de los archivos versionados con los comandos finales de la guía. No deduzcas que terminó solo por un mensaje del agente.

### Alcance y limitaciones

- Solo se incluyen especificaciones versionadas; las no versionadas excluidas se indican como una limitación de cobertura.
- Se rechazan almacenes OpenSpec separados, submódulos, enlaces simbólicos versionados e indicadores especiales del índice cuando no se puede establecer una restauración segura.
- Se admiten .NET VSTest, espacios Angular CLI/Vitest compatibles y Vitest directo. Ejecutores no compatibles o aserciones ausentes dejan evidencias pendientes.
- La matriz de restauración e instalación pasó en Windows, macOS y Linux antes de la publicación. Se completó una auditoría ficticia con Codex. La prueba interactiva completa con Copilot y Claude Code sigue pendiente.
- Una fotografía no revierte operaciones de red ni cambios en datos externos. Ejecuta solo pruebas de confianza autorizadas y con datos ficticios; nunca producción ni operaciones reales de Azure.

### Mapa del repositorio

La [guía española](audit-openspec-drift-guide-es.md#archivos-del-repositorio) y la [inglesa](audit-openspec-drift-guide-en.md#repository-files) explican todos los grupos de archivos. [SKILL.md](.github/skills/audit-openspec-drift/SKILL.md) es el punto de entrada; [historical.md](.github/skills/audit-openspec-drift/references/historical.md) describe el protocolo de lotes y [baseline.mjs](.github/skills/audit-openspec-drift/scripts/baseline.mjs) implementa la fotografía y recuperación de archivos versionados. Los instaladores copian nueve archivos gestionados; las pruebas del repositorio y las herramientas de versiones permanecen aquí.

### Versiones

La versión actual de la Skill es **v1.3.0**. Selecciona siempre una etiqueta admitida concreta en [VERSIONS.md](VERSIONS.md). `main` contiene la documentación de desarrollo actual; cada etiqueta inmutable conserva sus propios documentos. Las etiquetas existentes no se mueven ni reescriben. OpenSpec 2.3.0, Skill v1.3.0 e identificador `baseline-01` son datos diferentes.

Las versiones siguen `MAJOR.MINOR.PATCH`: los cambios grandes aumentan el primer número, las mejoras funcionales el segundo y las correcciones el último. [RELEASING.md](RELEASING.md) explica la publicación y la declaración de obsolescencia. [releases.json](releases.json) es el origen del catálogo. Las versiones obsoletas pierden sus enlaces de descarga del catálogo, pero conservan etiquetas y documentación. Al leer una versión anterior, consulta siempre el catálogo vigente.
