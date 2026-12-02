import { config } from './config.js';

const pad = number => String(number).padStart(2, '0');
let syncedTime = null;
let pending = null;

export function now() {
  if (!syncedTime) return new Date();
  const elapsed = performance.now() - syncedTime.monotonic;
  return new Date(syncedTime.utc + elapsed);
}

export function syncTime() {
  if (pending) return pending;
  pending = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const started = performance.now();

    try {
      const response = await fetch(config.timeApi, { signal: controller.signal, cache: 'no-store' });
      if (!response.ok) throw new Error('Время недоступно');
      const data = await response.json();
      const raw = data.utc_datetime || data.dateTime;
      if (typeof raw !== 'string') throw new Error('Некорректный ответ');
      const utc = Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw) ? raw : raw + 'Z');
      if (!Number.isFinite(utc)) throw new Error('Некорректная дата');
      syncedTime = { utc: utc + (performance.now() - started) / 2,
        monotonic: performance.now() };
    } catch {
      syncedTime = null;
    } finally {
      clearTimeout(timeout);
    }
  })().finally(() => { pending = null; });
  return pending;
}

export function dateKey(date) {
  return `${String(date.getFullYear()).padStart(4, '0')}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function localDate(key, hour = 0, minute = 0) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  const date = new Date(0);
  date.setFullYear(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  date.setHours(hour, minute, 0, 0);
  return dateKey(date) === key ? date : null;
}

export function nextMidnight(date) {
  const midnight = new Date(date);
  midnight.setDate(midnight.getDate() + 1);
  midnight.setHours(0, 0, 0, 0);
  return midnight;
}

export function countdown(ms, showDays = false) {
  let seconds = Math.max(0, Math.ceil(ms / 1000));
  const days = showDays ? Math.floor(seconds / 86400) : 0;
  if (days) seconds %= 86400;
  const clock = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(pad).join(':');
  return days ? `${days} дн. ${clock}` : clock;
}

export const longDate = new Intl.DateTimeFormat('ru-RU', {
  weekday: 'long', month: 'long', day: 'numeric',
});
