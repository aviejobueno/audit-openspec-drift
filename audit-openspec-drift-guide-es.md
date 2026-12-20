# Tu primera auditoría de deriva con OpenSpec

[English](audit-openspec-drift-guide-en.md) · [Descripción del proyecto](README.md)

**El objetivo es encontrar dónde el código implementado se aparta de las especificaciones de `openspec/specs/`.** En esta guía revisarás la carpeta completa frente a la versión de la aplicación que tienes abierta. Después podrás seguir cada desajuste hasta la regla y el código implicados.

Imagina que una persona cancela su cita de las diez. La especificación dice que, si no hay lista de espera, la hora debe quedar libre de inmediato. El código marca la cita como cancelada, pero deja la hora bloqueada. Otra persona intenta reservar a las diez y no puede. **Esa es la clase de deriva que busca la skill.**

- **Si trabajas en Producto o en análisis de negocio**, empieza por [el resultado que espera el cliente](#para-producto) y salta a [interpretar los resultados](#interpretar-los-resultados). Puedes omitir toda la instalación.
- **Si vas a ejecutar la auditoría**, sigue [los pasos del 1 al 7](#1-abre-la-aplicación) en la aplicación que quieres revisar.
- **Si quieres entender los archivos**, abre el [mapa del repositorio](#mapa-del-repositorio). Verás los 18 archivos y cuáles son los ocho que se instalan.
- **Si ya has empezado**, puedes [consultar el progreso](#6-consulta-el-progreso), [reanudar la auditoría](#reanudar-una-auditoría) o [resolver un problema](#resolución-de-problemas).

## Para Producto

### Empieza por un compromiso con el cliente

El **desarrollo basado en especificaciones** o **SDD** (del inglés *spec-driven development*) consiste en acordar qué podrán hacer los usuarios y dejarlo por escrito de forma que el equipo pueda comprobarlo. Llamamos **especificación** o **spec** al documento que recoge esos acuerdos. [OpenSpec](https://github.com/Fission-AI/OpenSpec/blob/main/docs/concepts.md) ayuda a organizarlos a medida que evoluciona el producto.

Veamos cómo describiría la cita un equipo que trabaja con SDD.

| Término | Qué significa | En el caso de la cita |
| --- | --- | --- |
| Capacidad | Un área del producto | Gestión de citas |
| Requisito | Una regla que el equipo se compromete a cumplir | Al cancelar una cita, la hora queda libre de inmediato si no hay lista de espera. |
| Escenario | Una situación concreta con un resultado que podemos observar | Se cancela la única cita de las diez. Nadie está en espera. Otra persona que cumple las condiciones puede reservar esa hora. |
| Evidencia | Algo que el equipo puede volver a comprobar | Una prueba que se puede repetir registra si la segunda reserva se completa y queda guardada. |

Si una prueba solo busca la palabra «Cancelada», nos dice qué vio la primera persona. Para descubrir la deriva del ejemplo hay que seguir las dos partes del código, la cancelación y la consulta de disponibilidad, e intentar reservar la misma hora.

Hay **deriva** (*drift*) cuando podemos reproducir un comportamiento distinto del que exige la regla vigente. Quizá haya que corregir el producto, documentar una decisión aprobada o aclarar la regla. Si falta evidencia, el siguiente paso es mejorar la comprobación.

### Antes de ejecutar ningún comando

1. **Acordad el resultado.** ¿Qué debería poder hacer la segunda persona? Decir que «la cancelación funciona» deja margen para que cada persona entienda algo distinto.
2. **Identificad las excepciones.** Una lista de espera podría dar prioridad a otra persona. Localizad la decisión que establece esa regla.
3. **Delimitad el alcance.** Indicad qué versión del producto se revisará y si hay grupos de clientes con reglas diferentes. Pedid a quien haga la auditoría que señale lo que no pueda comprobar.

Una **auditoría histórica** compara las especificaciones vigentes con el código de todo el producto, incluidas las áreas que nadie ha modificado en meses. Parte de las reglas escritas y sigue cada una hasta el código que debería cumplirla. En una segunda revisión busca comportamientos visibles para los usuarios que las especificaciones hayan omitido.

Los cambios anteriores ayudan a entender las decisiones. Una regla antigua puede haber quedado obsoleta. Detectar hoy una diferencia no permite saber cuándo apareció ni atribuirla a una actualización de OpenSpec. Para eso harían falta evidencias de versiones anteriores.

**Tu siguiente paso** es pedir a quien ejecute la auditoría que te muestre `summary.md` y `remediation.md` por un canal interno autorizado. Puedes pasar directamente a [Interpretar los resultados](#interpretar-los-resultados).

## Antes de instalar

Estos pasos son para la persona que utilizará **GitHub Copilot en VS Code sobre Windows**. Partimos de una aplicación que ya utiliza **OpenSpec 2.3.0**.

**¿Qué hace la skill?** Una skill es un conjunto de instrucciones y pequeños programas que Copilot puede utilizar. Copilot lee los requisitos, sigue el recorrido del código y examina las pruebas. Un programa local, el **controlador**, reparte el trabajo en lotes, comprueba los resultados que recibe y guarda los informes.

**¿Qué cambia en el disco?** La instalación añade ocho archivos a la aplicación. Durante la auditoría, el controlador guarda el progreso y los informes en `.audit-openspec-runs\`. El equipo decide por separado qué corregir en el producto o en las especificaciones.

> [!IMPORTANT]
> Usa una cuenta de Copilot, un modelo y un entorno autorizados por tu organización para trabajar con ese código. Los comandos se ejecutan en tu ordenador, pero el modelo puede procesar información fuera de él. Mantén los informes en privado y utiliza datos ficticios y pruebas locales autorizadas.

**Dónde pegar cada bloque**

- **PowerShell** es el terminal donde ejecutas los comandos. Mantén abierto el mismo terminal durante los pasos 1 a 5 para que recuerde las rutas que vas a guardar.
- **Copilot Chat** es el lugar donde pides al agente que investigue. Ahí debes pegar los mensajes que empiezan por `/audit-openspec-drift`.

## 1. Abre la aplicación

**Por qué importa.** Vas a utilizar dos carpetas. Una contiene la aplicación de tu equipo. La otra contendrá la skill que vas a descargar. Al abrir primero la aplicación, indicas a Copilot qué código debe revisar.

1. En VS Code, selecciona **Archivo → Abrir carpeta**. Elige la carpeta que contiene `openspec\`. Esa es la **raíz** de la aplicación. Si entras en `openspec\`, habrás bajado un nivel de más.
2. Inicia sesión en GitHub Copilot. En **Terminal → Nuevo terminal**, elige el perfil de [PowerShell 7](https://learn.microsoft.com/es-es/powershell/scripting/install/installing-powershell-on-windows).
3. Ejecuta este bloque en **PowerShell**. `$Project` guarda la ubicación de la carpeta actual.

```powershell
$Project = (Get-Location).Path
$Project
Test-Path -LiteralPath (Join-Path $Project 'openspec') -PathType Container
$PSVersionTable.PSVersion
git --version
node --version
openspec --version
```

**Comprueba los resultados en el orden en que aparecen.**

- La primera línea debe mostrar la carpeta de la aplicación. El siguiente resultado debe ser `True`. Si aparece `False`, abre la carpeta correcta. En un proyecto que ya utiliza OpenSpec no hace falta volver a ejecutar `openspec init`.
- PowerShell debe indicar la versión 7 o posterior. Git debe mostrar su versión. Git permite identificar qué revisión del código estás auditando.
- Node.js ejecuta el controlador. El paquete de OpenSpec 2.3.0 que se distribuye mediante npm requiere Node.js 22.20.0 o posterior.
- OpenSpec debe mostrar **2.3.0**. El controlador comprueba esa versión antes de aceptar el trabajo.

Si el terminal no reconoce algún comando, resuelve con tu equipo la instalación de esa herramienta antes de continuar.

<details>
<summary>Solo si necesitas instalar OpenSpec 2.3.0 mediante npm</summary>

Este paso sustituye la instalación global de OpenSpec del entorno de Node activo. Úsalo solo si tu equipo gestiona OpenSpec de esta forma.

```powershell
npm.cmd install --global '@fission-ai/openspec@2.3.0'
openspec --version
```

Si sigues viendo otra versión, ejecuta `Get-Command openspec -All` para saber qué copia encuentra el terminal.

</details>

## 2. Descarga la skill desde GitHub

**¿Por qué dos carpetas?** El repositorio público contiene el instalador y las instrucciones. Tu aplicación conserva su propio repositorio Git. Clonar la skill descarga una copia sin subir la aplicación a GitHub.

Desde la raíz de la aplicación, ejecuta este bloque en **PowerShell**. `$Source` guarda la ruta de descarga dentro de tu perfil de Windows. `$Installer` señala el archivo que ejecutarás en el paso 3.

```powershell
$Source = Join-Path $HOME 'src\audit-openspec-drift'
$Installer = Join-Path $Source 'Install-Skill.ps1'
git clone https://github.com/aviejobueno/audit-openspec-drift.git $Source
git -C $Source remote get-url origin
git -C $Source rev-parse HEAD
```

**Comprueba el origen.** La dirección debe apuntar a [aviejobueno/audit-openspec-drift](https://github.com/aviejobueno/audit-openspec-drift). La última línea es el identificador del *commit*, una referencia a la versión exacta que has descargado. Guárdalo con tus notas de la auditoría. Revisa el [instalador](Install-Skill.ps1) y los [archivos de la skill](.github/skills/audit-openspec-drift/) antes de ejecutarlos.

<details>
<summary>La carpeta de descarga ya existe</summary>

Si contiene una copia de confianza, omite la línea de `git clone` y ejecuta las dos comprobaciones que aparecen debajo. Si pertenece a otro proyecto, elige otra ruta para `$Source` fuera de la aplicación y vuelve a definir `$Installer`. Detente si no reconoces la dirección o si falla algún comando.

</details>

## 3. Instala la skill en la aplicación

**¿Por qué simular la instalación?** Así puedes detectar una ruta equivocada antes de que se copie ningún archivo.

Si la skill ya está instalada en la aplicación, sigue [las instrucciones de actualización](README.md#update-the-skill). Termina las auditorías activas antes de actualizar. Las nuevas auditorías usan el formato 4 para guardar los resultados de las pruebas. Los planes anteriores en inglés (formatos 2 y 3) solo permiten consultar el estado y reconstruir los informes. Para terminar la auditoría anterior, usa la versión y la revisión originales. Para aplicar las nuevas comprobaciones, empieza con otro identificador. Las auditorías del antiguo controlador en español siguen necesitando su versión original.

**PowerShell · Simular**

```powershell
& $Installer -ProjectPath $Project -WhatIf
```

Busca una ruta que termine en `.github\skills\audit-openspec-drift` **dentro de la aplicación**. Si la ruta es incorrecta, detente y repite el paso 1.

**PowerShell · Instalar y comprobar**

```powershell
& $Installer -ProjectPath $Project
$Skill = Join-Path $Project '.github\skills\audit-openspec-drift'
Get-ChildItem -LiteralPath $Skill -File -Recurse | Select-Object -ExpandProperty FullName
git status --short
```

**Qué deberías ver.** En una instalación nueva aparecen ocho archivos. `SKILL.md` indica a Copilot cuándo utilizar la skill. Los documentos de referencia explican cómo revisar el producto. Los programas organizan la auditoría y generan los informes.

<details>
<summary>Ver los ocho archivos instalados</summary>

```text
.github\skills\audit-openspec-drift\
├── SKILL.md
├── references\
│   ├── historical.md
│   └── multitenant.md
└── scripts\
    ├── audit.mjs
    ├── behavior.mjs
    ├── read-trx.ps1
    ├── reports.mjs
    └── plan.mjs
```

</details>

El instalador conserva la dirección del repositorio remoto de la aplicación, la configuración de OpenSpec y las especificaciones existentes. Revisa los cambios que muestra `git status`. Si tu equipo guarda las skills del proyecto en Git, haz el commit de instalación antes de empezar la auditoría.

## 4. Comprueba qué especificaciones se revisarán

**¿Por qué comprobarlo antes?** Un informe puede cubrir todo lo que ha encontrado y dejar fuera un área entera del producto si elegiste una carpeta equivocada.

En **PowerShell**, comprueba la revisión de la aplicación y la lista de especificaciones.

```powershell
git rev-parse HEAD
git status --short
openspec context --json
openspec list --specs --json
```

1. Anota el identificador del commit de la aplicación y cualquier cambio local. Esa será la **versión de referencia** de la auditoría. Mantén la misma revisión y evita editar los archivos mientras se ejecuta.
2. Busca la ruta raíz en la respuesta de OpenSpec. Debe apuntar al proyecto o al almacén de especificaciones que quieres revisar.
3. Lee los nombres de las capacidades y el número de requisitos. Si esperabas encontrar la gestión de citas y no aparece, averigua el motivo antes de continuar. JSON es un formato que organiza estos datos con etiquetas para que los programas puedan leerlos.

Compara esa lista con los archivos de `openspec/specs/`. Cada capacidad suele tener una carpeta con su propio `spec.md`. Los requisitos y escenarios que contienen esos archivos son el punto de partida de la revisión. Si una carpeta no aparece en la lista, anótala para revisarla manualmente y evitar que quede fuera de la auditoría sin que nadie lo advierta.

Ahora comprueba el historial y la estructura de los documentos en **PowerShell**.

```powershell
openspec list --json
openspec list --archived --json
openspec validate --all --strict --json
```

**Qué te dicen las tres comprobaciones**

- Los **cambios activos** muestran trabajo en curso. Una propuesta puede explicar una diferencia. Comprueba si se aceptó y si ya se incorporó a la especificación vigente.
- Los **cambios archivados** ayudan a entender decisiones anteriores. Cuenta una sola vez la regla que se aplica hoy.
- La **validación** comprueba los documentos. Anota las incidencias e indica qué áreas no se han podido revisar por completo. Superar la validación no demuestra que la segunda persona pueda reservar la cita.

Es normal que no haya cambios activos. Si esperabas ver **especificaciones** y la lista está vacía, investiga el motivo.

<details>
<summary>Mi equipo utiliza un almacén externo de especificaciones registrado en OpenSpec</summary>

Añade `--store STORE_ID` a los [comandos de OpenSpec](https://openspec.dev/docs/cli) que correspondan. Sustituye `STORE_ID` por el nombre registrado. Indica el mismo almacén en tu petición a Copilot. Utiliza un identificador de auditoría diferente para cada raíz o almacén para evitar mezclar los resultados.

</details>

## 5. Inicia la auditoría en Copilot Chat

El controlador recorre los archivos Markdown de todas las subcarpetas de `openspec/specs/` y compara lo que encuentra con el inventario de OpenSpec. Crea una entrada por cada requisito completo y otra por cada escenario. Así se puede detectar que, aunque todos los ejemplos pasen, una parte de la regla se haya quedado sin implementar. Los documentos adicionales, los que no se pueden leer y las diferencias con el inventario quedan señalados para revisión manual.

**¿Cómo comprueba Copilot una promesa?** Empieza por las condiciones de la especificación. Tras una cancelación, la segunda persona debe cumplir los requisitos, la hora debe ser la misma y nadie más puede haberla reservado. Copilot sigue el código y lee la comprobación concreta de la prueba. Esa comprobación se llama **aserción**. Se pregunta si la aserción fallaría en caso de que la hora siguiera bloqueada. Una prueba que solo comprueba el mensaje de cancelación seguiría pasando, así que la segunda reserva quedaría sin demostrar.

En una auditoría histórica, Copilot pide al controlador que ejecute una prueba existente y autorizada mediante `observe`. Contrasta cada resultado con la línea correspondiente de la especificación y la aserción del archivo de pruebas. El informe explica qué pasó, qué debía pasar y qué error podría detectar esa comprobación.

- **Verificado** (`Verified`) exige una comprobación directa que pase para cada efecto obligatorio. El controlador comprueba las líneas de resultados que puede identificar y exige que se verifiquen todos los escenarios antes de aceptar el requisito al que pertenecen. Copilot también debe revisar las excepciones y separar los efectos escritos en una misma línea.
- **Deriva confirmada** (`Confirmed drift`) exige que la misma aserción relevante falle en dos ejecuciones distintas. Copilot debe comprobar que la expectativa es correcta y que el producto provocó el fallo. Basta un contraejemplo reproducible para demostrar que se incumple una regla.
- **Pendiente** significa que el equipo necesita una decisión o una comprobación mejor. Si falta la prueba, la aserción es indirecta, se omite un caso, falla la preparación o los resultados se contradicen, el comportamiento afectado queda sin resolver. Pide la prueba más sencilla que permita salir de dudas.

<details>
<summary>Para Ingeniería y QA · ¿Qué pruebas puede ejecutar Copilot?</summary>

Revisa el proyecto de pruebas, su configuración y los pasos de compilación antes de autorizar la ejecución. Utiliza pruebas locales de confianza, con datos ficticios, dependencias ya instaladas y sin acceso a servicios reales. Un filtro puede ejecutar varios casos. La compilación puede generar sus archivos locales habituales. Si hay dudas sobre el permiso o el aislamiento, deja la comprobación pendiente.

| Ejecutor | Qué necesita el proyecto |
| --- | --- |
| `dotnet` | Un [proyecto VSTest](https://learn.microsoft.com/en-us/dotnet/core/tools/dotnet-test-vstest) con los paquetes ya restaurados, un único marco de destino y una clase de pruebas con el mismo nombre que el archivo C#. El filtro de nombres puede incluir clases relacionadas. PowerShell 7 lee el informe TRX. Las ejecuciones nativas de [Microsoft.Testing.Platform](https://learn.microsoft.com/en-us/dotnet/core/testing/migrating-vstest-microsoft-testing-platform) quedan fuera de esta versión. |
| `angular` | Un espacio de trabajo cuyo [ejecutor local de Angular CLI](https://angular.dev/cli/test) utilice Vitest y pueda generar resultados JSON del archivo de pruebas seleccionado. |
| `vitest` | Un proyecto que ya ejecute directamente [Vitest con informes JSON](https://vitest.dev/guide/reporters). |

Copilot elige el proyecto y el archivo de pruebas siguiendo el [protocolo de ejecución](.github/skills/audit-openspec-drift/references/historical.md#capture-approved-test-executions). El controlador comprueba el resultado de cada caso y busca aserciones reconocibles en esa prueba. Por sí solo no puede deducir si una simulación oculta el comportamiento real ni demostrar que se haya ejecutado cada línea. Copilot debe inspeccionar la preparación y el recorrido del código. Otros ejecutores, las pruebas dinámicas y las aserciones difíciles de localizar pueden necesitar una comprobación aparte. La auditoría nunca instala un ejecutor ni edita una prueba para obtener un veredicto.

</details>

**¿Por qué usar un agente?** El controlador sabe qué escenario toca revisar. Copilot lee el código y las pruebas para investigarlo. Si ejecutas únicamente el controlador, te entregará la siguiente tarea pendiente.

1. Abre **Copilot Chat** en la ventana de VS Code de la aplicación y selecciona **Agente**. Usa una sesión que pueda leer esa carpeta local, ejecutar comandos de PowerShell y escribir ahí los informes.
2. Inicia un chat nuevo. Escribe `/` y busca `audit-openspec-drift`. Si no aparece, consulta [Resolución de problemas](#resolución-de-problemas).
3. Elige un nombre para la revisión. Usaremos `baseline-01`. Si ya lo utilizaste, [reanuda esa ejecución](#reanudar-una-auditoría) o elige otro nombre y sustitúyelo en todos los pasos siguientes.
4. Envía este mensaje **una sola vez** en Copilot Chat. Incluye el nombre de la skill una sola vez.

```text
/audit-openspec-drift Ejecuta una auditoría histórica completa con ID baseline-01.
Busca desajustes entre todas las specs vigentes de openspec/specs/ y el código
implementado en esta revisión. Incluye capacidades sin cambios activos.
Usa lotes de hasta 8 entradas por capacidad, sin muestreo.
Para cada requisito y escenario, sigue el código que debería cumplirlo.
Usa observe para ejecutar comprobaciones autorizadas. Relaciona cada efecto
con una aserción directa. Explica qué error detectaría. Repite una vez los
fallos relevantes. Deja pendientes las pruebas ausentes, indirectas o contradictorias.
Cita la spec, el código y la evidencia. Describe los efectos para el usuario.
Distingue las derivas reproducidas de los indicios y la falta de evidencia.
Busca también comportamientos visibles que ninguna spec describa.
Usa los cambios activos y archivados para explicar las diferencias.
Ejecuta solo pruebas locales autorizadas con datos ficticios. Avisa de los P0
de inmediato. Guarda los resultados e informes en inglés después de cada lote.
Continúa hasta completar la revisión final entre capacidades.
Conserva el código, las specs y la configuración. No sincronices ni archives.
Dime dónde están los informes, qué desajustes encontraste y qué falta comprobar.
```

**Qué deberías ver.** Copilot crea un plan y empieza a revisar grupos pequeños de entradas llamados **lotes**. Ocho es el tamaño máximo de cada grupo. Se planifican todos los grupos. Tras el primer guardado, busca `.audit-openspec-runs\baseline-01\batches\B0001.md` dentro de la aplicación.

Mantén el chat abierto y revisa las solicitudes de ejecución de comandos. Autoriza solo las comprobaciones permitidas. Si alguna no se puede ejecutar, pide a Copilot que registre la evidencia que falta. El último lote busca contradicciones entre distintas áreas del producto.

Puedes dejar `openspec/config.yaml` tal como está. La [acción opcional de archivo](README.md#configure-openspec) revisa un cambio concreto antes de archivarlo y es independiente de esta primera auditoría.

## 6. Consulta el progreso

Cuando exista el plan, puedes ejecutar este bloque en otro terminal de **PowerShell** desde la raíz de la aplicación. Consulta el progreso sin iniciar una segunda revisión.

```powershell
$Controller = Join-Path (Get-Location).Path '.github\skills\audit-openspec-drift\scripts\audit.mjs'
node $Controller status --id baseline-01
```

Interpreta la respuesta a partir de estas preguntas.

| Pregunta | Dónde mirar |
| --- | --- |
| ¿Cuánto llevamos? | `savedBatches` indica cuántos lotes se han guardado de los `totalBatches` previstos, incluido el cierre. `nextBatch` indica el primer lote pendiente. |
| ¿Se han revisado todos los documentos y todas las reglas? | Compara `reviewedDocuments` con `totalDocuments` y `reviewedRequirements` con `totalRequirements`. `tracedEntries` cuenta las entradas que citan el código. |
| ¿Cuántas entradas tienen pruebas ejecutadas? | `behaviorCheckedEntries` cuenta las entradas respaldadas por una prueba que pasó o un fallo reproducido. `testExecutions` cuenta las ejecuciones capturadas. Una ejecución puede incluir varios casos. |
| ¿Qué partes de la regla quedan por comprobar? | Compara `checkedEffectLines` con `totalEffectLines`. Busca **Spec lines without direct evidence** en el lote. Una línea puede contener varias promesas. Lee la regla completa aunque las cifras coincidan. |
| ¿Hemos revisado todos los escenarios encontrados? | Compara `reviewedScenarios` con `totalScenarios`. La cifra de revisados incluye los escenarios clasificados sin evidencia suficiente. |
| ¿Podría faltar algo en el inventario? | Si `warningCount` es mayor que cero, lee **Scope and issues** en `summary.md`. Incluso sin avisos, compara el plan con las áreas que espera encontrar tu equipo. |

## Reanudar una auditoría

Al cerrar el chat se interrumpe la revisión. Abre **la misma carpeta de la aplicación en la misma revisión**. Inicia otro chat de Copilot en modo Agente y envía este mensaje.

```text
/audit-openspec-drift Reanuda desde el disco la auditoría histórica baseline-01.
Conserva el plan y los lotes guardados. Continúa por el primero sin confirmar
hasta terminar la revisión final. Mantén los informes en inglés.
Devuelve las rutas de los informes e indica qué ha quedado sin cubrir.
```

El último lote incompleto puede repetirse. Los guardados se conservan. Si el código o las especificaciones han cambiado, elige otro identificador, como `baseline-02`, para la nueva versión. Para terminar la revisión anterior, utiliza sus archivos y su revisión originales. Nunca edites el plan para saltarte esta comprobación.

## 7. Confirma que la revisión ha terminado

Repite [la consulta de estado](#6-consulta-el-progreso) y ejecuta el siguiente bloque en **PowerShell**.

```powershell
$Run = Join-Path (Get-Location).Path '.audit-openspec-runs\baseline-01'
Get-Content -LiteralPath (Join-Path $Run 'summary.md') -Encoding utf8
Test-Path -LiteralPath (Join-Path $Run 'batches\final-review.md')
```

- **Todos los lotes guardados** — `nextBatch` vale `null` y `savedBatches` coincide con `totalBatches`.
- **Todos los escenarios detectados tienen una clasificación** — `reviewedScenarios` coincide con `totalScenarios`.
- **Informe de cierre disponible** — el último comando devuelve `True`.

Si queda un lote pendiente, reanuda la revisión. Si se han guardado todos los lotes y falta el informe final, consulta [cómo recuperar los informes](#resolución-de-problemas).

Si `partialCoverage` vale `true` después del último lote, revisa los avisos y las entradas pendientes de aclarar (`unresolvedEntries`) antes de dar por completa la cobertura. `confirmedDriftEntries` cuenta las entradas afectadas. Un mismo defecto puede afectar a un requisito y a un escenario. Utiliza las evidencias para agruparlos antes de asignar el trabajo.

**¿Por qué comprobar de nuevo el alcance?** Es posible terminar todas las tareas previstas y haber dejado fuera un documento relevante. Compara `plan.md` con la lista del paso 4 e indica a Producto en qué áreas quedan dudas.

## Interpretar los resultados

Abre los informes en `.audit-openspec-runs\baseline-01\` dentro de la aplicación. Si trabajas en Producto, pide a quien hizo la revisión que te los muestre en el entorno autorizado. Puedes leer un archivo `.md` como texto o abrir su vista previa de Markdown en VS Code.

### Empieza por dos archivos

1. **Abre `summary.md`.** Empieza por **Scope and issues** (alcance e incidencias). Comprueba la versión y si han quedado áreas importantes sin revisar. Pasa a **Priorities** (prioridades) para ver qué riesgos requieren atención inmediata.
2. **Abre `remediation.md`.** Elige el asunto con mayor impacto para tus usuarios. Sigue el enlace de la columna **Report** (informe) para consultar qué se esperaba, qué se observó y cómo se comprobó.

El estado indica **qué sabemos a partir de la evidencia**. La prioridad indica **qué gravedad podría tener el impacto**. P0 es crítico, P1 alto, P2 medio y P3 bajo. Comunica de inmediato cualquier posible P0 mediante el proceso interno de tu equipo, sobre todo si una organización pudiera ver los datos de otra.

### Sigue una deriva desde la especificación hasta el código

Para el caso de la cancelación, abre `coverage.md` y busca el escenario sobre liberar la hora. Sigue el enlace a su lote. Un hallazgo útil permite responder a cuatro preguntas.

1. **¿Qué se acordó?** Localiza el archivo `openspec/specs/<capability>/spec.md`, el requisito y el escenario exacto. Comprueba la excepción de la lista de espera.
2. **¿De dónde viene el comportamiento?** Sigue la referencia al código de **Implementation** (implementación). En **Check locations** puedes localizar las pruebas y contrastar qué ejecutan realmente. En nuestro ejemplo, la cancelación actualiza la ficha de la cita. Al consultar la disponibilidad, el sistema sigue leyendo otro registro que marca la hora como ocupada.
3. **¿Qué demuestra el desajuste?** Compara **Expected** (esperado) con **Observed** (observado). En **Check** (comprobación), busca una prueba que permita repetir el intento de reservar la misma hora con otra persona que cumpla las condiciones, sin lista de espera ni otra reserva.
4. **¿Cómo se daría por resuelto?** Lee **Next action** (siguiente acción). Si el requisito sigue vigente, esa misma prueba deberá pasar después de corregir el fallo. Si falta una referencia o el resultado de una prueba, pide a quien hizo la revisión que lo aporte o explique por qué falta.

En **Observed effect**, compara **Given** (situación inicial), **When** (acción), **Required effect** (resultado exigido) y **Actual effect** (lo que ocurrió). **The assertion would fail if** explica qué error detectaría la prueba. **Captured result** muestra el resultado registrado por el controlador. Para una deriva confirmada, abre **Execution** y **Repeated failure**. El mismo caso debe fallar en la misma línea en ambas ejecuciones. Si el escenario y su requisito comparten esas aserciones fallidas, `remediation.md` reúne ambos identificadores en una sola acción.

La referencia al código orienta a Desarrollo sobre dónde investigar. El resultado reproducido indica a Producto qué compromiso con el cliente está fallando.

### Qué significaría cada resultado en el caso de la cita

Cada fila representa un resultado posible para la misma cancelación. A cada escenario le corresponde un único estado dentro del alcance revisado.

| Estado del informe | Qué se ha encontrado | Quién actúa ahora |
| --- | --- | --- |
| `Verified` | Una prueba que se puede repetir confirma que la segunda persona pudo reservar la hora. | El equipo de calidad (QA) conserva la evidencia y la versión. |
| `Confirmed drift` | Al repetir la comprobación, la hora sigue bloqueada aunque la regla exige liberarla. | Producto confirma la regla aplicable. Desarrollo reproduce el fallo y lo corrige si la regla sigue vigente. |
| `Suspected drift` | El código apunta a que la hora podría seguir bloqueada. | QA diseña una prueba que permita confirmarlo o descartarlo. |
| `Insufficient evidence` | La única prueba se limita a verificar el mensaje de cancelación. | QA comprueba si se puede completar la segunda reserva. |
| `Decision required` | Dos reglas aceptadas se contradicen sobre quién tiene prioridad para reservar. | Producto resuelve el conflicto y documenta la excepción. |

**Cómo leer las cifras.** Imagina que se han revisado diez escenarios. Ocho figuran como `Verified` y dos como `Insufficient evidence`. Se han clasificado los diez. Ocho tienen evidencia de cumplimiento y quedan dos comprobaciones pendientes. Sería prematuro registrar dos defectos.

### Acordad el siguiente paso

Anotad la decisión en la herramienta habitual de seguimiento del equipo. Guardadla aparte de los informes generados, ya que estos se pueden reconstruir. Para la deriva confirmada con la que empezamos, el equipo podría dejar constancia de lo siguiente.

> **Resultado esperado** — Tras una cancelación sin lista de espera, otra persona que cumpla las condiciones puede reservar inmediatamente la misma hora.
>
> **Deriva observada** — La primera cita figura como cancelada, pero la consulta de disponibilidad sigue bloqueando la segunda reserva. Adjuntad el enlace al lote y la prueba que falla.
>
> **Responsable y criterio de cierre** — Desarrollo corregirá la forma de liberar la hora. QA repetirá la misma cancelación, reservará la hora con otra cuenta y comprobará que la nueva reserva queda guardada.

Al corregir el producto, conservad una prueba que detecte el mismo fallo si vuelve a producirse. Si una decisión aprobada modificó la regla, actualizad la especificación mediante un cambio independiente de OpenSpec. Revisad la versión corregida con otro identificador de auditoría y comparad las evidencias antes de cerrar el asunto.

## Archivos que genera la auditoría

Estos archivos se guardan en la aplicación, en `.audit-openspec-runs\<run-id>\`. Sustituye `<run-id>` por el nombre que elegiste, por ejemplo `baseline-01`. Los informes se redactan en inglés. Copilot puede explicártelos en español. Los títulos originales, los identificadores y las rutas se conservan para que puedas localizar la fuente.

| Archivo | Cuándo abrirlo |
| --- | --- |
| `summary.md` | Para empezar por el alcance, los avisos, las cifras y las acciones urgentes. |
| `remediation.md` | Para elegir el siguiente problema que investigar y seguir el enlace al informe. |
| `plan.md` | Para consultar las áreas y los lotes previstos y los cambios que dieron contexto a la revisión. |
| `coverage.md` | Para localizar un escenario concreto, un requisito sin escenarios o un documento que no se pudo leer. |
| `batches\B0001.md` y lotes posteriores | Para examinar el resultado esperado, las evidencias, el resultado observado y la acción propuesta. |
| `batches\final-review.md` | Para consultar contradicciones entre áreas y cuestiones pendientes. |

<details>
<summary>¿Qué archivos permiten reanudar o recuperar una revisión?</summary>

- `plan.json` registra la versión inicial, el alcance y el orden de los lotes. `batches\B0001.json` y los archivos posteriores, incluido `batches\final-review.json`, conservan los resultados aceptados. Haz una copia de seguridad de todos ellos juntos.
- Conserva también `evidence\<id>.json` de cada ejecución. Guarda resultados por caso y referencias a las aserciones. Si se pierde un registro citado, restaura la copia de seguridad antes de reanudar.
- `status.json` resume el progreso. El controlador puede reconstruirlo a partir del plan y de los resultados guardados.
- `run.lock.json` aparece temporalmente mientras el controlador escribe en una ejecución. Evita las escrituras simultáneas.
- La carpeta superior `.audit-openspec-runs\` contiene un `.gitignore` local para que Git omita los informes de forma predeterminada. Aplica las normas de acceso y copia de seguridad de tu organización.

</details>

## Mapa del repositorio

Al [descargar el repositorio de GitHub](https://github.com/aviejobueno/audit-openspec-drift) obtienes **18 archivos**. Ocho se copian a tu aplicación. Los otros diez ayudan a instalar, entender y mantener la skill. Los informes privados se generan después, dentro de la aplicación.

<details>
<summary>Ver el árbol completo de carpetas</summary>

```text
audit-openspec-drift/
├── README.md
├── audit-openspec-drift-guide-en.md
├── audit-openspec-drift-guide-es.md
├── Install-Skill.ps1
├── .gitattributes
├── .gitignore
├── .github/
│   └── skills/
│       └── audit-openspec-drift/
│           ├── SKILL.md
│           ├── references/
│           │   ├── historical.md
│           │   └── multitenant.md
│           └── scripts/
│               ├── audit.mjs
│               ├── behavior.mjs
│               ├── read-trx.ps1
│               ├── plan.mjs
│               └── reports.mjs
├── tests/
│   └── audit.test.mjs
└── openspec/
    ├── config.yaml
    ├── specs/
    │   └── audit-openspec-drift/
    │       └── spec.md
    └── changes/
        └── archive/
            └── .gitkeep
```

</details>

<details>
<summary>En la raíz · Seis archivos para orientarse, instalar la skill y trabajar con Git</summary>

| Archivo | Qué hace y cuándo lo necesitas |
| --- | --- |
| [README.md](README.md) | Presenta la auditoría y te orienta según lo que quieras hacer. GitHub lo muestra en la portada del proyecto. |
| [audit-openspec-drift-guide-en.md](audit-openspec-drift-guide-en.md) | Acompaña al equipo en inglés desde la instalación hasta la primera revisión y la toma de decisiones. |
| [audit-openspec-drift-guide-es.md](audit-openspec-drift-guide-es.md) | Ofrece el mismo recorrido en español. Los comandos y los nombres de los informes coinciden para que ambos grupos puedan trabajar juntos. |
| [Install-Skill.ps1](Install-Skill.ps1) | Comprueba la carpeta de la aplicación y copia los ocho archivos del siguiente apartado. Este programa de PowerShell permite simular la instalación, instalar o actualizar la skill. |
| [.gitattributes](.gitattributes) | Indica a Git cómo tratar los saltos de línea, incluidos los de Windows para el instalador. Así, al cambiar de editor se evitan diferencias aparentes en todas las líneas. |
| [.gitignore](.gitignore) | Indica a Git qué archivos locales debe omitir en este repositorio, como informes y resultados de compilación. El controlador crea otra regla independiente en la aplicación. |

</details>

<details>
<summary>Dentro de .github/skills/audit-openspec-drift/ · Los ocho archivos que se instalan en tu aplicación</summary>

Los archivos `.md` contienen instrucciones que pueden leer tanto las personas como Copilot. Los `.mjs` son programas en JavaScript que ejecuta Node.js. El agente los utiliza por ti.

| Archivo | Qué hace y para qué sirve |
| --- | --- |
| [SKILL.md](.github/skills/audit-openspec-drift/SKILL.md) | Indica a Copilot cuándo utilizar la skill, cómo valorar las evidencias y cuándo revisar un solo cambio o todo el producto. |
| [references/historical.md](.github/skills/audit-openspec-drift/references/historical.md) | Explica a Copilot cómo revisar, guardar y reanudar los lotes para poder continuar una auditoría larga si se interrumpe el chat. |
| [references/multitenant.md](.github/skills/audit-openspec-drift/references/multitenant.md) | Orienta las comprobaciones en aplicaciones que comparten varias organizaciones. Ayuda a revisar si una organización podría ver o modificar los datos de otra. |
| [scripts/audit.mjs](.github/skills/audit-openspec-drift/scripts/audit.mjs) | Inicia y reanuda auditorías, guarda los lotes aceptados y consulta el progreso. Evita que dos procesos escriban a la vez en la misma ejecución. |
| [scripts/behavior.mjs](.github/skills/audit-openspec-drift/scripts/behavior.mjs) | Ejecuta pruebas autorizadas, identifica los casos y las aserciones y contrasta cada veredicto con los resultados guardados. |
| [scripts/read-trx.ps1](.github/skills/audit-openspec-drift/scripts/read-trx.ps1) | PowerShell 7 lee el informe de VSTest para .NET y extrae el resultado de cada caso y la línea del fallo sin copiar el registro completo. |
| [scripts/plan.mjs](.github/skills/audit-openspec-drift/scripts/plan.mjs) | Localiza las especificaciones, avisa si faltan documentos, agrupa los escenarios y registra la versión de partida. Así se evita mezclar resultados de versiones distintas. |
| [scripts/reports.mjs](.github/skills/audit-openspec-drift/scripts/reports.mjs) | Comprueba que cada entrada tenga un resultado coherente y genera los informes de lectura. Esto impide que un lote incompleto se dé por terminado. |

</details>

<details>
<summary>Dentro de tests/ · Una comprobación para quienes mantienen la skill</summary>

[tests/audit.test.mjs](tests/audit.test.mjs) utiliza la especificación de la propia herramienta en carpetas temporales para comprobar el inventario, las aserciones, los fallos repetidos y la recuperación de una auditoría. Con OpenSpec 2.3.0 disponible, se ejecuta desde la raíz de la descarga con `node --test tests/audit.test.mjs`. No se instala en tu aplicación.

</details>

<details>
<summary>Dentro de openspec/ · Tres archivos que describen la propia skill</summary>

Este repositorio utiliza OpenSpec para definir cómo debe comportarse la herramienta de auditoría. El instalador conserva la carpeta `openspec/` de tu aplicación.

| Archivo | Qué hace y para qué sirve |
| --- | --- |
| [config.yaml](openspec/config.yaml) | Selecciona el flujo de trabajo basado en especificaciones, desactiva aquí la opción del agente de Copilot en la nube y registra la revisión de un cambio antes de archivarlo. |
| [specs/audit-openspec-drift/spec.md](openspec/specs/audit-openspec-drift/spec.md) | Describe los requisitos y escenarios de la propia skill. Permite saber qué compromisos deben comprobar quienes modifican la herramienta. |
| [changes/archive/.gitkeep](openspec/changes/archive/.gitkeep) | Es un archivo vacío que permite a Git conservar la carpeta de archivo antes de que exista el primer cambio archivado. No contiene resultados de auditoría. |

</details>

## Resolución de problemas

<details>
<summary>El instalador está bloqueado o Copilot no encuentra la skill</summary>

Sigue la política de PowerShell de tu organización. Si está permitido, copia la [carpeta completa de la skill](.github/skills/audit-openspec-drift/) dentro de `.github\skills\` en la aplicación. Comprueba que existe `.github\skills\audit-openspec-drift\SKILL.md` y que la carpeta no se ha duplicado. Ejecuta **Developer: Reload Window** en VS Code y abre un chat nuevo. Consulta la [guía de skills de agente de VS Code](https://code.visualstudio.com/docs/agent-customization/agent-skills).

</details>

<details>
<summary>El controlador rechaza OpenSpec o solo devuelve una tarea en JSON</summary>

En el terminal del agente, ejecuta `Get-Command openspec -All` y `openspec --version`. El controlador necesita la versión 2.3.0. Si la respuesta describe la próxima tarea, el controlador está esperando a que el agente la investigue. Utiliza [el mensaje de Copilot](#5-inicia-la-auditoría-en-copilot-chat) o [reanuda la auditoría](#reanudar-una-auditoría).

</details>

<details>
<summary>Faltan informes o un archivo guardado está dañado</summary>

Si el plan y los resultados guardados de los lotes están intactos, define `$Controller` como en el paso 6 y ejecuta `node $Controller rebuild --id baseline-01` en PowerShell. Esto vuelve a generar los Markdown y `status.json` a partir de los resultados existentes. Sustituye las ediciones manuales y evita repetir la auditoría.

Si falta `plan.json` o el JSON de algún lote guardado, o alguno está dañado, restaura una copia de confianza o inicia una ejecución nueva. El controlador necesita esos archivos para determinar qué resultados se guardaron.

</details>
