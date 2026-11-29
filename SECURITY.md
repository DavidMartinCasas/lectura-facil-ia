# Política de seguridad

## Cómo informar de una vulnerabilidad

**No abras una *issue* pública.** Usa los avisos de seguridad privados de GitHub:
[«Report a vulnerability»](https://github.com/DavidMartinCasas/lectura-facil-ia/security/advisories/new)
(pestaña *Security* del repositorio). Solo lo ven la persona mantenedora y quien lo envía.

Incluye, si puedes:

- qué componente afecta (API, frontend, exportación, integración con el LLM, despliegue…) y en qué versión o commit;
- los pasos para reproducirlo, con datos inventados (**nunca** documentos reales ni datos personales);
- el impacto que esperas (acceso a documentos de otra persona, fuga de datos hacia un proveedor no configurado,
  inyección de instrucciones que cambia un dato clave sin aviso…).

Es un proyecto personal sin equipo de guardia: se intenta responder en **7 días** como máximo. Si se confirma, se
prepara la corrección en privado, se publica en `main` y después el aviso, con crédito para quien lo informó si lo
desea. Si el enlace no funcionara, abre una *issue* que diga solo que quieres informar de una vulnerabilidad, **sin
detalles**, y se te dará un canal privado.

## Versiones mantenidas

Es un proyecto autoalojable sin versiones numeradas: cada despliegue usa un commit de `main` (la imagen lleva el SHA en
la cabecera `X-App-Version` de `/health`).

| Versión | Correcciones de seguridad |
|---|---|
| Último commit de `main` | ✅ |
| Commits anteriores | ❌ Actualiza a `main` ([`docs/despliegue.md`](docs/despliegue.md#8-actualizar-y-volver-atrás)) |

## Qué entra y qué no

Entra cualquier fallo del código de este repositorio. **No entran**, porque dependen de quien despliega:

- la configuración de cada instalación (proveedores de IA, proxy inverso, copias de seguridad, contraseñas);
- las vulnerabilidades de los modelos de IA o de los proveedores configurados (infórmalas a su responsable);
- los ataques de denegación de servicio por volumen.

Las medidas aplicadas, por categoría de OWASP, están en [`docs/seguridad.md`](docs/seguridad.md).
