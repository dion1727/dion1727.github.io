'use client';

// React Bits • LiquidDrag, adapted for Skybound's existing project controls.
// The browser retains the actual screenshot, link, alt text and live GIF.
// The two canvases only cover the screenshot while a transition is in progress.
import { createElement, useEffect, useRef } from 'react';
import './LiquidDrag.css';

const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 fragColor;
uniform sampler2D imageA, imageB;
uniform vec3 effects;
uniform float progress, velocity, pointerY;

float bell(float x) { return exp(-x * x); }

// The still frame already has the preview's fit, crop and background.
// Its heading stays in the live HTML, outside the lens.
vec3 slide(vec2 p, float offset, sampler2D tex, float split) {
  float shift = abs(offset);
  p = (p - vec2(0.5 - offset * 0.07, 0.5)) / (1.0 + 0.14 * shift) + 0.5;
  vec3 color = textureLod(tex, p, 0.0).rgb;
  if (split > 0.00005) {
    color.r = textureLod(tex, p - vec2(split, 0.0), 0.0).r;
    color.b = textureLod(tex, p + vec2(split, 0.0), 0.0).b;
  }
  return color;
}

void main() {
  float amount = smoothstep(0.0, 0.18, min(progress, 1.0 - progress));
  float speed = clamp(velocity, -3.0, 3.0);
  float y = uv.y - pointerY;
  float bow = bell(y * 3.45);
  float curl = cos(uv.y * 6.28 - 0.45) * 0.017;
  float edge = 1.125 - 1.25 * progress + amount * (curl + 0.035 * speed - 0.185 * tanh(speed * 0.62) * bow);
  float d = uv.x - edge;
  float w = 1.0 + 0.08 * sin(uv.y * 5.4 - progress * 4.0) - 0.16 * bow;
  float x = d / w;
  float lens = bell(x * (14.0 + 2.0 * bow));
  float band = bell(x * 6.2);
  vec2 p = uv;
  p.x += (x * 1.22 * lens - 0.004 * sin(x * 48.0) * band + 0.012 * speed * band) * amount * effects.x;
  p.y += (y * 0.023 * lens + 0.013 * sin(uv.y * 7.5 + x * 21.0) * band) * amount * effects.x;
  float split = (0.006 * lens + 0.0018 * band) * effects.y * amount;
  float mixEdge = smoothstep(-0.014, 0.014, d);
  vec3 color;
  if (mixEdge < 1.0) color = slide(p, progress, imageA, split);
  if (mixEdge > 0.0) {
    vec3 other = slide(p, progress - 1.0, imageB, split);
    color = mixEdge == 1.0 ? other : mix(color, other, mixEdge);
  }
  float ridge = x + 0.023 * cos(uv.y * 6.28) + 0.008 + 0.008 * sin(uv.y * 14.0);
  float glint = smoothstep(-1.25, 1.25, speed);
  float gleam = 0.19 * bell(ridge * 63.0) + 0.095 * bell(ridge * 34.0);
  gleam += mix(0.23, 0.035, glint) * bell((ridge + 0.083) * 90.0);
  gleam += mix(0.052, 0.223, glint) * bell((ridge - 0.134) * 92.0);
  gleam += 0.075 * bell((ridge - 0.207) * 52.0) + 0.061 * bell((ridge + 0.174) * 44.0);
  color += amount * effects.z * (gleam * (1.0 - color * 0.62) + 0.13 * band * (0.53 - color));
  fragColor = vec4(color, 1.0);
}`;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
function makeProgram(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment]
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  return program;
}

function createRenderer(canvas, effects) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  if (!gl) return null;
  const program = makeProgram(gl);
  if (!program) return null;
  const textures = ['imageA', 'imageB'].map((key, i) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.uniform1i(gl.getUniformLocation(program, key), i);
    return texture;
  });
  const frames = [];
  const locations = ['progress', 'velocity', 'pointerY'].map(key => gl.getUniformLocation(program, key));
  gl.uniform3fv(gl.getUniformLocation(program, 'effects'), effects);
  return {
    draw(a, b, p, speed, pointerY) {
      if (gl.isContextLost()) throw new Error('Graphics context lost');
      [a, b].forEach((frame, i) => {
        if (frames[i] === frame) return;
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, textures[i]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frame);
        frames[i] = frame;
      });
      gl.uniform1f(locations[0], p);
      gl.uniform1f(locations[1], speed);
      gl.uniform1f(locations[2], pointerY);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    release() {
      frames.length = 0;
    },
    dispose() {
      textures.forEach(texture => gl.deleteTexture(texture));
      gl.deleteProgram(program);
    }
  };
}

// Without WebGL, trace the same moving boundary and refract strips on each
// side. No canvas readback is needed, including when run directly from disk.
function paintGlass(ctx, a, b, p, speed, pointerY, effects) {
  const { width: w, height: h } = ctx.canvas;
  const s = clamp(speed, -3, 3);
  const t = clamp(Math.min(p, 1 - p) / 0.18, 0, 1);
  const amt = t * t * (3 - 2 * t);
  const edge = y => {
    const bow = Math.exp(-(((y - pointerY) * 3.45) ** 2));
    const curl = Math.cos(y * 6.28 - 0.45) * 0.017;
    return w * (1.125 - 1.25 * p + amt * (curl + 0.035 * s - 0.185 * Math.tanh(s * 0.62) * bow));
  };
  ctx.drawImage(a, 0, 0);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(w, 0);
  for (let i = 0; i <= 64; i++) ctx.lineTo(edge(i / 64), h * i / 64);
  ctx.lineTo(w, h);
  ctx.clip();
  ctx.drawImage(b, 0, 0);
  ctx.restore();
  const band = w * 0.065 * amt * effects[0];
  if (band > 0.5) {
    // Two curved clips keep the raster fallback down to four image draws.
    for (const sign of [-1, 1]) {
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= 64; i++) ctx.lineTo(edge(i / 64), h * i / 64);
      for (let i = 64; i >= 0; i--) ctx.lineTo(edge(i / 64) + sign * band, h * i / 64);
      ctx.clip();
      const zoom = 1 + 0.065 * amt;
      ctx.translate(edge(pointerY) * (1 - zoom) - sign * band * 0.29, h * pointerY * (1 - zoom));
      ctx.scale(zoom, zoom);
      ctx.drawImage(sign < 0 ? a : b, 0, 0);
      ctx.restore();
    }
  }
  ctx.save();
  for (const [shift, width, tint, strength] of [
    [-0.026, 0.045, '#ffffff', 0.16 * effects[2]],
    [-0.005, 0.009, '#ffc6a0', 0.3 * effects[1]],
    [0.005, 0.009, '#9be8ff', 0.33 * effects[1]],
    [0, 0.0045, '#ffffff', 0.8 * effects[2]],
    [0.044, 0.006, '#ffffff', 0.27 * effects[2]]
  ]) {
    ctx.beginPath();
    for (let i = 0; i <= 64; i++) ctx.lineTo(edge(i / 64) + shift * w * amt, h * i / 64);
    ctx.lineWidth = Math.max(1, width * w);
    ctx.strokeStyle = tint;
    ctx.globalAlpha = amt * strength;
    ctx.stroke();
  }
  ctx.restore();
}

function snapshot(item, width, height) {
  const { image, preview } = item;
  if (!image.complete || !image.naturalWidth) return null;
  const frame = document.createElement('canvas');
  frame.width = width;
  frame.height = height;
  const ctx = frame.getContext('2d', { alpha: false });
  const style = getComputedStyle(image);
  ctx.fillStyle = getComputedStyle(preview).backgroundColor;
  ctx.fillRect(0, 0, width, height);
  const fit = style.objectFit === 'cover' ? Math.max : Math.min;
  const zoom = item.imageScale || 1;
  const scale = zoom * fit(width / image.naturalWidth, height / image.naturalHeight);
  const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
  const [u, v] = style.objectPosition.split(' ').map(value => value.endsWith('%') ? parseFloat(value) / 100 : 0.5);
  ctx.drawImage(image, (width - w) * u, (height - h) * v, w, h);
  return frame;
}

function setupLiquidDrag({ rail, items, onIndexChange, draggable, loop, duration, dragSensitivity,
  distortion, dispersion, shine, maxDpr }, surface, fallback) {
  const host = surface.parentElement;
  const count = items.length;
  const at = i => loop ? (i + count) % count : clamp(i, 0, count - 1);
  const motion = () => document.documentElement.classList.contains('motion-ok') && !document.hidden;
  const effects = [distortion, dispersion, shine];
  let selected = items.findIndex(item => !item.preview.closest('article').hidden);
  let source = selected, destination = selected, direction = 1;
  let position = 0, target = 0, velocity = 0, pointerY = 0.5;
  let frame = 0, last = 0, tween = null, drag = null, suppress = false;
  let renderer, width = 0, height = 0;
  const cache = new Map();

  function warm() {
    if (renderer !== undefined || !motion()) return;
    try { renderer = createRenderer(surface, effects); }
    catch { renderer = null; }
  }

  function prepare(i) {
    const image = items[i].image;
    if (!image.complete) image.loading = 'eager';
  }
  function preload() {
    [at(selected - 1), at(selected + 1)].forEach(prepare);
  }
  function seat() {
    const { preview } = items[selected];
    preview.insertBefore(host, preview.querySelector('.zoom'));
    preload();
  }
  function getFrame(i) {
    if (!cache.has(i)) {
      const frame = snapshot(items[i], width, height);
      if (frame) cache.set(i, frame);
      else prepare(i);
    }
    return cache.get(i);
  }
  function draw() {
    if (!motion()) return;
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(window.devicePixelRatio || 1, maxDpr, Math.sqrt(2400000 / (w * h)));
    if (width !== Math.round(w * scale) || height !== Math.round(h * scale)) {
      width = Math.round(w * scale);
      height = Math.round(h * scale);
      for (const canvas of [surface, fallback]) {
        canvas.width = width;
        canvas.height = height;
      }
      cache.clear();
    }
    const from = getFrame(source);
    if (!from) return;
    const to = getFrame(destination);
    const p = to ? clamp(position, 0, 1) : 0;
    const pair = direction > 0 ? [from, to || from, p] : [to || from, from, 1 - p];
    const args = [...pair, velocity * direction, pointerY];
    warm();
    if (renderer) {
      try { renderer.draw(...args); }
      catch {
        renderer.dispose();
        renderer = null;
      }
    }
    if (!renderer) paintGlass(fallback.getContext('2d'), ...args, effects);
    surface.style.display = renderer ? 'block' : 'none';
    fallback.style.display = renderer ? 'none' : 'block';
  }
  function reset() {
    cancelAnimationFrame(frame);
    frame = last = velocity = position = target = 0;
    source = destination = selected;
    tween = null;
    surface.style.display = fallback.style.display = 'none';
    renderer?.release();
    cache.clear();
  }
  function refresh() {
    if (!frame) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    if (!motion()) return reset();
    const dt = clamp((now - last) / 1000, 0.001, 0.05);
    last = now;
    if (tween) {
      const t = clamp((now - tween.start) / tween.length, 0, 1);
      if (t === 1) return reset();
      let ease = t * t * (3 - 2 * t);
      if (tween.momentum !== null) {
        const slope = 1 - tween.momentum;
        ease = (1 - (1 + 7 * t * slope) * Math.exp(-7 * t)) / (1 - (1 + 7 * slope) * Math.exp(-7));
      }
      const before = position;
      position = tween.from + (target - tween.from) * ease;
      velocity += ((position - before) / dt - velocity) * (1 - Math.exp(-dt / 0.035));
      refresh();
    } else if (drag?.horizontal) {
      const offset = position - target;
      const decay = Math.exp(-20 * dt);
      const travel = (velocity + 20 * offset) * dt;
      position = target + (offset + travel) * decay;
      velocity = (velocity - 20 * travel) * decay;
      if (Math.abs(target - position) < 0.0001 && Math.abs(velocity) < 0.001) {
        position = target;
        velocity = 0;
      } else refresh();
    } else return;
    draw();
  }
  function animate(to, release) {
    if (!motion() || duration <= 0 || to === position || destination === source) return reset();
    const lead = target - position;
    target = to;
    tween = {
      from: position,
      start: performance.now(),
      length: duration * (release ? 800 : 1000 * Math.sqrt(Math.abs(to - position))),
      momentum: release ? clamp(1.38 * lead / (to - position), 0, 1) : null
    };
    draw();
    refresh();
  }
  function change({ detail: { index, direction: dir } }) {
    const old = selected;
    selected = index;
    seat();
    if (old === index) return;
    drag = null;
    if (tween && (index === source || index === destination)) {
      animate(index === source ? 0 : 1, false);
      return;
    }
    source = position > 0.5 ? destination : source;
    destination = index;
    direction = dir < 0 ? -1 : 1;
    velocity = position = target = 0;
    pointerY = 0.5;
    animate(1, false);
  }
  function down(e) {
    suppress = false;
    const preview = e.target.closest('.preview');
    if (!preview || !e.isPrimary || e.button !== 0 || !draggable || count < 2) return;
    const bounds = preview.getBoundingClientRect();
    preview.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, delta: 0, speed: 0, bounds };
    warm();
  }
  function move(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const { bounds, x, y } = drag;
    const dx = x - e.clientX;
    if (!drag.horizontal) {
      const dy = Math.abs(y - e.clientY);
      if (Math.max(Math.abs(dx), dy) < 6) return;
      suppress = true;
      if (dy >= Math.abs(dx)) { drag = null; return; }
      drag.horizontal = true;
      reset();
    }
    const delta = clamp(dx * dragSensitivity / bounds.width, -1, 1);
    const speed = (delta - drag.delta) * 1000 / Math.max(8, e.timeStamp - drag.time);
    drag.speed = 0.4 * drag.speed + 0.6 * speed;
    drag.delta = delta;
    drag.time = e.timeStamp;
    pointerY = clamp((e.clientY - bounds.top) / bounds.height, 0, 1);
    const sign = delta < 0 ? -1 : 1;
    if (direction !== sign) velocity = position = 0;
    direction = sign;
    destination = at(source + direction);
    target = Math.abs(delta);
    if (motion()) refresh();
  }
  function up(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const { horizontal, speed, time, delta, bounds } = drag;
    drag = null;
    if (!horizontal) return;
    const flick = e.timeStamp - time < 100 && Math.abs(speed) > 0.55 && speed * delta > 0 &&
      Math.abs(delta) > Math.max(0.055, 24 / bounds.width);
    if (e.type === 'pointerup' && (Math.abs(delta) > 0.15 || flick) && destination !== selected) {
      selected = destination;
      onIndexChange(selected, direction);
      animate(1, true);
    } else animate(0, true);
  }
  function click(e) {
    if (!suppress || !e.detail || !e.target.closest('.preview')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    suppress = false;
  }
  function lost(e) {
    e.preventDefault();
    renderer = null;
    refresh();
  }
  function restored() {
    renderer = undefined;
    if (tween || drag) refresh();
  }
  function stop() {
    drag = null;
    reset();
  }
  function loaded() {
    if (tween || drag?.horizontal) refresh();
  }
  const events = [
    [rail, 'projectchange', change],
    [rail, 'load', loaded, true],
    [rail, 'pointerdown', down], [rail, 'pointermove', move],
    [rail, 'pointerup', up], [rail, 'lostpointercapture', up], [rail, 'pointercancel', up],
    [rail, 'click', click, true],
    [surface, 'webglcontextlost', lost], [surface, 'webglcontextrestored', restored],
    [document, 'visibilitychange', stop], [window, 'motionchange', stop], [window, 'blur', stop]
  ];
  events.forEach(([node, type, fn, capture]) => node.addEventListener(type, fn, capture));
  rail.setAttribute('data-liquid', '');
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    preload();
    warm();
    observer.disconnect();
  }, { rootMargin: '180px' });
  observer.observe(rail);
  return () => {
    stop();
    observer.disconnect();
    events.forEach(([node, type, fn, capture]) => node.removeEventListener(type, fn, capture));
    rail.removeAttribute('data-liquid');
    renderer?.dispose();
  };
}

export default function LiquidDrag({
  rail, items, onIndexChange, draggable = true, loop = true, duration = 0.85,
  dragSensitivity = 1, distortion = 1, dispersion = 1, shine = 1, maxDpr = 2
}) {
  const surface = useRef(null), fallback = useRef(null);
  useEffect(() => setupLiquidDrag({
    rail, items, onIndexChange, draggable, loop, duration, dragSensitivity, distortion, dispersion, shine, maxDpr
  }, surface.current, fallback.current),
  [rail, items, onIndexChange, draggable, loop, duration, dragSensitivity, distortion, dispersion, shine, maxDpr]);
  return [
    createElement('canvas', { key: 'shader', ref: surface, className: 'liquid-drag__canvas' }),
    createElement('canvas', { key: 'fallback', ref: fallback, className: 'liquid-drag__canvas' })
  ];
}
