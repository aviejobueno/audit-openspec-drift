# OpenSpec Drift Audit: guía práctica

[English](audit-openspec-drift-guide-en.md) · [Descripción del proyecto](README.md#español) · [Catálogo de versiones](VERSIONS.md)

Esta guía explica cómo preparar, ejecutar e interpretar una auditoría histórica de un proyecto OpenSpec. Está dirigida a los equipos de Producto, Ingeniería y Calidad. Los ejemplos de instalación usan PowerShell 7 en Windows; también se incluye una alternativa multiplataforma. Esta guía describe la Skill **v1.6.1** con OpenSpec estable **2.3.0 o posterior**, sujeto a las comprobaciones de compatibilidad que se explican más adelante.

[Prepara el proyecto](#1-prepara-el-proyecto-y-las-herramientas) · [Parámetros del prompt](#5-inicia-el-agente-y-solicita-la-auditoría) · [Flujo de la auditoría](#cómo-se-desarrolla-una-auditoría-completa) · [Comprueba el cierre](#8-confirma-la-finalización-y-lee-los-informes) · [Interpreta la salida](#9-lee-e-interpreta-la-salida-de-la-auditoría)

<!-- obsolete-notices:start -->
Versiones admitidas actualmente: **v1.5.0**, **v1.5.1**, **v1.6.0**, **v1.6.1**.

> [!WARNING]
> Versiones obsoletas. Consulta el [catálogo vigente](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md).
> - **v1.4.0 está obsoleta.** Versión recomendada: **v1.5.0**. Motivo registrado: Superseded by v1.5.0, which supports compatible stable OpenSpec versions from 2.3.0 onward and stops with clear CLI incompatibility errors.
> - **v1.3.2 está obsoleta.** Versión recomendada: **v1.5.0**. Motivo registrado: Superseded by v1.4.0 with installed prompt entry points, explicit output-language selection and saved bounded Spec/change audits.
> - **v1.3.1 está obsoleta.** Versión recomendada: **v1.5.0**. Motivo registrado: Superseded by v1.3.2, which documents tagged ZIP installation and exposes the original Git checkout verification error.
> - **v1.3.0 está obsoleta.** Versión recomendada: **v1.5.0**. Motivo registrado: Superseded by v1.3.1, which fixes misleading installer errors for missing option values and removes hidden PowerShell session dependencies from installation instructions.
> - **v1.2.0 está obsoleta.** Versión recomendada: **v1.5.0**. Motivo registrado: Superseded by v1.3.0, which requires clear report writing and preserves readable narrative structure.
> - **v1.1.2 está obsoleta.** Versión recomendada: **v1.5.0**. Motivo registrado: Superseded by v1.2.0 with branch, commit and tracked-file recovery checks.
> - **v1.1.1 está obsoleta.** Versión recomendada: **v1.5.0**. Motivo registrado: Only v1.2.0 is supported; upgrade for branch, commit and tracked-file recovery checks.
> - **v1.1.0 está obsoleta.** Versión recomendada: **v1.5.0**. Motivo registrado: Only v1.2.0 is supported; upgrade for branch, commit and tracked-file recovery checks.
> - **v1.0.1 está obsoleta.** Versión recomendada: **v1.5.0**. Motivo registrado: Superseded by v1.1.0 with cross-platform installation and Python TRX processing.
> - **v1.0.0 está obsoleta.** Versión recomendada: **v1.5.0**. Motivo registrado: Superseded by v1.0.1, which fixes Windows path resolution when comparing the project root with the OpenSpec root.
<!-- obsolete-notices:end -->

## Entiende el resultado antes de empezar

En el desarrollo dirigido por especificaciones, una especificación describe un comportamiento acordado para el producto. Una **deriva** aparece cuando el comportamiento implementado difiere de ese acuerdo. Por ejemplo, una regla puede decir que cancelar una reserva libera una franja horaria, mientras la aplicación sigue impidiendo que otra persona la reserve.

Las auditorías guardadas pueden abarcar todas las Specs vigentes, una Spec concreta o un cambio concreto. Las tres generan Markdown localizado con las mismas exigencias de evidencia y protección Git. Una **auditoría histórica** examina las especificaciones de `openspec/specs/` versionadas en Git y compara cada requisito y escenario con la implementación y las pruebas disponibles, incluidas las áreas que no han cambiado recientemente. Puede identificar comportamientos no documentados, reglas poco claras y falta de evidencia. Por sí sola no determina cuándo se introdujo una discrepancia y no repara automáticamente el producto ni reescribe sus especificaciones.

El agente realiza la revisión; un controlador local organiza el trabajo en lotes y guarda informes. Producto ayuda a aclarar el comportamiento esperado y a decidir si un hallazgo requiere corregir el código, cambiar una especificación o añadir una prueba. Ingeniería y Calidad revisan la evidencia. Una auditoría terminada puede dejar comportamientos sin verificar.

Elige un agente autorizado para la primera auditoría. El instalador y el lector TRX han superado pruebas básicas en Windows, macOS y Linux. Se completó una auditoría histórica ficticia con Codex; la validación interactiva completa con GitHub Copilot y Claude Code sigue pendiente. Los resultados del modelo y la cobertura necesitan revisión humana.

## 1. Prepara el proyecto y las herramientas

Abre la raíz de la aplicación que contiene `openspec/specs/`. Usa una cuenta, un modelo y un entorno autorizados para el proyecto; un informe local no implica que el modelo procese el código en tu equipo. Acordad las pruebas locales autorizadas y los datos ficticios antes de pedir al agente que las ejecute. Las pruebas pueden necesitar las herramientas y dependencias ya instaladas del proyecto.

Las siguientes comprobaciones usan PowerShell **7 o posterior** (`pwsh`) en la raíz del proyecto. Úsalo también para los envíos de lotes en UTF-8 del agente; Windows PowerShell 5.1 no es el entorno documentado para esos envíos. También necesitas Git, Node.js 22.20.0 o posterior y OpenSpec estable 2.3.0 o posterior. Python 3 es necesario para leer informes TRX de .NET VSTest; el controlador llama a `python` en Windows y a `python3` en macOS/Linux.

```powershell
$Project = (Get-Location).Path
$Project
$PSVersionTable.PSVersion
Test-Path -LiteralPath (Join-Path $Project 'openspec/specs') -PathType Container
git --version
node --version
openspec --version
python --version
```

La ruta debe ser la raíz de la aplicación, la comprobación de carpeta debe devolver `True` y OpenSpec debe mostrar una versión estable igual o posterior a `2.3.0`. Si ya instalaste la Skill, revisa la carpeta correspondiente antes de sustituir sus archivos gestionados del núcleo y del prompt. Guarda aparte cualquier personalización. `git status --short` muestra cambios sin confirmar, pero no identifica personalizaciones ya confirmadas en Git.

| Agente | Carpeta del núcleo | Archivo prompt |
| --- | --- | --- |
| GitHub Copilot | `.github/skills/audit-openspec-drift/` | `.github/prompts/audit-openspec-drift.prompt.md` |
| Codex | `.agents/audit-openspec-drift/` | `.agents/prompts/audit-openspec-drift.prompt.md` |
| Claude Code | `.claude/skills/audit-openspec-drift/` | `.claude/prompts/audit-openspec-drift.prompt.md` |

### Entiende la compatibilidad con OpenSpec

**2.3.0 es la versión mínima, no la única permitida.** Puedes usar versiones estables como 2.3.1, 2.5.0 o una versión principal posterior si mantienen las interfaces que necesita esta Skill. Se rechazan las versiones anteriores a 2.3.0, las preliminares como `2.4.0-rc.1` y los textos de versión no reconocidos. Un número superior, por sí solo, no garantiza compatibilidad.

Al iniciar una auditoría nueva, el controlador:

1. Lee la versión instalada de OpenSpec y comprueba el mínimo.
2. Comprueba que `context`, los inventarios de Specs y de cambios activos y archivados, la validación estricta y los detalles de las Specs aplicables puedan devolver los campos JSON que utiliza la auditoría. Se aceptan campos adicionales; los campos ausentes, los tipos modificados, el JSON no válido o los comandos necesarios no disponibles detienen la planificación.
3. Registra la versión real de OpenSpec en `plan.json` y en los metadatos de los informes Markdown. Nunca identifica un CLI posterior como si fuera 2.3.0.
4. Exige esa misma versión antes de continuar la revisión, ejecutar pruebas o aceptar lotes. Si cambias OpenSpec durante una auditoría, recupera su versión registrada para reanudarla o inicia otra auditoría con un ID nuevo. `status` y `rebuild` pueden leer o regenerar los informes existentes sin OpenSpec; no demuestran compatibilidad ni reanudan la revisión.

Por ejemplo, si una versión posterior cambia el formato de una respuesta necesaria, el terminal muestra un error que comienza por `OpenSpec 3.0.0 is incompatible with Audit OpenSpec Drift`, identifica el comando afectado y explica que la auditoría se ha detenido. Después de ese error no se revisa ni acepta ningún lote. Un intento interrumpido puede dejar su carpeta de salida y las copias de referencia; eso no constituye una auditoría terminada. Si un comando no puede ejecutarse, comprueba también la configuración del proyecto, la instalación del CLI y los permisos antes de atribuirlo a la versión. Una Spec no válida señalada por un validador que funciona es un problema del documento que hay que investigar, no una versión incompatible de OpenSpec.

Para Producto, esto significa que **la auditoría se detiene cuando sus herramientas no pueden aportar datos fiables; no convierte un fallo técnico en una afirmación de que el producto cumple.** Lee el error completo, utiliza una versión estable compatible de OpenSpec >= 2.3.0 o una Skill actualizada y vuelve a empezar con un ID libre. No pidas al agente que eluda el controlador. No se actualiza ni rebaja automáticamente el CLI. Las comprobaciones cubren las interfaces utilizadas, no todas las funciones de OpenSpec ni el significado de todas las respuestas futuras.

## 2. Descarga la versión elegida

Una etiqueta fija la versión de la Skill y su documentación. Consulta el [catálogo vigente](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md) antes de elegir una versión admitida; las obsoletas se conservan para consulta histórica. Este recorrido utiliza **v1.6.1**.

Utiliza el **ZIP de la etiqueta exacta de la versión** como origen habitual de la instalación. Contiene los archivos versionados sin los datos internos de una copia Git. Antes de copiar, el instalador compara la versión solicitada con los metadatos de la Skill y comprueba los archivos de origen gestionados. No necesita lanzar Git para verificar un ZIP descargado. Esto evita problemas al comprobar una copia Git durante la instalación; la auditoría sigue necesitando Git para proteger su referencia inicial.

Hay dos carpetas distintas: **tu aplicación**, donde se ejecutará la auditoría, y **el ZIP extraído**, que contiene el instalador. Mantén la descarga fuera de la aplicación. Puedes realizar todo este paso de descarga en un terminal separado, fuera del repositorio de la empresa.

Copia el bloque completo siguiente en PowerShell 7. Descarga desde GitHub el ZIP de la etiqueta y lo extrae en la carpeta temporal de tu sistema operativo. Reutiliza una extracción existente sin sobrescribirla; si un intento anterior quedó incompleto, sigue el mensaje de error en lugar de eliminar carpetas automáticamente.

```powershell
& {
    $ErrorActionPreference = 'Stop'
    $Release = 'v1.6.1'
    $DownloadRoot = Join-Path ([System.IO.Path]::GetTempPath()) "audit-openspec-drift-$Release-zip"
    $Source = Join-Path $DownloadRoot ("audit-openspec-drift-" + $Release.Substring(1))
    $Archive = "$DownloadRoot.zip"
    $Url = "https://github.com/aviejobueno/audit-openspec-drift/archive/refs/tags/$Release.zip"

    if (-not (Test-Path -LiteralPath $DownloadRoot)) {
        if (Test-Path -LiteralPath $Archive) { throw 'A previous ZIP download exists. Use a new DownloadRoot or extract that ZIP manually.' }
        Invoke-WebRequest -Uri $Url -OutFile $Archive
        Expand-Archive -LiteralPath $Archive -DestinationPath $DownloadRoot
    }
    if (-not (Test-Path -LiteralPath (Join-Path $Source 'Install-Skill.mjs') -PathType Leaf)) {
        throw 'Installer not found in the extracted ZIP. Check the extraction folder before continuing.'
    }
    Write-Host "Selected release: $Release"
    Write-Host "Source folder: $Source"
    Write-Host 'The release ZIP is ready. Continue with step 3.'
}
```

La salida muestra `Selected release: v1.6.1` y la **Source folder** extraída que contiene `Install-Skill.mjs`. El ZIP tiene una carpeta superior llamada `audit-openspec-drift-1.6.1`; por eso la carpeta de origen está un nivel por debajo del destino de extracción. El paso 3 calcula de nuevo la misma ruta de forma independiente, por lo que también funciona en un terminal nuevo.

Si resulta más sencillo descargar desde el navegador o lo exige la política de tu empresa, descarga el [ZIP de v1.6.1](https://github.com/aviejobueno/audit-openspec-drift/archive/refs/tags/v1.6.1.zip), extráelo fuera de la aplicación y abre la carpeta extraída que contiene `Install-Skill.mjs`. Copia la ruta absoluta de esa carpeta en `$Source` en el paso 3. Utiliza la descarga de la etiqueta exacta en lugar del ZIP de `main` del menú Code, cuyo contenido puede cambiar.

Como alternativa avanzada puedes utilizar una copia Git limpia de la etiqueta exacta. Asigna su raíz a `$Source` en el paso 3. En una copia Git, el instalador también comprueba HEAD, la etiqueta de versión y el estado de los archivos gestionados. Conserva sus datos `.git`. Si falla la comprobación, el instalador muestra el comando fallido y el diagnóstico de Git antes de copiar archivos; utiliza la vía admitida del ZIP etiquetado si tu entorno no permite verificar la copia Git.

## 3. Instala o actualiza la Skill y el prompt

La instalación copia el núcleo de auditoría y su prompt lanzador en la aplicación. No inicia una auditoría ni cambia el código de la aplicación o las Specs. Utiliza el mismo procedimiento para una primera instalación y para actualizar.

### 3.1 Elige la aplicación, el agente y el idioma de salida

Abre PowerShell 7 en la raíz de la aplicación que contiene `openspec/specs/`. El bloque siguiente define todas sus variables, por lo que puedes utilizar un terminal nuevo. Revisa estos valores:

| Variable | Qué significa |
| --- | --- |
| `$Project` | Raíz de la aplicación; por defecto utiliza la carpeta actual. Puedes indicar una ruta absoluta entre comillas. |
| `$Release` | Etiqueta exacta de versión, coincidente con el ZIP descargado en el paso 2. |
| `$Agent` | `copilot`, `codex` o `claude`; cada agente se instala por separado. |
| `$Language` | Idioma de salida obligatorio, como `en`, `es-ES`, `fr` o `ja`. Elígelo expresamente en cada instalación y actualización. |
| `$Source` | Carpeta extraída de la versión que contiene `Install-Skill.mjs`; el valor predeterminado coincide con el paso 2. |
| `$Apply` | `$false` simula; `$true` instala. |

El instalador gestiona 19 archivos del núcleo y un prompt. Claude recibe además un pequeño comando lanzador. Guarda las personalizaciones locales antes de sustituir archivos gestionados. Se conservan los demás archivos de la aplicación y las auditorías existentes.

### 3.2 Simula y después aplica

Copia el bloque completo, desde `& {` hasta su `}` de cierre. Mantén primero `$Apply = $false`. Comprueba las rutas mostradas de la aplicación, el núcleo y el prompt. Después cambia únicamente `$Apply` por `$true` y repite el bloque completo.

```powershell
& {
    $ErrorActionPreference = 'Stop'
    $Project = (Get-Location).Path
    $Release = 'v1.6.1'
    $Agent = 'copilot'
    $Language = 'es-ES'
    $Source = Join-Path ([System.IO.Path]::GetTempPath()) ("audit-openspec-drift-$Release-zip/audit-openspec-drift-" + $Release.Substring(1))
    $Apply = $false

    if ($PSVersionTable.PSVersion.Major -lt 7) { throw 'Use PowerShell 7 or later (pwsh).' }
    $CoreFolders = @{ copilot = '.github/skills/audit-openspec-drift'; codex = '.agents/audit-openspec-drift'; claude = '.claude/skills/audit-openspec-drift' }
    $PromptFiles = @{ copilot = '.github/prompts/audit-openspec-drift.prompt.md'; codex = '.agents/prompts/audit-openspec-drift.prompt.md'; claude = '.claude/prompts/audit-openspec-drift.prompt.md' }
    if (-not $CoreFolders.ContainsKey($Agent)) { throw 'Choose copilot, codex or claude.' }
    if (-not (Test-Path -LiteralPath (Join-Path $Project 'openspec/specs') -PathType Container)) { throw 'Project must be the application root containing openspec/specs.' }
    $Installer = Join-Path $Source 'Install-Skill.mjs'
    if (-not (Test-Path -LiteralPath $Installer -PathType Leaf)) { throw 'Complete step 2 or correct Source.' }
    $null = Get-Command node -ErrorAction Stop
    $Skill = Join-Path $Project $CoreFolders[$Agent]
    $PromptFile = Join-Path $Project $PromptFiles[$Agent]
    $Controller = Join-Path $Skill 'scripts/audit.mjs'
    Write-Host "Project: $Project"
    Write-Host "Core: $Skill"
    Write-Host "Prompt: $PromptFile"
    $InstallArgs = @('--project', $Project, '--release', $Release, '--agent', $Agent, '--language', $Language, '--update')
    if (-not $Apply) { $InstallArgs += '--dry-run' }
    & node $Installer @InstallArgs
    if ($LASTEXITCODE -ne 0) { throw 'Installation or preview failed. Read the installer message above.' }
    if (-not $Apply) { Write-Host 'Preview only. Check the paths, then set Apply to $true and rerun this entire block.'; return }
    & node $Controller --version
    if ($LASTEXITCODE -ne 0) { throw 'The installed controller could not report its version.' }
    if (-not (Test-Path -LiteralPath $PromptFile -PathType Leaf)) { throw 'The installed prompt is missing.' }
    $Settings = Get-Content -LiteralPath (Join-Path $Skill 'settings.json') -Raw | ConvertFrom-Json
    Write-Host "Output language: $($Settings.outputLanguage)"
    Write-Host 'Installation verified. Review and commit the installed files before starting an audit.'
}
```

En la simulación debes ver `Preview ...` sin escrituras en el destino. Después de aplicar debes ver `Installed ...`, `audit-openspec-drift v1.6.1` y el idioma de salida elegido. Resuelve los errores antes de auditar. Revisa y confirma la instalación mediante el procedimiento habitual del equipo antes de fijar la referencia limpia de la auditoría.

**Actualización de una instalación Codex existente:** con `--update`, el instalador mueve la carpeta antigua `.agents/skills/audit-openspec-drift/` a `.agents/audit-openspec-drift/` y conserva los archivos personalizados que contenga. Así el núcleo queda fuera de las Skills descubribles de Codex. La simulación informa del movimiento sin realizarlo. Si ya existen ambas carpetas, la instalación se detiene para revisarlas en lugar de fusionarlas o eliminarlas. Confirma el movimiento junto con el resto de la actualización.

### 3.3 Entiende el idioma guardado

La elección se guarda en `settings.json`, junto al `SKILL.md` instalado. Cada auditoría nueva la utiliza en los encabezados, avisos y textos explicativos de sus informes. Se incluyen catálogos en inglés y español. Para otro idioma, el agente traduce el catálogo del controlador y lo prepara antes de empezar; si falta o está incompleto, la auditoría se detiene en lugar de utilizar inglés. La calidad de la traducción sigue necesitando revisión de redacción.

Cada plan conserva su idioma y catálogo. Cambiar la configuración instalada afecta a ejecuciones nuevas; reanudar y reconstruir conservan el idioma guardado. Las claves JSON, los valores técnicos, las rutas y los nombres de archivo permanecen estables en inglés. Los títulos de origen, la evidencia bruta y las copias de recuperación conservan su redacción o bytes originales. El idioma del prompt o del chat no selecciona el de los informes.

### 3.4 Alternativa sin PowerShell

En macOS o Linux, entra en la carpeta extraída de la versión, sustituye la ruta de la aplicación, el agente y el idioma, y ejecuta primero la simulación:

```sh
node Install-Skill.mjs --project "/absolute/path/to/project" --release v1.6.1 --agent codex --language es-ES --update --dry-run
node Install-Skill.mjs --project "/absolute/path/to/project" --release v1.6.1 --agent codex --language es-ES --update
```

Ejecuta el segundo comando después de revisar la simulación. PowerShell 7 también permite ejecutar los mismos bloques en los tres sistemas. El instalador opcional `Install-Skill.ps1`, solo para Copilot, exige `-ProjectPath`, `-Release` y `-Language`; `-Update` sustituye archivos gestionados y `-WhatIf` simula mediante el mismo instalador Node.

## 4. Fija el alcance y la referencia de la auditoría

Comienza en la raíz del repositorio Git, en una rama y un commit, sin cambios en archivos versionados ni en el área de preparación. Solo se auditan las especificaciones versionadas en Git; las no versionadas excluidas se indican como una limitación de cobertura. El controlador registra rama y commit y guarda una copia de los archivos versionados admitidos dentro de la auditoría.

Esta recuperación ocurre después del cambio; no impide la escritura ni puede deshacer cambios en archivos no versionados, bases de datos o servicios externos. El controlador se detiene sin cambiar de rama ni restablecer el índice Git si no puede verificar rama, commit, índice, integridad de las copias o restauración. No se admiten almacenes OpenSpec separados, enlaces simbólicos versionados, submódulos ni indicadores de índice no compatibles. Usa únicamente pruebas y recursos autorizados.

Desde la raíz de la aplicación, compara el inventario de OpenSpec con los archivos Markdown existentes, incluidos documentos complementarios y subcarpetas:

```powershell
openspec context --json
openspec list --specs --json
Get-ChildItem -LiteralPath './openspec/specs' -Recurse -File -Force |
    Where-Object Extension -In '.md', '.markdown' | Select-Object -ExpandProperty FullName
openspec validate --all --strict --json
git rev-parse --show-toplevel
git branch --show-current
git rev-parse HEAD
git status --porcelain=v1 --untracked-files=no
Test-Path -LiteralPath './.audit-openspec-runs/baseline-01'
```

Investiga los documentos que falten y los avisos de validación. Validar la estructura por sí solo no demuestra que el código cumpla un requisito. La raíz Git debe ser la raíz de la aplicación que elegiste en el paso 3, la rama no debe estar vacía y el comando de estado de archivos versionados no debe mostrar nada. Anota esa rama y commit y mantén estable la referencia. Un commit no recoge configuración ignorada, dependencias instaladas ni datos externos: registra aparte las limitaciones relevantes del entorno.

`baseline-01` es un ejemplo de identificador. Para una auditoría nueva, el último comando debe devolver `False`. Si devuelve `True`, elige otro identificador libre y sustitúyelo de forma coherente en el prompt, los comandos y las rutas. No permitas que varios agentes trabajen simultáneamente sobre la misma ejecución. Usa identificadores diferentes para auditorías independientes; una ejecución interrumpida puede reanudarse a partir del estado guardado sobre la misma referencia.

### Qué ocurre con los archivos versionados en v1.6.1

La referencia es la rama y el commit locales, no el último commit remoto. Que otro desarrollador actualice `origin/main` no interrumpe la auditoría mientras tu rama y commit locales no cambien.

| Situación | Comportamiento del controlador |
| --- | --- |
| Cambios versionados o preparados antes de empezar | Rechaza el inicio; el desarrollador debe resolverlos primero. |
| Una prueba modifica o elimina un archivo versionado | Conserva los contenidos cambiados en `recovery/`, restaura el original y considera esa ejecución inconcluyente. |
| El ejecutor falla después de cambiar archivos versionados | Intenta restaurarlos antes de devolver el fallo. |
| Un lote activo cambia archivos versionados | Los restaura antes de aceptar el resultado y pide revisar de nuevo el lote afectado. |
| Cambia la rama, el commit o el índice | Se detiene sin cambiar automáticamente de rama ni hacer un reset. |
| Se interrumpe una ejecución | Usa el marcador de recuperación al reanudar y repite el trabajo afectado después de recuperarse. |
| La copia falta, está dañada o no se puede verificar | Se detiene: no puede prometer una restauración segura. |
| Aparecen archivos no versionados o salidas ignoradas | Los deja como están; quedan fuera de la protección acordada. |

La carpeta de ejecución contiene copias en `tracked-baseline/`, marcadores de recuperación y, si hace falta, una carpeta `recovery/` con los contenidos detectados antes de restaurar. Son artefactos locales de auditoría y pueden contener código confidencial. Las auditorías acotadas también copian todos los archivos versionados admitidos para conservar la misma protección del repositorio; ten en cuenta ese coste de almacenamiento. Mantén toda la carpeta ignorada y fuera del seguimiento de Git; no la compartas públicamente. El controlador no prepara, confirma ni sube informes a Git.

Termina cualquier commit de instalación de la Skill antes de esta comprobación. Reserva la copia local para la auditoría: la restauración automática no puede distinguir una edición de la prueba de una edición tuya simultánea. Usa solo pruebas de confianza; recuperar archivos versionados no revierte efectos externos ni garantiza detectar cambios hechos y revertidos entre comprobaciones.

## 5. Inicia el agente y solicita la auditoría

El **prompt instalado** es ahora el punto de entrada. Su texto completo está en `audit-openspec-drift.prompt.md`, por lo que no necesitas copiar una petición larga de esta guía. El núcleo declara `user-invocable: false`; sigue disponible para el agente una vez que el prompt fija el alcance. Ocultarlo es una configuración del menú y del descubrimiento, no un aislamiento de seguridad.

### 5.1 Invoca el prompt instalado

- **GitHub Copilot:** recarga VS Code y abre un chat Agent local nuevo en el espacio de trabajo de la aplicación. Ejecuta `/audit-openspec-drift baseline-01`. El comando pertenece a `.github/prompts/audit-openspec-drift.prompt.md`, no al núcleo oculto. Actualmente los archivos prompt de VS Code necesitan el **Local harness** para ejecutarse; con otros entornos utiliza la referencia al archivo explicada a continuación. Consulta [el soporte de archivos prompt de VS Code](https://code.visualstudio.com/docs/agent-customization/prompt-files).
- **Claude Code:** reinicia la sesión del proyecto después de instalar y ejecuta `/audit-openspec-drift-prompt baseline-01`. El archivo instalado `.claude/commands/audit-openspec-drift-prompt.md` pasa los argumentos a `.claude/prompts/audit-openspec-drift.prompt.md`. El sufijo evita el conflicto de nombre con el núcleo oculto. Consulta [el funcionamiento de comandos y Skills de Claude](https://code.claude.com/docs/en/skills).
- **Codex:** inicia una sesión del proyecto y escribe: **Lee `.agents/prompts/audit-openspec-drift.prompt.md` y ejecútalo con alcance `baseline-01`.** Adjunta el archivo si tu cliente permite aportar archivos al contexto. El núcleo está en `.agents/audit-openspec-drift/`, fuera de las Skills descubribles de Codex; aquí no se afirma que haya un comando de barra registrado por el `.prompt.md` del proyecto. Consulta [el descubrimiento de Skills de Codex](https://learn.chatgpt.com/docs/build-skills).

Si un cliente no ejecuta archivos prompt de forma nativa, utiliza la misma petición de referencia al archivo con la ruta instalada para ese agente. Así se carga la misma petición; no invoques directamente el núcleo. El descubrimiento del prompt y las pruebas automáticas de instalación no demuestran que un cliente o modelo concreto siga todas las instrucciones: revisa las herramientas utilizadas y los informes del agente.

### 5.2 Elige el alcance y los parámetros

El apartado 5.4 explica doctor, la revisión solo estática, la comparación, las decisiones y la exportación de tareas. Los argumentos de alcance siguientes siguen siendo válidos.

La línea `argument-hint` es el recordatorio breve de uso que muestra el prompt. Describe **qué quieres revisar** y **si quieres una revisión nueva, continuar una existente o consultar su progreso**. No necesitas entender código para elegir estas opciones.

Son argumentos que escribes en el **chat** del agente, después del nombre del prompt. No son comandos PowerShell. Los ejemplos siguientes utilizan el punto de entrada `/audit-openspec-drift` de Copilot del apartado 5.1. Los nombres de funcionalidades son ilustrativos: sustitúyelos por nombres que existan en tu proyecto.

#### 5.2.1 Lee la notación sin escribir sus símbolos

El recordatorio ofrece cinco formas de petición:

```text
baseline-NN
spec TARGET [RUN_ID]
change TARGET [RUN_ID]
resume RUN_ID [spec TARGET | change TARGET]
status RUN_ID [spec TARGET | change TARGET]
```

Este bloque explica la notación; no es una petición que debas pegar sin cambios en el chat.

| Parte del recordatorio | Qué significa en lenguaje sencillo | Qué debes escribir realmente |
| --- | --- | --- |
| `baseline-NN` | Una auditoría completa nueva, con un número que da nombre a esta ejecución. | Por ejemplo, `baseline-01`. |
| `spec`, `change`, `resume`, `status` | La acción que eliges. Son palabras clave que se escriben literalmente. | Conserva la palabra elegida tal como aparece. |
| `TARGET` | La Spec o el cambio concreto que quieres revisar. | Un nombre existente o una ruta relativa al proyecto, no la palabra `TARGET`. |
| `RUN_ID` | El nombre de una ejecución de auditoría: su trabajo, progreso guardado y resultados. | `review-01`, o el identificador exacto que haya comunicado antes el agente. |
| `[ ... ]` | Una parte que se puede omitir en las circunstancias explicadas a continuación. | No escribas los corchetes. |
| La barra vertical entre alternativas | Elige una opción en lugar de combinarlas todas. | Elige `spec TARGET` o `change TARGET` al identificar una ejecución acotada. |
| Los signos angulares exteriores de `argument-hint` | Encierran la lista de formas de petición disponibles. | No escribas los signos angulares ni `argument-hint:`. |

**Importante:** en `resume` y `status`, el selector del destino se omite para una auditoría histórica, pero es **obligatorio para una auditoría de una Spec o un cambio**. Los corchetes del recordatorio breve no significan que baste con el identificador para reconocer una ejecución acotada.

#### 5.2.2 Distingue el destino del identificador de ejecución

Piensa en el **destino** como el asunto que se revisa y en el **identificador de ejecución** como el nombre de la carpeta de una revisión concreta de ese asunto.

Por ejemplo, `booking-cancellation` podría ser la Spec que describe cómo los clientes cancelan una reserva. Puedes revisarla hoy como `review-01` y más adelante como `review-02`. El destino sigue siendo el mismo; cambia el identificador para conservar ambos resultados.

Un identificador de ejecución **no** es un nombre de Spec, de cambio, de rama Git, un commit ni una versión de la Skill. No elige qué revisión del código se analiza. La auditoría utiliza la rama y el commit locales actuales, con los archivos versionados limpios, y los registra. Iniciar otra ejecución no compara automáticamente sus resultados con los de una anterior.

Para una auditoría nueva de Spec o cambio, `RUN_ID` es opcional. Si lo omites, el flujo asigna un identificador nuevo y el agente lo comunica. Copia ese identificador y el destino si después necesitarás consultar o continuar la revisión. Si lo indicas, elige uno que no esté utilizado dentro de la carpeta de salida de ese destino. Utiliza letras, dígitos, guiones o guiones bajos, empieza por una letra o un dígito y no superes 81 caracteres. Basta con un nombre sencillo como `review-01`; evita espacios, puntos y barras.

En `resume` y `status`, el identificador es obligatorio: copia el **identificador exacto de la ejecución existente**, no uno nuevo. El mismo texto, como `review-01`, puede aparecer en destinos distintos; por eso una petición acotada también identifica la Spec o el cambio.

#### 5.2.3 `baseline-NN`: inicia una auditoría histórica completa

Elige esta opción si la pregunta de negocio es: **«¿Hasta qué punto coincide el producto implementado con todas nuestras Specs vigentes?»** Revisa todas las Specs actuales versionadas en Git bajo `openspec/specs/`, incluidas las áreas del producto que no han cambiado recientemente.

`baseline-` es un prefijo literal. Sustituye `NN` por un número de al menos dos dígitos. Para tu primera auditoría completa, escribe:

```text
/audit-openspec-drift baseline-01
```

Aquí, `baseline-01` es tanto la petición de auditoría completa como su identificador de ejecución. No hay un `TARGET` independiente ni otro `RUN_ID` que añadir. Los informes se guardan en `.audit-openspec-runs/baseline-01/`; empieza a leer por `summary.md`.

Para otra auditoría completa, elige un nombre libre como `baseline-02`. Los números distinguen ejecuciones; no son versiones del producto ni solicitan un commit anterior de Git. El controlador no cambia de rama ni obtiene otra revisión porque elijas un número distinto.

Si ya existe `baseline-01`, elige otro identificador para un trabajo nuevo o utiliza `resume baseline-01` para continuar el existente. Repetir la petición de auditoría nueva no sirve para sobrescribir sus resultados ni reiniciarla desde cero.

#### 5.2.4 `spec TARGET [RUN_ID]`: revisa una Spec existente

Elige esta opción si quieres responder: **«¿Coincide este comportamiento acordado concreto con la aplicación?»** Por ejemplo, Producto puede querer revisar las reglas de cancelación antes de cambiar una oferta, sin auditar toda la plataforma.

`spec` selecciona este tipo de revisión. `TARGET` identifica una Spec. Estas dos formas identifican el mismo archivo del ejemplo:

| Valor de `TARGET` | Qué identifica |
| --- | --- |
| `booking-cancellation` | El nombre de la capacidad: la funcionalidad del producto descrita en `openspec/specs/booking-cancellation/spec.md`. |
| `openspec/specs/booking-cancellation/spec.md` | La misma Spec, expresada mediante una ruta explícita relativa a la raíz de la aplicación. |

Utiliza la capacidad o ruta Markdown real de tu proyecto. Mantén las barras normales en las rutas, también en Windows. El archivo seleccionado debe existir y estar versionado en Git. La implementación y las pruebas relacionadas pueden estar en otras partes de la aplicación; la revisión las sigue como evidencia, manteniendo la cobertura de Specs auditadas limitada al archivo elegido.

Para elegir tú un identificador de ejecución fácil de leer:

```text
/audit-openspec-drift spec booking-cancellation review-01
```

El informe principal se escribe en `.audit-openspec-runs/specs/booking-cancellation/review-01/report.md`, junto a los informes complementarios y el progreso guardado. La revisión abarca los requisitos y escenarios de esa Spec, no todas las Specs del producto.

Si prefieres que se asigne un identificador, utiliza `/audit-openspec-drift spec booking-cancellation`. Conserva el identificador y la ruta exacta de salida que comunique el agente. La palabra clave existente `capability` es un alias de `spec`; si la utilizas para iniciar una revisión, emplea después `spec TARGET` al reanudarla o consultar su progreso.

**Volver a auditar la misma Spec**

Una auditoría anterior no impide revisar de nuevo la misma Spec. La diferencia está entre **otra revisión del mismo asunto** y **continuar la misma ejecución**:

| Petición sobre una Spec que ya se revisó | Qué ocurre con los resultados |
| --- | --- |
| Omites `RUN_ID`. | Se asigna un identificador nuevo. La nueva revisión tiene su propia carpeta y los resultados anteriores se mantienen intactos. |
| Indicas un `RUN_ID` nuevo y sin utilizar. | Empieza una auditoría independiente con ese nombre. Se conservan las ejecuciones anteriores de la Spec. |
| Indicas el identificador de una auditoría existente para esa Spec. | Se rechaza la petición de auditoría nueva. No sobrescribe los resultados guardados ni reanuda implícitamente la auditoría existente. |

Por ejemplo, supongamos que `booking-cancellation` ya se auditó como `review-01`. Para auditarla de nuevo, solicita otra ejecución:

```text
/audit-openspec-drift spec booking-cancellation review-02
```

Se conservan ambos conjuntos de informes:

```text
.audit-openspec-runs/specs/booking-cancellation/
  review-01/
    report.md
  review-02/
    report.md
```

La nueva ejecución revisa la referencia local actual, con los archivos versionados limpios, y crea su propio plan y resultados. **No compara automáticamente sus hallazgos con los de la auditoría anterior.** Un identificador nuevo mantiene separadas las ejecuciones; no solicita una comparación ni otra revisión del código.

Si `review-01` quedó interrumpida y quieres continuar ese trabajo en lugar de empezar otra revisión, utiliza:

```text
/audit-openspec-drift resume review-01 spec booking-cancellation
```

Así se conservan el progreso, el alcance y el idioma guardados en esa ejecución y se exige su referencia Git registrada. `resume` no reinicia una auditoría terminada; elige otro identificador cuando quieras una revisión nueva. Las reglas detalladas para continuar están en el [apartado 5.2.6](#526-resume-run_id--continúa-un-trabajo-interrumpido).

#### 5.2.5 `change TARGET [RUN_ID]`: revisa un cambio propuesto o activo

Elige esta opción si la pregunta de negocio es: **«¿Cómo encaja la implementación con el trabajo descrito en este cambio?»** Una Spec describe el comportamiento vigente acordado; un cambio describe una incorporación, modificación, eliminación o cambio de nombre previstos. Una propuesta no está automáticamente aprobada ni implementada.

`change` selecciona esta revisión. `TARGET` identifica el directorio del cambio, por ejemplo:

| Valor de `TARGET` | Qué identifica |
| --- | --- |
| `add-free-cancellation` | El cambio que está en `openspec/changes/add-free-cancellation/`. |
| `openspec/changes/add-free-cancellation` | El mismo directorio, expresado explícitamente respecto a la raíz de la aplicación. |

La revisión abarca los Markdown versionados disponibles en ese cambio, incluidos propuesta, diseño, tareas y Specs delta. Aquí, «delta» significa los requisitos que el cambio pretende añadir, modificar, eliminar o renombrar. Las Specs vigentes pueden aportar contexto; no se convierten en alcance adicional auditado. Los documentos o evidencias que falten deben explicarse en lugar de tratarse como un resultado satisfactorio.

Por ejemplo:

```text
/audit-openspec-drift change add-free-cancellation review-01
```

El informe principal es `.audit-openspec-runs/changes/add-free-cancellation/review-01/report.md`. Si omites `review-01`, el flujo asigna un identificador de ejecución nuevo y lo comunica. Revisar el cambio no lo aplica, sincroniza Specs, archiva ni edita el código de la aplicación.

Si quieres revisar deliberadamente un cambio archivado, indica su directorio exacto de archivo relativo al proyecto. Copia la ruta real del proyecto; no pidas al agente que deduzca una fecha de archivo ni que elija entre cambios con nombres parecidos.

#### 5.2.6 `resume RUN_ID [...]`: continúa un trabajo interrumpido

Elige esta opción cuando una revisión **ya empezó, pero no terminó**, por ejemplo porque se cerró la sesión del agente. Continúa desde el progreso guardado en lugar de iniciar otra auditoría. Se conservan los lotes aceptados; puede ser necesario volver a revisar el trabajo que quedó sin terminar.

La petición debe identificar la misma ejecución y, en una auditoría acotada, el mismo destino:

| Revisión existente | Petición en el chat de Copilot |
| --- | --- |
| Auditoría histórica completa llamada `baseline-01` | `/audit-openspec-drift resume baseline-01` |
| Spec `booking-cancellation`, ejecución `review-01` | `/audit-openspec-drift resume review-01 spec booking-cancellation` |
| Cambio `add-free-cancellation`, ejecución `review-01` | `/audit-openspec-drift resume review-01 change add-free-cancellation` |

Fíjate en el orden: **`resume`, después el identificador guardado y, cuando corresponda, el tipo de destino y su nombre**. La forma inicial `spec TARGET RUN_ID` utiliza otro orden porque crea un trabajo nuevo.

Reanudar conserva el alcance y el idioma guardados y exige la rama y el commit Git registrados. Puede recuperar archivos versionados y regenerar informes como explica el [paso 7](#7-reanuda-una-auditoría-interrumpida). Por tanto, es una acción que continúa la revisión, no una simple consulta de progreso. Si la ejecución ya terminó, reanudarla no solicita una auditoría nueva; elige otro identificador cuando quieras una revisión nueva.

#### 5.2.7 `status RUN_ID [...]`: consulta el progreso sin continuar

Elige esta opción si la pregunta de negocio es simplemente: **«¿Hasta dónde ha llegado esta revisión?»** Lee el estado guardado y responde en el chat. No ejecuta pruebas, reanuda lotes, crea informes ni reconstruye los existentes.

Utiliza los mismos datos identificativos que para reanudar, sustituyendo la acción por `status`:

| Revisión existente | Petición en el chat de Copilot |
| --- | --- |
| Auditoría histórica `baseline-01` | `/audit-openspec-drift status baseline-01` |
| Auditoría de Spec `review-01` para `booking-cancellation` | `/audit-openspec-drift status review-01 spec booking-cancellation` |
| Auditoría de cambio `review-01` para `add-free-cancellation` | `/audit-openspec-drift status review-01 change add-free-cancellation` |

Utiliza `status` para leer el progreso y `resume` cuando quieras que el agente continúe. Ninguna de las dos crea una ejecución nueva. Copia el identificador y el destino del mensaje anterior del agente o de la carpeta guardada; no los deduzcas de un informe con nombre parecido.

#### 5.2.8 Utiliza los mismos argumentos con los otros agentes

Los argumentos de alcance tienen el mismo significado en los tres agentes. Solo cambia el punto de entrada. Estos ejemplos solicitan **la misma** revisión de una Spec; elige el de tu agente instalado:

| Agente | Qué enviar en su chat |
| --- | --- |
| GitHub Copilot, con ejecución nativa de prompts disponible | `/audit-openspec-drift spec booking-cancellation review-01` |
| Claude Code | `/audit-openspec-drift-prompt spec booking-cancellation review-01` |
| Codex | Lee `.agents/prompts/audit-openspec-drift.prompt.md` y ejecútalo con alcance `spec booking-cancellation review-01`. |

Utiliza la preparación del cliente y las alternativas de referencia al archivo del apartado 5.1. Para otro modo, sustituye la parte del alcance por la forma deseada de `baseline-NN`, `change`, `resume` o `status`; no cambies el archivo prompt instalado.

Si invocas el prompt sin argumentos, pregunta el alcance antes de inspeccionar el proyecto o escribir archivos. Del mismo modo, `spec` sin destino, `resume` sin identificador o una continuación acotada sin su destino necesitan aclaración. Una petición incompleta no debe convertirse silenciosamente en una auditoría de todo el producto.

Estos argumentos no eligen el idioma de los informes, la rama Git, el modelo ni la versión de OpenSpec. El idioma procede de la instalación para una ejecución nueva y del plan guardado para continuarla, como explica el [paso 3.3](#33-entiende-el-idioma-guardado). Todas las auditorías guardadas conservan las protecciones del paso 4 y proponen correcciones por separado de la revisión.

### 5.3 Qué comprobar al empezar

Confirma alcance, rama, commit, identificador e idioma de salida. El agente contrasta cada requisito y escenario con la implementación y las evidencias de ejecución autorizadas, guarda lotes y completa la revisión final del alcance elegido. Una auditoría de Spec o cambio utiliza las mismas exigencias de evidencia y protección Git que una histórica; no se limita a recopilar referencias. La revisión de un cambio distingue los deltas ADDED, MODIFIED, REMOVED y RENAMED de los requisitos vigentes y no aplica ni archiva el cambio.

El prompt proporcionado incluye el contexto de una plataforma multitenant Angular/.NET 10/Azure. Confirma que corresponde a tu aplicación; si es distinto, indica el contexto real en la petición. Es contexto de revisión, no permiso para acceder a Azure o producción. La norma de informes claros se aplica en todos los idiomas de salida.

### 5.4 Utiliza las herramientas adicionales de revisión

Estas herramientas sirven al mismo objetivo: encontrar y explicar diferencias entre los requisitos acordados y el comportamiento implementado. No corrigen la aplicación ni sus Specs. Utiliza el prompt instalado del paso 5.1; los ejemplos siguientes son argumentos del chat, no comandos del terminal. Copilot usa `/audit-openspec-drift`; Claude usa `/audit-openspec-drift-prompt`; con Codex, pídele que lea el prompt instalado y aplique los mismos argumentos.

| Petición después del nombre del prompt | Qué sucede |
| --- | --- |
| `doctor` | Inspecciona los requisitos previos y explica la preparación sin guardar un diagnóstico ni ejecutar pruebas de la aplicación. |
| `doctor check-01` | Guarda la misma evaluación en `diagnostics/check-01/`. Elige un ID de diagnóstico libre. |
| `static baseline-03` | Inicia una revisión completa guardada con la ejecución de pruebas desactivada. |
| `static spec booking review-03` | Inicia la misma revisión solo estática de una Spec. `static change add-booking review-03` selecciona un cambio. |
| `compare baseline-01 baseline-02 comparison-01` | Lee dos auditorías terminadas y guarda una comparación independiente. |
| `decide baseline-02` | Registra una aclaración de Producto o una decisión de seguimiento aportada por el usuario. El agente pregunta el destino, la decisión o el motivo que falten. |
| `export baseline-02` | Genera propuestas de tareas Markdown locales a partir de los hallazgos aceptados. No crea incidencias remotas. |

**Preparación antes de una auditoría larga.** Doctor comprueba Node.js, Git, la referencia limpia con rama asociada, las interfaces de OpenSpec, el idioma, los posibles proyectos de pruebas y la capacidad para las copias. `ready` significa que los requisitos previos inspeccionados están disponibles; no demuestra que el producto cumpla. `ready_with_limitations` explica las configuraciones de pruebas ausentes o no admitidas. `blocked` identifica un requisito que hay que resolver. Doctor no instala dependencias, cambia ajustes de Git ni ejecuta las pruebas. Un diagnóstico guardado con ID utiliza el idioma de informes elegido. Los otros idiomas usan la misma preparación de catálogo completo que una auditoría, con `--area diagnostics` en lugar de un alcance de auditoría. Para un diagnóstico solo en consola, el agente puede aportar ese catálogo traducido por la entrada estándar con `doctor --catalog stdin`, sin guardar archivos.

**Motivos claros para un comportamiento sin resolver.** Los resultados distinguen la falta de una prueba adecuada, un ejecutor no admitido, una dependencia ausente, una prueba ambigua, una aserción sin correspondencia, un caso omitido, un fallo del entorno o del informe, ejecuciones contradictorias o una regla poco clara. Una prueba aprobada con formato no admitido no equivale a una aserción que falla de forma reproducible. Los intentos de diagnóstico se guardan por separado y nunca cuentan como evidencia de negocio aprobada. Se sigue omitiendo la salida bruta del terminal de las pruebas; los registros conservan el comando autorizado, los resultados normalizados y los códigos de motivo.

**Una obligación por efecto exigido.** Si cancelar una reserva debe devolver el importe y liberar capacidad, quien revisa registra dos obligaciones aunque ambas estén en una línea. Cada una describe la condición, el resultado esperado, los efectos secundarios prohibidos y las líneas originales. Un resultado verificado necesita evidencia directa aprobada para cada obligación declarada y escenarios hijos verificados para un requisito completo. Una aserción que falla de forma reproducible puede demostrar una discrepancia mientras deja otros efectos sin demostrar. El controlador comprueba la estructura declarada; el agente y el equipo deben revisar si la interpretación es completa. Un envío sin los campos nuevos que siga sin resolver conserva visiblemente las obligaciones sin desglosar y la cobertura parcial.

**Auditorías solo estáticas con informes guardados.** El prefijo `static` fija esa política en la ejecución nueva. El controlador rechaza observaciones y adaptadores en ella. El agente tampoco debe ejecutar pruebas directamente. Lee código y aserciones existentes, guarda los lotes y explica los hallazgos provisionales; no los clasifiques como verificados ni como deriva confirmada. La reanudación utiliza el modo guardado. Inicia otra ejecución para elegir un modo diferente.

**Revisión inversa del comportamiento público.** El plan propone candidatos mediante patrones para endpoints, rutas de pantalla, tareas en segundo plano y eventos. Puede haber falsos positivos y omisiones. Quien revisa lee cada ubicación, la relaciona con requisitos del alcance o registra comportamiento sin especificación, incierto o fuera del alcance. Se pueden añadir candidatos omitidos desde código versionado. El historial de revisión por anexado y el inventario actual permiten seguir el razonamiento; un comportamiento sin especificación es una laguna que investigar, no una prueba de defecto del producto.

**Compara auditorías sin perder resultados anteriores.** Ambas deben estar terminadas y pertenecer al mismo proyecto. Para una Spec, usa referencias como `compare specs/booking/review-01 specs/booking/review-02 comparison-02`. Son carpetas relativas a `.audit-openspec-runs/` y utilizan barras normales en todos los sistemas operativos. La comparación lee copias originales e identidades de la fuente, no números secuenciales de entradas. Separa discrepancias nuevas o persistentes, evidencia aprobada nueva, reglas o alcances modificados, correspondencias inciertas y falta de evidencia. Un problema confirmado antes que después carece de evidencia no demuestra una corrección. Una regla renombrada o eliminada no equivale automáticamente a un defecto corregido. Los hallazgos adicionales necesitan comparación manual. Las diferencias del entorno registrado limitan la interpretación; el informe no demuestra qué está desplegado.

**Entrega más clara a Producto.** El summary.md existente presenta los principales comportamientos esperados y observados, evidencias y siguientes decisiones. Separa discrepancias confirmadas, posibles problemas, falta de evidencia y reglas poco claras. No inventa consecuencias de negocio, responsables ni fechas límite.

**Decisiones y propuestas de tareas locales.** Indica la auditoría guardada, la entrada o hallazgo de destino, la decisión y el motivo. Las decisiones permiten pedir investigación, aceptar una acción de seguimiento, aclarar la intención de Producto o registrar la opinión de un revisor sobre un falso positivo. Aporta responsable o acción solo si se conocen. Las decisiones se añaden a la ejecución; nunca borran un hallazgo ni mejoran la evidencia. La exportación crea propuestas en `actions/` para aprobación independiente. Estas operaciones pueden usar una auditoría v1.6 terminada después de cambiar la revisión del proyecto porque leen registros guardados. No reanudan la revisión ni restauran archivos versionados. Los informes v1.5.x siguen siendo legibles y comparables; los nuevos registros de decisión y exportación necesitan una auditoría v1.6.

Toda la redacción sigue el idioma guardado. Las comparaciones utilizan el idioma instalado y su propio catálogo fijado; los títulos, rutas y evidencias citadas mantienen el texto original. Para otro idioma de comparación, prepara su catálogo con `prepare-language --area comparisons --id COMPARISON_ID`. Los contratos JSON detallados están en la [referencia instalada del flujo ampliado](.github/skills/audit-openspec-drift/references/features.md).

## Cómo se desarrolla una auditoría completa

La secuencia también se aplica a una auditoría acotada: el inventario y la revisión final se limitan a su Spec o cambio, y cada llamada conserva el selector de alcance y el identificador recibidos. Una histórica revisa todas las Specs vigentes.

Esta es la secuencia de trabajo que sigue a la solicitud del paso 5. Los tres agentes usan el mismo controlador. **El agente lee y razona; el controlador comprueba y registra.** Invocar la Skill no inicia un servicio en segundo plano ni una auditoría en GitHub Actions. El agente debe seguir llamando al controlador durante su sesión.

```mermaid
flowchart TD
    A["audit: referencia e inventario"] --> B["review: analizar el siguiente lote"]
    B -->|Prueba adecuada y autorizada| C["observe: capturar la ejecución"]
    B -->|Sin prueba adecuada| D["save: validar y guardar la revisión"]
    C --> D
    D --> E{"¿Quedan lotes de revisión?"}
    E -->|Sí| B
    E -->|No| F["reconcile: revisión final entre capacidades"]
    F --> G["save: validar la revisión final"]
    G --> H["complete: informes y comprobaciones finales de Git"]
```

El diagrama muestra el avance correcto. Un fallo de validación, un cambio de referencia o una ejecución interrumpida pueden detenerlo; prevalecen las reglas de recuperación de los pasos 4 y 7.

| Fase | Qué sucede y para qué sirve |
| --- | --- |
| Iniciar y proteger la referencia | El agente comprueba que el identificador solicitado esté libre y llama a `audit --id baseline-01 --batch-size 8` mediante el controlador instalado. El controlador comprueba la versión mínima y las interfaces necesarias del CLI de OpenSpec, la raíz y la referencia Git y guarda copias de los archivos versionados. Un identificador existente se rechaza; reanudar exige una petición explícita independiente. |
| Crear el inventario y los lotes | El controlador compara el inventario del CLI con los archivos `.md` y `.markdown` versionados, de forma recursiva e incluidos los documentos complementarios. Los escenarios reconocidos y los requisitos completos reciben identificadores independientes; los problemas del texto generan entradas manuales o avisos. Cada documento se divide en lotes de hasta ocho entradas, con los escenarios antes de su requisito. Las capacidades se ordenan con indicios de prioridad basados en sus nombres y se añade un lote final (entre capacidades en una histórica y limitado al destino en una acotada). El agente debe comprobar igualmente que no falte nada. |
| Investigar la siguiente tarea | El controlador devuelve `action: review` y las entradas concretas. El agente lee la especificación original, sigue la implementación y las pruebas existentes, revisa excepciones y efectos prohibidos y busca comportamientos públicos sin una regla correspondiente. Un extracto de la tarea puede estar abreviado; nunca sustituye la lectura completa de la fuente. |
| Capturar ejecuciones adecuadas | Cuando una prueba existente y autorizada puede demostrar un efecto, el agente llama a `observe` con su ejecutor, proyecto y archivo de prueba. Esto no hace avanzar el lote. El controlador ejecuta el destino, interpreta el resultado y guarda un registro normalizado de la ejecución. Un fallo relevante para la regla debe repetirse en otra ejecución. Si no hay una prueba adecuada, la revisión continúa dejando explícita la falta de evidencia. |
| Alcanzar una conclusión respaldada | El agente relaciona cada efecto con la prueba y aserción exactas y explica por qué esa aserción detectaría un defecto. `Verified` exige evidencia satisfactoria para todas las líneas de efectos detectadas y, para un requisito completo, escenarios hijos verificados. `Confirmed drift` exige la misma aserción fallida en dos ejecuciones y una explicación justificada del comportamiento del producto. Las sospechas estáticas, las pruebas ausentes y la intención ambigua quedan sin resolver. |
| Validar y guardar el lote | El agente envía un único JSON completo a `save --id baseline-01` por la entrada estándar, siguiendo el protocolo instalado de lotes. El controlador comprueba identificadores, campos obligatorios, referencias y pruebas concluyentes contra sus registros de ejecución. Comprueba la referencia, restaura cambios versionados cuando corresponde y devuelve un error si fue necesario restaurar; el agente debe revisar de nuevo el trabajo afectado antes de reintentar. Un lote aceptado se guarda en JSON y Markdown y se regeneran los informes generales. Un envío rechazado deja el lote pendiente. |
| Reconciliar toda la auditoría | Tras los lotes ordinarios, el controlador devuelve `action: reconcile`. El agente compara de forma independiente los documentos y sus obligaciones con el inventario y los informes, revisa contradicciones entre capacidades, efectos compartidos, hallazgos duplicados y comportamientos sin documentar, y declara las limitaciones. El envío final lleva `results: []`, además de revisión y hallazgos. En esta fase `observe` no permite nuevas pruebas: la evidencia final que falte debe registrarse o investigarse en otra ejecución. |
| Cerrar y entregar | El último `save` aceptado devuelve `action: complete`. El equipo realiza las comprobaciones del paso 8 y revisa los hallazgos. Los informes pueden indicar que los lotes terminaron con cobertura parcial. Corregir el producto, añadir pruebas o cambiar especificaciones requiere otra tarea aprobada. |

La respuesta de `save` ya contiene la siguiente tarea. El agente debe continuar sin pedirte que escribas «siguiente» en cada lote, respetando los permisos de comandos y tus instrucciones. Los límites de sesión, permisos o créditos pueden interrumpirlo. Solo los lotes aceptados y las ejecuciones capturadas permanecen en la carpeta; el razonamiento incompleto del chat no es una revisión guardada. El uso normal no necesita adaptadores ni un segundo modelo.

### ¿Qué pruebas pueden aportar evidencia de ejecución?

El controlador admite estas estructuras locales existentes. No instala dependencias, crea pruebas ni modifica la aplicación para hacer posible una comprobación.

| Ejecutor | Selección y límites |
| --- | --- |
| `dotnet` | `.csproj` de VSTest existente y archivo de prueba `.cs` cuya clase coincida con el nombre del archivo. Ejecuta `dotnet test --no-restore` con un filtro de nombre cualificado basado en el archivo y lee TRX con Python 3. Usa un solo framework de destino y aserciones directas convencionales. No se admiten informes nativos de Microsoft.Testing.Platform, tampoco en proyectos .NET 10 que usen ese ejecutor. |
| `angular` | Espacio existente con `angular.json` y archivo de prueba elegido. Usa el CLI local de Angular con inclusión de pruebas, modo continuo desactivado y salida JSON. Requiere un builder y espacio compatibles; no implica admitir cualquier configuración de pruebas de Angular. |
| `vitest` | `package.json` existente y archivo de prueba directo. Usa Vitest instalado localmente con su salida JSON. Úsalo solo cuando sea el ejecutor propio del proyecto, sin saltarte un builder de Angular que el proyecto necesite. |

Cada observación tiene un límite de cinco minutos para el ejecutor. Los filtros pueden seleccionar varios casos; no demuestran que se haya ejecutado toda la batería. Las estructuras no admitidas o ambiguas, los casos omitidos, las aserciones ausentes y los fallos de preparación no prueban cumplimiento ni deriva. La compilación puede generar archivos fuera del seguimiento de Git. La recuperación de archivos versionados no revierte operaciones sobre servicios o datos externos.

### ¿Qué demuestran las comprobaciones automáticas?

Demuestran que existen las ubicaciones citadas, que el registro pertenece a esta auditoría, que una aserción candidata corresponde al caso ejecutado y que la conclusión enviada cumple las reglas de evidencia del controlador. El controlador no puede demostrar que el agente leyera todas las fuentes o repitiera su análisis. Las funciones y callbacks anidados reconocibles dentro de un caso aprobado quedan inconclusos porque su aserción podría no haberse ejecutado. Los formatos multilínea y parametrizados siguen necesitando una correspondencia admitida y no ambigua. Las ubicaciones de aserciones se deducen del texto: **no se mide la cobertura de líneas ni se interpreta automáticamente la relación entre el efecto de negocio y la condición elegida para mutar**. El agente debe revisar entradas, simulaciones, salidas anticipadas y aserciones; el equipo debe revisar los hallazgos importantes.

La detección de líneas de efectos es, igualmente, una lista mínima y no una comprensión completa del lenguaje natural. Varias obligaciones en una línea siguen necesitando análisis independiente. Si ejecuciones posteriores contradicen otras anteriores, el controlador retira las conclusiones afectadas en los informes actuales; revisa el conflicto e investígalo en otra ejecución. Las sumas de comprobación detectan registros dañados o cambiados; no convierten una carpeta con permiso de escritura en un registro imposible de manipular.

### Verificación por mutación en v1.6.1

Antes de aceptar una obligación como verificada, el agente debe demostrar que su test detecta una infracción deliberada. Tras una observación aprobada, `mutate` invierte una expresión booleana de producción en cuatro copias temporales independientes: original aprobado, dos fallos del test modificado en la aserción exacta y original aprobado de nuevo. El código y las expectativas del test del directorio original permanecen intactos. Una mutación que sigue pasando deja la obligación sin resolver; los fallos de compilación o preparación son inconcluyentes y nunca confirman una deriva.

El [protocolo instalado](.github/skills/audit-openspec-drift/references/historical.md#prove-test-sensitivity-with-isolated-mutations) explica la solicitud JSON por entrada estándar y el campo `mutation` de cada prueba de cumplimiento. El agente debe justificar que la expresión seleccionada corresponde a la obligación y citar su archivo y línea de producción. Las mutaciones se guardan por separado en `mutations/<id>.json`; `mutations.md` resume los resultados en el idioma de la auditoría y los lotes enlazan la evidencia aceptada. Consultar el estado o reconstruir informes no repite pruebas.

La primera implementación admite expresiones booleanas de una línea en JavaScript/TypeScript y C#. Los recursos locales ya instalados que necesiten las copias se seleccionan expresamente mediante `supportPaths`, sin enlaces compartidos ni instalación de paquetes. Los enlaces internos de las dependencias se redirigen dentro de la copia; los enlaces fuera de los recursos seleccionados y las rutas absolutas al directorio original pueden dejar la obligación pendiente. Reserva capacidad para cuatro copias y cuatro ejecuciones; cada ejecución mantiene su límite de cinco minutos. Las copias aíslan archivos, no procesos ni servicios externos. Solo deben ejecutarse pruebas locales autorizadas con datos ficticios. El modo estático y las revisiones de solo lectura no ejecutan mutaciones. Detectar una mutación demuestra detectar ese defecto concreto, no todos los defectos posibles.

Termina las auditorías antiguas con su versión registrada y comienza un ID nuevo tras actualizar. Sus conclusiones se conservan con las reglas originales y no se presentan retroactivamente como verificadas mediante mutación. Consulta las [notas de v1.6.1](RELEASE_NOTES.md) para las correcciones y la actualización; la publicación de la etiqueta sigue el procedimiento de versiones existente.

## 6. Comprueba el progreso

El agente comunica el identificador y la carpeta exacta de salida. Para una auditoría histórica, utiliza esta consulta de solo lectura desde otro terminal PowerShell en la raíz de la aplicación; selecciona el agente instalado:

```powershell
$Project = (Get-Location).Path
$Agent = 'copilot'
$CoreFolders = @{ copilot = '.github/skills/audit-openspec-drift'; codex = '.agents/audit-openspec-drift'; claude = '.claude/skills/audit-openspec-drift' }
$Controller = Join-Path $Project ($CoreFolders[$Agent] + '/scripts/audit.mjs')
$Run = Join-Path $Project '.audit-openspec-runs/baseline-01'
node $Controller status --id baseline-01
```

Para una auditoría acotada conserva tanto el selector como el identificador guardado. Después de definir `$Controller` como se muestra arriba, estos son ejemplos de ejecuciones llamadas expresamente `review-01`:

```powershell
node $Controller status --spec tenant-isolation --id review-01
node $Controller status --change add-tenant-switch --id review-01
```

Sustituye los destinos e identificadores por los valores recibidos. `status` consulta el progreso guardado sin ejecutar pruebas, escribir informes ni reanudar un lote. También puedes utilizar los argumentos `status` del prompt del apartado 5. Revisa `savedBatches`, `totalBatches`, `nextBatch`, `outputLanguage` y `partialCoverage`; examina los avisos en lugar de considerar verificado un comportamiento porque su lote esté clasificado.

En una ejecución acotada, asigna a `$Run` el directorio exacto recibido antes de utilizar los comandos de lectura de informes siguientes. No deduzcas que ha terminado por un Markdown escrito parcialmente ni edites los JSON guardados.

## 7. Reanuda una auditoría interrumpida

Abre la misma referencia de la aplicación e invoca el prompt instalado con `resume baseline-01` para una auditoría histórica, o `resume review-01 spec tenant-isolation` / `resume review-01 change add-tenant-switch` para la auditoría acotada correspondiente. Utiliza el comando nativo o la referencia al archivo de tu agente explicados en el apartado 5; no hace falta un segundo prompt largo.

El agente utiliza `resume` con los `controllerArgs` exactos recibidos. Reanudar puede recuperar archivos versionados y regenerar informes; no es una consulta de progreso de solo lectura. Conserva idioma, alcance, rama, commit y evidencias aceptadas de la ejecución. Revisa los avisos de recuperación y repite el trabajo afectado. Si la referencia original no está disponible, detente y conserva los informes; no modifiques Specs ni código para forzar la continuación. Utiliza `status` si solo quieres conocer el progreso.

Una auditoría nueva exige un identificador nuevo. Cambiar la versión instalada no migra las evidencias guardadas; utiliza la versión registrada para continuar o inicia otra ejecución sobre una referencia limpia revisada.

## 8. Confirma la finalización y lee los informes

Desde la raíz del proyecto, reconstruye `$Controller` y asigna a `$Run` el directorio exacto de la ejecución histórica, de Spec o de cambio, como explica el paso 6. El bloque lee su identificador y alcance guardados en lugar de suponer que es histórica:

```powershell
$Plan = (Get-Content -LiteralPath (Join-Path $Run 'plan.json') -Raw | ConvertFrom-Json).data
$StatusArgs = @('status', '--id', $Plan.id)
if ($Plan.scope.type -eq 'spec') { $StatusArgs += @('--spec', $Plan.scope.path) }
if ($Plan.scope.type -eq 'change') { $StatusArgs += @('--change', $Plan.scope.path) }
$Status = node $Controller @StatusArgs | ConvertFrom-Json
if ($LASTEXITCODE -ne 0) { throw 'Cannot read audit status.' }
$Status
$Status.counts
Test-Path -LiteralPath (Join-Path $Run 'batches/final-review.md') -PathType Leaf
git branch --show-current
git rev-parse HEAD
git status --porcelain=v1 --untracked-files=no
```

Comprueba que `baselineCheckPending` es `False`, coinciden los lotes guardados y totales, `nextBatch` está vacío, los documentos, requisitos y escenarios revisados coinciden con sus totales y la comprobación del archivo de revisión final devuelve `True`. La rama y el commit deben coincidir con los anotados en el paso 4 y el comando de estado de Git no debe mostrar nada. Consultar `status` informa del progreso guardado; no restaura archivos ni sustituye estas comprobaciones finales de Git. Si alguna falla, conserva los informes e investiga antes de dar la auditoría por terminada. Lee los informes siguiendo el recorrido para Producto del [paso 9](#9-lee-e-interpreta-la-salida-de-la-auditoría).

## 9. Lee e interpreta la salida de la auditoría

Este apartado es una guía de lectura para Producto, Ingeniería y Calidad. No necesitas comprender el formato JSON del controlador para seguirlo. El objetivo es responder a cuatro preguntas: **qué se ha revisado, qué difiere del comportamiento acordado, qué solidez tiene la evidencia y qué decisión corresponde tomar**.

La [norma obligatoria de redacción](.github/skills/audit-openspec-drift/SKILL.md#required-writing-standard) de la Skill convierte esto en un requisito del informe, no solo en un consejo para leerlo. Cada revisión debe entenderse por sí sola, usar lenguaje sencillo en el idioma guardado y explicar comportamiento, importancia respaldada, evidencia, incertidumbre y siguiente paso. Las referencias técnicas apoyan la explicación. El agente debe revisar el texto antes de guardar cada lote y antes del envío final; el controlador valida registros y evidencias, no la claridad del lenguaje. Consulta la [guía de campos](.github/skills/audit-openspec-drift/references/historical.md#write-the-review-before-serializing-it).

### 9.1. Localiza los informes e identifica la revisión auditada

Una auditoría histórica completa escribe en `.audit-openspec-runs/<run-id>/`. Una Spec seleccionada escribe en `.audit-openspec-runs/specs/<spec-name>/<run-id>/`; un cambio seleccionado, en `.audit-openspec-runs/changes/<change-name>/<run-id>/`. Abre primero **`report.md`** para una Spec o cambio. Presenta la misma visión general que `summary.md` y enlaza cobertura, acciones propuestas y detalles de lotes. Las carpetas contienen las mismas evidencias, progreso guardado y protección de referencia que las ejecuciones históricas.

Los nombres proceden de la capacidad, archivo o directorio de cambio seleccionado. Los nombres anidados conservan su jerarquía; se codifican los caracteres que necesiten una representación segura en el sistema de archivos. Utiliza la ruta exacta recibida en lugar de reconstruirla a mano. Cada ejecución acotada recibe un identificador nuevo salvo que lo indiques expresamente; se conservan los resultados existentes. La finalización y los recuentos de evidencias se refieren solo a ese destino. Un informe de cambio cubre sus Markdown versionados disponibles, incluidos los deltas, sin afirmar que una propuesta ya esté aplicada. Los artefactos o evidencias que falten se indican expresamente.

Los ejemplos de los apartados siguientes utilizan la carpeta histórica `baseline-01`. Para una auditoría acotada utiliza su carpeta recibida y `report.md`; el orden de lectura y las precauciones son los mismos. Las consultas `status` y las invocaciones sin alcance no crean informes.

Abre la carpeta recibida en la copia local de la aplicación. Las rutas se mantienen estables en inglés; los encabezados y textos generados utilizan el idioma guardado. Los títulos e identificadores de las especificaciones conservan su redacción original para mantener la trazabilidad. Lee los archivos `.md` con una vista previa de Markdown para seguir sus tablas y enlaces.

Las principales rutas de lectura de una ejecución histórica son (una acotada añade `report.md` junto a `summary.md`):

```text
.audit-openspec-runs/<run-id>/
  summary.md
  coverage.md
  remediation.md
  plan.md
  batches/
    B0001.md
    ...
    final-review.md
  evidence/
    <execution-id>.json
```

Esto ilustra la estructura, no el resultado de una auditoría real de un proyecto. Los nombres de los lotes dependen del plan. `evidence/` aparece cuando se capturan pruebas y `final-review.md` aparece cuando se guarda la revisión final. La carpeta también contiene estado técnico y copias de seguridad, explicados en 9.8.

Los informes se generan durante la ejecución, no solo al terminar. Un lote aceptado actualiza los informes Markdown generales; una ejecución capturada también los actualiza. Por eso, un informe temprano puede contener trabajo pendiente y totales incompletos. Lee el estado de progreso antes de sacar conclusiones.

Comprueba el identificador de auditoría, la rama, el commit del código, la versión de la Skill y la versión de OpenSpec. La fecha de creación del informe identifica el inicio del plan; no es la hora de cada actualización posterior. Los registros de ejecución tienen sus propias horas de inicio. Las conclusiones corresponden a la revisión y al entorno de pruebas analizados, no automáticamente a la versión que usan los usuarios en producción.

Los estados visibles y los encabezados de los informes se traducen. Los nombres de estado en inglés de esta guía identifican los conceptos; los valores técnicos como `confirmed_drift` se mantienen sin cambios en JSON.

### 9.2. Empieza por `summary.md` para entender el resultado general

Úsalo como visión general para una revisión de Producto. Léelo en este orden:

1. **Progreso al principio.** `In progress` significa que quedan lotes. `Batches complete` indica que se han guardado todos los lotes previstos, incluida la revisión final. `Batches complete with partial coverage` significa que terminó el flujo, pero quedan limitaciones de evidencia o alcance. Terminar no equivale a declarar que el producto carece de defectos.
2. **Alcance y cobertura.** Comprueba capacidades (áreas o funcionalidades del producto), documentos, requisitos, escenarios y entradas manuales. Un escenario describe un caso concreto; un requisito completo puede imponer obligaciones adicionales a las de sus escenarios. Las entradas manuales señalan problemas de las fuentes que necesitan interpretación humana.
3. **Evidencia.** Compara las entradas con referencias al código, las respaldadas por resultados directos de pruebas, las ejecuciones capturadas y las líneas de efectos con evidencia. Una referencia a un método y una ejecución satisfactoria son datos diferentes. Ninguno demuestra más que el comportamiento concreto que realmente cubre.
4. **Prioridades.** El resumen muestra el número de acciones y hasta cinco acciones prioritarias. Sigue sus enlaces de lote para conocer los detalles y consulta `remediation.md` para ver la lista completa.
5. **Scope and issues y revisión final.** Lee los avisos de inventario y las limitaciones aunque no haya derivas confirmadas. Cuando se guarda el último lote, el resumen también incluye el texto de la revisión final y un enlace a su informe.

La tabla de estados del resumen cuenta **escenarios**, no todos los requisitos y entradas manuales. Usa los totales independientes y `coverage.md` para comprobar la revisión completa. Que no haya avisos automáticos de inventario significa exactamente eso; no demuestra que la persona o el agente revisor haya detectado todas las omisiones posibles.

### 9.3. Usa `coverage.md` para ver qué ocurrió con cada obligación

Esta es la tabla de trazabilidad. Busca la capacidad o el comportamiento que te interesa y sigue su entrada hasta el lote detallado. Los requisitos y escenarios tienen filas independientes; los problemas adicionales de los documentos pueden tener filas manuales.

| Columna | Cómo interpretarla |
| --- | --- |
| `ID` | Identificador de esta entrada de revisión dentro de la auditoría; úsalo para hablar de un hallazgo. |
| `Spec` | Ruta de la especificación y línea de origen, cuando exista. |
| `Requirement` | Regla acordada asociada a la entrada. |
| `Scenario or issue` | Caso concreto, requisito completo o problema de la fuente que necesita revisión. |
| `Type` | `scenario`, `requirement` o `document`; `(manual)` señala que hay que comprobar su aplicabilidad. |
| `Status` | Conclusión de la revisión, o `Pending` antes de guardar un resultado. |
| `Implementation` | Ubicaciones del código citadas. `None cited` no demuestra que no exista implementación. |
| `Check` | Ubicaciones de pruebas o aserciones citadas. Una ubicación por sí sola no demuestra que se haya ejecutado. |
| `Batch` | Enlace al informe del lote guardado; un lote sin guardar se muestra con su identificador. |

Interpreta las conclusiones de este modo:

| Estado | Significado para Producto | Siguiente paso |
| --- | --- | --- |
| `Verified` | La evidencia directa satisfactoria respalda los efectos exigidos dentro del alcance revisado. Un requisito completo también necesita sus escenarios hijos aplicables verificados. | Revisa la evidencia importante y conserva la conclusión con su alcance; no la extiendas a variantes sin probar. |
| `Confirmed drift` | Una aserción relevante falló de forma reproducible y la revisión atribuye la discrepancia al comportamiento del producto. | Revisa la regla esperada y la evidencia; después acordad una corrección. |
| `Suspected drift` | La revisión del código sugiere una discrepancia, pero falta una comprobación reproducible concluyente. | Pide la verificación concreta que permitiría confirmarla o descartarla. |
| `Insufficient evidence` | Las referencias al código, pruebas, resultados de ejecución o entorno disponibles no permiten una conclusión. | Decide cómo obtener la evidencia que falta. No es un defecto confirmado. |
| `Decision required` | El comportamiento esperado no está claro o las reglas se contradicen. | Pide al responsable de Producto que aclare el acuerdo. |
| `Pending` | Esta entrada todavía no se ha guardado como revisada. | Continúa la auditoría; no la interpretes como un resultado satisfactorio ni como un hallazgo. |

Una fuente incompleta o una entrada documental manual no pueden recibir una conclusión de comportamiento definitiva solo porque se hayan leído. Pueden seguir sin resolver al terminar la revisión. Un hallazgo sobre un comportamiento sin especificación puede aparecer en los hallazgos adicionales del lote y en la lista de acciones, en lugar de ocupar una fila de escenario existente.

### 9.4. Abre el informe del lote para comprender la evidencia

Desde `coverage.md` o el enlace de una acción, abre `batches/B0001.md` o el lote correspondiente. Empieza por **Review scope and limitations** y **Reverse review**. Explican qué examinó el revisor, qué no estaba disponible y si hay comportamiento visible sin una especificación acordada. Las secciones narrativas conservan los párrafos. Los hallazgos adicionales tienen identificadores propios, como `B0001-F1`, y bloques separados de descripción, evidencia y siguiente acción; los mismos identificadores aparecen en la lista de acciones.

Después localiza el identificador de la entrada. Una aserción es una expectativa concreta que se comprueba dentro de una prueba, como esperar que una franja cancelada vuelva a estar disponible.

El informe presenta lo siguiente para cada entrada:

| Elemento del informe | Pregunta que ayuda a responder |
| --- | --- |
| Estado y riesgo | ¿Qué conclusión se alcanzó y qué importancia podría tener? |
| `Requirement` y `Spec` | ¿Qué acuerdo se evalúa y dónde está escrito? |
| `Implementation` y `Check locations` | ¿Qué implementación y pruebas respaldan la revisión? Ingeniería puede examinar esas rutas, líneas e identificadores. |
| `Expected` | ¿Qué debería ocurrir según la regla acordada? |
| `Observed` | ¿Qué estableció realmente la revisión o la comprobación? Lee el estado para distinguir las observaciones estáticas del comportamiento ejecutado. |
| `Evidence` y `Check` | ¿Qué respalda esa explicación, qué comprobación se utilizó y su resultado fue `pass`, `fail`, `not run` o `inconclusive`? |
| `Next action` | ¿Cuál es el seguimiento o la decisión mínima útil? Es una propuesta, no un cambio aplicado. |
| `Spec lines without direct evidence` | ¿Qué líneas de efectos detectadas siguen sin prueba directa? Un fallo reproducido puede confirmar una discrepancia y dejar otros efectos sin probar. |

Cuando hay evidencia concluyente, **Observed effect at spec line…** añade las condiciones iniciales (`Given`), la acción (`When`), el efecto exigido, el efecto real, el defecto que detectaría la aserción y el resultado capturado. `Execution` enlaza al registro JSON normalizado. Un fallo confirmado enlaza también a `Repeated failure`, la segunda ejecución de la misma aserción fallida.

El registro recoge el ejecutor, el destino, la hora y los resultados de los casos, con ubicaciones de aserciones candidatas y huellas digitales de archivos para detectar cambios. No es un vídeo, una transcripción completa del terminal ni el informe bruto TRX/JSON del ejecutor. Un caso satisfactorio no mide qué líneas de aserción se ejecutaron ni demuestra automáticamente que la comprobación ejercite el efecto de negocio esperado. Ingeniería debe revisar esa relación. Un fallo de preparación o un entorno no disponible no deben interpretarse como una deriva del producto.

**Ejemplo de negocio ilustrativo, no un resultado real de auditoría:** una regla dice que cancelar una reserva libera su franja horaria. Se espera que otra reserva pueda usarla; lo observado es que la segunda reserva se rechaza. Esto solo puede ser `Confirmed drift` con la evidencia de aserción reproducible exigida y una explicación que descarte un defecto de la prueba o del entorno. Si no hay una prueba adecuada, la observación debe seguir siendo provisional, por ejemplo `Suspected drift` o `Insufficient evidence`. La acción propuesta corresponde a otra tarea de corrección; la auditoría no aplica esa corrección al código de reservas ni a su especificación.

Los resultados visibles se muestran traducidos; los valores JSON se conservan como `pass`, `fail`, `not_run` e `inconclusive`. Una obligación propuesta por un cambio no se presenta automáticamente como una regla vigente aprobada.

### 9.5. Lee `remediation.md` como una lista de decisiones y acciones

Este informe se ordena por riesgo P0–P3. Cada fila tiene riesgo, identificador de entrada o hallazgo, capacidad, motivo, acción propuesta y enlace a su lote. Las acciones incluyen obtener evidencia y aclarar reglas, además de investigar defectos confirmados. La tabla no es automáticamente una lista de errores de implementación.

| Riesgo | Interpretación en lenguaje sencillo |
| --- | --- |
| P0 | Posible exposición entre organizaciones cliente (tenants) u otro impacto crítico; hay que escalarlo inmediatamente. |
| P1 | Impacto alto que requiere valoración y priorización prontas. |
| P2 | Impacto medio que debe valorarse en la priorización habitual del equipo. |
| P3 | Impacto menor que sigue necesitando una decisión proporcionada. |

El riesgo describe el impacto potencial; el estado describe la conclusión y su evidencia. Una sospecha de gran impacto sigue siendo una sospecha, y un asunto sin resolver no es inocuo solo porque no esté demostrado. El revisor estima el riesgo; Producto e Ingeniería deben valorar usuarios afectados, consecuencias de negocio y urgencia. Las entradas verificadas usan `-` como riesgo y no generan filas de corrección por el mero hecho de estar verificadas.

El controlador puede agrupar un requisito y su escenario cuando citan el mismo fallo reproducido dentro de ese requisito. Esto reduce repeticiones, pero no elimina universalmente todas las causas raíz duplicadas. Los hallazgos adicionales también pueden crear filas de acciones. No equipares el número de filas con el número de defectos distintos ni supongas que el informe asigna responsables, fechas límite o crea tickets. Acordadlo por separado en el paso 10.

### 9.6. Usa `plan.md` y `final-review.md` para comprobar la integridad de la revisión

Abre `plan.md` si necesitas entender cómo se dividió el trabajo. Su tabla muestra cada lote, documento de origen, número de entradas y si está `Saved`, `Next` o `Pending`. También enumera los cambios activos y archivados como contexto. Esas listas no sustituyen las especificaciones vigentes ni demuestran que se haya implementado una propuesta. Los avisos de inventario se registran en los datos del plan guardado y se muestran en **Scope and issues** del resumen.

El lote `final-review` tiene cero entradas ordinarias porque su tarea es reconciliar toda la auditoría. Ese cero es normal; no significa que no haya trabajo final. Abre `batches/final-review.md` y lee su revisión, revisión inversa y hallazgos adicionales. Busca una comparación explícita entre el inventario de fuentes y las entradas revisadas, contradicciones entre capacidades, hallazgos duplicados, comportamientos sin documentar y lagunas pendientes. Guardar este informe no resuelve automáticamente esas lagunas ni demuestra la calidad del texto de revisión.

La existencia de un informe final es una comprobación de cierre, no la única. Usa las comprobaciones de rama, commit, progreso y estado limpio de archivos versionados del paso 8 antes de aceptar la auditoría como terminada.

### 9.7. Interpreta los recuentos sin exagerar el resultado

Ten presentes estas diferencias al presentar resultados a las personas interesadas:

- **Revisado frente a verificado.** Una entrada puede haberse revisado por completo y clasificarse como no resuelta. Que coincidan los totales revisados demuestra progreso de revisión, no comportamiento satisfactorio.
- **Escenarios frente a todas las entradas.** Los recuentos de estados del resumen incluyen escenarios. `confirmedDriftEntries` también puede incluir requisitos completos. Una regla fallida puede afectar tanto a una fila de requisito como a una de escenario sin representar dos defectos distintos.
- **Referencias frente a ejecuciones.** `tracedEntries` cuenta entradas con referencias a la implementación; `behaviorCheckedEntries`, entradas con pruebas directas. `testExecutions` cuenta ejecuciones capturadas, no casos de prueba únicos ni comportamientos distintos del producto.
- **Líneas de efectos frente a cobertura de comportamiento.** `checkedEffectLines` y `totalEffectLines` se refieren a líneas detectadas de especificación por entrada. Una línea puede contener varias obligaciones y las entradas relacionadas pueden referirse a efectos relacionados. Esos números no son cobertura de código ni un porcentaje fiable de cumplimiento del producto.
- **Completo frente a completo con limitaciones.** `partialCoverage: true` puede mantenerse por avisos, entradas sin resolver, referencias ausentes o falta de evidencia directa de efectos, aunque se hayan guardado todos los lotes. La revisión final explica las limitaciones; no elimina el indicador por declarar éxito.

Si no se informa de ninguna deriva confirmada, di «no se confirmó ninguna deriva dentro de la evidencia y el alcance revisados», en lugar de «el producto cumple por completo». Si ejecuciones posteriores se contradicen, los informes actuales pueden retirar conclusiones anteriores. Conserva el informe junto a su alcance y evidencia, en lugar de presentar un recuento aislado como una certificación permanente.

### 9.8. Separa los documentos de lectura de los datos de recuperación y acuerda la entrega

Producto puede empezar por los Markdown y pedir a Ingeniería que examine la evidencia de respaldo. Estos archivos sirven al controlador o al proceso de recuperación:

| Archivo o carpeta | Finalidad y tratamiento |
| --- | --- |
| `plan.json` | Alcance, identificadores, versión, idioma de salida, catálogo guardado y manifiesto de copias de archivos versionados. Consérvalo para reanudar la misma auditoría. |
| `localization.json` | Catálogo preparado para un idioma sin traducción incorporada, cuando se necesita antes de planificar. No edites una ejecución guardada para cambiar su idioma. |
| `batches/*.json` | Envíos aceptados que permiten reconstruir los Markdown. No los reescribas para cambiar conclusiones. |
| `evidence/*.json` | Registros de ejecución capturados que respaldan resultados concluyentes. No los fabriques ni reutilices entre auditorías. |
| `status.json` | Resumen generado del progreso. Usa el comando `status` del controlador para consultar los marcadores pendientes actuales, como `baselineCheckPending`. |
| `tracked-baseline/` | Copias de los archivos versionados admitidos, que pueden incluir código confidencial. Son datos de recuperación, no un informe de Producto. |
| `recovery/` | Contenidos cambiados conservados antes de restaurar, cuando hizo falta recuperarse. Su presencia no indica por sí sola un defecto del producto. |
| `active-batch.json`, `tracked-recovery.json`, `run.lock.json` | Marcadores de trabajo pendiente, ejecución interrumpida y comandos simultáneos. Pueden no existir cuando no hay actividad o la auditoría terminó; no los elimines para forzar el avance. |

El controlador puede regenerar los Markdown derivados a partir de los registros guardados con `rebuild`; al hacerlo no repite pruebas ni reevalúa el comportamiento. Pide la regeneración a través de Ingeniería en lugar de editar manualmente los informes generados. Mantén las decisiones de Producto y las correcciones en el flujo de trabajo aprobado e independiente del equipo.

Antes de la reunión de revisión, aseguraos de poder identificar la revisión auditada, distinguir discrepancias confirmadas de sospechas y falta de evidencia, seguir las acciones importantes hasta su lote y enumerar las decisiones pendientes. Después usad el paso 10 para acordar el seguimiento. La carpeta sigue ignorada y fuera del seguimiento de Git; puede contener copias del código, así que compartid informes y evidencias solo por canales autorizados. Copiar un Markdown aislado puede romper sus enlaces relativos y compartir toda la carpeta puede exponer mucho más que los informes.

### 9.9 Salidas adicionales de v1.6

| Salida bajo `.audit-openspec-runs/` | Qué explica |
| --- | --- |
| `diagnostics/<id>/report.md`, `doctor.json` | Evaluación guardada de requisitos previos, avisos y estimación de copias; sin ejecutar pruebas del producto. |
| `<audit-folder>/obligations.md` | Condiciones declaradas, efectos exigidos o prohibidos, líneas de la fuente y referencias directas de prueba. Las obligaciones sin desglosar siguen explícitas. |
| `<audit-folder>/public-behavior.md`, `surface-reviews/` | Comportamiento público detectado por patrones o añadido por el revisor, relación con requisitos, lagunas e historial de revisión por anexado. |
| `<audit-folder>/attempts/` | Diagnósticos de observaciones fallidas con códigos de motivo. No cuentan como prueba de comportamiento. |
| `comparisons/<id>/report.md`, `comparison.json` | Comparación independiente de dos auditorías completas, conservando ambas originales. |
| `<audit-folder>/decisions.md`, `decisions/` | Aclaraciones de Producto y decisiones de seguimiento separadas de las conclusiones originales. |
| `<audit-folder>/actions/*.md` | Propuestas locales de tareas exportadas explícitamente para aprobación independiente. |

`<audit-folder>` es la carpeta existente de la ejecución histórica, de Spec o de cambio. Los informes derivados nuevos se regeneran junto a los existentes; las decisiones son eventos inmutables separados. Las claves y códigos JSON y las rutas siguen en inglés; la redacción explicativa usa el idioma elegido. Conserva las copias de fuente y comparte solo por canales aprobados. Se aplican las mismas precauciones de confidencialidad a estas salidas.

## 10. Acordad las correcciones

Producto, Ingeniería y Calidad deciden cuál debe ser el comportamiento correcto y si hace falta corregir código, precisar una prueba o realizar un cambio de OpenSpec aprobado. Priorizad sin demora una posible exposición entre tenants y otros riesgos de gran impacto. La auditoría propone acciones; realizar y revisar las correcciones es un trabajo independiente.

<!-- release-policy:start -->
El historial y las notas de actualización se mantienen en [VERSIONS.md](VERSIONS.md#release-history-and-upgrade-notes). Las versiones desde v1.5.0 siguen admitidas y disponibles para descargar.
<!-- release-policy:end -->

## Archivos del repositorio

El repositorio contiene la documentación de versiones, instaladores, Skill y pruebas de mantenimiento. El instalador copia 19 archivos del núcleo y el prompt; Claude recibe además un comando lanzador.

| Ruta | Para qué sirve |
| --- | --- |
| `README.md`, `audit-openspec-drift-guide-en.md`, `audit-openspec-drift-guide-es.md` | Presentación bilingüe (inglés y español) y guías de usuario independientes. |
| `VERSIONS.md`, `releases.json`, `RELEASING.md` | Catálogo de versiones, sus datos de origen y procedimiento de mantenimiento. |
| `Install-Skill.mjs` | Instalador multiplataforma para los tres agentes. |
| `Install-Skill.ps1` | Instalador PowerShell para la carpeta de proyecto de Copilot. |
| `.gitattributes`, `.gitignore` | Configuración de finales de línea y archivos ignorados de Git. |
| `.github/skills/audit-openspec-drift/SKILL.md` | Núcleo oculto y reglas de revisión, cargados mediante el prompt. |
| `.github/prompts/audit-openspec-drift.prompt.md` | Lanzador canónico basado en la petición proporcionada; se instala con la ruta del núcleo de cada agente. |
| `settings.json`, `scripts/localization.mjs`, `locales/en.json`, `locales/es.json` | Idioma de salida guardado, validación de catálogos y traducciones incorporadas dentro de la Skill. |
| `references/features.md` | Contratos de flujo ampliado, obligaciones, diagnósticos, comparaciones y decisiones. |
| `scripts/storage.mjs`, `scripts/insights.mjs`, `scripts/commands.mjs` | Almacenamiento y bloqueos compartidos, ayudas de revisión estructurada y comandos de diagnóstico o sobre registros. |
| `tests/features.test.mjs` | Comprobaciones de integración de los ocho flujos adicionales y de informes anteriores. |
| `scripts/scope.mjs` | Selectores seguros de Spec/cambio y rutas de salida agrupadas dentro de la Skill. |
| `tests/compatibility.test.mjs` | Comprobaciones de versión mínima de OpenSpec, respuestas incompatibles del CLI, versión registrada y continuación segura. |
| `tests/language.test.mjs`, `tests/prompt.test.mjs`, `tests/scoped.test.mjs` | Comprobaciones de persistencia del idioma, instalación/migración del prompt y generación de informes acotados. |
| `references/historical.md`, `references/multitenant.md` | Protocolo de lotes y recuperación y guía de revisión multitenant dentro de la Skill. |
| `scripts/audit.mjs`, `scripts/baseline.mjs`, `scripts/plan.mjs` | Controlador de auditoría, protección de archivos versionados y planificación del inventario dentro de la Skill. |
| `scripts/behavior.mjs`, `scripts/read_trx.py`, `scripts/reports.mjs` | Observaciones de pruebas, lectura TRX e informes dentro de la Skill. |
| `scripts/read-trx.ps1` | Script antiguo del código fuente de la Skill; no se instala para la lectura TRX actual. |
| `.github/workflows/multiplatform-validation.yml` | Comprobaciones multiplataforma de instalación, restauración de archivos versionados y TRX. |
| `.github/workflows/publish-version.yml`, `.github/workflows/obsolete-version.yml` | Automatización de versiones y estado de soporte. |
| `openspec/config.yaml`, `openspec/specs/audit-openspec-drift/spec.md`, `openspec/changes/archive/.gitkeep` | Configuración de OpenSpec del repositorio, su propia especificación y marcador del archivo. |
| `scripts/publish-version.mjs`, `scripts/obsolete-version.mjs`, `scripts/update-versions.mjs` | Herramientas de mantenimiento de versiones y catálogo. |
| `tests/audit.test.mjs`, `tests/baseline.test.mjs`, `tests/multiplatform.test.mjs`, `tests/test_trx_reader.py` | Comprobaciones de auditoría, recuperación de archivos versionados, instalación y TRX. |
| `tests/obsolete.test.mjs`, `tests/publish.test.mjs`, `tests/releases.test.mjs` | Comprobaciones de versiones y publicación. |

El instalador genera el lanzador Claude `.claude/commands/audit-openspec-drift-prompt.md`; no es otra copia del prompt completo. Las rutas de `references/`, `scripts/` y `locales/` en las filas de la Skill son relativas a `.github/skills/audit-openspec-drift/`; la carpeta `scripts/` de la raíz contiene otras herramientas de mantenimiento.

## Resolución de problemas

- **El agente no encuentra la Skill:** comprueba la carpeta del agente y `SKILL.md`, y abre una sesión nueva en la raíz del proyecto. Para Copilot, recarga VS Code.
- **`Join-Path` indica que `Path` es nulo, o el instalador muestra `Invalid argument: vX.Y.Z`:** se ejecutó un bloque antiguo sin las variables necesarias. Abre la raíz de la aplicación y utiliza el bloque completo y autónomo del paso 3. El instalador corregido informa directamente de los valores ausentes, por ejemplo `Missing value for --project`.
- **`Cannot verify release checkout`:** el instalador no ha podido completar una comprobación Git sobre el repositorio descargado de la Skill. El diagnóstico identifica la comprobación fallida (`source HEAD`, `release tag` o `managed source files`), el comando, el código de salida o error del proceso y el mensaje original de Git. Esto sucede antes de copiar archivos a la aplicación. Comprueba la ruta de descarga y el mensaje concreto; una etiqueta ausente, un ejecutable Git inaccesible y un error de permisos requieren soluciones diferentes. Si el mismo comando funciona en PowerShell, conserva el diagnóstico del instalador: Git puede utilizar otro ejecutable o contexto de ejecución cuando lo lanza Node. No elimines `.git` ni omitas la verificación para continuar. Comparte con la persona responsable únicamente el diagnóstico relativo a la descarga, siguiendo la política de tu empresa.
- **El instalador rechaza el origen:** comprueba la versión seleccionada, la etiqueta exacta, la URL y que los archivos gestionados estén limpios. No sobrescribas ni restablezcas una descarga con trabajo que necesites.
- **Un intento no tiene plan pero ya tiene copias de referencia:** conserva su carpeta y elige otro ID. El controlador informa de una inicialización incompleta en lugar de sobrescribir o borrar esas copias. Una versión de OpenSpec no admitida se rechaza antes de crear las copias; tras corregir ese requisito puedes reintentar con el mismo ID libre si no existe una carpeta de copias.
- **OpenSpec informa de documentos ausentes o inválidos:** comprueba la raíz resuelta y compara el inventario del CLI con los Markdown físicos. Registra las lagunas sin resolver en lugar de considerarlas cumplimiento.
- **Las pruebas no pueden ejecutarse o no demuestran el efecto:** registra evidencia insuficiente e identifica la prueba directa que falta. No instales dependencias ni accedas a entornos externos solo para forzar un resultado.
- **Una ejecución no se reanuda:** comprueba su identificador, la versión instalada de la Skill y la referencia. Conserva los archivos guardados y restaura la revisión original o inicia otra ejecución.

Los comandos y la selección de raíz se contrastaron con el [contrato de agentes de OpenSpec 2.3.0](https://github.com/fission-ai/openspec/blob/@fission-ai/openspec@2.3.0/docs/agent-contract.md). El [protocolo instalado de lotes](.github/skills/audit-openspec-drift/references/historical.md) define los envíos; las [pruebas del controlador](tests/audit.test.mjs) y de [referencia Git](tests/baseline.test.mjs) comprueban validación de evidencias, interrupciones y restauración en proyectos temporales. Estas comprobaciones no sustituyen una auditoría real de tu aplicación ni una prueba interactiva con cada agente.

Para preparar los agentes, consulta [Skills de Copilot](https://code.visualstudio.com/docs/agent-customization/agent-skills), [Skills de Codex](https://developers.openai.com/codex/skills/) y [Skills de Claude Code](https://code.claude.com/docs/en/skills).
