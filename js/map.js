const svgNS = 'http://www.w3.org/2000/svg';

function svgNode(tag, attributes) {
  const node = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

export function mountMap(host, points, ui) {
  const { el, button, photo } = ui;
  const scene = el('div', 'map-scene');
  const art = svgNode('svg', { viewBox: '0 0 640 290', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  art.append(
    svgNode('path', { d: 'M0 193C75 129 88 122 149 140S241 196 304 152 362 26 459 39 547 122 640 55V290H0Z', fill: '#173a37' }),
    svgNode('path', { d: 'M0 218C71 161 107 155 150 178S244 232 316 184 370 65 456 76 536 162 640 95', fill: 'none', stroke: '#5d8a82', 'stroke-width': '2' }),
    svgNode('path', { d: 'M0 83C97 74 105 27 195 36S286 88 382 55 485 13 640 27M0 258Q149 205 255 256T489 215 640 219', fill: 'none', stroke: '#477069' }),
    svgNode('polyline', { points: points.map(point => `${point.x * 6.4},${point.y * 2.9}`).join(' '),
      fill: 'none', stroke: '#d8b27b', 'stroke-width': '2', 'stroke-dasharray': '7 7' }),
  );
  scene.append(art);
  const card = el('div', 'map-card');
  const pins = points.map((point, index) => {
    const pin = button(String(index + 1), () => choose(index), 'pin');
    pin.style.left = `${point.x}%`;
    pin.style.top = `${point.y}%`;
    pin.setAttribute('aria-label', point.title);
    scene.append(pin);
    return pin;
  });

  function choose(index) {
    const point = points[index];
    pins.forEach((pin, i) => pin.setAttribute('aria-pressed', String(i === index)));
    const copy = el('div', 'stack', el('h3', '', point.title));
    if (point.date) copy.append(el('p', 'meta', `Дата фото · ${point.date}`));
    if (point.status) copy.append(el('p', 'meta', point.status));
    copy.append(el('p', '', point.description));
    card.replaceChildren(photo(point.photo, point.title), copy);
  }

  if (points.length) choose(0);
  host.append(scene, card);
}
