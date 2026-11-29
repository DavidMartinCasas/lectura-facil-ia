# Lectura Fácil IA

[![Licencia: Apache 2.0](https://img.shields.io/badge/licencia-Apache%202.0-blue.svg)](LICENSE)
[![CI](https://github.com/DavidMartinCasas/lectura-facil-ia/actions/workflows/ci.yml/badge.svg)](https://github.com/DavidMartinCasas/lectura-facil-ia/actions/workflows/ci.yml)

Asistente **open source y autoalojable** que ayuda a adaptar textos administrativos a **lectura fácil** (norma
UNE 153101 EX) con modelos de IA locales o en la nube. Detecta lo que dificulta la lectura, genera una adaptación,
revisa las pautas, mide la legibilidad y **comprueba con un segundo modelo que no se pierde ni cambia ningún dato
clave** (plazos, importes, requisitos).

> **La IA prepara el borrador; las personas lo validan.** Cada adaptación se marca como *borrador pendiente de
> validación*: la norma exige que la validen personas del grupo destinatario antes de usarla.

Proyecto Final del Máster en Desarrollo con IA de BigSchool (noviembre de 2026).

![Revisión de un documento publicado: legibilidad INFLESZ, estado de la validación, texto original con los fragmentos que incumplen pautas, adaptación por secciones y panel de pautas](docs/capturas/revision-escritorio.png)

| Inicio | Nuevo documento | Revisión en el móvil |
|---|---|---|
| ![Portada con el ejemplo de texto original y los tres pasos](docs/capturas/inicio.png) | ![Formulario para pegar un texto o subir un PDF](docs/capturas/nuevo-documento.png) | ![Revisión en el móvil: legibilidad, estado de validación y exportación](docs/capturas/revision-movil.png) |

Capturas de la instancia de demostración con textos de ejemplo.

## Contenido

- [Entrega del TFM](#entrega-del-tfm)
- [Funcionalidades](#funcionalidades)
- [Arquitectura](#arquitectura)
- [Stack tecnológico](#stack-tecnológico)
- [Instalación y ejecución](#instalación-y-ejecución)
- [Configuración](#configuración)
- [Proveedores de IA](#proveedores-de-ia)
- [Responsabilidad y privacidad](#responsabilidad-y-privacidad)
- [Usuario de prueba](#usuario-de-prueba)
- [Seguridad](#seguridad)
- [Evaluación de modelos](#evaluación-de-modelos)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Documentación](#documentación)
- [Licencia](#licencia)
- [Créditos](#créditos)

## Entrega del TFM

| | |
|---|---|
| **Instancia de demostración** | <https://lecturafacil.davidmartincasas.com> |
| **Usuario de prueba** | `test@lecturafacilia.com`. La contraseña se entrega en el formulario del TFM; nunca está en el repositorio |
| **Slides** | <https://davidmartincasas.github.io/lectura-facil-ia/>, con el código en [`docs/slides/`](docs/slides/README.md) y una [copia en PDF](docs/slides/presentacion-lectura-facil-ia.pdf) |
| **Vídeo** | <https://youtu.be/O1yD-85Rdq8>, demo de la aplicación en YouTube |

La instancia de demostración es solo **un ejemplo** de despliegue: usa documentos de prueba y no debe recibir datos
personales.

## Funcionalidades

1. **Entrada:** pega un texto o sube un **PDF digital** (el tipo se comprueba por su firma, no por la extensión). Hay
   textos de ejemplo inventados para probarla sin documentos propios.
2. **Detección de problemas** del original con reglas deterministas: frases largas, siglas, porcentajes, voz pasiva,
   plazos confusos… Cada fragmento marcado explica qué pauta incumple y cómo arreglarlo.
3. **Adaptación con un LLM** a lectura fácil, con título, secciones, una frase por línea y glosario. Los documentos
   largos se adaptan por partes. El progreso se ve en tiempo real.
4. **Revisor de pautas:** comprueba con código cada pauta en la adaptación y, si incumple alguna grave, la vuelve a
   pedir una vez.
5. **Legibilidad INFLESZ** del original y de la adaptación, y su diferencia.
6. **Verificación del significado:** un segundo modelo **de otra familia** localiza cada dato clave del original en la
   adaptación, y el código comprueba cifras, fechas, plazos y unidades. Los avisos solo los puede añadir, nunca quitar.
7. **Revisión lado a lado** con edición por secciones. Para exportar hay que marcar como revisados los avisos de datos
   clave.
8. **Exportación** en **DOCX, PDF** (con Atkinson Hyperlegible incrustada), **Markdown o texto**, con el texto
   escapado según el formato.
9. **Validación humana:** enviar a validación, anotar qué secciones no entendió el grupo destinatario en cada ronda y
   publicar la versión validada.
10. **Acceso y abuso:** inicio de sesión con cookie segura, cada persona ve solo sus documentos, límites de peticiones
    y Cloudflare Turnstile opcional.
11. **Proveedores configurables:** servidor propio, nube o ambos, con **respaldo opcional** (deshabilitado por
    defecto). La interfaz indica qué proveedor procesó cada documento.
12. **Observabilidad sin datos personales:** logs JSON, Sentry opcional y métricas Prometheus
    ([`docs/observabilidad.md`](docs/observabilidad.md)).

## Arquitectura

Clean Architecture con puertos y adaptadores ([ADR 0001](docs/adr/0001-clean-architecture.md)): las reglas de lectura
fácil son código determinista en Domain, y los modelos de IA, la base de datos, la lectura de PDF y la exportación son
adaptadores intercambiables.

```mermaid
flowchart LR
    user["👤 Persona técnica<br/>de adaptación"] -- "HTTPS" --> web

    subgraph despliegue["Tu servidor · Docker Compose"]
        web["web<br/>nginx + Angular"] -- "/api" --> api["api<br/>.NET 10 · Minimal APIs<br/>+ cola de adaptación"]
        api --> db[("PostgreSQL")]
    end

    api -- "ILlmProvider<br/>(principal)" --> llm["Servidor de modelos propio<br/>Ollama, llama-swap, vLLM…"]
    api -. "respaldo opcional<br/>(deshabilitado por defecto)" .-> cloud["Proveedor en la nube<br/>Azure AI Foundry u otro"]
```

```mermaid
flowchart LR
    Api["Api<br/>endpoints, autenticación, DI"] --> App["Application<br/>casos de uso y puertos"]
    Infra["Infrastructure<br/>EF Core, LLM, PDF, exportación"] --> App
    App --> Dom["Domain<br/>documentos, pautas, legibilidad, verificación"]
```

Cada adaptación sigue este camino: detección → adaptación (LLM) → revisor de pautas (y un reintento si hace falta) →
INFLESZ → verificación del significado (segundo LLM + código) → borrador para revisar. El diseño completo está en el
[documento de diseño](docs/TFM-Lectura-Facil.md).

## Stack tecnológico

| Capa | Tecnología |
|---|---|
| Backend | .NET 10 (LTS), ASP.NET Core Minimal APIs, C# con `nullable` |
| Frontend | Angular 22 (componentes *standalone*, *signals*, TypeScript `strict`) y Angular Material |
| Base de datos | PostgreSQL 18 con EF Core (Npgsql) |
| IA | Puerto propio `ILlmProvider` con `Microsoft.Extensions.AI`: proveedores `OpenAICompatible` y `AzureFoundry` |
| Resiliencia | `Microsoft.Extensions.Http.Resilience` (Polly v8): reintento, *circuit breaker* y respaldo opcional |
| PDF y exportación | PdfPig (lectura), Open XML SDK (DOCX), PDFsharp + MigraDoc (PDF) |
| Validación y seguridad | FluentValidation, ASP.NET Core Identity, `RateLimiter`, Cloudflare Turnstile (opcional) |
| Observabilidad | Serilog (JSON), Sentry (opcional), métricas Prometheus |
| Tests | xUnit v3, Shouldly, Testcontainers, NetArchTest, Vitest, Playwright |
| Contenedores y CI/CD | Docker Compose, GitHub Actions, imágenes en GHCR desplegadas por digest |

## Instalación y ejecución

### Instalación rápida con Docker y Ollama

Solo necesitas **Docker con Docker Compose** y un servidor de modelos compatible con la API de OpenAI. Aquí, **Ollama**
en tu propia máquina: no hace falta ninguna cuenta en la nube.

1. **Prepara Ollama** con dos modelos de **familias distintas**: uno adapta y otro verifica
   ([ADR 0002](docs/adr/0002-verificador-de-otra-familia.md)). Por ejemplo:

   ```bash
   ollama pull gemma3:12b          # adaptador
   ollama pull mistral-nemo:12b    # verificador
   ```

   La API corre dentro de Docker, donde `localhost` es su propio contenedor, y solo acepta `http` hacia `localhost` o
   una IP privada (nunca hacia un nombre). Por eso Ollama debe escuchar en la **IP privada** de tu máquina, no solo en
   `127.0.0.1`: arráncalo con `OLLAMA_HOST=192.168.1.50:11434` (tu IP) y apunta ahí la API.

   > ⚠️ **Ollama no tiene autenticación:** quien llegue a ese puerto puede usar tus modelos y descargar o borrar otros.
   > No uses `OLLAMA_HOST=0.0.0.0` en una máquina con IP pública (un servidor o VPS): escucharía también en internet
   > aunque no "abras" nada. Limita el puerto con el cortafuegos a lo imprescindible (por ejemplo, solo a las redes de
   > Docker: `sudo ufw allow from 172.16.0.0/12 to any port 11434`). Para un servidor público, usa un servidor de
   > modelos con clave detrás de `https` ([`docs/despliegue.md`](docs/despliegue.md)).

2. **Clona y configura:**

   ```bash
   git clone https://github.com/DavidMartinCasas/lectura-facil-ia.git
   cd lectura-facil-ia
   cp deploy/.env.example deploy/.env
   ```

   En `deploy/.env`, cambia las tres contraseñas `POSTGRES_*` y define el proveedor y un usuario de prueba:

   ```bash
   LLM__PRIMARY__TYPE=OpenAICompatible
   LLM__PRIMARY__DISPLAYNAME="Servidor propio"
   LLM__PRIMARY__ENDPOINT=http://192.168.1.50:11434/v1   # la IP privada de tu máquina
   LLM__PRIMARY__APIKEY=ollama                           # Ollama no la comprueba, pero es obligatoria
   LLM__PRIMARY__ADAPTERMODEL=gemma3:12b
   LLM__PRIMARY__VERIFIERMODEL=mistral-nemo:12b
   SEED__TESTUSER__EMAIL=prueba@example.com
   SEED__TESTUSER__PASSWORD=<12 caracteres o más, con mayúscula, minúscula, cifra y símbolo>
   ```

3. **Arranca:**

   ```bash
   docker compose -f deploy/docker-compose.yml up -d --build
   curl http://localhost:8080/health   # {"status":"Healthy"}
   ```

4. Abre <http://localhost:8080>, entra con el usuario de prueba y prueba con un texto de **Ejemplos**.

Solo se publica el frontend, y solo en `127.0.0.1` (cambia el puerto con `WEB_PORT`). nginx reenvía `/api` y `/health`
a la API, y PostgreSQL no expone su puerto. Las migraciones las aplica el servicio `migrate` con un rol propietario; la
API usa otro rol que solo lee y escribe filas. La API **no arranca** si falta una opción obligatoria: `docker compose
logs api` dice cuál.

Para publicarla en un servidor (sin puertos abiertos, detrás de un proxy inverso con HTTPS, con copias de seguridad y
despliegue automático), sigue [`docs/despliegue.md`](docs/despliegue.md).

### Para desarrollar

Necesitas el SDK de .NET 10 (la versión está en `global.json`), Node 26 (`.nvmrc`) y Docker para los tests de
integración. Los tests **nunca** llaman a un modelo real: usan `FakeLlmProvider` con respuestas grabadas.

```bash
# Backend
dotnet build -warnaserror
dotnet test            # incluye Testcontainers (PostgreSQL) y la cobertura mínima del 80 % en Domain y Application

# Frontend
cd src/LecturaFacil.Web
npm ci
npm start              # http://localhost:4200; reenvía /api a la API en http://localhost:5125 (proxy.conf.json)
npm run lint && npm test -- --watch=false && npm run build
npm run e2e            # Playwright, con la API simulada
```

Para ejecutar la API fuera de Docker, define las opciones obligatorias de la [configuración](#configuración) como
variables de entorno o con `dotnet user-secrets` (solo en `Development`); nunca las escribas en un `appsettings` del
repositorio. El documento OpenAPI solo se publica en `Development`, en `/openapi/v1.json`.

```bash
cd src/LecturaFacil.Api
dotnet user-secrets set "Database:ConnectionString" "Host=localhost;Database=lecturafacil;Username=lecturafacil"
dotnet user-secrets set "Database:Password" "<tu contraseña>"
dotnet user-secrets set "Llm:Primary:ApiKey" "<tu clave>"
```

Cómo contribuir: [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Configuración

Toda la configuración llega por variables de entorno (en Docker, desde `deploy/.env`; la plantilla comentada es
[`deploy/.env.example`](deploy/.env.example)). Cada opción tiene su clase `Options` tipada y **se valida al arrancar**:
si falta una obligatoria o un valor no es válido, la API **no arranca** y el log indica qué opción falla, **nunca su
valor**.

El doble guion bajo separa niveles y no importan las mayúsculas: `LLM__PRIMARY__APIKEY` es la opción
`Llm:Primary:ApiKey`. 🔒 = secreto: nunca se registra ni se muestra.

| Variable | Obligatoria | Por defecto | Descripción |
|---|---|---|---|
| `DATABASE__CONNECTIONSTRING` 🔒 | Sí | — | Cadena de conexión de PostgreSQL; debe indicar `Host`. En Docker la pone `docker-compose.yml`. El cifrado GSSAPI (Kerberos) queda desactivado salvo que la cadena fije `GSS Encryption Mode`. |
| `DATABASE__NAME`, `DATABASE__USERNAME` | No | — | Base de datos y usuario, aparte de la cadena (se escapan solos). |
| `DATABASE__PASSWORD` 🔒 | No | — | Contraseña, aparte de la cadena. |
| `DATABASE__APPLYMIGRATIONSONSTARTUP` | No | `false` | Aplica las migraciones al arrancar. |
| `LLM__PRIMARY__TYPE` | Sí | — | `OpenAICompatible` (Ollama, LM Studio, vLLM, llama-swap…) o `AzureFoundry`. |
| `LLM__PRIMARY__DISPLAYNAME` | Sí | — | Nombre visible del proveedor (máx. 60 caracteres). |
| `LLM__PRIMARY__ENDPOINT` | Sí | — | URL absoluta `https`, sin credenciales. Se admite `http` solo hacia `localhost` o una IP privada (también `100.64.0.0/10`, la de algunas VPN), nunca hacia un nombre (el DNS podría resolverlo a una IP pública). |
| `LLM__PRIMARY__APIKEY` 🔒 | Sí | — | Clave del proveedor. |
| `LLM__PRIMARY__ADAPTERMODEL` | Sí | — | Modelo o despliegue que adapta el texto. |
| `LLM__PRIMARY__VERIFIERMODEL` | Sí | — | Modelo o despliegue que verifica el significado (de otra familia que el adaptador). |
| `LLM__PRIMARY__TEMPERATURE` | No | `0` | Temperatura de las respuestas (0 – 2). Súbela solo si tu modelo no admite 0. |
| `LLM__PRIMARY__DISABLETHINKING` | No | `false` | Pide al modelo que no razone antes de responder (`chat_template_kwargs.enable_thinking=false`). Solo con `OpenAICompatible`; actívalo con modelos híbridos como Qwen3 o Gemma 4 en llama.cpp, llama-swap o vLLM ([detalle](#modelos-que-razonan-antes-de-responder-disablethinking-y-reasoningeffort)). |
| `LLM__PRIMARY__REASONINGEFFORT` | No | vacío | Envía `reasoning_effort` con ese nivel (`none`, `minimal`, `low`, `medium` o `high`). Solo con `OpenAICompatible`; úsalo con `none` en servicios que rechazan `DISABLETHINKING` ([detalle](#modelos-que-razonan-antes-de-responder-disablethinking-y-reasoningeffort)). |
| `LLM__FALLBACK__ENABLED` | No | `false` | Habilita el proveedor de respaldo. Si es `false`, ningún documento sale del principal. |
| `LLM__FALLBACK__*` | Solo si está habilitado | — | Las mismas opciones que `LLM__PRIMARY__*` (la clave 🔒). |
| `LLM__RESILIENCE__*` | No | ver `.env.example` | Reintento, *circuit breaker* y comprobación periódica de los proveedores. |
| `LIMITS__MAXFILESIZEBYTES` | No | `5242880` (5 MB) | Tamaño máximo de fichero (1 KB – 50 MB). |
| `LIMITS__MAXCHARACTERS` | No | `150000` | Caracteres máximos del texto (100 – 200 000). Un texto largo se adapta y se verifica por partes. |
| `LIMITS__MINCHARACTERS` | No | `50` | Caracteres mínimos del texto (1 – 100). |
| `LIMITS__MAXPDFPAGES` | No | `100` | Páginas máximas de un PDF (1 – 2000). |
| `LIMITS__PDFEXTRACTIONTIMEOUTSECONDS` | No | `15` | Tiempo máximo para extraer el texto de un PDF, en segundos (1 – 120). |
| `LIMITS__MAXCONCURRENTPDFEXTRACTIONS` | No | `2` | PDFs que se leen a la vez como máximo (1 – 64). |
| `LIMITS__MAXWORDSPERSENTENCE` | No | `15` | Palabras por frase a partir de las que se avisa (5 – 50). |
| `LIMITS__MAXOUTPUTTOKENS` | No | `4096` | Tokens máximos por respuesta del modelo (256 – 32 768). |
| `LIMITS__LLMTIMEOUTSECONDS` | No | `120` | Tiempo máximo por llamada al modelo, en segundos (5 – 600). |
| `LIMITS__MAXADAPTATIONCHUNKSPERDOCUMENT` | No | `30` | Partes como máximo de un documento (1 – 100); uno más largo se rechaza. Llamadas al modelo por documento, como mucho: partes × (1 + reintentos) + partes. |
| `LIMITS__MAXADAPTATIONRETRIES` | No | `1` | Veces que se vuelve a adaptar una parte que incumple pautas graves (0 – 3). |
| `LIMITS__ADAPTATIONSPERHOUR` | No | `10` | Documentos que puede enviar a adaptar cada usuario por hora (1 – 1000). Al superarlo, 429 con `Retry-After`. |
| `LIMITS__DOCUMENTEVENTSHEARTBEATSECONDS` | No | `30` | Segundos sin cambios tras los que el progreso (SSE) envía un `ping`, para que los proxies no corten la conexión (1 – 300). |
| `LIMITS__EXPORTSPERMINUTE` | No | `30` | Exportaciones por minuto y usuario (1 – 1000). |
| `EXPORT__FONTSIZEPOINTS` | No | `14` | Letra del texto de los DOCX y PDF exportados, en puntos (14 – 28). |
| `EXPORT__LINESPACING` | No | `1.5` | Interlineado de los DOCX y PDF exportados (1,5 – 3). |
| `EXPORT__DOCXFONTFAMILY` | No | `Arial` | Fuente sin serifa del DOCX. El PDF lleva siempre Atkinson Hyperlegible incrustada. |
| `UI__NOTICE` | No | vacío | Aviso que se muestra como banner en todas las pantallas (máx. 500 caracteres). |
| `TURNSTILE__ENABLED` | No | `false` | Exige el desafío anti-bots de Cloudflare Turnstile al enviar documentos. Si es `false`, nada sale hacia Cloudflare. |
| `TURNSTILE__SITEKEY` | Si está habilitado | vacío | Clave del sitio de Turnstile (pública: la recibe el navegador). |
| `TURNSTILE__SECRETKEY` 🔒 | Si está habilitado | vacío | Clave secreta de Turnstile. Solo en el servidor. |
| `TURNSTILE__TIMEOUTSECONDS` | No | `5` | Tiempo máximo para validar el token, en segundos (1 – 30). Si se agota, se rechaza el envío. |
| `SEED__TESTUSER__EMAIL` | No | vacío | Correo del [usuario de prueba](#usuario-de-prueba). Se crea al arrancar si no existe. |
| `SEED__TESTUSER__PASSWORD` 🔒 | Si hay correo | vacío | Su contraseña: 12 caracteres o más, con mayúscula, minúscula, cifra y símbolo. |
| `AUTH__MAXFAILEDACCESSATTEMPTS` | No | `5` | Intentos fallidos seguidos antes de bloquear la cuenta (3 – 20). |
| `AUTH__LOCKOUTMINUTES` | No | `15` | Minutos que dura el bloqueo (1 – 1440). |
| `AUTH__SESSIONHOURS` | No | `8` | Horas sin actividad tras las que caduca la sesión (1 – 24). |
| `AUTH__LOGINATTEMPTSPERMINUTE` | No | `10` | Intentos de inicio de sesión por minuto y dirección IP (1 – 1000). |
| `SERILOG__MINIMUMLEVEL__DEFAULT` | No | `Information` | Nivel de los logs de la API. |
| `OBSERVABILITY__SENTRYDSN` 🔒 | No | vacío | DSN de Sentry del backend. Vacío: Sentry deshabilitado. |
| `OBSERVABILITY__FRONTENDSENTRYDSN` | No | vacío | DSN de Sentry del frontend (público). Vacío: deshabilitado. |
| `OBSERVABILITY__ENVIRONMENT` | No | `production` | Entorno que se ve en Sentry. |
| `OBSERVABILITY__RELEASE` | No | versión compilada | Versión desplegada (por ejemplo, el `git sha`): en Sentry y en la cabecera `X-App-Version` de `/health`. |
| `OBSERVABILITY__FRONTENDREPORTSPERMINUTE` | No | `10` | Informes de errores del navegador reenviados a Sentry por minuto y por cliente (1 – 1000). |
| `OBSERVABILITY__MAXFRONTENDREPORTBYTES` | No | `200000` | Tamaño máximo de cada informe del navegador, en bytes (1024 – 1 048 576). |

## Proveedores de IA

La aplicación habla con los modelos a través de un único puerto (`ILlmProvider`); cambiar de proveedor es cambiar la
configuración, no el código. Hay dos tipos, y cualquiera puede ser principal o respaldo:

- **`OpenAICompatible`**: cualquier servidor con la API de chat de OpenAI. `ENDPOINT` es la URL base de la API (la que
  acaba en `/v1`) y la clave se envía en la cabecera `Authorization`.
- **`AzureFoundry`**: Azure AI Foundry con su API v1 compatible con OpenAI. `ENDPOINT` es la URL del recurso (la
  aplicación añade `/openai/v1`) y los "modelos" son los **nombres de los despliegues**.

Cada llamada pide la respuesta en JSON con esquema, sin herramientas, con `LIMITS__MAXOUTPUTTOKENS` y
`LIMITS__LLMTIMEOUTSECONDS` como tope y sin redirecciones. La respuesta se valida contra el esquema antes de usarse.

**Ollama**: el ejemplo de la [instalación rápida](#instalación-rápida-con-docker-y-ollama).

**llama-swap** (o vLLM, LM Studio…) con clave, detrás de https:

```bash
LLM__PRIMARY__TYPE=OpenAICompatible
LLM__PRIMARY__DISPLAYNAME="Servidor propio"
LLM__PRIMARY__ENDPOINT=https://llm.example.com/v1
LLM__PRIMARY__APIKEY=<tu clave>
LLM__PRIMARY__ADAPTERMODEL=<modelo tal y como aparece en la configuración de llama-swap>
LLM__PRIMARY__VERIFIERMODEL=<otro modelo, de otra familia>
LLM__PRIMARY__DISABLETHINKING=true   # si los modelos razonan (Qwen3, Gemma 4…)
```

### Modelos que razonan antes de responder (`DISABLETHINKING` y `REASONINGEFFORT`)

Los modelos híbridos (Qwen3, Gemma 4…) pueden «pensar» antes de dar la respuesta. Ese razonamiento gasta tokens de
salida: la respuesta JSON llega cortada, no cumple el esquema y la adaptación falla. Además, cada documento tarda más.

- **Síntoma:** el log dice `LLM output does not match its schema` y los tokens de salida coinciden con el máximo pedido
  (`LIMITS__MAXOUTPUTTOKENS`, o 64 en `/dev/llm/ping`).
- **Solución en un servidor propio:** `LLM__PRIMARY__DISABLETHINKING=true` (y `LLM__FALLBACK__DISABLETHINKING` si el
  respaldo también razona). Cada petición lleva entonces `"chat_template_kwargs": {"enable_thinking": false}`, que
  entienden llama.cpp, llama-swap y vLLM con las plantillas de esos modelos.
- **Solución en un servicio en la nube:** algunos servicios compatibles con OpenAI rechazan `chat_template_kwargs` con
  un error 400 (en el log, `status: 400` y el proveedor «no disponible»). Usa entonces
  `LLM__FALLBACK__REASONINGEFFORT=none` (o `LLM__PRIMARY__REASONINGEFFORT`): cada petición lleva
  `"reasoning_effort": "none"`, el parámetro de la API de OpenAI. Comprueba antes con una petición de prueba qué
  niveles admite el servicio.
- Las dos opciones son independientes y solo valen con `OpenAICompatible`. Si el servidor ignora ambas, elige un
  modelo sin razonamiento (como los de la [instalación rápida](#instalación-rápida-con-docker-y-ollama)) o la variante
  «instruct» del modelo.
- Déjalas sin configurar (por defecto) con modelos que no razonan: no cambian nada.

**Azure AI Foundry** (aquí como respaldo; crea antes un despliegue por rol):

```bash
LLM__FALLBACK__ENABLED=true
LLM__FALLBACK__TYPE=AzureFoundry
LLM__FALLBACK__DISPLAYNAME=Nube
LLM__FALLBACK__ENDPOINT=https://<tu-recurso>.services.ai.azure.com/   # o https://<tu-recurso>.openai.azure.com/
LLM__FALLBACK__APIKEY=<clave del recurso>
LLM__FALLBACK__ADAPTERMODEL=<nombre del despliegue adaptador>
LLM__FALLBACK__VERIFIERMODEL=<nombre del despliegue verificador>
```

Para comprobar la configuración, arranca la API en `Development` y llama a `GET /dev/llm/ping`: hace una llamada mínima
(sin ningún documento) a cada proveedor configurado y a cada rol, y devuelve proveedor, modelo, tokens, duración o el
código de error. Esa ruta **no existe** en ningún otro entorno.

```bash
curl -s http://localhost:5125/dev/llm/ping   # dotnet run, perfil http
```

### Principal, respaldo y privacidad

La aplicación funciona siempre igual: **quien la despliega decide** con la configuración qué proveedores se usan, y con
ello el equilibrio entre privacidad y disponibilidad. **Por defecto el respaldo está deshabilitado.**

| Configuración | Variables | Qué pasa con los documentos |
|---|---|---|
| **Solo local** (por defecto) | `LLM__PRIMARY__*` hacia tu servidor; `LLM__FALLBACK__ENABLED=false` | **Ningún documento sale de tu infraestructura.** Si el principal cae, no se llama a ningún otro proveedor: la adaptación falla con "no disponible" y se puede reintentar cuando vuelva. |
| **Local + respaldo en la nube** | `LLM__PRIMARY__*` hacia tu servidor; `LLM__FALLBACK__ENABLED=true` y `LLM__FALLBACK__*` hacia la nube | Normalmente todo se procesa en tu servidor. Si el principal no responde, los documentos **salen hacia el proveedor de respaldo** mientras dure la caída. Revisa dónde procesa los datos (por ejemplo, Azure con Data Zone EU). |
| **Solo nube** | `LLM__PRIMARY__*` hacia el proveedor en la nube; sin respaldo | **Todos los documentos se procesan en ese proveedor**, con sus condiciones. |

Cómo se decide en cada llamada:

- El cliente del **principal** tiene un reintento corto ante errores transitorios y un **circuit breaker**: si falla
  varias veces seguidas, deja de llamarlo durante `LLM__RESILIENCE__BREAKDURATIONSECONDS` y luego deja pasar una
  petición de prueba. Los umbrales están en `deploy/.env.example` (`LLM__RESILIENCE__*`).
- Cada `LLM__RESILIENCE__HEALTHCHECKINTERVALSECONDS` segundos se comprueba con una petición mínima, **sin ningún
  documento**, si el principal (y el respaldo, si está habilitado) responde. Si el respaldo está en un proveedor de pago,
  cada comprobación consume unos pocos tokens; puedes alargar el intervalo o desactivarla con
  `LLM__RESILIENCE__HEALTHCHECKENABLED=false`.
- Con el respaldo habilitado, si el principal falla o la última comprobación dice que no responde, la llamada va al
  respaldo; en cuanto el principal vuelve a responder, las llamadas vuelven a él. La interfaz indica qué proveedor
  generó cada adaptación con su `DISPLAYNAME`.
- Con el respaldo **deshabilitado**, nunca se le llama, aunque esté configurado (tiene test propio).

`GET /api/status/llm` devuelve solo si cada proveedor está disponible, sin URLs, IPs ni modelos
(`{"primary":{"available":true},"fallback":null}` si el respaldo no está habilitado). La decisión está en
[ADR 0003](docs/adr/0003-proveedores-configurables.md).

## Responsabilidad y privacidad

Lectura Fácil IA es una herramienta que **cada organización instala y opera por su cuenta**:

- **Quien la despliega es responsable del tratamiento de los datos** que procesa, según el RGPD y la normativa que le
  aplique: decide qué documentos se suben, qué proveedores de IA los reciben (con la configuración de arriba), dónde se
  guardan y cuánto tiempo, y quién accede. Si usa un proveedor en la nube, este actúa como encargado del tratamiento y
  hay que revisar sus condiciones y dónde procesa los datos.
- **La aplicación genera borradores que deben validar personas.** Un modelo de IA puede equivocarse aunque los avisos
  no lo detecten. Cada adaptación se marca como pendiente de validación, y la norma pide que la validen personas del
  grupo destinatario antes de publicarla.
- **Cada modelo de IA tiene su propia licencia y condiciones de uso**, que acepta quien lo configura
  ([`docs/licencias.md`](docs/licencias.md#modelos-de-ia)).
- **Sin garantías:** el software se entrega "tal cual" (sección 7 de la [licencia](LICENSE)).

Lo que hace la aplicación para ayudar: no envía nada a un proveedor que no se haya configurado, el respaldo viene
deshabilitado, no registra el contenido de los documentos, cada persona ve solo sus documentos y la interfaz muestra
qué proveedor procesó cada uno. `UI__NOTICE` permite mostrar un aviso propio (por ejemplo, «No subas datos
personales»).

## Usuario de prueba

No hay registro de usuarios: las cuentas se crean desde la configuración. Para el usuario de prueba, define en
`deploy/.env` `SEED__TESTUSER__EMAIL` y `SEED__TESTUSER__PASSWORD`. Al arrancar, la API lo crea si no existe; si ya
existe, no lo toca. El de la instancia de demostración está en [Entrega del TFM](#entrega-del-tfm).

- Cada persona ve solo sus documentos. Un documento de otra persona responde igual que uno que no existe (404).
- Tras 5 intentos fallidos seguidos la cuenta queda bloqueada 15 minutos. El mensaje de error es siempre el mismo:
  «Correo o contraseña incorrectos».
- La sesión es una cookie `HttpOnly`, `Secure` y `SameSite=Strict` del propio backend; el navegador no guarda ningún
  token. Caduca tras 8 horas sin uso y «Salir» la invalida también en el servidor (cierra la sesión en todos los
  dispositivos de esa persona).
- Las peticiones que cambian algo llevan la cabecera `X-XSRF-TOKEN` con el valor de la cookie `XSRF-TOKEN` (Angular lo
  hace solo).
- La cookie de sesión es `Secure`: abre la aplicación por HTTPS o en `http://localhost` (los navegadores lo tratan como
  seguro).

## Seguridad

Diseñada con **OWASP Top 10**, **OWASP API Security Top 10 (2023)** y **OWASP Top 10 para LLM**, con defensa en
profundidad, mínimo privilegio y valores por defecto seguros. Lo principal:

- El texto del usuario va **entre delimitadores** y se trata como dato; el modelo **no tiene herramientas**; su
  respuesta se valida con un **esquema JSON** y se muestra siempre escapada (nunca como HTML).
- **Autorización por documento** (uno ajeno responde 404), límites de peticiones y de tamaño, y Turnstile opcional.
- Configuración validada al arrancar, secretos solo en variables de entorno y **gitleaks** en la CI.
- API y frontend en contenedores sin root y de solo lectura, base de datos con mínimo privilegio e imágenes desplegadas por digest.

Detalle por categoría en [`docs/seguridad.md`](docs/seguridad.md). Para informar de una vulnerabilidad, sigue
[`SECURITY.md`](SECURITY.md): **nunca** en una *issue* pública.

## Evaluación de modelos

[`evals/`](evals/README.md) es una herramienta de consola que mide qué modelo adapta mejor y si el verificador
detecta los cambios peligrosos, con los mismos casos de uso que la aplicación (sin base de datos):

```bash
# Simulación sin modelos ni claves (la que ejecuta la CI en cada PR)
dotnet run --project evals/LecturaFacil.Evals -- --dry-run

# Modelos reales: perfiles de evals/modelos.json; las URLs y claves llegan por variables de entorno (EVALS_*)
dotnet run --project evals/LecturaFacil.Evals -- --models gemma,qwen,azure-mini
```

Mide pautas cumplidas, Δ INFLESZ, datos clave conservados, similitud con una adaptación profesional, tokens, tiempo y
coste. Con perfiles de pago, muestra antes una cota del gasto y pide confirmación. El informe queda en
`evals/resultados/<fecha>/informe.md`. Perfiles, dataset y métricas: [`evals/README.md`](evals/README.md).

| Modelo adaptador | Pautas | Δ INFLESZ | Datos conservados | Similitud | tok/s |
|---|---|---|---|---|---|
| _Pendiente: resultados de la evaluación con modelos reales._ | | | | | |

> Criterio eliminatorio: un modelo que **cambie o pierda un dato clave sin aviso** queda descartado aunque puntúe bien
> en lo demás.

## Estructura del proyecto

```text
lectura-facil-ia/
├── src/
│   ├── LecturaFacil.Domain/          # Entidades, pautas, legibilidad, verificación de cifras. Sin dependencias
│   ├── LecturaFacil.Application/     # Casos de uso y puertos (ILlmProvider, IDocumentRepository…)
│   ├── LecturaFacil.Infrastructure/  # Adaptadores: EF Core, LLM y prompts, PDF, exportación, Turnstile
│   ├── LecturaFacil.Api/             # Endpoints (Minimal APIs), autenticación, límites, composición (DI)
│   └── LecturaFacil.Web/             # Angular + Angular Material, nginx
├── tests/                            # Un proyecto de tests por capa, arquitectura, evaluaciones y despliegue
├── evals/                            # Evaluación de modelos y datasets
├── deploy/                           # docker-compose, .env.example, scripts de despliegue y copias
├── docs/                             # Diseño, ADRs, seguridad, licencias, despliegue y backlog
├── .github/                          # CI/CD (GitHub Actions), Dependabot y scripts de comprobación
├── AGENTS.md                         # Reglas para personas y agentes de programación
├── LICENSE                           # Apache License 2.0
└── NOTICE
```

## Documentación

| Documento | Qué contiene |
|---|---|
| [Documento de diseño](docs/TFM-Lectura-Facil.md) | Problema, requisitos, arquitectura, pipeline, modelos, evaluación y plan del TFM |
| [Despliegue](docs/despliegue.md) | Opción mínima con Docker y despliegue de referencia en un servidor público, CI/CD, copias y vuelta atrás |
| [Seguridad](docs/seguridad.md) | Medidas por categoría de OWASP |
| [Licencias](docs/licencias.md) | Licencias de las dependencias, la fuente, los textos de ejemplo y los modelos |
| [Observabilidad](docs/observabilidad.md) | Logs, Sentry, métricas y salud |
| [Pautas de lectura fácil](docs/pautas.md) | Qué pautas se detectan y se revisan |
| [ADR 0001](docs/adr/0001-clean-architecture.md) · [ADR 0002](docs/adr/0002-verificador-de-otra-familia.md) · [ADR 0003](docs/adr/0003-proveedores-configurables.md) | Clean Architecture · verificador de otra familia · proveedores configurables |
| [Evaluación](evals/README.md) | Cómo evaluar modelos y preparar el dataset |
| [Ejemplos de exportación](docs/ejemplos/US-14/README.md) | Un texto exportado en DOCX, PDF, Markdown y texto |
| [Backlog](docs/backlog/README.md) | Historias de usuario y plan del sprint |
| [Presentación del TFM](docs/slides/README.md) | Las diapositivas en HTML, cómo presentarlas y cómo se publican en GitHub Pages |
| [`AGENTS.md`](AGENTS.md) · [`CONTRIBUTING.md`](CONTRIBUTING.md) · [`SECURITY.md`](SECURITY.md) | Reglas del proyecto, cómo contribuir y cómo informar de vulnerabilidades |

## Licencia

[![Licencia: Apache 2.0](https://img.shields.io/badge/licencia-Apache%202.0-blue.svg)](LICENSE)

Lectura Fácil IA se publica con la **[Apache License 2.0](LICENSE)**. Puedes usarlo, modificarlo y redistribuirlo,
también con fines comerciales, siempre que conserves el aviso de copyright, la licencia y el fichero
[`NOTICE`](NOTICE), e indiques los ficheros que hayas modificado. La licencia incluye una concesión explícita de
patentes y se entrega **"tal cual", sin garantías**. Cada fichero de código propio lleva la cabecera
`SPDX-License-Identifier: Apache-2.0`.

Las contribuciones se aceptan bajo la misma licencia (sección 5): ver [`CONTRIBUTING.md`](CONTRIBUTING.md). Las
licencias de terceros están en [`docs/licencias.md`](docs/licencias.md).

## Créditos

- **Autor:** David Martín Casas, como Proyecto Final del Máster en Desarrollo con IA de BigSchool.
- Desarrollado con **agentes de programación** sobre un backlog de historias de usuario, con revisión humana de cada
  *pull request* ([`AGENTS.md`](AGENTS.md)).
- Pautas basadas en la norma **UNE 153101 EX** de lectura fácil (AENOR); el proyecto aplica sus pautas, no reproduce
  su texto.
- Fuente **Atkinson Hyperlegible**, del Braille Institute (SIL Open Font License 1.1).
- Gracias a los proyectos de código abierto de los que depende ([`docs/licencias.md`](docs/licencias.md)).
