import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import LiquidDrag from './LiquidDrag';

// Use the existing DOM as the single project list, including in the
// self-contained file where the images are embedded directly in the page.
export function mountGallery() {
  const rail = document.getElementById('project-rail');
  if (!rail || rail.querySelector('.liquid-drag')) return;
  const items = Array.from(rail.querySelectorAll('article.project'), article => {
    const preview = article.querySelector('.preview');
    const image = preview.querySelector('img');
    const transform = getComputedStyle(image).transform;
    const imageScale = transform.startsWith('matrix(') ? parseFloat(transform.slice(7)) : 1;
    return { title: article.dataset.title, image, imageScale, preview };
  });
  if (items.length < 2) return;
  const host = document.createElement('span');
  host.className = 'liquid-drag';
  host.setAttribute('aria-hidden', 'true');
  const preview = rail.querySelector('.project:not([hidden]) .preview');
  preview.insertBefore(host, preview.querySelector('.zoom'));
  const root = createRoot(host);
  root.render(createElement(LiquidDrag, {
    rail, items,
    duration: 0.85, dragSensitivity: 1, distortion: 1, dispersion: 1,
    shine: 1, maxDpr: 2, draggable: true, loop: true,
    onIndexChange(index, direction) {
      rail.dispatchEvent(new CustomEvent('projectselect', { detail: { index, direction } }));
    }
  }));
  return () => { root.unmount(); host.remove(); };
}
