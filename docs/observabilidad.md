# Observabilidad

Pensada para ver errores, tiempos y qué proveedor procesa cada documento **sin exponer el contenido de nadie**. Las
variables están en la [tabla de configuración del README](../README.md#configuración) (`SERILOG__*` y
`OBSERVABILITY__*`).

## Logs

JSON por la consola (Serilog), con el `TraceId` de la petición y, en el proceso de adaptación, el `DocumentId`. Cada
adaptación deja un único evento (`AdaptationCompleted` o `AdaptationFailed`) con el documento, el proveedor
(`primary`, `fallback` o `none`), el modelo, los tokens, la duración y el resultado. **Nunca** se registra texto de los
documentos ni de las respuestas del modelo.

## Sentry

Deshabilitado sin DSN. El backend envía las excepciones no controladas con su traza; el frontend, los errores de
JavaScript con el entorno y la versión. Ambos usan un filtro que quita cuerpos, cookies, cabeceras, la consulta de las
URLs, los datos de la persona y cualquier campo llamado `text`, `content`, `original` o `adapted`.

El navegador envía sus informes a `/api/monitoring/sentry` y la API los reenvía **solo** al DSN del frontend
configurado, solo desde el propio origen, solo errores, sesiones e informes del SDK (nada de adjuntos ni grabaciones) y
con un límite por cliente: la CSP sigue sin permitir conexiones a otros orígenes. Como el DSN del frontend es público,
**fija también un límite de eventos y de cuota en el proyecto de Sentry del frontend**.

## Métricas

Formato Prometheus en `/metrics` (adaptaciones por proveedor y resultado, errores por código, duración y tokens). Solo
responde a peticiones de la red interna (localhost o IPs privadas) que no lleguen por un proxy; el nginx público la
bloquea y la API no publica ningún puerto. Para consultarla desde la máquina del despliegue:

```bash
docker compose -f deploy/docker-compose.yml exec web wget -qO- http://api:8080/metrics
```

Un Prometheus propio puede leerla uniéndose a la red `frontend` del compose.

## Salud

- `GET /health`: la API y su base de datos (la que usa Docker). No cambia porque el modelo no responda. Devuelve la
  versión desplegada en la cabecera `X-App-Version`.
- `GET /health/llm` (solo dentro de la red de Docker; nginx no lo publica): `Degraded` (HTTP 200) si el proveedor
  principal no responde.
- `GET /api/status/llm`: solo si cada proveedor está disponible, sin URLs, IPs ni modelos.
