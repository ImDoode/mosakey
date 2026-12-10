// Простая локализация без библиотек.
// Язык: ?lang=en в адресе > сохранённый выбор > ru.
// Чтобы добавить язык: скопируйте ru.js в xx.js, переведите и добавьте его в DICTS.

import ru from './ru.js';
import en from './en.js';

const DICTS = { ru, en };
export const LANGS = Object.keys(DICTS);

function pickLang() {
  const q = new URLSearchParams(location.search).get('lang');
  if (q && DICTS[q]) { try { localStorage.setItem('mosakey:lang', q); } catch {} return q; }
  try { const s = localStorage.getItem('mosakey:lang'); if (s && DICTS[s]) return s; } catch {}
  return 'ru';
}

export const lang = pickLang();
export const dict = DICTS[lang];

// t('hero.title') или t('waitlist.ok', { email })
export function t(path, vars) {
  let v = path.split('.').reduce((o, k) => (o == null ? o : o[k]), dict);
  if (v == null) return path;
  if (typeof v === 'string' && vars) v = v.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  return v;
}

// Подставляет тексты в разметку: data-i18n (текст), data-i18n-html (с разметкой),
// data-i18n-attr="placeholder:waitlist.placeholder; aria-label:nav.cta".
export function applyI18n(root = document) {
  document.documentElement.lang = lang;
  document.title = t('meta.title');
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('meta.description'));
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
  root.querySelectorAll('[data-i18n-attr]').forEach(el => {
    el.dataset.i18nAttr.split(';').forEach(pair => {
      const [attr, key] = pair.split(':').map(s => s.trim());
      if (attr && key) el.setAttribute(attr, t(key));
    });
  });
}

export function setLang(l) {
  try { localStorage.setItem('mosakey:lang', l); } catch {}
  const u = new URL(location.href); u.searchParams.set('lang', l); location.href = u.toString();
}
