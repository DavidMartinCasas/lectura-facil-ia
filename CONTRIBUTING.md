# Cómo contribuir

Gracias por querer mejorar Lectura Fácil IA. Las *issues* y las *pull requests* son bienvenidas.

## Antes de empezar

- **Vulnerabilidades:** nunca en una *issue* pública; sigue [`SECURITY.md`](SECURITY.md).
- **Cambios grandes:** abre antes una *issue* para hablarlo. Las historias pendientes y su formato están en
  [`docs/backlog/`](docs/backlog/README.md).
- **Datos:** nunca subas documentos reales, datos personales, claves ni direcciones de tu infraestructura, tampoco en
  tests, ejemplos o capturas.

## Arrancar en local

Necesitas el SDK de .NET 10 (versión en [`global.json`](global.json)), Node 26 ([`.nvmrc`](.nvmrc)) y Docker (para los
tests de integración con PostgreSQL). Los pasos están en el [README](README.md#para-desarrollar). Los tests **nunca**
llaman a un modelo real: usan `FakeLlmProvider` con respuestas grabadas, así que no necesitas claves.

## Convenciones

Las reglas completas están en [`AGENTS.md`](AGENTS.md) y valen igual para personas y para agentes de programación. Lo
esencial:

- **Clean Architecture:** Domain no depende de nadie; Application solo de Domain; los endpoints no tienen lógica de
  negocio ([ADR 0001](docs/adr/0001-clean-architecture.md)). Lo comprueban tests de arquitectura.
- **Tests primero** en Domain y Application, con cobertura mínima del 80 %.
- **Código e identificadores en inglés; textos de la interfaz y mensajes, en español.**
- **Cabecera de licencia** en cada fichero de código nuevo: `// SPDX-License-Identifier: Apache-2.0` (o el comentario
  equivalente). La CI lo comprueba.
- **Dependencias:** solo con licencias permisivas (MIT, Apache 2.0, BSD). Nada GPL, AGPL ni comercial. La CI lo
  comprueba; explica en la PR por qué hace falta una dependencia nueva.
- **Commits** con [Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/):
  `feat(export): add plain text exporter (US-14)`.

## Flujo de una pull request

1. Crea una rama desde `main`: `feat/…`, `fix/…`, `docs/…` o `chore/…`.
2. Ejecuta los comandos de verificación de [`AGENTS.md`](AGENTS.md#8-comandos-de-verificación) (compilación sin
   avisos, tests, formato, vulnerabilidades, frontend, secretos y Docker Compose).
3. Abre la PR contra `main` explicando qué cambia, cómo se prueba y qué queda pendiente.
4. La CI debe pasar entera y una persona mantenedora revisa y fusiona. Nadie hace *push* directo a `main`.

## Licencia de las contribuciones

El proyecto se publica con la [Apache License 2.0](LICENSE). Según su **sección 5**, cualquier contribución que envíes
para incluirla en el proyecto se acepta bajo esos mismos términos, sin condiciones adicionales. Al abrir una PR
confirmas que tienes derecho a aportar ese código bajo esa licencia.
