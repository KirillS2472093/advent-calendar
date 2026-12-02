import { config, days } from './config.js';
import { countdown, dateKey, localDate, longDate, now, syncTime } from './date.js';
import { isAdmin, mountAccount, storage } from './auth.js';
import { reminderControls, reminderFor } from './reminder.js';
import { mountFun, mountSnow } from './fun.js';
import { mountMap } from './map.js';
import { mountScratch } from './scratch.js';
import { mountSnowglobe } from './snowglobe.js';
import { mountPlayer, mountRest } from './player.js';
import { mountChat } from './chat.js';
import { mountGenerator } from './date-generator.js';

const $ = selector => document.querySelector(selector);
const dayGrid = $('#day-grid');
const detail = $('#day-detail');
const board = $('#ocean-board');
const openingClock = $('#next-cell-clock');
const newYear = localDate('2027-01-01');
const weekday = new Intl.DateTimeFormat('ru-RU', { weekday: 'short' });
let toastTimer = 0;
let ready = false;
let simulated = null;
let selected = null;
let displayedKey = '';
let currentKey = dateKey(now());
let nextOpening = null;
let cleanup = null;
let detailClock = null;
let detailsDirty = false;
let refreshSequence = 0;
let lastCheck = 0;

function el(tag, className = '', ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

function button(label, action, style = '') {
  const node = el('button', style, label);
  node.type = 'button';
  if (action) node.addEventListener('click', action);
  return node;
}

function photo(src, alt, variant = '') {
  const placeholder = el('div', 'photo-fallback', el('span', '', '✧'), el('small', '', 'Фото появится здесь'));
  placeholder.setAttribute('aria-hidden', 'true');
  const frame = el('div', `photo ${variant}`, placeholder);
  frame.setAttribute('role', 'img');
  frame.setAttribute('aria-label', alt);
  if (src) {
    const image = el('img');
    image.alt = '';
    image.decoding = 'async';
    image.onload = () => { frame.classList.add('has-photo'); };
    image.onerror = () => image.remove();
    image.src = src;
    frame.append(image);
  }
  return frame;
}

function notify(message) {
  const toast = $('#toast');
  clearTimeout(toastTimer);
  toast.hidden = false;
  toast.textContent = message;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4100);
}

const ui = { el, button, notify, photo };
const fun = mountFun(ui);
mountSnow();

for (const dialog of document.querySelectorAll('dialog')) {
  let backdropPress = false;
  const outside = event => {
    const rect = dialog.getBoundingClientRect();
    return event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right
      || event.clientY < rect.top || event.clientY > rect.bottom);
  };
  dialog.addEventListener('pointerdown', event => { backdropPress = outside(event); });
  dialog.addEventListener('click', event => {
    if (backdropPress && outside(event)) dialog.close();
    backdropPress = false;
  });
}

function available(day) {
  return Boolean(day && (isAdmin() || (ready && day.date <= currentKey)));
}

function renderMosaic() {
  // При симуляции показываем прогресс на выбранную дату. Админ при этом может открыть любое окошко.
  const total = days.reduce((sum, day) => sum + ((ready || simulated) && day.date <= currentKey
    ? day.fragments || 0 : 0), 0);
  $('#ocean-count').textContent = `${total} из 10 фрагментов`;
  board.setAttribute('aria-label', `Общее фото из «Океана», открыто ${total} из 10 фрагментов`);
  board.style.removeProperty('aspect-ratio');
  const tiles = Array.from({ length: 10 }, (_, index) =>
    el('span', index < total ? 'tile revealed' : 'tile', index < total ? '✧' : String(index + 1)));
  board.replaceChildren(...tiles);

  if (!total || !config.photos.ocean) return;
  const photoAsset = new Image();
  photoAsset.onload = () => {
    if (!tiles[0].isConnected) return;
    board.style.aspectRatio = photoAsset.naturalWidth + ' / ' + photoAsset.naturalHeight;
    tiles.forEach((tile, index) => {
      if (!tile.classList.contains('revealed')) return;
      tile.textContent = '';
      tile.style.backgroundImage = `url("${photoAsset.src.replaceAll('"', '%22')}")`;
      tile.style.backgroundSize = '500% 200%';
      tile.style.backgroundPosition = `${index % 5 * 25}% ${index >= 5 ? 100 : 0}%`;
    });
  };
  photoAsset.src = config.photos.ocean;
}

function renderOverview() {
  const today = days.find(day => day.date === currentKey);
  const future = days.find(day => day.date > currentKey);
  nextOpening = future ? localDate(future.date) : null;
  const active = document.activeElement?.dataset.day;
  dayGrid.replaceChildren(...days.map(day => {
    const unlocked = available(day);
    const date = localDate(day.date);
    const state = day.date === currentKey && ready ? 'Сегодня' : (unlocked ? 'Открыто' : 'Закрыто');
    const card = button('', () => openDay(day, true), `day-card ${unlocked ? 'unlocked' : 'locked'}`);
    if (day.kind === 'rest') card.classList.add('weekend');
    if (ready && !unlocked && day === future) card.classList.add('next-cell');
    card.dataset.day = day.date;
    card.setAttribute('aria-label', `${longDate.format(date)}. ${unlocked ? day.title + '. ' : ''}${state}`);
    if (day.date === selected?.date) card.setAttribute('aria-expanded', 'true');
    if (state === 'Сегодня') card.setAttribute('aria-current', 'date');
    const title = el('span', unlocked ? 'day-title' : 'day-title spoiler', unlocked ? day.title : '');
    if (!unlocked) title.setAttribute('aria-hidden', 'true');
    const icon = el('span', 'day-icon', day.icon);
    icon.setAttribute('aria-hidden', 'true');
    card.append(el('span', 'day-top', el('span', 'day-number', day.date.slice(8)),
      icon), title,
    el('span', 'day-state', `${weekday.format(date)} · ${state}`));
    return card;
  }));
  if (active) dayGrid.querySelector(`[data-day="${active}"]`)?.focus({ preventScroll: true });
  $('#calendar-status').textContent = !ready ? 'Уточняем расписание…' : today
    ? `Сегодня · ${today.title}`
    : future ? `Первая ячейка · ${longDate.format(nextOpening)}` : 'Все ячейки открыты';
  $('#timer-title').textContent = ready && !future ? 'Все ячейки открыты' : 'До открытия следующей ячейки';
  const openingDate = $('#next-cell-date');
  openingDate.hidden = ready && !future;
  openingDate.textContent = ready && nextOpening ? `${simulated ? 'Симуляция · ' : ''}${longDate.format(nextOpening)}` : 'Уточняем расписание…';
  openingClock.hidden = ready && !future;
  if (nextOpening) openingClock.dateTime = nextOpening.toISOString();
  else openingClock.removeAttribute('datetime');
  const reminder = ready ? reminderControls(reminderFor(currentKey), ui, 'Напомнить о сюрпризе') : null;
  const reminderSlot = $('#timer-reminder');
  reminderSlot.hidden = !reminder;
  reminderSlot.replaceChildren(...(reminder ? [reminder] : []));
  renderMosaic();
}

function addDetailClock(host) {
  detailClock = el('time', 'digits');
  detailClock.setAttribute('aria-label', 'Время до Нового года');
  host.append(el('div', 'new-year-timer', el('p', 'eyebrow', 'До боя курантов'), detailClock));
}

function mountDay(day, host, signal) {
  const implementations = {
    start() {
      host.append(el('p', 'intro', 'Привет! Каждый рабочий день здесь будет ждать маленький сюрприз. Сегодня открывается первый кусочек нашего фото из «Океана».'));
      addDetailClock(host);
    },
    rest: () => mountRest(host, ui, signal),
    memories: () => mountMap(host, config.memories, ui),
    scratch: () => mountScratch(host, ui, signal),
    snowglobe: () => mountSnowglobe(host, ui, signal),
    player: () => mountPlayer(host, ui, signal),
    chat() {
      const following = days[days.indexOf(day) + 1];
      mountChat(host, ui, signal, {
        available: available(following),
        label: `Следующее окошко откроется ${longDate.format(localDate(following.date))}.`,
        open: () => openDay(following, true),
      });
    },
    plans: () => mountMap(host, config.plans, ui),
    generator: () => mountGenerator(host, ui, signal),
    ocean() {
      const complete = el('a', 'button primary', 'Посмотреть собранное фото');
      complete.href = '#ocean';
      host.append(el('p', 'intro', 'Здесь, в «Океане», началась наша история. Сегодня все кусочки снова вместе.'));
      if (currentKey < day.date && isAdmin()) host.append(photo(config.photos.ocean, 'Полное общее фото из «Океана»'));
      else host.append(complete);
      mountMap(host, config.memories.slice(0, 1), ui);
    },
    final() {
      host.append(photo(config.photos.newYear, 'Главное совместное фото'), el('p', 'intro', config.newYear.greeting));
      addDetailClock(host);
      const note = el('div', 'coupon', el('h3', '', 'Посылка и каникулы'),
        el('p', '', config.newYear.parcelHint), el('p', '', config.newYear.holidayPlans));
      if (config.newYear.parcelUrl) {
        const link = el('a', 'button', 'Открыть ссылку к посылке');
        const target = new URL(config.newYear.parcelUrl, location.href);
        if (['https:', 'http:'].includes(target.protocol)) {
          link.href = target.href;
          note.append(link);
        }
      }
      host.append(note);
    },
  };
  implementations[day.kind]();
}

function renderDay(scroll = false) {
  cleanup?.abort();
  cleanup = null;
  detailClock = null;
  detail.replaceChildren();
  detail.hidden = !available(selected);
  if (detail.hidden) return;
  cleanup = new AbortController();
  const day = selected;
  const heading = el('h2', '', day.title);
  heading.id = 'day-heading';
  heading.tabIndex = -1;
  const close = button('Закрыть ячейку', () => {
    selected = null;
    renderDay();
    updateSelectedCard();
    dayGrid.querySelector(`[data-day="${day.date}"]`)?.focus();
  }, 'quiet');
  const label = `${longDate.format(localDate(day.date))}${day.number ? ` · День ${day.number}` : ''}`;
  detail.append(el('div', 'section-head', el('div', 'stack', el('p', 'eyebrow', label), heading), close));
  const content = el('div', `day-content ${day.kind === 'rest' ? 'is-rest' : ''}`);
  detail.append(content);
  mountDay(day, content, cleanup.signal);
  if (day.date === currentKey || day.kind === 'rest') {
    // Напоминание относится только к будущему событию, даже при просмотре прошлых выходных.
    const after = day.date > currentKey ? day.date : currentKey;
    const event = reminderFor(after);
    const monday = day.kind === 'rest' && event?.start.getDay() === 1;
    const controls = reminderControls(event, ui, monday ? 'Напомнить в понедельник' : 'Напомнить о сюрпризе');
    if (controls) content.append(controls);
  }
  if (scroll) {
    heading.focus({ preventScroll: true });
    detail.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
}

function updateSelectedCard() {
  for (const card of dayGrid.children) {
    if (card.dataset.day === selected?.date) card.setAttribute('aria-expanded', 'true');
    else card.removeAttribute('aria-expanded');
  }
}

function openDay(day, scroll) {
  if (!ready && !isAdmin()) {
    notify('Проверяем дату. Попробуй через секунду.');
    return;
  }
  if (!available(day)) {
    fun.locked(longDate.format(localDate(day.date)));
    return;
  }
  selected = day;
  renderDay(scroll);
  updateSelectedCard();
  tick();
}

function clockNow() {
  if (!simulated) return now();
  return new Date(simulated.start.getTime() + (performance.now() - simulated.since));
}

function tick(force = false) {
  const current = clockNow();
  const key = dateKey(current);
  const changed = key !== displayedKey;
  currentKey = key;
  if (changed || force === true) {
    const wasToday = selected?.date === displayedKey;
    const previousKey = displayedKey;
    displayedKey = key;
    if (ready && (!available(selected) || (wasToday && changed))) selected = days.find(day => day.date === key) || null;
    renderOverview();
    if (selected || !detail.hidden) renderDay();
    if (ready && previousKey && changed && !simulated) refreshTime();
  }
  if (ready && nextOpening) {
    const remaining = countdown(nextOpening - current, true);
    if (openingClock.textContent !== remaining) openingClock.textContent = remaining;
  }
  if (detailClock) {
    const remaining = current >= newYear ? 'С Новым годом!' : countdown(newYear - current, true);
    if (detailClock.textContent !== remaining) detailClock.textContent = remaining;
  }
}

async function refreshTime() {
  const sequence = ++refreshSequence;
  lastCheck = Date.now();
  await syncTime();
  if (sequence !== refreshSequence) return;
  const first = !ready;
  ready = true;
  tick(first);
}

const openAccount = mountAccount($('#account-dialog'), ui, {
  refresh() { detailsDirty = true; },
  simulate(date, logout = false) {
    simulated = date && isAdmin() ? { start: date, since: performance.now() } : null;
    if (logout) selected = null;
    else if (date) selected = days.find(day => day.date === dateKey(date)) || null;
    tick(true);
  },
  preview(date) { openDay(days.find(day => day.date === date), true); },
  reset() {
    for (const key of ['scratch-strokes', 'scratch-complete', 'globe-wish', 'date-result']) {
      storage.remove(key);
    }
    fun.reset();
    renderDay();
    tick();
    notify('Состояния интерактивов сброшены.');
  },
});
$('#account-button').addEventListener('click', openAccount);
$('#account-dialog').addEventListener('close', () => {
  if (detailsDirty) {
    detailsDirty = false;
    tick(true);
  }
});

tick();
refreshTime();
setInterval(tick, 1000);
setInterval(refreshTime, 15 * 60_000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    tick();
    if (Date.now() - lastCheck > 60_000) refreshTime();
  }
});
