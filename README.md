# OpenSpec Drift Audit

[English](#english) · [Español](#español)

## English

> Unreleased work: mandatory output-language selection is being prepared without changing the version or existing tags. See [the working language instructions](audit-openspec-drift-guide-en.md#pending-improvement-choose-the-report-language). The tagged v1.3.2 download retains its published behavior.

Audit OpenSpec Drift is a reusable AI coding skill that helps teams find gaps between the behavior agreed in their OpenSpec specifications and the software they have implemented. These discrepancies are called **drift**.

<!-- release-status:start -->
Recommended release: **v1.3.2**.
<!-- release-status:end -->

<!-- obsolete-notices:start -->
[Version history, support status and retained documentation](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md).
<!-- obsolete-notices:end -->

### What it does

- Guides a review of every Git-tracked requirement and scenario in `openspec/specs/`, including areas that have not changed recently.
- Compares the agreed behavior with implementation and existing tests, using approved local executions when suitable checks are available.
- Distinguishes confirmed discrepancies, suspected issues, missing evidence and decisions that need Product input.

The result is a set of clear audit reports for Product, Engineering and QA: what should happen, what was found, why it matters, what evidence supports it and what action comes next. Reviews are saved in batches so an interrupted audit can resume. Product fixes and specification changes follow a separate workflow.

Built for **OpenSpec 2.3.0**, with installation options for **GitHub Copilot, Codex and Claude Code** on **Windows, macOS and Linux**. The guide explains requirements, safeguards and validation limits.

### Learn more

Use the [complete English guide](audit-openspec-drift-guide-en.md) for all setup and operating instructions:

- [Prepare, install or update](audit-openspec-drift-guide-en.md#1-prepare-the-project-and-tools).
- [Start a complete audit with the agent prompt](audit-openspec-drift-guide-en.md#5-start-the-agent-and-request-the-audit).
- [Understand the audit workflow](audit-openspec-drift-guide-en.md#how-a-complete-audit-runs).
- [Read the reports and decide on follow-up actions](audit-openspec-drift-guide-en.md#9-read-and-interpret-the-audit-output).
- [Resume an interrupted audit](audit-openspec-drift-guide-en.md#7-resume-an-interrupted-audit).

---

## Español

> Trabajo sin publicar: se está preparando la selección obligatoria del idioma de salida, sin cambiar la versión ni las etiquetas existentes. Consulta [las instrucciones de idioma en desarrollo](audit-openspec-drift-guide-es.md#mejora-pendiente-elige-el-idioma-de-los-informes). La descarga etiquetada v1.3.2 conserva su comportamiento publicado.

Audit OpenSpec Drift es una Skill reutilizable para agentes de programación con IA que ayuda a detectar diferencias entre el comportamiento acordado en las especificaciones OpenSpec y el software implementado. Estas discrepancias se llaman **derivas** o **drift**.

<!-- release-status-es:start -->
Versión recomendada: **v1.3.2**.
<!-- release-status-es:end -->

<!-- obsolete-notices-es:start -->
[Historial, soporte y documentación por versión](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md).
<!-- obsolete-notices-es:end -->

### Para qué sirve

- Guía la revisión de todos los requisitos y escenarios de `openspec/specs/` versionados en Git, incluidas las áreas que no han cambiado recientemente.
- Compara el comportamiento acordado con la implementación y las pruebas existentes, mediante ejecuciones locales autorizadas cuando hay comprobaciones adecuadas.
- Distingue discrepancias confirmadas, posibles problemas, falta de evidencia y decisiones que necesitan la intervención de Producto.

El resultado son informes de auditoría claros para Producto, Ingeniería y Calidad: qué debería ocurrir, qué se ha encontrado, por qué importa, qué evidencia lo respalda y qué acción corresponde tomar. Las revisiones se guardan por lotes para poder reanudar una auditoría interrumpida. Las correcciones del producto y los cambios de especificaciones siguen un flujo independiente.

Está diseñada para **OpenSpec 2.3.0**, con opciones de instalación para **GitHub Copilot, Codex y Claude Code** en **Windows, macOS y Linux**. La guía explica los requisitos, las medidas de protección y los límites de validación.

### Para saber más

Consulta la [guía completa en español](audit-openspec-drift-guide-es.md) para todas las instrucciones de preparación y uso:

- [Preparar, instalar o actualizar](audit-openspec-drift-guide-es.md#1-prepara-el-proyecto-y-las-herramientas).
- [Iniciar una auditoría completa con el prompt del agente](audit-openspec-drift-guide-es.md#5-inicia-el-agente-y-solicita-la-auditoría).
- [Entender el flujo de la auditoría](audit-openspec-drift-guide-es.md#cómo-se-desarrolla-una-auditoría-completa).
- [Leer los informes y decidir las acciones de seguimiento](audit-openspec-drift-guide-es.md#9-lee-e-interpreta-la-salida-de-la-auditoría).
- [Reanudar una auditoría interrumpida](audit-openspec-drift-guide-es.md#7-reanuda-una-auditoría-interrumpida).
