# Aislamiento entre tenants

Usa solo las filas aplicables al sistema. Son hipótesis de prueba para contrastar con contratos y decisiones aceptadas. Si falta una obligación, plantea si debe incorporarse. Una carencia en la documentación no elimina un riesgo observado.

## Preparación

Identifica cómo se resuelve el tenant de negocio, quién está autorizado y con qué rol, y cómo se particionan los recursos. No deduzcas que el directorio de identidad, un valor enviado por el navegador y el tenant de negocio son lo mismo. Comprueba excepciones legítimas como soporte, delegación o usuarios con varias membresías.

Usa A y B ficticios con contenido distinguible. Cuando el dominio admita números locales repetidos, utiliza el mismo valor en ambos. Si son globales, usa registros distintos y comprueba pertenencia. Incluye un caso permitido, uno denegado y, si aplica, un cambio de contexto. Comprueba la respuesta y los efectos al terminar. No registres datos reales.

| Capa | Evidencia que interesa |
|---|---|
| Cliente | Un usuario de A y B cambia a B mientras hay una petición de A en curso. Al completar A tarde, la vista, el estado, los contadores y las descargas siguen correspondiendo a B. Con un backend de pruebas controla el orden de respuestas o verifica cancelación. Comprueba cierre de sesión si se conserva estado local. |
| API | Una identidad autorizada para A puede operar en A. En una prueba de integración local se deniega una operación fuera de su ámbito y no cambia B. Verifica el resultado que define el contrato, incluidos cuerpo y efectos. No impongas un código HTTP si no está acordado. Un guard del cliente no prueba autorización del servidor. |
| Datos y caché | Comprueba detalles, listados, búsquedas, totales y escrituras. Repite con caché fría y caliente en ambos órdenes. Si hay persistencia, distingue las pruebas con dobles de las que verifican las políticas del proveedor real en un entorno de prueba. |
| Trabajo en segundo plano | Cuando exista, comprueba que los trabajos de A y B alternados conservan su contexto en un mismo proceso y en reintentos. Comprueba dónde se escribe el resultado y quién puede obtenerlo. |
| Infraestructura | Contrasta el modelo acordado de recursos compartidos o dedicados con la infraestructura declarada, identidades, permisos, particiones y configuración efectiva solo si hay evidencia autorizada. Identifica entorno y revisión. Una plantilla no acredita el despliegue. |

## Criterios de decisión

- Si se observan datos o efectos de otro tenant sin autorización, prioriza la contención a través del proceso interno y la prueba de regresión. Evita exponer el contenido. Un posible indicio requiere investigar aunque no exista una regla escrita.
- Si solo hay un problema de presentación sin acceso indebido demostrado en el backend, especifica el impacto del cliente por separado. Una exposición en la vista también importa.
- Si la identidad es simulada, documenta qué parte se sustituye. Si falta acceso al entorno o al proveedor de datos, acota lo demostrado al entorno de prueba.
- Al proponer una prueba identifica la condición que la haría fallar ante una regresión. En cada repetición conserva el mismo contexto de caché o proceso cuando sea precisamente lo que se quiere comprobar.
