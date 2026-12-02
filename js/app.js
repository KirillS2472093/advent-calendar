import { config, days } from './config.js?v=1d31d9d';
import { countdown, dateKey, localDate, longDate, now, syncTime } from './date.js';
import { isAdmin, mountAccount, storage } from './auth.js';
import { reminderControls, reminderFor } from './reminder.js?v=1d31d9d';
import { mountFun, mountSnow } from './fun.js';
import { mountMap } from './map.js';
import { mountScratch } from './scratch.js';
import { mountSnowglobe } from './snowglobe.js?v=1d31d9d';
import { mountPlayer, mountRest } from './player.js?v=1d31d9d';
import { mountChat } from './chat.js';
import { mountGenerator } from './date-generator.js';

const $ = selector => document.querySelector(selector);
const dayGrid = $('#day-grid');
const detail = $('#day-detail');
const toast = $('#toast');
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
  const layer = document.querySelector('dialog[open]') || document.body;
  if (toast.parentElement !== layer) layer.append(toast);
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

function renderOverview() {
  const today = days.find(day => day.date === currentKey);
  const future = days.find(day => day.date > currentKey);
  nextOpening = future ? localDate(future.date) : null;
  const active = document.activeElement?.dataset.day;
  dayGrid.replaceChildren(...days.map(day => {
    const unlocked = available(day);
    const date = localDate(day.date);
    const state = day.date === currentKey && ready ? 'Сегодня' : (unlocked ? 'Открыто' : 'Закрыто');
    const card = button('', () => openDay(day), `day-card ${unlocked ? 'unlocked' : 'locked'}`);
    if (day.kind === 'rest') card.classList.add('weekend');
    if (ready && !unlocked && day === future) card.classList.add('next-cell');
    card.dataset.day = day.date;
    card.setAttribute('aria-label', `${longDate.format(date)}. ${unlocked ? day.title + '. ' : ''}${state}`);
    if (unlocked) card.setAttribute('aria-haspopup', 'dialog');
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
  openingDate.textContent = ready && nextOpening
    ? `${simulated ? 'Симуляция · ' : ''}${longDate.format(nextOpening)} · по твоему времени`
    : 'Уточняем расписание…';
  openingClock.hidden = ready && !future;
  if (nextOpening) openingClock.dateTime = nextOpening.toISOString();
  else openingClock.removeAttribute('datetime');
  const reminder = ready ? reminderControls(reminderFor(currentKey), ui) : null;
  const reminderSlot = $('#timer-reminder');
  reminderSlot.hidden = !reminder;
  reminderSlot.replaceChildren(...(reminder ? [reminder] : []));
}

function addDetailClock(host) {
  detailClock = el('time', 'digits');
  detailClock.setAttribute('aria-label', 'Время до Нового года');
  host.append(el('div', 'new-year-timer', el('p', 'eyebrow', 'До боя курантов'), detailClock));
}

function mountDay(day, host, signal) {
  const implementations = {
    start() {
      host.append(el('p', 'intro', 'Привет! Здесь тебя ждут маленькие сюрпризы и тёплые воспоминания. Сегодня начинается наш декабрьский отсчёт.'));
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
        open: () => openDay(following),
      });
    },
    plans: () => mountMap(host, config.plans, ui),
    generator: () => mountGenerator(host, ui, signal),
    ocean() {
      host.append(el('p', 'intro', 'Здесь, в «Океане», началась наша история.'),
        photo(config.photos.ocean, 'Общее фото из «Океана»'));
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

function clearDay() {
  cleanup?.abort();
  cleanup = null;
  detailClock = null;
  if (toast.parentElement === detail) {
    toast.hidden = true;
    document.body.append(toast);
  }
  detail.replaceChildren();
}

function renderDay() {
  clearDay();
  cleanup = new AbortController();
  const day = selected;
  const heading = el('h2', '', day.title);
  heading.id = 'day-heading';
  heading.tabIndex = -1;
  const close = button('×', () => detail.close(), 'quiet day-close');
  close.setAttribute('aria-label', 'Закрыть');
  const label = `${longDate.format(localDate(day.date))} · День ${days.indexOf(day) + 1}`;
  detail.append(el('div', 'day-dialog-head', el('div', 'stack', el('p', 'eyebrow', label), heading), close));
  const content = el('div', `day-content ${day.kind === 'rest' ? 'is-rest' : ''}`);
  detail.append(content);
  mountDay(day, content, cleanup.signal);
  if (day.date === currentKey || day.kind === 'rest') {
    // Напоминание относится только к будущему событию, даже при просмотре прошлых выходных.
    const after = day.date > currentKey ? day.date : currentKey;
    const event = reminderFor(after);
    const controls = reminderControls(event, ui, { downloadFile: day.kind !== 'rest' });
    if (controls) content.append(controls);
  }
  if (!detail.open) detail.showModal();
  detail.scrollTop = 0;
  heading.focus({ preventScroll: true });
}

detail.addEventListener('close', () => {
  if (detail.open) return;
  const day = selected;
  selected = null;
  clearDay();
  updateSelectedCard();
  if (day) dayGrid.querySelector(`[data-day="${day.date}"]`)?.focus({ preventScroll: true });
});

function updateSelectedCard() {
  for (const card of dayGrid.children) {
    if (card.dataset.day === selected?.date) card.setAttribute('aria-expanded', 'true');
    else card.removeAttribute('aria-expanded');
  }
}

function openDay(day) {
  if (!ready && !isAdmin()) {
    notify('Проверяем дату. Попробуй через секунду.');
    return;
  }
  if (!available(day)) {
    fun.locked(longDate.format(localDate(day.date)));
    return;
  }
  selected = day;
  renderDay();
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
    const previousKey = displayedKey;
    displayedKey = key;
    renderOverview();
    if (detail.open && !available(selected)) detail.close();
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
  simulate(date) {
    simulated = date && isAdmin() ? { start: date, since: performance.now() } : null;
    tick(true);
  },
  preview(date) { openDay(days.find(day => day.date === date)); },
  reset() {
    for (const key of ['scratch-strokes', 'scratch-complete', 'globe-wish', 'date-result']) {
      storage.remove(key);
    }
    fun.reset();
    if (detail.open) renderDay();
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
