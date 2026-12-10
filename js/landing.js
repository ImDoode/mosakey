// Лендинг: списки из словаря, 3D-модель со сценариями экрана по шагам,
// e-ink обновление блоков, лист ожидания.

import { t, dict, lang, setLang } from './i18n/index.js';
import { createViewer } from './viewer.js';
const N = dict.screen.entries.length;

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

export function initLanding() {
  renderLists();
  initLang();
  initRefresh();
  initWaitlist();
  $('#replay').addEventListener('click', () => {
    try { localStorage.removeItem('mosakey:intro-seen'); } catch {}
    location.href = location.pathname + (lang !== 'ru' ? `?lang=${lang}` : '');
  });
  initStage();
  initTopBg();
}

// ---------- подложка шапки: тёмная, когда под шапкой тёмная секция ----------
function initTopBg() {
  const bg = $('.top-bg'), under = new Set();
  const io = new IntersectionObserver(entries => {
    for (const e of entries) e.isIntersecting ? under.add(e.target) : under.delete(e.target);
    bg.classList.toggle('dark', under.size > 0);
  }, { rootMargin: '0px 0px -99% 0px' }); // тонкая полоса у верха окна
  document.querySelectorAll('.night').forEach(s => io.observe(s));
}

// ---------- списки из словаря ----------
function renderLists() {
  $('#facts').replaceChildren(...dict.hero.facts.map(f => el('li', '', f)));
  $('#zeros').replaceChildren(...dict.zero.items.map(([n, w]) => { const li = el('li'); li.append(el('b', '', n), el('span', '', w)); return li; }));
  $('#specRows').replaceChildren(...dict.specs.rows.map(([k, v], i) => {
    const r = el('div', 'row'); r.append(el('i', '', String(i + 1).padStart(2, '0')), el('dt', '', k), el('dd', '', v)); return r;
  }));
  $('#faqList').replaceChildren(...dict.faq.items.map(([q, a], i) => {
    const d = el('details'); if (i === 0) d.open = true;
    d.append(el('summary', '', q), el('p', '', a)); return d;
  }));
}

function initLang() {
  document.querySelectorAll('.lang button').forEach(b => {
    b.setAttribute('aria-current', String(b.dataset.lang === lang));
    b.addEventListener('click', () => b.dataset.lang !== lang && setLang(b.dataset.lang));
  });
}

// ---------- e-ink обновление при появлении блока ----------
function initRefresh() {
  if (reduce) return;
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('refresh');
      io.unobserve(e.target);
      setTimeout(() => e.target.classList.remove('refresh'), 400);
    }
  }, { threshold: 0.25 });
  document.querySelectorAll('.eink').forEach(n => io.observe(n));
}

// ---------- лист ожидания ----------
// Пока только фронт: submitWaitlist нужно будет заменить на запрос к бэкенду.
async function submitWaitlist(email) {
  // TODO: await fetch('/api/waitlist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, lang }) });
  await new Promise(r => setTimeout(r, 400));
}
function initWaitlist() {
  const form = $('#waitForm'), msg = $('#waitMsg');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const email = form.email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = t('waitlist.bad'); msg.className = 'msg bad'; form.email.focus(); return; }
    form.querySelector('button').disabled = true;
    await submitWaitlist(email);
    msg.textContent = t('waitlist.ok', { email }); msg.className = 'msg';
    form.reset(); form.querySelector('button').disabled = false;
  });
}

// ---------- 3D и сценарии экрана ----------
function initStage() {
  const host = $('#viewer');
  let viewer;
  try {
    viewer = createViewer(host, { font: "'Golos Text', sans-serif", strings: dict.screen, reduceMotion: reduce });
  } catch (err) {
    console.warn('WebGL недоступен', err);
    host.closest('.stage__view').style.display = 'none';
    return;
  }
  document.fonts.ready.then(() => viewer.setScreen({}));

  // сцена рисуется только когда видна
  new IntersectionObserver(([e]) => viewer.setActive(e.isIntersecting)).observe($('.stage'));

  // Сценарии: каждый получает helpers и возвращает функцию остановки
  let userTouched = false;
  const timers = [];
  const after = (ms, fn) => timers.push(setTimeout(fn, ms));
  const every = (ms, fn) => timers.push(setInterval(fn, ms));
  const clear = () => { timers.forEach(id => { clearTimeout(id); clearInterval(id); }); timers.length = 0; };
  const passDots = $('#passDots'), passField = $('#passField');

  const scenes = {
    hero() {
      viewer.setScreen({ mode: 'list', sel: 0 }, { refresh: true });
      if (reduce) return;
      every(1700, () => {
        if (userTouched) return;
        const sel = (viewer.getScreen().sel + 1) % N;
        viewer.pressKey('down'); viewer.setScreen({ sel });
      });
    },
    sync() {
      viewer.setScreen({ mode: 'sync', count: 0 }, { refresh: true });
      let n = 0;
      every(reduce ? 10 : 45, () => { if (n < 48) viewer.setScreen({ count: ++n }); });
    },
    pin() {
      const loop = () => {
        viewer.setScreen({ mode: 'pin', digits: 0 }, { refresh: true });
        [1, 2, 3, 4].forEach(d => after(450 * d, () => { viewer.pressKey(d % 2 ? 'up' : 'down'); viewer.setScreen({ digits: d }); }));
        after(2400, () => { viewer.pressKey('ok'); viewer.setScreen({ mode: 'list', sel: 0 }, { refresh: true }); });
        after(4200, loop);
      };
      loop();
    },
    send() {
      const loop = () => {
        passDots.textContent = ''; passField.classList.remove('active');
        viewer.setScreen({ mode: 'list', sel: 0 }, { refresh: true });
        after(900, () => { viewer.pressKey('ok'); viewer.setScreen({ mode: 'detail', sel: 0 }, { refresh: true }); });
        after(1900, () => {
          viewer.pressKey('ok'); passField.classList.add('active');
          let i = 0;
          const STEPS = 14;
          const tick = setInterval(() => {
            i++; passDots.textContent = '•'.repeat(i);
            viewer.setScreen({ mode: 'sending', progress: i / STEPS });
            if (i >= STEPS) clearInterval(tick);
          }, 70);
          timers.push(tick);
        });
        after(5200, loop);
      };
      loop();
    },
    lock() {
      const loop = () => {
        viewer.setScreen({ mode: 'pin', digits: 0 }, { refresh: true });
        let k = 0;
        for (let attempt = 0; attempt < 2; attempt++) {
          [1, 2, 3, 4].forEach(d => after((k += 260), () => { viewer.pressKey('up'); viewer.setScreen({ mode: 'pin', digits: d }); }));
          after((k += 420), () => viewer.setScreen({ mode: 'pin', digits: 0 }, { refresh: true }));
        }
        after((k += 300), () => viewer.setScreen({ mode: 'locked' }, { refresh: true }));
        after(k + 3200, loop);
      };
      loop();
    },
  };

  let current = '';
  function activate(pose) {
    if (pose === current) return;
    current = pose; clear(); passField.classList.remove('active');
    viewer.setPose(pose);
    scenes[pose]?.();
  }

  // какой блок сейчас в центре экрана
  const chapters = [...document.querySelectorAll('.chapter[data-pose]')];
  const io = new IntersectionObserver(entries => {
    const vis = entries.filter(e => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (vis) activate(vis.target.dataset.pose);
  }, { rootMargin: '-40% 0px -40% 0px' });
  chapters.forEach(c => io.observe(c));
  activate('hero');

  // кнопки на модели работают в первом блоке
  viewer.onKey(id => {
    if (current !== 'hero') return;
    userTouched = true;
    const s = viewer.getScreen();
    if (s.mode === 'list') {
      if (id === 'up') viewer.setScreen({ sel: (s.sel + N - 1) % N });
      if (id === 'down') viewer.setScreen({ sel: (s.sel + 1) % N });
      if (id === 'ok') viewer.setScreen({ mode: 'detail' }, { refresh: true });
    } else if (id === 'back' || id === 'ok') {
      viewer.setScreen({ mode: 'list' }, { refresh: true });
    }
  });
}
