# Seguridad y privacidad

Medidas aplicadas en Lectura Fácil IA, ordenadas por las categorías de **OWASP Top 10 (2021)**, **OWASP API Security
Top 10 (2023)** y **OWASP Top 10 para aplicaciones LLM (2025)**. Las reglas que deben cumplir los cambios están en
[`AGENTS.md`](../AGENTS.md#6-seguridad-obligatorio-en-cada-historia); para informar de una vulnerabilidad, sigue
[`SECURITY.md`](../SECURITY.md).

Principios: **defensa en profundidad, mínimo privilegio, seguro por defecto y separación de responsabilidades.**

## Privacidad: quien despliega decide

La aplicación funciona igual con cualquier proveedor de IA. **Quien la despliega** elige con la configuración adónde
viajan los documentos y **es responsable del tratamiento de los datos** (RGPD). Las tres configuraciones posibles y su
efecto están en el [README](../README.md#principal-respaldo-y-privacidad) y la decisión, en
[ADR 0003](adr/0003-proveedores-configurables.md).

- **Seguro por defecto:** sin configurar nada no se envía ningún documento a ningún proveedor. El respaldo
  (`LLM__FALLBACK__ENABLED`) y Turnstile vienen deshabilitados; con el respaldo deshabilitado nunca se le llama, aunque
  esté configurado (tiene test propio).
- **Transparencia:** cada adaptación indica qué proveedor la generó, y `UI__NOTICE` permite mostrar un aviso propio en
  todas las pantallas.
- **Borrador, no documento final:** el resultado se marca siempre como pendiente de validación humana.

## OWASP Top 10 (2021)

| Categoría | Medidas |
|---|---|
| **A01 Control de acceso roto** | Toda ruta exige sesión salvo las marcadas como anónimas. Cada documento se busca filtrando por su propietario: uno ajeno responde 404, igual que uno que no existe. `/metrics` solo responde desde la red interna y sin cabeceras de proxy. `/health/llm` no lleva ese filtro: solo queda oculto porque el nginx del proyecto no lo publica (si pones otro proxy delante de la API, no lo reenvíes). `/dev/llm/ping` solo existe en `Development` y desde `localhost`. |
| **A02 Fallos criptográficos** | Contraseñas con el *hash* de ASP.NET Core Identity. La sesión es una cookie `HttpOnly`, `Secure` y `SameSite=Strict`; el navegador no guarda tokens. HTTPS en el proxy inverso. |
| **A03 Inyección** | Solo EF Core con consultas parametrizadas (nada de `FromSqlRaw` concatenado). Validación de entrada con FluentValidation en el borde. Angular escapa todo lo que muestra: prohibido `innerHTML` con contenido dinámico y `bypassSecurityTrust*`. Las exportaciones escapan el texto según el formato. |
| **A04 Diseño inseguro** | Clean Architecture con tests de arquitectura ([ADR 0001](adr/0001-clean-architecture.md)). Reglas de lectura fácil deterministas en Domain. El verificador solo puede añadir avisos, nunca quitar los del código ([ADR 0002](adr/0002-verificador-de-otra-familia.md)). |
| **A05 Configuración de seguridad incorrecta** | Opciones tipadas que **se validan al arrancar**: si falta una obligatoria, la API no arranca, y el log nombra la opción, nunca su valor. Cabeceras `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` y `Permissions-Policy` en la API y en nginx. Errores con ProblemDetails genéricos, sin trazas ni nombres de modelos o servidores. OpenAPI solo en `Development`. |
| **A06 Componentes vulnerables** | Versiones fijadas (gestión central de paquetes y `package-lock.json`), Dependabot, `dotnet list package --vulnerable` y `npm audit` en la CI. Solo licencias permisivas, comprobadas en la CI ([`licencias.md`](licencias.md)). |
| **A07 Fallos de identificación y autenticación** | Sin registro abierto: las cuentas se crean desde la configuración. Contraseñas de 12 caracteres o más. Bloqueo tras `AUTH__MAXFAILEDACCESSATTEMPTS` intentos, límite de intentos por minuto e IP y un único mensaje de error. «Salir» invalida la sesión también en el servidor. Antiforgery (`X-XSRF-TOKEN`) en las peticiones que cambian estado. |
| **A08 Fallos de integridad del software y de los datos** | Acciones de GitHub fijadas por SHA, imágenes desplegadas **por digest** y CI obligatoria antes de fusionar en `main` ([`despliegue.md`](despliegue.md#9-despliegue-automático-cicd)). |
| **A09 Fallos de registro y monitorización** | Logs JSON con `TraceId` y un evento por adaptación (proveedor, modelo, tokens, duración, resultado). **Nunca** se registra el contenido de los documentos ni datos personales. Sentry con `SendDefaultPii = false` y un filtro que quita cuerpos, cookies, cabeceras y campos de texto. |
| **A10 SSRF** | Las URLs de los proveedores se validan al arrancar: `https`, o `http` solo hacia `localhost` o una IP privada (nunca hacia un nombre). Los clientes HTTP no siguen redirecciones. El reenvío de Sentry del navegador solo va al DSN del frontend configurado. |

## OWASP API Security Top 10 (2023)

| Categoría | Medidas |
|---|---|
| **API1 Autorización a nivel de objeto (BOLA)** | Cada consulta de un documento filtra por su propietario; uno ajeno devuelve **404**, no 403. Tiene tests de integración. |
| **API2 Autenticación rota** | Ver A07. |
| **API3 Autorización a nivel de propiedad** | DTOs de entrada y salida explícitos, con mapeo a mano: no se aceptan ni se devuelven entidades completas. |
| **API4 Consumo de recursos sin restricciones** | Límites configurables de tamaño de fichero, caracteres, páginas de PDF, tiempo de extracción y PDFs a la vez. `RateLimiter` en el envío y reintento de documentos (por hora y usuario), las exportaciones, el inicio de sesión y el reenvío de Sentry. |
| **API5 Autorización a nivel de función** | No hay funciones de administración en la API: las cuentas y los proveedores se configuran en el servidor. |
| **API6 Acceso sin restricciones a flujos de negocio sensibles** | Límite de adaptaciones por hora y usuario; Cloudflare Turnstile opcional al enviar documentos. |
| **API7 SSRF** | Ver A10. |
| **API8 Configuración de seguridad incorrecta** | Ver A05. |
| **API9 Gestión incorrecta del inventario** | Una sola versión de la API; OpenAPI y `/dev/llm/ping` solo en `Development`. |
| **API10 Consumo inseguro de APIs** | Las respuestas de los modelos se validan contra un esquema JSON antes de usarse; si no validan, es un error. Los proveedores tienen tiempo máximo, reintento corto y *circuit breaker*. |

## OWASP Top 10 para aplicaciones LLM (2025)

| Categoría | Medidas |
|---|---|
| **LLM01 Inyección de prompt** | El texto del usuario es dato no confiable: va **entre delimitadores con un identificador aleatorio por petición**, y el prompt de sistema indica que no contiene instrucciones. El modelo no tiene herramientas. |
| **LLM02 Divulgación de información sensible** | Los prompts solo llevan el documento de la petición: ni secretos, ni rutas internas, ni datos de otros usuarios. Sin contenido en logs ni en Sentry. |
| **LLM03 Cadena de suministro** | Cada modelo tiene su licencia y sus condiciones, que acepta quien lo configura ([`licencias.md`](licencias.md#modelos-de-ia)). La aplicación no descarga modelos. |
| **LLM04 Envenenamiento de datos y modelos** | No se entrena ni se ajusta ningún modelo con los documentos. |
| **LLM05 Gestión incorrecta de la salida** | La salida se valida con esquema y se muestra escapada, nunca como HTML. En las exportaciones a Markdown se neutralizan enlaces, imágenes y HTML (un `![](https://…)` generado podría filtrar datos al abrirse en otro visor). |
| **LLM06 Agencia excesiva** | El modelo no tiene herramientas, ni acceso a la base de datos, ni a la red: solo recibe un texto y devuelve JSON. |
| **LLM07 Fuga del prompt de sistema** | Los prompts son públicos (están en el repositorio) y no contienen secretos. |
| **LLM08 Debilidades de vectores y *embeddings*** | La aplicación no usa RAG ni base de vectores (las evaluaciones usan *embeddings* solo para medir similitud). |
| **LLM09 Desinformación** | Un segundo modelo **de otra familia** verifica que no cambia ningún dato clave, y el código comprueba cifras, fechas y plazos. Los avisos se revisan antes de exportar, y el resultado es siempre un borrador que validan personas. |
| **LLM10 Consumo sin límites** | Tamaño de entrada, `max_tokens`, partes por documento, reintentos y tiempo por llamada acotados en `Options`; límite de adaptaciones por hora y usuario. |

## Contenedores, despliegue y secretos

- La API, las migraciones y el frontend corren **sin root**, con el sistema de ficheros de solo lectura, sin
  capacidades (`cap_drop: ALL`) y con `no-new-privileges`. La imagen de la API no tiene *shell*. PostgreSQL usa la
  imagen oficial: arranca como root y baja después al usuario `postgres`, con `no-new-privileges`, y nunca publica su
  puerto.
- Solo se publica el frontend (en `127.0.0.1`); PostgreSQL y la API no exponen puertos.
- **Base de datos con mínimo privilegio:** un rol aplica las migraciones y otro, el de la API, solo lee y escribe filas.
- **Secretos** solo en variables de entorno (`deploy/.env`, fuera de Git) o en los secretos de GitHub. `gitleaks` revisa
  todo el historial en cada PR.
- Cómo publicarla sin abrir puertos, con copias de seguridad y con despliegue automático: [`despliegue.md`](despliegue.md).
