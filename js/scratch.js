import { config } from './config.js';
import { storage } from './auth.js';

export function mountScratch(host, ui, signal) {
  const { el, photo, button } = ui;
  const canvas = el('canvas', 'scratch-layer');
  canvas.setAttribute('aria-hidden', 'true');
  const cover = el('div', 'scratch-frame', photo(config.photos.scratch, 'Фото под скретч-картой'), canvas);
  const coupon = el('div', 'coupon', el('h3', '', config.scratch.title), el('p', '', config.scratch.text));
  const help = el('p', 'meta', 'Проведи пальцем по защитному слою.');
  const remove = button('Открыть купон', finish);
  const ctx = canvas.getContext('2d');
  const sample = document.createElement('canvas');
  sample.width = 48;
  sample.height = 32;
  const sampleCtx = sample.getContext('2d', { willReadFrequently: true });
  let strokes = [];
  let active = null;
  let width = 0;
  let height = 0;
  let complete = storage.get('scratch-complete') === '1';

  try { strokes = JSON.parse(storage.get('scratch-strokes') || '[]'); } catch {}
  if (!Array.isArray(strokes)) strokes = [];

  function update() {
    canvas.hidden = complete || !ctx;
    coupon.hidden = !complete;
    help.hidden = complete || !ctx;
    remove.hidden = complete;
  }

  function finish() {
    complete = true;
    storage.set('scratch-complete', '1');
    storage.remove('scratch-strokes');
    update();
    coupon.tabIndex = -1;
    coupon.focus({ preventScroll: true });
  }

  function erase(from, to) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = Math.max(34, width * .10);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(from[0] * width, from[1] * height);
    ctx.lineTo(to[0] * width + .01, to[1] * height);
    ctx.stroke();
  }

  function paint() {
    if (complete) return;
    width = cover.clientWidth;
    height = cover.clientHeight;
    if (!width || !height) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const gold = ctx.createLinearGradient(0, 0, width, height);
    gold.addColorStop(0, '#9f7349');
    gold.addColorStop(.48, '#f2d5a5');
    gold.addColorStop(1, '#bb895b');
    ctx.fillStyle = gold;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#392512';
    ctx.textAlign = 'center';
    ctx.font = '32px Georgia';
    ctx.fillText('✦', width / 2, height / 2 - 7);
    ctx.font = '600 15px system-ui';
    ctx.fillText('СОТРИ СЛОЙ', width / 2, height / 2 + 23);
    for (const stroke of strokes) {
      stroke.forEach((point, index) => erase(stroke[index - 1] || point, point));
    }
  }

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return [(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height]
      .map(value => Math.round(Math.max(0, Math.min(1, value)) * 1000) / 1000);
  }

  function end(event) {
    if (event.pointerId !== active) return;
    active = null;
    storage.set('scratch-strokes', JSON.stringify(strokes));
    if (!sampleCtx) return;
    sampleCtx.clearRect(0, 0, sample.width, sample.height);
    sampleCtx.drawImage(canvas, 0, 0, sample.width, sample.height);
    const pixels = sampleCtx.getImageData(0, 0, sample.width, sample.height).data;
    let cleared = 0;
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] < 128) cleared++;
    }
    if (cleared / (pixels.length / 4) >= .53) finish();
  }

  host.append(help, cover, coupon, remove);
  update();
  if (!ctx || complete) return;
  const observer = new ResizeObserver(paint);
  observer.observe(cover);
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  canvas.onpointerdown = event => {
    if (active !== null || event.button !== 0) return;
    active = event.pointerId;
    canvas.setPointerCapture(active);
    const first = point(event);
    strokes.push([first]);
    erase(first, first);
  };
  canvas.onpointermove = event => {
    if (event.pointerId !== active) return;
    const stroke = strokes.at(-1);
    const next = point(event);
    const previous = stroke.at(-1);
    if (Math.hypot(next[0] - previous[0], next[1] - previous[1]) < .006) return;
    stroke.push(next);
    erase(previous, next);
  };
  canvas.onpointerup = end;
  canvas.onpointercancel = end;
  canvas.onlostpointercapture = end;
}
