import { config } from './config.js?v=1d31d9d';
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
      snow.age += dt;
      if (snow.age < 0 || snow.age >= snow.life) continue;
      snow.vx *= Math.exp(-1.9 * dt);
      snow.vy = Math.min(snow.fallSpeed, snow.vy + size * .72 * dt);
      snow.x += (snow.vx + Math.sin(snow.age * 2.2 + snow.phase) * snow.drift) * dt;
      snow.y += snow.vy * dt;
      const fade = Math.min(1, snow.age / .12, (snow.life - snow.age) / 1.5);
      ctx.globalAlpha = snow.opacity * fade;
      ctx.fillStyle = '#fff8e9';
      ctx.beginPath();
      ctx.arc(snow.x, snow.y, snow.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    particles = particles.filter(snow => snow.age < snow.life && snow.y < size + 8);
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
    particles = Array.from({ length: 72 }, () => {
      const depth = Math.random();
      const x = .19 + Math.random() * .62;
      const floor = .5 + Math.sqrt(.25 - (x - .5) ** 2);
      return {
        x: x * size, y: (floor - .10 - Math.random() * .20) * size,
        vx: (Math.random() - .5) * size * .38, vy: -size * (.45 + depth * .24),
        fallSpeed: size * (.052 + depth * .043), drift: size * (.009 + depth * .022),
        phase: Math.random() * Math.PI * 2, r: .75 + depth * 2.1, opacity: .43 + depth * .48,
        age: -Math.random() * .27, life: 5.5 + Math.random() * 2.5,
      };
    });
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
