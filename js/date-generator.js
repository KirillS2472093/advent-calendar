import { config } from './config.js';
import { storage } from './auth.js';
import { copyText } from './reminder.js';

export function mountGenerator(host, ui, signal) {
  const { el, button, notify } = ui;
  const categories = config.dateIdeas;
  const outputs = categories.map(() => el('strong', '', '—'));
  const slots = el('div', 'slots', ...categories.map((category, i) =>
    el('div', 'slot', el('span', 'meta', category.title), outputs[i])));
  const status = el('p', 'meta');
  status.setAttribute('role', 'status');
  const manual = el('textarea', 'manual-copy');
  manual.readOnly = true;
  manual.hidden = true;
  manual.setAttribute('aria-label', 'Сценарий для ручного копирования');
  let result = [];
  let timer = 0;
  try { result = JSON.parse(storage.get('date-result') || '[]'); } catch {}
  if (!Array.isArray(result) || !result.every(value => typeof value === 'string')) result = [];

  const spin = button('Крутить', roll, 'primary');
  const copy = button('Скопировать результат', async () => {
    const text = categories.map((category, i) => `${category.title} — ${result[i]}`).join('\n');
    if (await copyText(text)) notify('Сценарий свидания скопирован.');
    else {
      manual.value = text;
      manual.hidden = false;
      manual.focus();
      manual.select();
    }
  });
  const random = category => category.options[Math.floor(Math.random() * category.options.length)] || '—';
  const display = values => outputs.forEach((output, i) => { output.textContent = values[i] || '—'; });

  function roll() {
    manual.hidden = true;
    const chosen = categories.map(random);
    spin.disabled = true;
    copy.disabled = true;
    let turns = 0;

    function finish() {
      slots.classList.remove('spinning');
      result = chosen;
      storage.set('date-result', JSON.stringify(result));
      display(result);
      spin.disabled = false;
      copy.disabled = false;
      status.textContent = `Сценарий готов. ${result.join(', ')}.`;
    }

    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish();
      return;
    }

    slots.classList.add('spinning');
    timer = setInterval(() => {
      turns++;
      if (turns >= 9) {
        clearInterval(timer);
        finish();
      } else {
        display(categories.map(random));
      }
    }, 75);
  }

  copy.disabled = result.length !== categories.length || !categories.length;
  spin.disabled = !categories.length;
  display(result);
  host.append(slots, el('div', 'actions', spin, copy), status, manual);
  signal.addEventListener('abort', () => clearInterval(timer), { once: true });
}
