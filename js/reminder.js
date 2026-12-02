import { config, days } from './config.js?v=1d31d9d';
import { localDate, longDate } from './date.js';

const encoder = new TextEncoder();
const escapeIcs = value => String(value).replaceAll('\\', '\\\\')
  .replace(/\r\n|\r|\n/g, '\\n').replaceAll(',', '\\,').replaceAll(';', '\\;');
const utcStamp = date => date.toISOString().replace(/[-:]|\.\d{3}/g, '');

function fold(line) {
  let octets = 0;
  let output = '';
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (octets + size > 75) {
      output += '\r\n ';
      octets = 1;
    }
    output += char;
    octets += size;
  }
  return output;
}

export function reminderFor(afterDate) {
  const day = days.find(item => item.kind !== 'rest' && item.date > afterDate);
  if (!day) return null;
  const { hour, minute, advanceMinutes } = config.reminder;
  const start = localDate(day.date, hour, minute);
  const end = new Date(start.getTime() + 15 * 60_000);
  const alarm = new Date(start.getTime() - advanceMinutes * 60_000);
  const site = new URL('./', location.href);
  const label = `Адвент-календарь · ${day.title}`;
  const formatTime = date => date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  const description = `${longDate.format(start)}, ${formatTime(start)} — «${day.title}».\n${site.href}`;
  const text = `Напоминание на ${longDate.format(alarm)}, ${formatTime(alarm)}.\n${description}`;
  return { day, start, end, alarm, site, label, description, text };
}

export function buildIcs(event, generatedAt = new Date()) {
  const { day, start, end, alarm, site, label, description } = event;
  const uid = `advent-${day.date}-${encodeURIComponent(site.pathname)}@${site.hostname || 'localhost'}`;
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//December for Two//Advent 2026//RU',
    'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${utcStamp(generatedAt)}`,
    `DTSTART:${utcStamp(start)}`, `DTEND:${utcStamp(end)}`, `SUMMARY:${escapeIcs(label)}`,
    `DESCRIPTION:${escapeIcs(description)}`, `URL:${site.href}`, 'BEGIN:VALARM',
    `TRIGGER;VALUE=DATE-TIME:${utcStamp(alarm)}`, 'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcs(label)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR',
  ].map(fold).join('\r\n') + '\r\n';
}

function download(event) {
  const file = new Blob([buildIcs(event)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = `advent-${event.day.date}.ics`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export async function copyText(value) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const focused = document.activeElement;
    const field = document.createElement('textarea');
    field.value = value;
    field.className = 'clipboard-input';
    field.readOnly = true;
    document.body.append(field);
    field.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch {}
    field.remove();
    focused?.focus();
    return copied;
  }
}

export function reminderControls(event, ui, { downloadFile = true } = {}) {
  if (!event) return null;
  const { el, button, notify } = ui;
  const google = new URL('https://calendar.google.com/calendar/render');
  google.search = new URLSearchParams({
    action: 'TEMPLATE', text: event.label, dates: `${utcStamp(event.start)}/${utcStamp(event.end)}`,
    details: event.text,
  }).toString();

  const alternate = el('a', 'button', downloadFile ? 'Google Календарь' : 'Добавить в календарь');
  Object.assign(alternate, { href: google.href, target: '_blank', rel: 'noopener noreferrer' });
  const controls = downloadFile ? el('div', 'reminder-actions',
    button('Напомнить о сюрпризе', () => {
      download(event);
      notify('Файл .ics скачивается. Также можно открыть Google Календарь.');
    }, 'primary'), alternate) : el('div', 'actions', alternate);
  const container = el('div', 'reminder-controls', controls);
  if (config.reminder.webhookUrl) {
    const send = button('Отправить напоминание', async () => {
      send.disabled = true;
      try {
        const response = await fetch(config.reminder.webhookUrl, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: event.label, startsAt: event.start.toISOString(),
            remindAt: event.alarm.toISOString(), url: event.site.href, text: event.text }),
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) throw new Error('Ошибка сервиса');
        notify('Напоминание отправлено.');
      } catch {
        notify('Не удалось отправить. Можно скачать .ics или открыть Google Календарь.');
      } finally {
        send.disabled = false;
      }
    });
    container.append(send);
  }
  return container;
}
