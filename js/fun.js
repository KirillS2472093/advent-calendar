import { config } from './config.js';

export function mountFun(ui) {
  const { notify } = ui;
  let lockedIndex = 0;
  return {
    reset() { lockedIndex = 0; },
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
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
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
    flakes = Array.from({ length: 23 }, () => ({
      x: Math.random() * width, y: Math.random() * height, r: .75 + Math.random() * 1.65,
      speed: 12 + Math.random() * 30, sway: Math.random() * 6.28, alpha: .2 + Math.random() * .55,
    }));
  }

  function draw(stamp) {
    frame = requestAnimationFrame(draw);
    const delta = stamp - previous;
    if (delta < 45) return;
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
    canvas.hidden = reduced.matches;
    if (canvas.hidden || document.hidden) return;
    resize();
    previous = performance.now();
    frame = requestAnimationFrame(draw);
  }

  if (!ctx) {
    canvas.hidden = true;
    return;
  }
  reduced.addEventListener('change', restart);
  window.addEventListener('resize', restart);
  document.addEventListener('visibilitychange', restart);
  restart();
}
