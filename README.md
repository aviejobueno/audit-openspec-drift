# OpenSpec Drift Audit

[English](#english) · [Español](#español)

## English

The code in this checkout is **v1.7.0**. See [fixes and upgrade notes](RELEASE_NOTES.md). The recommendation below tracks published tags; preparing this change does not publish a release.

Audit OpenSpec Drift is a reusable AI coding skill that helps teams find gaps between the behavior agreed in their OpenSpec specifications and the software they have implemented. These discrepancies are called **drift**.

<!-- release-status:start -->
Recommended release: **v1.7.0**.
<!-- release-status:end -->

<!-- obsolete-notices:start -->
[Current version catalogue](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md) · [Release history and obsolete versions](https://github.com/aviejobueno/audit-openspec-drift/blob/main/RELEASE_NOTES.md).
<!-- obsolete-notices:end -->

### What it does

- Guides a review of every Git-tracked requirement and scenario in `openspec/specs/`, including areas that have not changed recently.
- Compares the agreed behavior with implementation and existing tests, using approved local executions when suitable checks are available.
- Surfaces possible test-coverage gaps for executable-looking scenarios without treating a missing title match as confirmed drift.
- Distinguishes confirmed discrepancies, suspected issues, missing evidence and decisions that need Product input.

Historical, selected-Spec and selected-change audits are launched through an installed prompt. The core is hidden from direct skill invocation; client-specific entry points are explained in the guides.

The result is a set of clear audit reports for Product, Engineering and QA: what should happen, what was found, why it matters, what evidence supports it and what action comes next. Reviews are saved in batches so an interrupted audit can resume. Additional tools assess project readiness, map business obligations and public behavior, support saved static-only reviews, compare audits, and record decisions or export local task proposals. Product fixes and specification changes follow a separate workflow.

Requires **stable OpenSpec 2.3.0 or later**, with runtime checks for the CLI functions it needs; incompatible versions stop the audit with a clear error. Supports installation for **GitHub Copilot, Codex and Claude Code** on **Windows, macOS and Linux**. The guide explains requirements, safeguards and validation limits.

<!-- release-policy:start -->
Published release tags and their documentation remain available. See the [version catalogue](VERSIONS.md) for current support and package status, and [release history and upgrade notes](RELEASE_NOTES.md).
<!-- release-policy:end -->

### Learn more

Use the [complete English guide](audit-openspec-drift-guide-en.md) for all setup and operating instructions:

- [Prepare, install or update](audit-openspec-drift-guide-en.md#1-prepare-the-project-and-tools).
- [Invoke the installed prompt and choose the audit scope](audit-openspec-drift-guide-en.md#5-start-the-agent-and-request-the-audit).
- [Understand the audit workflow](audit-openspec-drift-guide-en.md#how-a-complete-audit-runs).
- [Read the reports and decide on follow-up actions](audit-openspec-drift-guide-en.md#9-read-and-interpret-the-audit-output).
- [Resume an interrupted audit](audit-openspec-drift-guide-en.md#7-resume-an-interrupted-audit).

---

## Español

El código de esta copia es **v1.7.0**. Consulta las [correcciones e instrucciones de actualización](RELEASE_NOTES.md). La recomendación siguiente corresponde a las etiquetas publicadas; preparar este cambio no publica una versión.

Audit OpenSpec Drift es una Skill reutilizable para agentes de programación con IA que ayuda a detectar diferencias entre el comportamiento acordado en las especificaciones OpenSpec y el software implementado. Estas discrepancias se llaman **derivas** o **drift**.

<!-- release-status-es:start -->
Versión recomendada: **v1.7.0**.
<!-- release-status-es:end -->

<!-- obsolete-notices-es:start -->
[Catálogo vigente de versiones](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md) · [Historial y versiones obsoletas](https://github.com/aviejobueno/audit-openspec-drift/blob/main/RELEASE_NOTES.md).
<!-- obsolete-notices-es:end -->

### Para qué sirve

- Guía la revisión de todos los requisitos y escenarios de `openspec/specs/` versionados en Git, incluidas las áreas que no han cambiado recientemente.
- Compara el comportamiento acordado con la implementación y las pruebas existentes, mediante ejecuciones locales autorizadas cuando hay comprobaciones adecuadas.
- Señala posibles carencias de pruebas para escenarios que parecen ejecutables, sin tratar la falta de coincidencia de título como una desviación confirmada.
- Distingue discrepancias confirmadas, posibles problemas, falta de evidencia y decisiones que necesitan la intervención de Producto.

Las auditorías históricas, de una Spec o de un cambio se lanzan mediante un prompt instalado. El núcleo queda oculto para su invocación directa como Skill; las guías explican el punto de entrada de cada cliente.

El resultado son informes de auditoría claros para Producto, Ingeniería y Calidad: qué debería ocurrir, qué se ha encontrado, por qué importa, qué evidencia lo respalda y qué acción corresponde tomar. Las revisiones se guardan por lotes para poder reanudar una auditoría interrumpida. Las herramientas adicionales evalúan la preparación, desglosan obligaciones y comportamiento público, permiten revisiones solo estáticas guardadas, comparan auditorías y registran decisiones o exportan propuestas de tareas locales. Las correcciones del producto y los cambios de especificaciones siguen un flujo independiente.

Requiere **OpenSpec estable 2.3.0 o posterior**, con comprobaciones de las funciones del CLI que necesita; las versiones incompatibles detienen la auditoría con un error claro. Ofrece opciones de instalación para **GitHub Copilot, Codex y Claude Code** en **Windows, macOS y Linux**. La guía explica los requisitos, las medidas de protección y los límites de validación.

<!-- release-policy-es:start -->
Las etiquetas publicadas y su documentación siguen disponibles. Consulta el [catálogo de versiones](VERSIONS.md) para conocer el soporte y los paquetes actuales, y el [historial e instrucciones de actualización](RELEASE_NOTES.md).
<!-- release-policy-es:end -->

### Para saber más

Consulta la [guía completa en español](audit-openspec-drift-guide-es.md) para todas las instrucciones de preparación y uso:

- [Preparar, instalar o actualizar](audit-openspec-drift-guide-es.md#1-prepara-el-proyecto-y-las-herramientas).
- [Invocar el prompt instalado y elegir el alcance](audit-openspec-drift-guide-es.md#5-inicia-el-agente-y-solicita-la-auditoría).
- [Entender el flujo de la auditoría](audit-openspec-drift-guide-es.md#cómo-se-desarrolla-una-auditoría-completa).
- [Leer los informes y decidir las acciones de seguimiento](audit-openspec-drift-guide-es.md#9-lee-e-interpreta-la-salida-de-la-auditoría).
- [Reanudar una auditoría interrumpida](audit-openspec-drift-guide-es.md#7-reanuda-una-auditoría-interrumpida).
