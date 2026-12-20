# Cómo instalar OpenSpec Drift Audit y ejecutar tu primera auditoría histórica

[English](audit-openspec-drift-guide-en.md) · [Descripción del repositorio](README.md) · [Instrucciones de la skill](.github/skills/audit-openspec-drift/SKILL.md)

**Windows · PowerShell 7 · VS Code con GitHub Copilot · OpenSpec 2.3.0**

En esta guía partirás de una aplicación que ya utiliza OpenSpec y revisarás todas las capacidades vigentes, incluidas las que no tienen cambios activos. El progreso y los informes se guardarán en `.audit-openspec-runs\baseline-01\` dentro del repositorio de la aplicación.

Copilot redacta los informes y hallazgos en inglés. Conserva los títulos originales de las fuentes, los identificadores y las rutas para mantener la trazabilidad. Puedes conversar en español con Copilot.

**Dónde trabajar.** Ejecuta los bloques de PowerShell en el mismo terminal, desde la raíz de la aplicación. Pega los bloques que empiezan por `/audit-openspec-drift` en Copilot Chat. El código de la skill y el de la aplicación se mantienen en repositorios Git independientes.

> [!IMPORTANT]
> Usa una cuenta de Copilot, un modelo y un entorno de trabajo autorizados para tratar el código de tu organización. Ejecutar los comandos en Windows no garantiza que el modelo procese los datos localmente. Mantén los informes dentro del entorno autorizado. Pueden contener requisitos internos, rutas y evidencias de pruebas.

## 1. Abre la aplicación y comprueba los requisitos previos

En VS Code, selecciona **Archivo → Abrir carpeta** y abre la carpeta de la aplicación que contiene `openspec\`. Inicia sesión en GitHub Copilot. En **Terminal → Nuevo terminal**, elige el perfil de [PowerShell 7](https://learn.microsoft.com/es-es/powershell/scripting/install/installing-powershell-on-windows).

```powershell
$Project = (Get-Location).Path
$Project
Test-Path -LiteralPath (Join-Path $Project 'openspec') -PathType Container
$PSVersionTable.PSVersion
git --version
node --version
openspec --version
```

Antes de continuar, comprueba los siguientes puntos.

- El directorio mostrado es la raíz de tu aplicación y `Test-Path` devuelve `True`. Si devuelve `False`, abre la carpeta correcta. En un proyecto existente no hace falta volver a ejecutar `openspec init`.
- Tienes PowerShell 7 o posterior, Git y Node.js. La distribución de OpenSpec 2.3.0 para npm requiere Node.js 22.20.0 o posterior.
- `openspec --version` devuelve **2.3.0**. El controlador de la auditoría histórica exige esa versión exacta.

Si necesitas instalar esa versión del CLI y tu equipo utiliza npm, ejecuta el siguiente bloque en el entorno de Node activo. Este paso modifica la instalación global del CLI en ese entorno. Omítelo si ya tienes la versión correcta.

```powershell
npm.cmd install --global '@fission-ai/openspec@2.3.0'
openspec --version
```

## 2. Descarga la skill desde GitHub

Guarda el código de la skill fuera de la aplicación. Estos comandos clonan el [repositorio público](https://github.com/aviejobueno/audit-openspec-drift) en tu perfil de usuario sin cambiar el directorio actual del terminal.

```powershell
$Source = Join-Path $HOME 'src\audit-openspec-drift'
$Installer = Join-Path $Source 'Install-Skill.ps1'
git clone https://github.com/aviejobueno/audit-openspec-drift.git $Source
git -C $Source remote get-url origin
git -C $Source rev-parse HEAD
```

Verifica que `origin` apunta a `aviejobueno/audit-openspec-drift`. Anota el identificador del commit para poder reproducir la instalación. Si ya tienes una copia de confianza en esa carpeta, omite `git clone` y ejecuta las dos comprobaciones. Para actualizar la copia, revisa primero los cambios locales y ejecuta `git -C $Source pull --ff-only`. Si la carpeta pertenece a otro proyecto, elige otra ruta de origen y vuelve a definir `$Installer`.

Revisa el [instalador](Install-Skill.ps1) y los [archivos de la skill](.github/skills/audit-openspec-drift/) antes de ejecutarlos. Detente si falla la clonación o alguna de las comprobaciones.

## 3. Simula la instalación, instala la skill y comprueba el resultado

> [!IMPORTANT]
> **Si vienes del controlador en español**, termina las auditorías abiertas con la versión original antes de actualizar. El formato en inglés del plan y de los lotes exige iniciar una ejecución nueva. Los informes anteriores permanecen en su directorio original. Cambiar el nombre de la carpeta no convierte los archivos. Al actualizar, el instalador retira tres archivos obsoletos solo si siguen intactos. Guarda aparte cualquier copia modificada antes de continuar. Si la skill ya está instalada, añade `-Update` a **las dos** llamadas al instalador que aparecen a continuación, incluida la simulación.

Previsualiza la ruta de destino con `-WhatIf`. Este paso no copia archivos. La ruta debe terminar en `.github\skills\audit-openspec-drift` y estar **dentro de tu aplicación**.

```powershell
& $Installer -ProjectPath $Project -WhatIf
```

Si la ruta es correcta, instala la skill y comprueba qué archivos se han copiado.

```powershell
& $Installer -ProjectPath $Project
$Skill = Join-Path $Project '.github\skills\audit-openspec-drift'
Get-ChildItem -LiteralPath $Skill -File -Recurse | Select-Object -ExpandProperty FullName
git status --short
```

Una instalación nueva contiene seis archivos.

```text
.github\skills\audit-openspec-drift\
├── SKILL.md
├── references\
│   ├── historical.md
│   └── multitenant.md
└── scripts\
    ├── audit.mjs
    ├── reports.mjs
    └── plan.mjs
```

El instalador conserva el remoto Git, la configuración de OpenSpec y las especificaciones existentes de la aplicación. Revisa las modificaciones locales antes de actualizar. La opción `-Update` sustituye los seis archivos que gestiona el instalador.

Si tu equipo versiona las skills del proyecto, haz el commit de la instalación **antes** de empezar la auditoría. Trabaja en la misma copia del repositorio y en la misma revisión durante toda la ejecución.

## 4. Comprueba el alcance de la auditoría

```powershell
git rev-parse HEAD
git status --short
openspec context --json
openspec list --specs --json
openspec list --json
openspec list --archived --json
openspec validate --all --strict --json
```

| Comprobación | Qué debes verificar |
| --- | --- |
| Git | Anota el commit y los cambios sin confirmar. Evita editar archivos o cambiar de rama durante la auditoría. |
| `context` | La raíz que ha identificado OpenSpec contiene las especificaciones que quieres auditar. |
| `list --specs` | Los identificadores de las capacidades y el número de requisitos coinciden con las especificaciones vigentes. Si la lista está vacía o es más corta de lo esperado, investiga el motivo antes de continuar. |
| `list` y `list --archived` | Los cambios activos pueden explicar diferencias intencionadas. Los archivados aportan contexto histórico. Volver a sumar todos los cambios anteriores duplicaría requisitos. |
| `validate --all --strict` | Anota los problemas de estructura. Revisa las especificaciones legibles aunque haya documentos que necesiten correcciones. La validación documental por sí sola no demuestra cómo se comporta la aplicación. |

Si utilizas un almacén externo registrado, añade `--store STORE_ID` a los [comandos de OpenSpec](https://openspec.dev/docs/cli) que correspondan y sustituye `STORE_ID` por el identificador registrado. Indica el mismo almacén en la petición a Copilot. Usa un identificador de auditoría distinto para cada raíz o almacén.

## 5. Inicia la auditoría completa en GitHub Copilot

1. Abre **Copilot Chat** en el espacio de trabajo de la aplicación. Selecciona **Agente** y usa una sesión que pueda leer la copia actual del repositorio, ejecutar comandos de PowerShell y escribir informes locales. Una sesión en un entorno independiente en la nube no tendrá acceso al progreso guardado en esta copia.
2. Inicia un chat nuevo. Escribe `/` y selecciona `audit-openspec-drift`. Si la skill no aparece, consulta la [guía de skills de agente de VS Code](https://code.visualstudio.com/docs/agent-customization/agent-skills).
3. Envía la siguiente petición una sola vez. Si ya usaste `baseline-01` y quieres empezar otra auditoría, elige un identificador nuevo y úsalo en todos los pasos siguientes. Mantén abierta la sesión del agente mientras se ejecuta la revisión.

```text
/audit-openspec-drift Ejecuta una auditoría histórica completa con el ID baseline-01.
Revisa todas las capacidades vigentes de OpenSpec, incluidas las que no tienen
cambios activos. Usa lotes de hasta 8 entradas por capacidad, sin muestreo.
Contrasta cada escenario con la implementación y las aserciones de las pruebas.
Busca comportamientos públicos que falten en las especificaciones. Usa los
cambios activos y las decisiones archivadas para explicar las diferencias.
Ejecuta solo pruebas locales autorizadas con datos ficticios. Avisa de inmediato
si detectas un hallazgo P0. Redacta todos los informes y hallazgos en inglés.
Guarda cada lote y sus informes Markdown y continúa
hasta completar la revisión final entre capacidades. No modifiques el código
del producto, las especificaciones ni la configuración. No sincronices ni archives
cambios. Devuelve las rutas de los informes e indica qué ha quedado sin cubrir.
```

Revisa los permisos que solicite Copilot para usar el terminal. Confirma que los comandos corresponden al proyecto y a las pruebas permitidas. Si no se puede ejecutar una comprobación, pide a Copilot que registre qué evidencia falta.

El controlador genera el inventario y el plan. Copilot investiga cada lote y entrega sus resultados al controlador. Cuando se guarde el primero, busca `batches\B0001.md`. El último lote, `final-review`, sirve para detectar omisiones e incoherencias entre capacidades.

> [!TIP]
> La primera auditoría histórica no requiere archivar ningún cambio. La [configuración opcional de OpenSpec](openspec/config.yaml) usa `change.archive.before` para revisar un único cambio activo antes de archivarlo. Para seguir esta guía, conserva la configuración de tu aplicación. Para futuras revisiones, consulta [cómo configurar OpenSpec](README.md#configure-openspec).

## 6. Consulta el progreso o reanuda la auditoría tras una interrupción

Cuando ya exista el plan, ejecuta el siguiente bloque en PowerShell desde la raíz de la aplicación. También funciona en un terminal nuevo.

```powershell
$Controller = Join-Path (Get-Location).Path '.github\skills\audit-openspec-drift\scripts\audit.mjs'
node $Controller status --id baseline-01
```

`savedBatches` y `totalBatches` cuentan los lotes, incluido el cierre. `reviewedScenarios` y `totalScenarios` indican cuántos escenarios se han clasificado y cuántos se han detectado, respectivamente. `nextBatch` identifica el próximo lote. `warningCount` indica cuántas advertencias se han registrado en el inventario.

El controlador guarda estos recuentos en `status.json`. Al cerrar la sesión se interrumpe la revisión. Para reanudarla, abre una nueva sesión de Copilot Chat en el mismo proyecto y envía esta petición.

```text
/audit-openspec-drift Reanuda desde el disco la auditoría histórica baseline-01.
Conserva el plan existente y los lotes confirmados. Continúa desde el primer
lote sin confirmar hasta completar la revisión final. Mantén los informes
en inglés y devuelve sus rutas.
```

El lote interrumpido puede repetirse. Los lotes confirmados se conservan. Si el controlador detecta que la base de la auditoría ha cambiado, reanuda el trabajo en la revisión y el directorio originales o inicia otra ejecución con un identificador distinto, como `baseline-02`. Nunca edites el plan guardado para forzar la reanudación.

## 7. Revisa los resultados y decide qué corregir

Cuando Copilot termine, repite la consulta de estado del paso 6. Después lee el resumen y comprueba que existe el informe de cierre.

```powershell
$Run = Join-Path (Get-Location).Path '.audit-openspec-runs\baseline-01'
Get-Content -LiteralPath (Join-Path $Run 'summary.md') -Encoding utf8
Test-Path -LiteralPath (Join-Path $Run 'batches\final-review.md')
```

| Informe | Cómo utilizarlo |
| --- | --- |
| `summary.md` | Lee primero los avisos sobre el alcance y los hallazgos urgentes. |
| `plan.md` | Compara las capacidades planificadas con el inventario del paso 4. |
| `coverage.md` | Comprueba cada escenario, los documentos pendientes de revisión y los requisitos sin escenarios. |
| `batches\B0001.md` e informes posteriores | Revisa el comportamiento esperado y el observado, las referencias al código y las evidencias de las pruebas. |
| `remediation.md` | Asigna responsables y prioriza las acciones de P0 a P3. |
| `batches\final-review.md` | Revisa los conflictos entre capacidades y los límites de las conclusiones. |

**Confirma que la ejecución ha terminado.** `nextBatch` debe valer `null`, `savedBatches` debe coincidir con `totalBatches`, `reviewedScenarios` con `totalScenarios` y la comprobación del archivo de cierre debe devolver `True`. Aclara los avisos del inventario y localiza los documentos que falten antes de dar por completa la cobertura.

**Evalúa el cumplimiento por separado.** Un escenario clasificado puede carecer de evidencias. Utiliza los estados que aparecen en los informes para decidir el siguiente paso.

| Estado | Siguiente acción |
| --- | --- |
| `Verified` | Conserva la referencia a la comprobación superada y a la revisión correspondiente. |
| `Confirmed drift` | Reproduce la discrepancia y confirma qué requisito se aplica antes de cambiar el código o las especificaciones. |
| `Suspected drift` | Diseña una comprobación que permita confirmar o descartar la posible diferencia. |
| `Insufficient evidence` | Obtén la aserción, el resultado de ejecución o el entorno de pruebas que falta. |
| `Decision required` | Pide al responsable que resuelva la contradicción entre las distintas interpretaciones. |

Ante una divergencia confirmada, añade una prueba de regresión si el requisito sigue vigente. Si una decisión aprobada ha cambiado el comportamiento esperado, actualiza la especificación mediante el proceso de cambios del equipo. Gestiona las correcciones en cambios independientes de OpenSpec. Repite las comprobaciones afectadas sobre la revisión corregida con un identificador nuevo. Conserva los informes originales para comparar los resultados.

## Resolución de problemas

| Síntoma | Qué hacer |
| --- | --- |
| PowerShell bloquea el instalador | Sigue la política de ejecución de scripts de tu organización. Si está permitido, copia manualmente la carpeta completa de la skill al destino del paso 3. |
| Copilot no encuentra la skill | Comprueba que la carpeta de la skill no esté duplicada dentro de sí misma. Ejecuta **Developer: Reload Window** en VS Code, abre el proyecto de destino e inicia un chat nuevo. |
| El controlador rechaza la versión del CLI | Ejecuta `Get-Command openspec -All` y `openspec --version` en el terminal del agente. Comprueba que utiliza la versión 2.3.0. |
| Un comando del terminal solo devuelve una tarea en JSON | El controlador entrega el trabajo al agente. Usa la petición de Copilot del paso 5 o 6 para realizar la revisión. |
| Faltan informes Markdown | Con `$Controller` definido como en el paso 6, ejecuta `node $Controller rebuild --id baseline-01`. La reconstrucción sustituye los Markdown generados. Guarda tus notas personales por separado. |
| Falta un archivo JSON guardado o está dañado | Restaura una copia de confianza de `plan.json` y `batches\*.json` o empieza una ejecución nueva. Esos archivos conservan el trabajo confirmado. |

El controlador crea un archivo `.gitignore` local dentro de `.audit-openspec-runs\`. Mantén todo el directorio en privado y haz copias de seguridad de acuerdo con la política de tu organización.
