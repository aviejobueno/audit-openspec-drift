# Publishing versions / Publicación de versiones

[English](#english) · [Español](#español)

## English

### The workflow from start to finish

There are two separate activities: merging ordinary code changes and publishing a numbered release. A merge to `main` does not publish a release. The same three required checks run once on each pull request, including release pull requests. They test Windows, Linux and macOS with OpenSpec **2.3.0 and 2.5.0**. There is no automatic validation run after a normal merge to `main`.

```mermaid
flowchart TD
  A[Change on a working branch] --> B[Open PR into main]
  B --> C[Validate on Windows: OpenSpec 2.3.0 then 2.5.0]
  B --> D[Validate on Linux: OpenSpec 2.3.0 then 2.5.0]
  B --> E[Validate on MacOS: OpenSpec 2.3.0 then 2.5.0]
  C --> F{All three checks pass?}
  D --> F
  E --> F
  F -- No --> G[Fix the branch; checks run again]
  G --> B
  F -- Yes --> H[Review and merge PR]
  H --> I[main updated; no duplicate CI run]
  I --> J[For a release, run Publish version manually]
  J --> K[Prepare release branch and open release PR]
  K --> L[The same three checks validate the release PR]
  L --> M{Checks pass and release approved?}
  M -- No --> N[Fix release branch; checks run again]
  N --> L
  M -- Yes --> O[Merge release PR]
  O --> P[Tag merged release creates the tag]
```

### 1. Develop and merge a change

1. Make the change on a working branch and open a PR targeting `main`.
2. Wait for **Validate on Windows**, **Validate on Linux** and **Validate on MacOS**. Each job installs OpenSpec 2.3.0, validates all specs and the release catalogue, and runs `node --test`; then it repeats those checks with OpenSpec 2.5.0. Linux and macOS also run the TRX reader check.
3. If a check fails, open its **Details**, fix the branch and push the fix. The PR checks run again.
4. Once all three pass and the review is complete, merge the PR. No validation workflow starts just because this ordinary PR was merged.

A repository administrator should require these exact status checks in the `main` ruleset: **Validate on Windows**, **Validate on Linux** and **Validate on MacOS**. Their names stay stable because both OpenSpec versions run sequentially inside each job. Require changes through pull requests so direct pushes cannot bypass these checks. The rare legacy support-status workflow is a documented exception and runs its own two-version validation before writing to `main`.

### 2. Preview a release

1. After the intended changes are in `main`, open [Actions → Publish version](https://github.com/aviejobueno/audit-openspec-drift/actions/workflows/publish-version.yml) and select **Run workflow**. Select branch `main`.
2. Enter the next version (for example `v1.6.1`), a one-line English summary, English release notes and their Spanish translation. Leave **dry_run** enabled.
3. The workflow prepares the release commit in a temporary checkout and uploads **release-preview**. Download and review that patch. This preview does not run the three required checks and does not create a branch, PR or tag; the checks run on the actual release PR in step 3.

### 3. Publish through a release PR

1. Start **Run workflow** again on `main` with the same version, summary and notes. Disable **dry_run**.
2. The workflow prepares the release commit, pushes `release/vX.Y.Z` and opens a PR to `main`. It does not update `main` directly.
3. The release PR runs the same three required checks with both OpenSpec versions. A local preview tag lets the catalogue check validate the proposed release; the public tag is not created yet.
4. Review the release PR and merge only after the checks pass. On merge, **Tag merged release** creates the tag on the merged commit. The source ZIP is available from the tag; this workflow does not create a GitHub Releases page.
5. If GitHub asks, approve the checks for the PR created by Actions. Repository settings must allow Actions to create pull requests: **Settings → Actions → General → Workflow permissions → Allow GitHub Actions to create and approve pull requests**.

If the branch push succeeds but PR creation fails, open a PR manually from `release/vX.Y.Z` to `main`. Do not rerun publication for that version: a rerun prepares a different commit and the remote branch rejects it as non-fast-forward.

### 4. Change historical support status

**Legacy support status (before v1.5.0)** only applies to an existing release earlier than `v1.5.0`; later releases cannot be marked obsolete. Open [Actions → Legacy support status](https://github.com/aviejobueno/audit-openspec-drift/actions/workflows/obsolete-version.yml) on `main`, enter the old version, a different supported replacement and a one-line reason, then leave **dry_run** enabled. Review the **obsolete-preview** artifact. If approved, run it again with **dry_run** disabled. This special workflow updates the catalogue on `main` directly; repository rules must allow its contents write. It validates with OpenSpec 2.3.0 and 2.5.0 before publishing and never changes or deletes tags.

### Where to find version information

[VERSIONS.md](VERSIONS.md) is the bilingual download and support table. [RELEASE_NOTES.md](RELEASE_NOTES.md) holds development notes, published bilingual release history and historical obsolete-version reasons. The workflow generates the published-history block from `releases.json`; edit the development-notes block for new changes and leave the generated block alone. The catalogue remains unchanged until the release PR is merged and tagged.

## Español

### El workflow de principio a fin

Hay dos actividades distintas: incorporar cambios normales y publicar una versión numerada. Fusionar una PR en `main` no publica una versión. Los mismos tres checks obligatorios se ejecutan una vez por cada PR, incluidas las PR de publicación. Comprueban Windows, Linux y macOS con OpenSpec **2.3.0 y 2.5.0**. Tras un merge normal en `main` no se repiten automáticamente las validaciones.

```mermaid
flowchart TD
  A[Cambio en una rama de trabajo] --> B[Abrir PR hacia main]
  B --> C[Validate on Windows: OpenSpec 2.3.0 y después 2.5.0]
  B --> D[Validate on Linux: OpenSpec 2.3.0 y después 2.5.0]
  B --> E[Validate on MacOS: OpenSpec 2.3.0 y después 2.5.0]
  C --> F{¿Pasan los tres checks?}
  D --> F
  E --> F
  F -- No --> G[Corregir la rama; los checks se repiten]
  G --> B
  F -- Sí --> H[Revisar e integrar la PR]
  H --> I[main actualizado; sin otra ejecución de CI]
  I --> J[Para publicar, iniciar Publish version manualmente]
  J --> K[Preparar rama de versión y abrir PR]
  K --> L[Los mismos tres checks validan la PR de versión]
  L --> M{¿Pasan los checks y se aprueba la versión?}
  M -- No --> N[Corregir rama de versión; se repiten los checks]
  N --> L
  M -- Sí --> O[Integrar la PR de versión]
  O --> P[Tag merged release crea la etiqueta]
```

### 1. Preparar e integrar un cambio

1. Haz el cambio en una rama de trabajo y abre una PR con destino `main`.
2. Espera **Validate on Windows**, **Validate on Linux** y **Validate on MacOS**. Cada job instala OpenSpec 2.3.0, valida todas las especificaciones y el catálogo, y ejecuta `node --test`; después repite esas comprobaciones con OpenSpec 2.5.0. Linux y macOS también ejecutan la comprobación del lector TRX.
3. Si falla un check, abre **Details**, corrige la rama y sube el arreglo. Los checks de la PR vuelven a ejecutarse.
4. Cuando pasen los tres y termine la revisión, integra la PR. No se inicia otra validación solo porque se haya fusionado esta PR normal.

Una persona administradora debe exigir estos nombres exactos en la regla de `main`: **Validate on Windows**, **Validate on Linux** y **Validate on MacOS**. Los nombres se mantienen porque cada job ejecuta ambas versiones de OpenSpec en orden. Exige que los cambios entren mediante PR para que un envío directo no omita los checks. El workflow histórico de estado de soporte es una excepción poco frecuente y ejecuta sus propias validaciones con las dos versiones antes de escribir en `main`.

### 2. Vista previa de una versión

1. Cuando los cambios previstos estén en `main`, abre [Actions → Publish version](https://github.com/aviejobueno/audit-openspec-drift/actions/workflows/publish-version.yml), pulsa **Run workflow** y selecciona la rama `main`.
2. Introduce la versión siguiente (por ejemplo `v1.6.1`), un resumen de una línea en inglés, las notas en inglés y su traducción al español. Deja **dry_run** activado.
3. El workflow prepara el commit de versión en una copia temporal y sube el artefacto **release-preview**. Descárgalo y revisa el parche. Esta vista previa no ejecuta los tres checks obligatorios ni crea una rama, PR o etiqueta; los checks se ejecutan sobre la PR real de publicación en el paso 3.

### 3. Publicar mediante una PR de versión

1. Inicia de nuevo **Run workflow** en `main` con la misma versión, resumen y notas. Desactiva **dry_run**.
2. El workflow prepara el commit, sube `release/vX.Y.Z` y abre una PR hacia `main`. No actualiza `main` directamente.
3. La PR de versión ejecuta los mismos tres checks obligatorios con ambas versiones de OpenSpec. Una etiqueta provisional local permite validar el catálogo propuesto; todavía no crea la etiqueta pública.
4. Revisa la PR e intégrala solo cuando pasen los checks. Al integrarla, **Tag merged release** crea la etiqueta sobre el commit fusionado. El ZIP del código queda disponible desde esa etiqueta; el workflow no crea una página de GitHub Releases.
5. Si GitHub lo solicita, aprueba los checks de la PR creada por Actions. La configuración debe permitir que Actions cree PR: **Settings → Actions → General → Workflow permissions → Allow GitHub Actions to create and approve pull requests**.

Si se subió la rama, pero falló la creación de la PR, abre manualmente una PR desde `release/vX.Y.Z` hacia `main`. No vuelvas a lanzar la publicación para esa versión: el nuevo intento prepara otro commit y Git rechaza actualizar la rama remota.

### 4. Cambiar el estado histórico de soporte

**Legacy support status (before v1.5.0)** solo sirve para una versión existente anterior a `v1.5.0`; las versiones posteriores no se pueden marcar como obsoletas. En `main`, abre [Actions → Legacy support status](https://github.com/aviejobueno/audit-openspec-drift/actions/workflows/obsolete-version.yml), introduce la versión antigua, otra versión admitida como reemplazo y el motivo en una línea. Deja **dry_run** activado y revisa el artefacto **obsolete-preview**. Si está aprobado, inicia otra ejecución con **dry_run** desactivado. Este workflow especial actualiza directamente el catálogo en `main`; las reglas del repositorio deben permitirle escribir contenido. Valida con OpenSpec 2.3.0 y 2.5.0 antes de publicar y nunca cambia ni elimina etiquetas.

### Dónde consultar la información de versiones

[VERSIONS.md](VERSIONS.md) contiene las tablas bilingües de descargas y estado. [RELEASE_NOTES.md](RELEASE_NOTES.md) reúne las notas de desarrollo, el historial bilingüe de publicaciones y los motivos históricos de obsolescencia. El workflow genera el bloque de historial publicado desde `releases.json`; actualiza el bloque de notas de desarrollo para los cambios nuevos y no edites el bloque generado. El catálogo no cambia hasta integrar y etiquetar la PR de publicación.
