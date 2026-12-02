import { config, days } from './config.js';
import { localDate } from './date.js';

export const prefix = 'advent-2026:';
const memory = new Map();

export const storage = {
  get(key) {
    try { return localStorage.getItem(prefix + key) ?? memory.get(key) ?? null; }
    catch { return memory.get(key) ?? null; }
  },
  set(key, value) {
    memory.set(key, String(value));
    try { localStorage.setItem(prefix + key, String(value)); } catch {}
  },
  remove(key) {
    memory.delete(key);
    try { localStorage.removeItem(prefix + key); } catch {}
  },
};

export function isAdmin() {
  return config.adminModeEnabled && storage.get('admin') === '1';
}

export function mountAccount(dialog, ui, actions) {
  const { el, button } = ui;
  let simulation = '';
  let resetArmed = false;

  function render() {
    const close = button('Закрыть', () => dialog.close(), 'quiet');
    dialog.replaceChildren(el('div', 'section-head', el('h2', '', 'Аккаунт'), close));
    dialog.querySelector('h2').id = 'account-title';
    dialog.append(el('p', '', isAdmin() ? 'Администратор' : 'Гость / Получатель'));
    if (!config.adminModeEnabled) return;

    if (!isAdmin()) {
      const form = el('form', 'stack');
      const pin = el('input');
      Object.assign(pin, { type: 'password', inputMode: 'numeric', required: true, autocomplete: 'off' });
      const submit = button('Войти', null, 'primary');
      submit.type = 'submit';
      const error = el('p', 'feedback');
      error.setAttribute('role', 'status');
      form.append(el('label', 'stack', 'PIN администратора', pin), submit, error);
      form.onsubmit = event => {
        event.preventDefault();
        if (pin.value !== config.adminPin) {
          error.textContent = 'PIN не подошёл.';
          return;
        }
        storage.set('admin', '1');
        actions.refresh();
        render();
        dialog.querySelector('button').focus();
      };
      dialog.append(form);
      return;
    }

    const form = el('form', 'stack');
    const date = el('input');
    Object.assign(date, { type: 'date', required: true, value: simulation });
    const apply = button('Симулировать дату', null, 'primary');
    apply.type = 'submit';
    form.append(el('label', 'stack', 'Дата симуляции', date), el('div', 'actions', apply,
      button('Вернуть текущую дату', () => {
        simulation = '';
        date.value = '';
        actions.simulate(null);
      })));
    form.onsubmit = event => {
      event.preventDefault();
      const value = localDate(date.value);
      if (!value) return;
      simulation = date.value;
      actions.simulate(value);
      dialog.close();
    };
    const select = el('select');
    for (const day of days) {
      const option = el('option', '', `${day.date.slice(8)} декабря · ${day.title}`);
      option.value = day.date;
      select.append(option);
    }

    const reset = button('Сбросить интерактивы', () => {
      if (!resetArmed) {
        resetArmed = true;
        reset.textContent = 'Подтвердить сброс';
        return;
      }
      resetArmed = false;
      actions.reset();
      reset.textContent = 'Сбросить интерактивы';
    });
    dialog.append(form, el('div', 'stack', el('label', 'stack', 'Просмотр окошка', select),
      button('Открыть окошко', () => {
        dialog.close();
        actions.preview(select.value);
      })), el('div', 'actions', reset, button('Выйти', () => {
      storage.remove('admin');
      simulation = '';
      actions.simulate(null, true);
      render();
      dialog.querySelector('button').focus();
    })));
  }

  dialog.addEventListener('close', () => { resetArmed = false; });
  return () => {
    if (dialog.open) return;
    render();
    dialog.showModal();
  };
}
