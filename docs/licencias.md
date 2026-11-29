# Licencias

El proyecto se publica con la [**Apache License 2.0**](../LICENSE) (aviso en [`NOTICE`](../NOTICE)) y solo usa
dependencias con licencias permisivas: MIT, Apache 2.0, BSD o equivalentes. **Todas son compatibles con Apache 2.0**:
permiten usar, modificar y redistribuir el código, también con fines comerciales, siempre que se conserven sus avisos
de copyright y de licencia. Las reglas están en [`AGENTS.md`](../AGENTS.md#1-qué-es-el-proyecto) (sección 1) y las
librerías prohibidas, en su [sección 2](../AGENTS.md#2-stack).

## Cómo se comprueba

La CI rechaza cualquier dependencia, directa o transitiva, con una licencia que no esté en la lista permitida (GPL,
AGPL, comerciales o desconocidas). La herramienta es [`.github/scripts/check-licenses.mjs`](../.github/scripts/check-licenses.mjs):
lee la licencia que declara cada paquete en su `.nuspec` (NuGet, tras `dotnet restore`) o en `package-lock.json` (npm),
sin instalar nada más. Para ver la lista completa:

```bash
dotnet restore
node .github/scripts/check-licenses.mjs nuget --markdown
node .github/scripts/check-licenses.mjs npm --markdown
```

- **Permitidas:** MIT, MIT-0, Apache-2.0, BSD-2-Clause, BSD-3-Clause, ISC, 0BSD, Unlicense, CC0-1.0, BlueOak-1.0.0,
  Zlib, PostgreSQL y OFL-1.1 (fuentes).
- **Ninguna licencia copyleft se acepta de forma general**, tampoco en desarrollo. Las únicas excepciones son
  **nominativas**: paquetes de desarrollo que el proyecto ya usa, que no se distribuyen con la aplicación y que no se
  pueden quitar sin perder una función. Cada una fija el nombre del paquete y su licencia exacta, así que otro paquete
  con esa licencia, o uno de estos con una licencia distinta, hace fallar la CI:

  | Paquete | Licencia | Por qué está |
  |---|---|---|
  | `axe-core` | MPL-2.0 | Motor de los tests de accesibilidad (Playwright). Solo se ejecuta en los tests |
  | `lightningcss` y sus binarios por plataforma | MPL-2.0 | Minificador de CSS de Vite, que trae `@angular/build`. Solo en la compilación |
  | `caniuse-lite` | CC-BY-4.0 | Datos de compatibilidad de navegadores de browserslist (vía `@angular/build`). Licencia de datos, no copyleft |

  MPL-2.0 es copyleft **por fichero**: solo obliga a publicar los cambios a esos mismos ficheros, y nada de ellos llega
  a lo que se distribuye. **Añadir una excepción exige aprobación explícita** de la persona mantenedora en la PR.
- Un paquete que no declara una licencia SPDX se revisa a mano y se anota en el script, **con su versión exacta** y el
  enlace a su licencia (hoy, solo `NetArchTest.Rules` 1.3.2, MIT): si Dependabot lo actualiza, la CI falla hasta que
  alguien revise la licencia de la versión nueva.
- Las expresiones SPDX se evalúan respetando los paréntesis (`GPL-3.0-only AND (MIT OR BSD-3-Clause)` se rechaza), y
  `node .github/scripts/check-licenses.mjs self-test` prueba esos casos en la CI.

Resultado el 29/11/2026:

| Ecosistema | Producción | Desarrollo y tests |
|---|---|---|
| NuGet (161 paquetes) | MIT 85, Apache-2.0 11, BSD-3-Clause 3, PostgreSQL 2 | MIT 50, Apache-2.0 9, BSD-3-Clause 1 |
| npm (549 paquetes) | MIT 19, OFL-1.1 2, Apache-2.0 2, BSD-2-Clause 1, 0BSD 1 | MIT 435, Apache-2.0 30, ISC 20, BSD-2-Clause 15, MPL-2.0 13, BSD-3-Clause 6, BlueOak-1.0.0 3, Apache-2.0 AND BSD-3-Clause 1, CC-BY-4.0 1 |

Las versiones están fijadas en [`Directory.Packages.props`](../Directory.Packages.props) y en
`src/LecturaFacil.Web/package-lock.json`.

## Dependencias directas

Las versiones no se repiten aquí: están en `Directory.Packages.props` y `package-lock.json`, y la lista completa
de cada versión la genera la herramienta de arriba (`--markdown`).

### Backend (producción)

| Paquete | Licencia | Para qué |
|---|---|---|
| DocumentFormat.OpenXml (Open XML SDK) | MIT | Exportación a DOCX |
| PDFsharp-MigraDoc (y PDFsharp) | MIT | Exportación a PDF |
| System.Security.Cryptography.Pkcs | MIT | Transitiva de PDFsharp, fijada en una versión sin vulnerabilidades conocidas |
| PdfPig | Apache 2.0 | Lectura de PDF |
| FluentValidation | Apache 2.0 | Validación en el borde de la API |
| Npgsql.EntityFrameworkCore.PostgreSQL | PostgreSQL (permisiva, tipo MIT/BSD) | Base de datos |
| Microsoft.Extensions.AI.OpenAI, Microsoft.Extensions.Http.Resilience (con Polly, BSD-3-Clause) | MIT | Proveedores de LLM y resiliencia |
| Microsoft.AspNetCore.Identity.EntityFrameworkCore, Microsoft.AspNetCore.OpenApi, Microsoft.EntityFrameworkCore.Design, Microsoft.Extensions.* | MIT | Plataforma .NET |
| Serilog.AspNetCore (y Serilog, sus sinks y formateadores) | Apache 2.0 | Logs en JSON |
| Sentry.AspNetCore (y Sentry, Sentry.Extensions.Logging) | MIT | Errores del backend en Sentry |

> **Atención con PDFsharp-MigraDoc:** desde la versión **6.5.0** el paquete se publica con licencia **AGPL-3.0**, que
> no es compatible con este proyecto. No se debe actualizar por encima de la rama 6.2.x sin revisar antes su licencia
> (la CI lo rechazaría).

### Frontend (producción)

| Paquete | Licencia | Para qué |
|---|---|---|
| @angular/* (core, common, router, forms, material, cdk…) | MIT | Framework y componentes de la interfaz |
| rxjs, tslib | Apache 2.0, 0BSD | Dependencias de Angular |
| @sentry/angular (y @sentry/browser, @sentry/core) | MIT | Errores de JavaScript en Sentry |
| @fontsource-variable/atkinson-hyperlegible-next | SIL OFL 1.1 (fuente) | Tipografía de la interfaz y de la adaptación. Diseñada por el Braille Institute para personas con baja visión |
| @fontsource-variable/source-serif-4 | SIL OFL 1.1 (fuente) | Tipografía del texto original (aspecto de boletín oficial) |

Las fuentes se sirven desde la propia aplicación (`src/fonts.css`, solo alfabetos latino y latino extendido): no se
pide nada a Google Fonts ni a otros terceros.

### Tests

| Paquete | Licencia |
|---|---|
| xunit.v3 | Apache 2.0 |
| Shouldly | BSD-3-Clause |
| Testcontainers.PostgreSql | MIT |
| Microsoft.AspNetCore.Mvc.Testing | MIT |
| coverlet.MTP | MIT |
| NetArchTest.Rules | El paquete no declara licencia en NuGet; su [repositorio](https://github.com/BenMorris/NetArchTest) la publica como MIT |

Las herramientas de desarrollo del frontend (Angular CLI, ESLint, Vitest, Playwright…) están en `devDependencies` y no
se distribuyen con la aplicación.

## Fuentes incluidas en el repositorio

| Fuente | Licencia | Dónde |
|---|---|---|
| [Atkinson Hyperlegible](https://github.com/googlefonts/atkinson-hyperlegible) (Braille Institute), regular y negrita | SIL Open Font License 1.1 | `src/LecturaFacil.Infrastructure/Export/Fonts/`, con su `OFL.txt`. Se incrusta en los PDF exportados |
| [Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next) y [Source Serif 4](https://github.com/adobe-fonts/source-serif) (variables, alfabeto latino) | SIL Open Font License 1.1 | [`docs/slides/fonts/`](slides/fonts), con sus licencias. Las mismas que sirve la aplicación desde `@fontsource-variable`; las usa la [presentación del TFM](slides/README.md) |

La **SIL OFL 1.1** permite usar, incrustar y redistribuir la fuente, también dentro de software con otra licencia y con
fines comerciales, siempre que se incluya su licencia y no se venda la fuente sola. No afecta a la licencia Apache 2.0
del proyecto. El DOCX no lleva fuentes dentro: usa una fuente sin serifa del sistema (`EXPORT__DOCXFONTFAMILY`, por
defecto Arial).

## Textos de ejemplo

Todos los textos del repositorio son **inventados por el proyecto**, no contienen datos personales y se publican con la
misma licencia Apache 2.0:

| Dónde | Qué son |
|---|---|
| `src/LecturaFacil.Infrastructure/Samples/sample-texts.json` | Los textos de ejemplo de la pantalla «Ejemplos». Cada uno declara su origen en el campo `source` |
| [`evals/datasets/ejemplos/`](../evals/datasets/ejemplos) | Dos textos para la evaluación simulada (`--dry-run`). No son adaptaciones profesionales |
| `tests/fixtures/` | Textos, respuestas de modelos grabadas y PDFs generados para los tests |
| [`docs/ejemplos/US-14/`](ejemplos/US-14/README.md) | Un texto de ejemplo exportado en los cuatro formatos |

Si añades textos reales a `evals/datasets/` (por ejemplo, adaptaciones profesionales publicadas), cada fichero debe
indicar su fuente y su licencia, y solo deben ser textos públicos sin datos personales
([`evals/datasets/README.md`](../evals/datasets/README.md)).

## Norma UNE 153101 EX

La norma es un documento con derechos de AENOR. El proyecto **aplica sus pautas** en reglas propias
([`pautas.md`](pautas.md)), pero **no reproduce su texto**.

## Modelos de IA

**Cada modelo de IA que se configure tiene su propia licencia y sus condiciones de uso, y las acepta quien lo
configura**, no este proyecto. El repositorio no incluye ni descarga ningún modelo: la aplicación habla con el proveedor
que se indique en `LLM__PRIMARY__*` y `LLM__FALLBACK__*`.

Antes de usar un modelo, revisa:

- **su licencia** (algunas limitan el uso comercial, el número de usuarios o determinados usos, o exigen atribución);
- **las condiciones del proveedor** si es un servicio en la nube (dónde se procesan los datos, si se guardan o se usan
  para entrenar);
- en un servidor propio, la licencia del software que lo sirve (Ollama, llama.cpp, vLLM…).

Como referencia, los perfiles de evaluación de la instancia del TFM ([`evals/modelos.json`](../evals/modelos.json))
usan modelos abiertos de las familias Gemma y Qwen en un servidor propio y en un proveedor europeo, modelos de Azure AI
Foundry (con las condiciones de Microsoft) y bge-m3 para los *embeddings*. Cada uno tiene licencia propia, que puede
cambiar entre versiones: comprueba siempre la de la versión exacta que despliegues.
