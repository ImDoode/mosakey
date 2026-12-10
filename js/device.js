// Mosakey: процедурная 3D-модель устройства и рисование его экрана.
// Единицы: 1 = 10 мм. Корпус 48 × 78 × 9 мм.
// buildDevice(THREE, texture) возвращает группу с корпусом, экраном и кнопками.
// drawScreen(ctx, state, font, s) рисует экран (s - строки из словаря, раздел screen).

export const DIM = { W: 4.8, L: 7.8, H: 0.9 };
export const SCREEN = { w: 3.5, h: 3.9, v: 1.45 };   // область e-ink; v - смещение к верхнему торцу
export const TEX = { w: 875, h: 975 };                 // размер текстуры экрана, тот же aspect
export const BUTTONS = [
  { id: 'back', u: -1.5 }, { id: 'up', u: -0.5 }, { id: 'down', u: 0.5 }, { id: 'ok', u: 1.5 },
];
const BTN_V = -2.35;

// Пример данных на экране (выдуманы)
export const ENTRIES = [
  { site: 'github.com', login: 'e.rymarev' },
  { site: 'mail.yandex.ru', login: 'e.rymarev' },
  { site: 'gosuslugi.ru', login: '+7 *** ***-**-12' },
  { site: 'Wi-Fi дома', login: 'mosakey-5G' },
  { site: 'ozon.ru', login: 'e.rymarev@ya.ru' },
  { site: 'Сбербанк Онлайн', login: 'e.rymarev' },
];

const C = { ink: '#1c1c1a', bg: '#dfddd5', mid: '#6b6a65' };

// ---------- экран ----------
export function drawScreen(ctx, state, font, s) {
  const W = TEX.w, H = TEX.h, p = W * 0.05;
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  if (state.flash) { ctx.fillStyle = C.ink; ctx.fillRect(0, 0, W, H); return; }
  ctx.textBaseline = 'middle';
  const F = (w, k) => `${w} ${H * k}px ${font}`;
  const right = (txt, x, y) => ctx.fillText(txt, x - ctx.measureText(txt).width, y);

  // шапка: замок, имя, батарея
  const hh = H * 0.1;
  ctx.fillStyle = C.ink;
  ctx.fillRect(p, hh * 0.52, 26, 22);
  ctx.lineWidth = 5; ctx.strokeStyle = C.ink;
  ctx.beginPath(); ctx.arc(p + 13, hh * 0.52, 9, Math.PI, 0); ctx.stroke();
  ctx.font = F(400, 0.045); ctx.fillText('Mosakey', p + 44, hh * 0.6);
  ctx.lineWidth = 4; ctx.strokeRect(W - p - 62, hh * 0.38, 54, 30);
  ctx.fillRect(W - p - 8, hh * 0.47, 7, 12);
  ctx.fillRect(W - p - 56, hh * 0.38 + 6, 36, 18);
  ctx.fillRect(p, hh + 6, W - 2 * p, 4);
  const fy = H * 0.915;
  ctx.fillRect(p, fy - H * 0.045, W - 2 * p, 3);
  const footer = (l, r) => { ctx.fillStyle = C.ink; ctx.font = F(400, 0.036); if (l) ctx.fillText(l, p, fy); if (r) right(r, W - p, fy); };
  const big = (txt, y, k = 0.072) => { ctx.fillStyle = C.ink; ctx.font = F(700, k); ctx.fillText(txt, p, y); };
  const small = (txt, y, col = C.mid) => { ctx.fillStyle = col; ctx.font = F(400, 0.042); ctx.fillText(txt, p, y); };
  const list = s.entries || ENTRIES;
  const e = list[state.sel || 0];

  switch (state.mode) {
    case 'sync': {
      big(s.syncTitle, hh + H * 0.13, 0.062);
      small(s.syncText, hh + H * 0.27);
      ctx.fillStyle = C.ink; ctx.font = F(700, 0.2);
      ctx.fillText(String(state.count ?? 0), p, hh + H * 0.45);
      // полоса прогресса
      const bw = W - 2 * p, prog = Math.min(1, (state.count ?? 0) / 48);
      ctx.lineWidth = 4; ctx.strokeRect(p, hh + H * 0.62, bw, 34);
      ctx.fillRect(p + 6, hh + H * 0.62 + 6, (bw - 12) * prog, 22);
      footer('', '');
      return;
    }
    case 'pin': {
      big(s.pinTitle, hh + H * 0.15);
      const n = 4, d = W * 0.13, gap = (W - 2 * p - n * d) / (n - 1), y = hh + H * 0.4;
      for (let i = 0; i < n; i++) {
        const x = p + i * (d + gap) + d / 2;
        ctx.beginPath(); ctx.arc(x, y, d * 0.36, 0, Math.PI * 2);
        if (i < (state.digits ?? 0)) ctx.fill(); else { ctx.lineWidth = 5; ctx.stroke(); }
      }
      footer(s.select, s.enter);
      return;
    }
    case 'locked': {
      // большой замок
      const cx = W / 2, cy = hh + H * 0.3;
      ctx.fillRect(cx - 80, cy, 160, 120);
      ctx.lineWidth = 22; ctx.beginPath(); ctx.arc(cx, cy, 52, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = C.bg; ctx.fillRect(cx - 9, cy + 40, 18, 44);
      ctx.fillStyle = C.ink; ctx.font = F(700, 0.07);
      const t1 = s.lockedTitle; ctx.fillText(t1, cx - ctx.measureText(t1).width / 2, hh + H * 0.6);
      ctx.fillStyle = C.mid; ctx.font = F(400, 0.042);
      const t2 = s.lockedText; ctx.fillText(t2, cx - ctx.measureText(t2).width / 2, hh + H * 0.69);
      footer('', '');
      return;
    }
    case 'detail':
    case 'sending': {
      big(e.site, hh + H * 0.1);
      small(s.login, hh + H * 0.22); ctx.fillStyle = C.ink; ctx.font = F(400, 0.055); ctx.fillText(e.login, p, hh + H * 0.29);
      small(s.password, hh + H * 0.4); ctx.fillStyle = C.ink; ctx.font = F(700, 0.055); ctx.fillText('••••••••••', p, hh + H * 0.47);
      if (state.mode === 'sending') {
        const bw = W - 2 * p, prog = state.progress ?? 0;
        small(prog >= 1 ? s.sent : s.sending, hh + H * 0.6, C.ink);
        ctx.lineWidth = 4; ctx.strokeRect(p, hh + H * 0.65, bw, 30);
        ctx.fillRect(p + 6, hh + H * 0.65 + 6, (bw - 12) * prog, 18);
      }
      footer(s.back, s.enter);
      return;
    }
    default: { // list
      const ih = H * 0.17, y0 = hh + 14, vis = 4, sel = state.sel || 0;
      const top = Math.min(Math.max(0, sel - 1), list.length - vis);
      for (let i = 0; i < vis; i++) {
        const k = top + i, it = list[k], y = y0 + i * ih, on = k === sel;
        if (on) { ctx.fillStyle = C.ink; ctx.fillRect(p - 10, y + 4, W - 2 * p + 4, ih - 8); }
        ctx.fillStyle = on ? C.bg : C.ink; ctx.font = F(on ? 700 : 400, 0.062);
        ctx.fillText(it.site, p, y + ih * 0.36);
        ctx.fillStyle = on ? C.bg : C.mid; ctx.font = F(400, 0.04);
        ctx.fillText(it.login, p, y + ih * 0.72);
        if (on) { ctx.fillStyle = C.bg; ctx.font = F(400, 0.045); ctx.fillText('▶', W - p - 52, y + ih * 0.5); }
      }
      ctx.fillStyle = C.mid;
      ctx.fillRect(W - p + 4, y0 + (top / list.length) * vis * ih, 4, (vis / list.length) * vis * ih);
      footer(s.select, s.enter);
    }
  }
}

// ---------- 3D ----------
function rrect(THREE, w, h, r) {
  const sh = new THREE.Shape(), x = -w / 2, y = -h / 2;
  sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r);
  sh.lineTo(x + w, y + h - r); sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  sh.lineTo(x + r, y + h); sh.quadraticCurveTo(x, y + h, x, y + h - r);
  sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y);
  return sh;
}

// плоская деталь на верхней грани; (u, v) = (поперёк, вдоль к экрану)
function onTop(THREE, geo, u, v, lift, mat, name) {
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(u, DIM.H + lift, -v);
  m.name = name;
  return m;
}

export function buildDevice(THREE, screenTexture = null) {
  const g = new THREE.Group(); g.name = 'Mosakey';
  const { W, L, H } = DIM, bev = 0.24;

  const bodyMat = new THREE.MeshPhysicalMaterial({ name: 'body', color: 0x2f3134, roughness: 0.6, clearcoat: 0.15, clearcoatRoughness: 0.5 });
  const bezelMat = new THREE.MeshPhysicalMaterial({ name: 'bezel', color: 0x121314, roughness: 0.22, clearcoat: 0.6 });
  const einkMat = new THREE.MeshStandardMaterial({ name: 'eink', color: 0xffffff, roughness: 0.9, map: screenTexture });
  const glassMat = new THREE.MeshPhysicalMaterial({ name: 'glass', color: 0xffffff, roughness: 0.04, transparent: true, opacity: 0.08 });
  const keyMat = new THREE.MeshPhysicalMaterial({ name: 'key', color: 0x2c2e31, roughness: 0.52 });
  const printMat = new THREE.MeshStandardMaterial({ name: 'print', color: 0xf2f2ee, roughness: 0.6 });
  const portMat = new THREE.MeshStandardMaterial({ name: 'port', color: 0x050505, roughness: 0.4, metalness: 0.3 });
  const portInMat = new THREE.MeshStandardMaterial({ name: 'port-tongue', color: 0x6a6c70, roughness: 0.35, metalness: 0.8 });

  // корпус
  const bodyGeo = new THREE.ExtrudeGeometry(rrect(THREE, W - 2 * bev, L - 2 * bev, 0.42), {
    depth: H - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 10, curveSegments: 20,
  });
  bodyGeo.rotateX(-Math.PI / 2); bodyGeo.translate(0, bev, 0);
  bodyGeo.computeVertexNormals();
  const body = new THREE.Mesh(bodyGeo, bodyMat); body.name = 'body';
  g.add(body);

  // экран
  const S = SCREEN;
  g.add(onTop(THREE, new THREE.ShapeGeometry(rrect(THREE, S.w + 0.34, S.h + 0.34, 0.12), 8), 0, S.v, 0.002, bezelMat, 'bezel'));
  const screen = onTop(THREE, new THREE.PlaneGeometry(S.w, S.h), 0, S.v, 0.004, einkMat, 'screen');
  g.add(screen);
  g.add(onTop(THREE, new THREE.PlaneGeometry(S.w + 0.3, S.h + 0.3), 0, S.v, 0.007, glassMat, 'glass'));

  // USB-C на верхнем торце (торец со стороны экрана, z = -L/2)
  const port = new THREE.Mesh(new THREE.ShapeGeometry(rrect(THREE, 0.9, 0.32, 0.15), 10), portMat);
  port.rotation.y = Math.PI; port.position.set(0, H / 2, -L / 2 - 0.003); port.name = 'usb-c';
  const tongue = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.07), portInMat);
  tongue.rotation.y = Math.PI; tongue.position.set(0, H / 2, -L / 2 - 0.005); tongue.name = 'usb-c-tongue';
  g.add(port, tongue);

  // кнопки: подложка + напечатанный символ
  const keys = {};
  const tri = (pts) => { const sh = new THREE.Shape(); sh.moveTo(...pts[0]); sh.lineTo(...pts[1]); sh.lineTo(...pts[2]); sh.closePath(); return new THREE.ShapeGeometry(sh); };
  const sym = {
    back: () => tri([[-0.16, 0], [0.13, 0.16], [0.13, -0.16]]),
    up: () => tri([[0, 0.16], [0.16, -0.13], [-0.16, -0.13]]),
    down: () => tri([[0, -0.16], [-0.16, 0.13], [0.16, 0.13]]),
    ok: () => new THREE.RingGeometry(0.1, 0.17, 40),
  };
  for (const b of BUTTONS) {
    const k = new THREE.Group(); k.name = 'key-' + b.id;
    // свой материал у каждой кнопки, чтобы подсвечивать нажатую отдельно
    const pad = onTop(THREE, new THREE.CircleGeometry(0.4, 48), 0, 0, 0.001, keyMat.clone(), 'pad-' + b.id);
    pad.material.emissive.set(0x7fb8ff); pad.material.emissiveIntensity = 0;
    k.userData.pad = pad;
    const mark = onTop(THREE, sym[b.id](), 0, 0, 0.003, printMat, 'mark-' + b.id);
    pad.position.x = pad.position.z = mark.position.x = mark.position.z = 0;
    pad.userData.key = mark.userData.key = b.id;
    k.add(pad, mark);
    k.position.set(b.u, 0, -BTN_V);
    g.add(k); keys[b.id] = k;
  }
  // центр модели в начале координат
  g.children.forEach(c => { c.position.y -= H / 2; });
  return { group: g, keys, screen };
}
