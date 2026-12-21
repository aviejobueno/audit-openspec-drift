# Borrador de instalación multiplataforma

Este documento describe trabajo aún no publicado y no sustituye las guías de ninguna versión. No utilices estos comandos para instalar v1.0.1: esa versión no incluye este instalador. Sustituye `RELEASE_TAG` por la etiqueta exacta de una futura versión únicamente después de su publicación y verificación.

El instalador en desarrollo usa Node.js y coloca la Skill en una ubicación propia del agente elegido:

## Obtener una versión admitida

Consulta [VERSIONS.md](VERSIONS.md) y elige una etiqueta admitida; no instales una versión obsoleta. Una vez verificada y publicada la versión multiplataforma, sustituye `RELEASE_TAG` por su etiqueta exacta y ejecuta estos comandos desde la carpeta donde guardas las descargas de herramientas:

```sh
git clone --branch RELEASE_TAG --single-branch https://github.com/aviejobueno/audit-openspec-drift.git audit-openspec-drift-release
cd audit-openspec-drift-release
```

Git selecciona la etiqueta en estado detached HEAD, algo esperado porque representa una versión fija. Mantén la aplicación en su propia carpeta. Comprueba `node --version`, `python --version` en Windows o `python3 --version` en macOS/Linux, y `openspec --version`; el proyecto seleccionado debe usar OpenSpec 2.3.0. Python 3 es necesario para registrar observaciones TRX de .NET. También hacen falta acceso al agente y las herramientas de pruebas autorizadas del proyecto.

| Agente | Ubicación dentro del proyecto |
| --- | --- |
| GitHub Copilot | `.github/skills/audit-openspec-drift/` |
| Codex | `.agents/skills/audit-openspec-drift/` |
| Claude Code | `.claude/skills/audit-openspec-drift/` |

Desde la carpeta de la distribución correspondiente, usa uno de estos comandos y sustituye `PROJECT_PATH` por la ruta del proyecto. Si contiene espacios, escríbela entre comillas:

```text
node Install-Skill.mjs --project "PROJECT_PATH" --release RELEASE_TAG --agent copilot
node Install-Skill.mjs --project "PROJECT_PATH" --release RELEASE_TAG --agent codex
node Install-Skill.mjs --project "PROJECT_PATH" --release RELEASE_TAG --agent claude
```

Añade `--dry-run` para previsualizar o `--update` para sustituir una instalación existente. La versión indicada debe coincidir con los metadatos de la distribución. Si se usa un clon Git, debe coincidir con la etiqueta y los archivos administrados deben estar limpios. Abre una sesión nueva del agente tras la instalación.

La auditoría histórica necesita OpenSpec 2.3.0, Node.js y Python 3 en el PATH para leer resultados TRX. Ejecutar las pruebas del producto exige también sus propias herramientas y dependencias. La compatibilidad con Windows, macOS y Linux sigue en validación.

## Preparación de cada agente

- **Codex:** descubre las Skills del proyecto en `.agents/skills/`. Abre una sesión nueva y menciona `$audit-openspec-drift`. La cuenta necesita acceso a un modelo compatible con el CLI instalado.
- **Claude Code:** descubre las Skills del proyecto en `.claude/skills/`. Comprueba la sesión con `claude auth status`; si es necesario, ejecuta `claude auth login` y completa el acceso con una cuenta autorizada. Reinicia Claude Code e invoca `/audit-openspec-drift`.
- **GitHub Copilot:** puede descubrir las Skills del proyecto en `.github/skills/`. En VS Code, instala y habilita la extensión de GitHub Copilot, inicia sesión con una cuenta autorizada, abre el proyecto y selecciona el modo Agent en Copilot Chat. Abre un chat nuevo y selecciona `/audit-openspec-drift`.

La detección de archivos, el acceso a la cuenta, los permisos del terminal y la interpretación del modelo deben comprobarse en una sesión real. Copiar correctamente los archivos no demuestra que la auditoría funcione.

## Auditoría histórica: procedimiento previsto

1. Abre un proyecto que contenga sus especificaciones actuales en `openspec/specs/` y el código implementado. Utiliza una cuenta y un entorno autorizados por la organización. El servicio del modelo puede procesar información fuera del equipo local.
2. Comprueba que están disponibles OpenSpec 2.3.0, Node.js, Python 3 y las herramientas de pruebas del proyecto. Instala la misma versión verificada en la ubicación correspondiente al agente elegido y reinicia el agente.
3. En una sesión con permiso para leer el proyecto y ejecutar comandos autorizados, solicita una auditoría histórica completa. Por ejemplo: «Usa la Skill audit-openspec-drift para auditar todos los requisitos y escenarios de openspec/specs/ frente al comportamiento implementado. Crea y ejecuta los lotes históricos, ejecuta las pruebas autorizadas, registra las evidencias y distingue las derivas confirmadas de la falta de evidencia. Guarda los informes en .audit-openspec-runs/.»
4. Revisa el inventario y los hallazgos con los equipos de producto e ingeniería. Una referencia al código por sí sola no demuestra el comportamiento; las pruebas ausentes o insuficientes deben quedar reflejadas como falta de evidencia. Antes de cambiar una especificación para que coincida con el código, decidid qué comportamiento es el correcto.
5. Si se interrumpe, abre una sesión nueva en el mismo proyecto y pide al agente que reanude la ejecución existente mediante su identificador. Conserva la carpeta de ejecución y utiliza la misma revisión del proyecto. Revisa el informe final y los lotes pendientes antes de dar la auditoría por completada.

Estos pasos son la intención de uso, no una afirmación de que la implementación en desarrollo haya superado una auditoría completa en todos los agentes y sistemas operativos. El agente puede pedir autorización para ejecutar comandos; aprueba solo los permitidos por las normas del proyecto.

## Consultar y reanudar una ejecución

Desde la raíz del proyecto, elige la ruta de la Skill del agente instalado. Los ejemplos usan Codex; sustituye `.agents` por `.github` para Copilot o por `.claude` para Claude Code. Sustituye `baseline-01` por el identificador real de la ejecución.

PowerShell:

```powershell
$Controller = Join-Path (Get-Location) '.agents/skills/audit-openspec-drift/scripts/audit.mjs'
node $Controller status --id baseline-01
node $Controller resume --id baseline-01
```

Terminal de macOS o Linux:

```sh
CONTROLLER="$PWD/.agents/skills/audit-openspec-drift/scripts/audit.mjs"
node "$CONTROLLER" status --id baseline-01
node "$CONTROLLER" resume --id baseline-01
```

`status` muestra el progreso sin avanzar. `resume` devuelve la siguiente tarea; una persona o un agente aún debe revisarla y enviar el resultado. El comando no realiza la revisión por sí mismo. Consulta `summary.md`, `coverage.md` y `remediation.md` dentro de `.audit-openspec-runs/<run-id>/` y distingue entre haber clasificado todos los elementos y haber demostrado que el comportamiento cumple las especificaciones.

## Archivos que intervienen

El instalador copia el punto de entrada `SKILL.md`, las instrucciones de `references/` y los programas de `scripts/` en la carpeta del agente seleccionado. `audit.mjs` coordina la auditoría, `plan.mjs` inventaría las especificaciones, `behavior.mjs` gestiona las observaciones de pruebas, `read_trx.py` lee resultados de pruebas .NET y `reports.mjs` genera los informes. La carpeta de ejecución contiene el plan, los resultados guardados de los lotes, las evidencias y los informes Markdown; permanece en el proyecto auditado y puede contener información sensible. Sigue las normas de almacenamiento y conservación de tu organización.

Referencias: [autenticación de Claude Code](https://code.claude.com/docs/en/authentication), [Skills de VS Code](https://code.visualstudio.com/docs/agent-customization/agent-skills), [Skills de Codex](https://developers.openai.com/codex/skills/).
