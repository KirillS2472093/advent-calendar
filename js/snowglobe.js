import { config } from './config.js';
import { storage } from './auth.js';

export function mountSnowglobe(host, ui, signal) {
  const { el, button, photo } = ui;
  const canvas = el('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const globe = el('div', 'globe', photo(config.photos.snowglobe, 'Фото в снежном шаре'), canvas);
  const wish = el('p', 'coupon', config.wish);
  wish.hidden = storage.get('globe-wish') !== '1';
  wish.setAttribute('role', 'status');
  const status = el('p', 'meta', 'Проведи по шару, нажми кнопку или встряхни телефон после включения датчика.');
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let size = 0;
  let particles = [];
  let lastFrame = 0;
  let lastShake = -Infinity;
  let sleepTimer = 0;
  let previousMotion = null;

  function resize() {
    size = globe.clientWidth;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = canvas.height = Math.round(size * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function animate(stamp) {
    const dt = Math.min((stamp - lastFrame) / 1000, .05);
    lastFrame = stamp;
    ctx.clearRect(0, 0, size, size);
    for (const snow of particles) {
      snow.life -= dt;
      snow.x += snow.vx * dt;
      snow.y += snow.vy * dt;
      snow.vy += 80 * dt;
      ctx.fillStyle = `rgba(255,255,255,${Math.max(0, Math.min(1, snow.life))})`;
      ctx.beginPath();
      ctx.arc(snow.x, snow.y, snow.r, 0, Math.PI * 2);
      ctx.fill();
    }
    particles = particles.filter(snow => snow.life > 0 && snow.y < size + 8);
    frame = particles.length ? requestAnimationFrame(animate) : 0;
    if (!frame) ctx.clearRect(0, 0, size, size);
  }

  function shake() {
    const stamp = performance.now();
    if (stamp - lastShake < 600) return;
    lastShake = stamp;
    wish.hidden = false;
    storage.set('globe-wish', '1');
    if (!ctx || reduced.matches) return;
    resize();
    particles = Array.from({ length: 85 }, () => ({
      x: (.2 + Math.random() * .6) * size,
      y: (.38 + Math.random() * .55) * size,
      vx: (Math.random() - .5) * 145, vy: -32 - Math.random() * 180,
      r: 1 + Math.random() * 2.5, life: 1.7 + Math.random() * 1.4,
    }));
    cancelAnimationFrame(frame);
    lastFrame = stamp;
    frame = requestAnimationFrame(animate);
  }

  function motion(event) {
    const vector = [event.accelerationIncludingGravity, event.acceleration]
      .find(value => value && [value.x, value.y, value.z].every(Number.isFinite));
    if (!vector) return;
    const { x, y, z } = vector;
    clearTimeout(sleepTimer);
    status.textContent = 'Датчик включён. Можно встряхнуть телефон.';
    if (previousMotion && Math.hypot(x - previousMotion.x, y - previousMotion.y, z - previousMotion.z) >= 13) shake();
    previousMotion = { x, y, z };
  }

  async function enableMotion() {
    const Motion = window.DeviceMotionEvent;
    motionButton.disabled = true;
    try {
      if (!window.isSecureContext || !Motion) throw new Error('Датчика нет');
      if (typeof Motion.requestPermission === 'function' && await Motion.requestPermission() !== 'granted') {
        throw new Error('Доступ запрещён');
      }
      if (signal.aborted) return;
      window.addEventListener('devicemotion', motion, { signal });
      status.textContent = 'Проверяем датчик…';
      sleepTimer = setTimeout(() => {
        status.textContent = 'Датчик пока не ответил. Свайп и кнопка доступны.';
      }, 1600);
    } catch {
      status.textContent = 'Датчик недоступен. Используй свайп или кнопку «Встряхнуть».';
      motionButton.disabled = false;
    }
  }

  let start = null;
  globe.onpointerdown = event => {
    if (start || event.button !== 0) return;
    start = { id: event.pointerId, x: event.clientX, y: event.clientY };
    globe.setPointerCapture(event.pointerId);
  };
  globe.onpointermove = event => {
    if (start?.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 37) {
      start = null;
      shake();
    }
  };
  function end(event) { if (start?.id === event.pointerId) start = null; }
  globe.onpointerup = end;
  globe.onpointercancel = end;
  globe.onlostpointercapture = end;
  const motionButton = button('Включить датчик', enableMotion);
  host.append(el('div', 'globe-stand', globe), el('div', 'actions',
    button('Встряхнуть', shake, 'primary'), motionButton), status, wish);
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame);
    clearTimeout(sleepTimer);
  }, { once: true });
}
