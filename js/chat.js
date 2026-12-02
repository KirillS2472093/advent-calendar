import { config } from './config.js';

export function mountChat(host, ui, signal, nextDay) {
  const { el, button, photo } = ui;
  const { episodes, contact, status } = config.chat;
  const panel = el('div', 'chat-shell');
  panel.hidden = true;
  const log = el('div', 'chat-log');
  log.setAttribute('role', 'log');
  log.setAttribute('aria-label', 'Переписка');
  log.tabIndex = 0;
  const open = button('Открыть Telegram', start, 'primary');
  open.setAttribute('aria-expanded', 'false');
  const fragment = el('h3');
  const typing = el('p', 'meta');
  typing.setAttribute('role', 'status');
  const screenshot = el('div', 'chat-screenshot');
  const playback = button('Пауза', togglePause);
  const speedButton = button('Скорость 1×', changeSpeed);
  const next = button('Следующий фрагмент', advanceEpisode);
  const nextDayButton = button('К следующему дню', () => nextDay.open(), 'primary');
  nextDayButton.hidden = true;
  const nextDayStatus = el('p', 'meta', nextDay.label);
  nextDayStatus.hidden = true;
  const account = el('div', 'chat-contact',
    photo(config.photos.chatAvatar, 'Аватар контакта', 'portrait'),
    el('div', 'stack', el('p', 'meta', 'Telegram'), el('strong', '', contact), el('p', 'meta', status)));
  panel.append(account, fragment, log, typing, screenshot,
    el('div', 'actions', playback, speedButton, next, nextDayButton), nextDayStatus);
  host.append(open, panel);

  let number = 0;
  let index = 0;
  let timer = 0;
  let delay = 0;
  let started = 0;
  let waiting = null;
  let paused = false;
  let speed = 1;

  function stopTimer() {
    if (!timer) return;
    clearTimeout(timer);
    timer = 0;
    delay = Math.max(0, delay - (performance.now() - started) * speed);
  }

  function runTimer() {
    if (paused || !waiting || signal.aborted) return;
    started = performance.now();
    timer = setTimeout(() => {
      timer = 0;
      const step = waiting;
      waiting = null;
      step();
    }, delay / speed);
  }

  function schedule(milliseconds, step) {
    stopTimer();
    delay = milliseconds;
    waiting = step;
    runTimer();
  }

  function togglePause() {
    if (paused) {
      paused = false;
      playback.textContent = 'Пауза';
      runTimer();
    } else {
      stopTimer();
      paused = true;
      playback.textContent = 'Продолжить';
    }
  }

  function changeSpeed() {
    stopTimer();
    speed = speed === 1 ? 2 : 1;
    speedButton.textContent = `Скорость ${speed}×`;
    runTimer();
  }

  function start() {
    open.setAttribute('aria-expanded', 'true');
    open.hidden = true;
    panel.hidden = false;
    showEpisode(0);
    playback.focus({ preventScroll: true });
  }

  function showEpisode(episodeNumber) {
    number = episodeNumber;
    index = 0;
    const episode = episodes[number];
    log.replaceChildren();
    screenshot.replaceChildren();
    fragment.textContent = episode.title;
    next.hidden = number + 1 >= episodes.length;
    if (episode.screenshot) {
      const details = el('details', '', el('summary', '', 'Скриншот переписки'),
        photo(episode.screenshot, `Скриншот · ${episode.title}`, 'chat-image'));
      screenshot.append(details);
    }
    showMessage();
  }

  function advanceEpisode() {
    stopTimer();
    waiting = null;
    if (number + 1 < episodes.length) showEpisode(number + 1);
  }

  function put(node) {
    log.append(node);
    log.scrollTop = log.scrollHeight;
  }

  function showMessage() {
    const episode = episodes[number];
    const message = episode.messages[index];
    if (message) {
      typing.textContent = message.side === 'in' ? `${contact} печатает…` : 'Печатаешь…';
      schedule(message.typingMs ?? 900, () => {
        typing.textContent = '';
        put(el('div', message.side === 'out' ? 'bubble outgoing' : 'bubble',
          el('p', '', message.text), el('span', 'bubble-time',
            message.time + (message.side === 'out' ? ' ✓✓' : ''))));
        index++;
        schedule(420, showMessage);
      });
      return;
    }

    typing.textContent = '';
    if (number + 1 < episodes.length) {
      if (episode.transition?.text) put(el('p', 'chat-transition', episode.transition.text));
      schedule(episode.transition?.pauseMs ?? 1200, advanceEpisode);
    } else {
      playback.disabled = true;
      speedButton.disabled = true;
      nextDayButton.hidden = !nextDay.available;
      nextDayStatus.hidden = nextDay.available;
    }
  }

  signal.addEventListener('abort', stopTimer, { once: true });
  if (!episodes.length) {
    open.disabled = true;
    host.append(el('p', 'meta', 'Здесь появится переписка.'));
  }
}
