import { config } from './config.js?v=1d31d9d';

function audioControl(source, loop, ui, signal, onState = () => {}) {
  const { el, button } = ui;
  const audio = new Audio();
  audio.preload = 'none';
  audio.loop = loop;
  audio.src = source;
  const label = loop ? 'Включить фоновый звук' : 'Воспроизвести';
  const status = el('p', 'meta');
  status.setAttribute('role', 'status');
  status.hidden = true;

  function update() {
    const playing = !audio.paused && !audio.ended;
    toggle.textContent = playing ? 'Пауза' : label;
    onState(playing);
  }

  const toggle = button(label, async () => {
    if (!audio.paused) {
      audio.pause();
      return;
    }
    if (document.hidden || signal.aborted) return;
    try {
      status.hidden = true;
      if (audio.error) audio.load();
      await audio.play();
      if (signal.aborted || document.hidden) audio.pause();
    } catch (error) {
      if (signal.aborted || document.hidden || error?.name === 'AbortError') return;
      status.textContent = audio.error ? `Аудиофайл недоступен: ${source}` : 'Звук не запустился. Попробуй ещё раз.';
      status.hidden = false;
    }
  }, 'primary');

  for (const event of ['playing', 'pause', 'ended', 'error']) {
    audio.addEventListener(event, update, { signal });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) audio.pause();
  }, { signal });
  window.addEventListener('pagehide', () => audio.pause(), { signal });
  signal.addEventListener('abort', () => {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }, { once: true });
  return { toggle, status };
}

export function mountRest(host, ui, signal) {
  const { toggle, status } = audioControl(config.audio.ambient, true, ui, signal);
  host.append(ui.el('p', 'rest-message', 'Жди до понедельника'), toggle, status);
}

export function mountPlayer(host, ui, signal) {
  const { el, photo } = ui;
  const disc = el('div', 'vinyl', photo(config.photos.vinyl, 'Обложка пластинки'));
  const tonearm = el('div', 'tonearm');
  tonearm.setAttribute('aria-hidden', 'true');
  const deck = el('div', 'vinyl-deck', disc, tonearm);
  const { toggle, status } = audioControl(config.audio.track, false, ui, signal,
    playing => deck.classList.toggle('playing', playing));
  const notes = el('ul', 'track-notes', ...config.track.notes.map(note => el('li', '', note)));
  host.append(el('div', 'player', deck,
    el('div', 'stack', el('h3', '', config.track.title), toggle, status, notes)));
}
