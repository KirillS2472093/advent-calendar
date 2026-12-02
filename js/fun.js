import { config } from './config.js';
import { storage } from './auth.js';

export function mountFun(ui) {
  const { el, button, notify } = ui;
  const dialog = document.querySelector('#fun-dialog');
  const label = document.querySelector('#fun-count');
  const count = () => Number(storage.get('fun-count')) || 0;
  const update = () => {
    label.textContent = count() ? `Нажатий: ${count()}` : '';
  };
  document.querySelector('#fun-button').addEventListener('click', () => {
    const clicks = count() + 1;
    storage.set('fun-count', clicks);
    update();
    const replies = config.fun.replies;
    if (replies.length) notify(replies[Math.min(clicks - 1, replies.length - 1)]);
    if (clicks === config.fun.overlayAt && !dialog.open) {
      const title = el('h2', '', config.fun.overlayTitle);
      title.id = 'fun-title';
      dialog.replaceChildren(title, el('p', '', config.fun.overlayText),
        button('Улыбнуться и закрыть', () => dialog.close(), 'primary'));
      dialog.showModal();
    }
  });
  let lockedIndex = 0;
  update();
  return {
    reset() { lockedIndex = 0; update(); },
    locked(date) {
      const options = config.fun.locked;
      const joke = options.length ? options[lockedIndex++ % options.length] : '';
      notify(`${joke} Откроется ${date}.`.trim());
    },
  };
}

export function mountSnow() {
  const canvas = document.querySelector('#background-snow');
  const ctx = canvas.getContext('2d');
  const select = document.querySelector('#snow-mode');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const modes = { full: 64, light: 23, off: 0 };
  let frame = 0;
  let width = 0;
  let height = 0;
  let flakes = [];
  let previous = 0;

  function resize() {
    width = innerWidth;
    height = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    flakes = Array.from({ length: modes[select.value] }, () => ({
      x: Math.random() * width, y: Math.random() * height, r: .75 + Math.random() * 1.65,
      speed: 12 + Math.random() * 30, sway: Math.random() * 6.28, alpha: .2 + Math.random() * .55,
    }));
  }

  function draw(stamp) {
    frame = requestAnimationFrame(draw);
    const delta = stamp - previous;
    if (delta < (select.value === 'light' ? 45 : 24)) return;
    previous = stamp;
    const seconds = Math.min(delta, 80) / 1000;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#e9f1ea';
    for (const flake of flakes) {
      flake.y += flake.speed * seconds;
      flake.x += Math.sin(stamp / 1600 + flake.sway) * 11 * seconds;
      if (flake.y > height + 4) {
        flake.y = -4;
        flake.x = Math.random() * width;
      }
      ctx.globalAlpha = flake.alpha;
      ctx.beginPath();
      ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function restart() {
    cancelAnimationFrame(frame);
    canvas.hidden = select.value === 'off';
    if (canvas.hidden || document.hidden) return;
    resize();
    previous = performance.now();
    frame = requestAnimationFrame(draw);
  }

  function reset() {
    const saved = storage.get('snow-mode');
    select.value = Object.hasOwn(modes, saved) ? saved : (reduced.matches ? 'off' : 'full');
    restart();
  }

  if (!ctx) {
    select.disabled = true;
    canvas.hidden = true;
    return () => {};
  }
  select.addEventListener('change', () => {
    storage.set('snow-mode', select.value);
    restart();
  });
  reduced.addEventListener('change', reset);
  window.addEventListener('resize', restart);
  document.addEventListener('visibilitychange', restart);
  reset();
  return reset;
}
