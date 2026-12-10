// Интро: загрузка -> терминал «взлома» с лентой утечек -> «ДОСТУП ПОЛУЧЕН» ->
// выключение монитора -> слоган -> e-ink вспышка -> лендинг.
// Ничего не взламывается: всё это постановка из текста и CSS.
//
// Все длительности в мс собраны в TIMING, тексты - в словаре (js/i18n/*.js, раздел intro и feed).

import { t, dict } from './i18n/index.js';

export const TIMING = {
  boot: 2600,                                    // загрузка
  feedAt: [300, 2500, 4500, 6200, 7700, 8900],   // когда появляются посты ленты
  breach: 2000,                                  // от поста «СРОЧНО» (взлом 1Password) до «ДОСТУП ПОЛУЧЕН»
  final: 1800,                                   // «ДОСТУП ПОЛУЧЕН»
  crtOff: 700,                                   // гаснет экран
  after: 2300,                                   // «Так утекают пароли…»
  tagline: 2800,                                 // слоган
};

// терминал работает до последнего поста ленты и ещё TIMING.breach после него
TIMING.hack = Math.max(...TIMING.feedAt) + TIMING.breach;

const STOP = Symbol('stop');
const rand = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const pick = arr => arr[rand(0, arr.length - 1)];
const hex = n => Array.from({ length: n }, () => rand(0, 255).toString(16).padStart(2, '0')).join(' ');
const ip = () => `185.71.${rand(10, 99)}.${rand(2, 254)}`;
const fmt = n => n.toLocaleString(document.documentElement.lang === 'ru' ? 'ru-RU' : 'en-US');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function runIntro() {
  return new Promise(resolve => {
    const L = dict.intro;
    const root = document.createElement('div');
    root.className = 'intro';
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = `
      <div class="crt">
        <div class="boot glow"></div>
        <div class="term">
          <div class="console glow"><div class="log"></div></div>
          <aside class="feed">
            <header><span>${esc(L.feedTitle)}</span><span class="live">${esc(L.feedLive)}</span></header>
            <div class="posts"></div>
          </aside>
        </div>
        <div class="alerts"></div>
        <div class="final"><h1>${esc(L.finalTitle)}</h1><p><b class="count">0</b> ${esc(L.finalCount)}</p></div>
      </div>
      <div class="after"><div class="line"></div><p class="tag"><span>${esc(L.tagline1)}</span><span>${esc(L.tagline2)}</span></p></div>
      <button class="skip" type="button">${esc(L.skip)}<kbd>Esc</kbd></button>`;
    document.body.appendChild(root);

    const $ = s => root.querySelector(s);
    const crt = $('.crt'), boot = $('.boot'), term = $('.term'), log = $('.log'),
      posts = $('.posts'), alerts = $('.alerts'), final = $('.final'), after = $('.after');

    let stopped = false, finished = false, start = 0;
    const timers = new Set();
    const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };
    const sleep = ms => new Promise((res, rej) => later(() => (stopped ? rej(STOP) : res()), ms));
    // ускорение: к концу терминала всё происходит в ~4 раза быстрее
    const speed = () => 1 + Math.min(1, (performance.now() - start) / TIMING.hack) * 3;
    const wait = ms => sleep(ms / speed());

    // ---------- завершение ----------
    function done(fast) {
      if (finished) return; finished = true; stopped = true;
      timers.forEach(clearTimeout); timers.clear();
      removeEventListener('keydown', onKey);
      try { localStorage.setItem('mosakey:intro-seen', '1'); } catch {}
      root.classList.add(fast ? 'fade-out' : 'flash-out');
      document.documentElement.classList.remove('intro-on');
      setTimeout(() => { root.remove(); resolve(); }, fast ? 360 : 520);
    }
    const onKey = e => { if (e.key === 'Escape') done(true); };
    addEventListener('keydown', onKey);
    $('.skip').addEventListener('click', () => done(true));

    // ---------- 1. загрузка ----------
    async function bootSeq() {
      const lines = L.boot;
      const per = (TIMING.boot - 400) / lines.length;
      let text = '';
      for (const raw of lines) {
        if (raw.includes('{mem}')) {
          for (let m = 0; m <= 65536; m += 4096) {
            boot.textContent = text + raw.replace('{mem}', String(m)) + (m === 65536 ? ' OK' : '');
            await sleep(per / 18);
          }
          text += raw.replace('{mem}', '65536') + ' OK\n';
        } else {
          text += raw + '\n';
          boot.textContent = text;
          await sleep(per);
        }
      }
      boot.classList.add('cursor');
      await sleep(400);
      boot.remove();
    }

    // ---------- 2. терминал ----------
    const MAX_LINES = 160;
    function out(text, cls = '') {
      const d = document.createElement('div');
      if (cls) d.className = cls;
      d.textContent = text;
      log.appendChild(d);
      while (log.childElementCount > MAX_LINES) log.firstElementChild.remove();
      return d;
    }
    async function cmd(text) {
      const d = out(L.prompt + ' ', 'cmd');
      for (const ch of text) { d.textContent += ch; await wait(rand(18, 45)); }
      await wait(160);
    }
    // first = true: основной текст («доступ запрещён/разрешён»), иначе случайный вариант
    function alert(kind, first = false) {
      const list = L.alerts[kind];
      const [code, text] = first ? list[0] : pick(list);
      const a = document.createElement('div');
      a.className = 'alert ' + kind;
      a.innerHTML = `<small>${esc(ip())} :: ${esc(code)}</small>${esc(text)}`;
      a.style.left = rand(4, 42) + '%';
      a.style.top = rand(10, 62) + '%';
      alerts.appendChild(a);
      later(() => a.remove(), 900 / speed());
    }

    async function hackScript() {
      const host = ip();
      await cmd(`nmap -sS -T5 -p- ${host.replace(/\.\d+$/, '.0/24')}`);
      out(L.lines.scan, 'dim');
      for (const p of [22, 80, 443, 3306, 5432, 8080]) { out(`${p}/tcp   open   ${{ 22: 'ssh', 80: 'http', 443: 'https', 3306: 'mysql', 5432: 'postgresql', 8080: 'http-proxy' }[p]}`); await wait(70); }
      out(L.lines.found.replace('{n}', '6'), 'ok');
      await cmd(`ssh admin@${host}`);
      out(L.lines.pass + '********');
      await wait(250); out('Permission denied (publickey,password).', 'err'); alert('deny', true);
      await wait(500);

      await cmd(`hydra -l admin -P rockyou2024.txt ssh://${host} -t 64`);
      out(L.lines.brute, 'dim');
      const words = ['qwerty123', '123456789', 'password1', 'iloveyou', 'dragon2024', 'admin@123', 'letmein!', 'sunshine', 'P@ssw0rd', 'masha1999', 'zaq12wsx', 'football'];
      for (let i = 0; i < 26; i++) {
        out(`[ssh] ${L.lines.tried} ${fmt(rand(1e5, 9e6))}  login: admin  password: ${pick(words)}`, i % 5 === 4 ? 'err' : '');
        await wait(55);
      }
      out(`[22][ssh] host: ${host}   login: admin   password: Summer2019!`, 'ok'); alert('grant', true);
      await wait(400);

      await cmd('mysqldump -h db.internal --all-databases users > users.sql');
      out(L.lines.dump, 'dim');
      const bar = out('');
      for (let p = 0; p <= 100; p += 4) {
        const n = Math.round(p / 4);
        bar.textContent = `[${'#'.repeat(n)}${'.'.repeat(25 - n)}] ${String(p).padStart(3)}%  ${fmt(Math.round(p * 12043.31))} ${L.lines.records}`;
        if (p === 48) alert('deny');
        if (p === 72) alert('grant');
        await wait(70);
      }
      await cmd('./decrypt --vault users.sql --gpu --threads 4096');
      out(L.lines.decrypt, 'dim');
      for (let i = 0; ; i++) {
        out(`0x${rand(0, 0xffffff).toString(16).padStart(8, '0')}  ${hex(innerWidth < 760 ? 6 : 16)}`, 'hex');
        if (i % 4 === 0) out(`  ${pick(['admin', 'kirill', 'olga.v', 'support', 'root', 'ivan_p', 'anna', 'dev'])}@${pick(['mail.ru', 'gmail.com', 'yandex.ru', 'corp.local'])} : ${pick(words)}`, 'ok');
        if (i % 9 === 5) alert(Math.random() < 0.6 ? 'deny' : 'grant');
        await wait(70);
      }
    }

    function feedSeq() {
      dict.feed.forEach((p, i) => later(() => {
        const a = document.createElement('article');
        a.className = 'post' + (p.urgent ? ' urgent' : '');
        a.innerHTML = `<div class="meta"><span>${p.urgent ? `<span class="flag">${esc(L.urgent)}</span> ` : ''}${esc(p.date)}</span><span>${esc(p.tag)}</span></div><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p>`;
        posts.prepend(a);
        if (p.urgent) shaking = true;               // взлом 1Password: экран начинает трястись
      }, TIMING.feedAt[i] ?? i * 1500));
    }

    let heating = true, shaking = false;
    function heatLoop() {
      if (stopped || !heating) { root.classList.remove('shake'); return; }
      const k = Math.min(1, (performance.now() - start) / TIMING.hack);
      crt.style.setProperty('--heat', (k * k).toFixed(3));
      root.classList.toggle('shake', shaking);
      requestAnimationFrame(heatLoop);
    }

    // ---------- 3-6. финал и переход ----------
    async function ending() {
      root.classList.remove('shake');
      final.classList.add('on');
      const c = final.querySelector('.count'), target = 1248;
      const t0 = performance.now();
      await new Promise(res => {
        const step = () => {
          if (finished) return res();
          const k = Math.min(1, (performance.now() - t0) / (TIMING.final * 0.6));
          c.textContent = fmt(Math.round(target * k));
          k < 1 ? requestAnimationFrame(step) : res();
        };
        step();
      });
      await sleep(TIMING.final * 0.4);
      crt.classList.add('off');
      await sleep(TIMING.crtOff + 250);
      // «Так утекают пароли»
      const line = after.querySelector('.line');
      for (const ch of L.after) { line.textContent += ch; await sleep(32); }
      await sleep(Math.max(300, TIMING.after - L.after.length * 32));
      line.classList.add('fade'); line.style.opacity = '0';
      await sleep(400); line.remove();
      // слоган
      const [s1, s2] = after.querySelectorAll('.tag span');
      s1.classList.add('on'); await sleep(800);
      s2.classList.add('on'); await sleep(TIMING.tagline);
      done(false);
    }

    (async () => {
      try {
        await bootSeq();
        term.classList.add('on');
        start = performance.now();
        feedSeq(); heatLoop();
        const hack = hackScript().catch(e => { if (e !== STOP) throw e; });
        await new Promise(res => later(res, TIMING.hack));
        // остановить терминал, не трогая финал
        stopped = true; heating = false;
        await hack;
        stopped = false;
        alerts.innerHTML = '';
        await ending();
      } catch (e) {
        if (e !== STOP) { console.error(e); done(true); }
      }
    })();
  });
}

// Нужно ли показывать интро: только при первом визите, ?intro=1 - показать всегда.
export function shouldPlayIntro() {
  const q = new URLSearchParams(location.search).get('intro');
  if (q === '1') return true;
  if (q === '0') return false;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try { return !localStorage.getItem('mosakey:intro-seen'); } catch { return true; }
}
