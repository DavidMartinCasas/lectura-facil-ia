// SPDX-License-Identifier: Apache-2.0
// Navegación de la presentación, sin dependencias: teclado, botones, gestos táctiles y enlace a cada diapositiva
// (#3). La diapositiva mide 1280 × 720 y se escala para llenar la ventana.
(() => {
  'use strict';

  const WIDTH = 1280;
  const HEIGHT = 720;
  const SWIPE_DISTANCE = 50;
  const CONTROLS_VISIBLE_MS = 2500;

  const slides = Array.from(document.querySelectorAll('.slide'));
  const total = slides.length;
  const controls = document.getElementById('controls');
  const progress = document.getElementById('progress');
  const live = document.getElementById('live');
  const notesPanel = document.getElementById('notes-panel');
  const notesBody = document.getElementById('notes-body');
  const notesButton = document.getElementById('notes-toggle');
  const baseTitle = document.title;
  let current = 0;

  slides.forEach((slide, index) => {
    slide.dataset.n = `${index + 1} / ${total}`;
    slide.setAttribute('role', 'group');
    slide.setAttribute('aria-roledescription', 'diapositiva');
    slide.setAttribute('aria-label', `${index + 1} de ${total}: ${slide.dataset.title}`);
  });

  function fit() {
    const scale = Math.min(window.innerWidth / WIDTH, window.innerHeight / HEIGHT);
    document.documentElement.style.setProperty('--scale', String(scale));
  }

  function indexFromHash() {
    const n = Number.parseInt(window.location.hash.slice(1), 10);
    return Number.isInteger(n) ? n - 1 : 0;
  }

  function show(index) {
    current = Math.max(0, Math.min(total - 1, index));
    slides.forEach((slide, i) => {
      const active = i === current;
      slide.classList.toggle('is-active', active);
      slide.inert = !active;
    });

    const slide = slides[current];
    progress.style.inlineSize = `${((current + 1) / total) * 100}%`;
    live.textContent = `Diapositiva ${current + 1} de ${total}: ${slide.dataset.title}`;
    document.title = `${slide.dataset.title} · ${baseTitle}`;

    const notes = slide.querySelector('.notes');
    notesBody.replaceChildren(...(notes ? Array.from(notes.childNodes, (node) => node.cloneNode(true)) : []));

    const hash = `#${current + 1}`;
    if (window.location.hash !== hash) {
      window.history.replaceState(null, '', hash);
    }
  }

  function toggleNotes() {
    const open = notesPanel.hidden;
    notesPanel.hidden = !open;
    notesButton.setAttribute('aria-pressed', String(open));
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
    } else {
      document.documentElement.requestFullscreen?.();
    }
  }

  const next = () => show(current + 1);
  const previous = () => show(current - 1);

  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    // Los botones de la barra se activan con Intro y espacio: no se cambia de diapositiva sin querer.
    const onButton = event.target instanceof HTMLElement && event.target.closest('button, a');
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
      case 'PageDown':
        next();
        break;
      case ' ':
      case 'Enter':
        if (onButton) {
          return;
        }
        if (event.shiftKey) {
          previous();
        } else {
          next();
        }
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
      case 'PageUp':
      case 'Backspace':
        previous();
        break;
      case 'Home':
        show(0);
        break;
      case 'End':
        show(total - 1);
        break;
      case 'f':
      case 'F':
        toggleFullscreen();
        break;
      case 'n':
      case 'N':
        toggleNotes();
        break;
      default:
        return;
    }
    event.preventDefault();
  });

  let startX = null;
  document.addEventListener('pointerdown', (event) => {
    startX = event.pointerType === 'touch' ? event.clientX : null;
  });
  document.addEventListener('pointercancel', () => {
    startX = null;
  });
  document.addEventListener('pointerup', (event) => {
    if (startX === null) {
      return;
    }
    const distance = event.clientX - startX;
    startX = null;
    if (Math.abs(distance) >= SWIPE_DISTANCE) {
      if (distance < 0) {
        next();
      } else {
        previous();
      }
    }
  });

  // Los controles aparecen al mover el ratón y se esconden solos para no tapar la diapositiva.
  let hideTimer = 0;
  document.addEventListener('pointermove', () => {
    controls.classList.add('is-visible');
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => controls.classList.remove('is-visible'), CONTROLS_VISIBLE_MS);
  });

  document.getElementById('previous').addEventListener('click', previous);
  document.getElementById('next').addEventListener('click', next);
  document.getElementById('fullscreen').addEventListener('click', toggleFullscreen);
  notesButton.addEventListener('click', toggleNotes);
  window.addEventListener('resize', fit);
  window.addEventListener('hashchange', () => show(indexFromHash()));

  fit();
  show(indexFromHash());
})();
