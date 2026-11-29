# Presentación del TFM

Diapositivas de **Lectura Fácil IA** para la entrega del TFM, en HTML estático y con el mismo diseño que la
aplicación: colores, tipografías (Atkinson Hyperlegible Next y Source Serif 4), estados y la marca.

- **Publicada:** <https://davidmartincasas.github.io/lectura-facil-ia/> (GitHub Pages).
- **En el repositorio:** [`index.html`](index.html) y una copia en PDF,
  [`presentacion-lectura-facil-ia.pdf`](presentacion-lectura-facil-ia.pdf), por si no hay conexión.

No usa ninguna librería ni pide nada a terceros: [`index.html`](index.html) (contenido y notas),
[`slides.css`](slides.css) (diseño) y [`slides.js`](slides.js) (navegación).

## Cómo presentar

| Tecla | Qué hace |
|---|---|
| → · ↓ · Espacio · AvPág | Siguiente |
| ← · ↑ · Mayús + Espacio · RePág | Anterior |
| Inicio · Fin | Primera · última |
| F | Pantalla completa |
| N | Notas de la persona que presenta |

También se puede deslizar en el móvil, y los botones aparecen al mover el ratón. Cada diapositiva tiene su enlace
(`#7` abre la séptima). Sigue el tema claro u oscuro del sistema.

Para verla en local basta con abrir `index.html` en el navegador.

## Cambiar las diapositivas

Cada diapositiva es una `<section class="slide">` de `index.html`, con su título en `data-title` y sus notas en
`<aside class="notes">`. Miden 1280 × 720 y se escalan a la pantalla: si un texto no cabe, hay que acortarlo.

Después, **vuelve a generar el PDF**: abre la presentación en Chrome o Edge, pulsa Ctrl + P y elige «Guardar como PDF»
con márgenes «Ninguno» y «Gráficos de fondo» activado. Cada diapositiva sale en una página y siempre en tema claro.

## Publicación

El workflow [`pages.yml`](../../.github/workflows/pages.yml) publica la carpeta cuando cambia en `main`, junto con
las capturas de [`docs/capturas/`](../capturas). La primera vez hay que activar GitHub Pages en el repositorio:
**Settings → Pages → Source: GitHub Actions**.

## Licencias

El contenido, el CSS y el JavaScript son del proyecto (Apache 2.0). Las fuentes de [`fonts/`](fonts) son las mismas
que usa la aplicación y se publican con la SIL Open Font License 1.1:
[Atkinson Hyperlegible Next](fonts/OFL-atkinson-hyperlegible-next.txt) y
[Source Serif 4](fonts/OFL-source-serif-4.txt).
