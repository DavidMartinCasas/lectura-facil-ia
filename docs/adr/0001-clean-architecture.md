# ADR 0001 · Clean Architecture con puertos y adaptadores

- **Estado:** aceptada (US-01; documentada en US-20)
- **Fecha:** 2026-11-16

## Contexto

Lectura Fácil IA mezcla tres tipos de lógica con ciclos de vida muy distintos:

- **Reglas de lectura fácil** (pautas de la UNE 153101 EX, INFLESZ, comprobación de cifras): deben ser deterministas, rápidas de probar y no pueden depender de un modelo de IA.
- **Integraciones que cambian** según quien despliega: el proveedor de IA (servidor propio u otro en la nube), la base de datos, la lectura de PDF y los formatos de exportación.
- **Entrega**: una API HTTP con autenticación, límites y ProblemDetails, y un frontend Angular.

Es un proyecto open source y autoalojable: cada organización elige sus proveedores, y el código no puede depender de una infraestructura concreta. Además, lo desarrollan agentes de programación con revisión humana, así que las reglas de diseño tienen que poder **comprobarse con tests**, no solo con revisiones.

## Decisión

1. **Cuatro proyectos .NET con la regla de dependencias de Clean Architecture:**

   ```mermaid
   flowchart LR
       Api["LecturaFacil.Api<br/>endpoints, autenticación, composición (DI)"] --> App
       Infra["LecturaFacil.Infrastructure<br/>EF Core, LLM, PDF, exportación"] --> App
       App["LecturaFacil.Application<br/>casos de uso y puertos"] --> Dom["LecturaFacil.Domain<br/>entidades y reglas"]
   ```

   - **Domain** no referencia a nadie: documentos, versiones, pautas, legibilidad y verificación de cifras.
   - **Application** solo referencia a Domain: casos de uso (clases simples inyectadas, sin MediatR) y **puertos** (`ILlmProvider`, `ITextExtractor`, `IGuidelineChecker`, `IReadabilityCalculator`, `IDocumentExporter`, `IDocumentRepository`…).
   - **Infrastructure** implementa los puertos (**adaptadores**): `OpenAICompatibleProvider` y `AzureFoundryProvider`, PdfPig, EF Core con Npgsql, Open XML SDK, PDFsharp + MigraDoc.
   - **Api** solo valida la entrada, llama a un caso de uso y traduce el resultado a HTTP. La composición (inyección de dependencias) vive aquí.
2. **Errores esperados con `Result`** (validación, documento no encontrado, proveedor no disponible); las excepciones quedan para lo excepcional.
3. **Las reglas de lectura fácil son código en Domain**, nunca prompts. Los prompts viven en `Infrastructure/Llm/Prompts/*.md`, versionados.
4. **Tests de arquitectura** (NetArchTest, en `tests/LecturaFacil.Architecture.Tests`) comprueban la regla de dependencias, que la Api no usa EF Core directamente y que las opciones con secretos están marcadas. Romper una regla hace fallar los tests y la CI.
5. **Cobertura mínima del 80 % en Domain y Application**, comprobada en `dotnet test`.

## Consecuencias

- Cambiar de proveedor de IA, de base de datos o de formato de exportación es añadir o configurar un adaptador, sin tocar los casos de uso. Así se cumplen los proveedores configurables ([ADR 0003](0003-proveedores-configurables.md)) y el verificador de otra familia ([ADR 0002](0002-verificador-de-otra-familia.md)).
- Domain y Application se prueban con TDD y sin infraestructura: los tests usan `FakeLlmProvider` con respuestas grabadas y nunca llaman a un modelo real.
- Hay más ficheros y algo de mapeo a mano (sin AutoMapper) entre capas. Se acepta: el mapeo es explícito y no hay dependencias con licencias restrictivas.
- Para un proyecto de este tamaño, una arquitectura más ligera (un solo proyecto con carpetas) habría bastado al principio, pero no habría permitido comprobar las reglas con tests, y los agentes tienden a saltárselas si nada las vigila.
