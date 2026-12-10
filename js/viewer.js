// 3D-сцена с моделью Mosakey для лендинга.
// createViewer(host, opts) -> { setScreen, setPose, pressKey, onKey, setActive }

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildDevice, drawScreen, TEX } from './device.js';

// Положения устройства для разных блоков страницы (повороты в радианах)
export const POSES = {
  hero: { x: 1.32, y: -0.28, z: 0.16, s: 1 },
  sync: { x: 1.2, y: 0.42, z: -0.18, s: 1 },
  pin: { x: 1.42, y: 0.0, z: 0.0, s: 1.05 },
  send: { x: 1.18, y: -0.32, z: 0.12, s: 1 },
  lock: { x: 0.95, y: 0.62, z: 0.38, s: 1 },
};

export function createViewer(host, { font, strings, reduceMotion = false }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.7;
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(-5, 8, 10); scene.add(key);

  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  camera.position.set(0, 0, 22);

  // экран
  const cv = document.createElement('canvas'); cv.width = TEX.w; cv.height = TEX.h;
  const ctx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  let screenState = { mode: 'list', sel: 0 };
  const paint = () => { drawScreen(ctx, screenState, font, strings); tex.needsUpdate = true; };

  const dev = buildDevice(THREE, tex);
  const pivot = new THREE.Group(); pivot.rotation.order = 'YXZ'; pivot.add(dev.group); scene.add(pivot);
  paint();

  // позы и вращение мышью
  let pose = POSES.hero;
  const cur = { x: pose.x, y: pose.y, z: pose.z, s: 1 };
  const drag = { yaw: 0, pitch: 0, active: false, lastX: 0, lastY: 0, released: 0, moved: 0 };
  const el = renderer.domElement;
  el.style.touchAction = 'pan-y';

  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  const pick = (e) => {
    const r = el.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    return ray.intersectObject(dev.group, true).find(h => h.object.userData.key)?.object.userData.key;
  };
  let keyHandler = null;

  el.addEventListener('pointerdown', e => {
    drag.active = true; drag.lastX = e.clientX; drag.lastY = e.clientY; drag.moved = 0;
    el.setPointerCapture?.(e.pointerId);
  });
  el.addEventListener('pointermove', e => {
    if (drag.active) {
      const dx = e.clientX - drag.lastX, dy = e.clientY - drag.lastY;
      drag.lastX = e.clientX; drag.lastY = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
      drag.yaw += dx * 0.01;
      if (e.pointerType === 'mouse') drag.pitch = Math.max(-0.8, Math.min(0.8, drag.pitch + dy * 0.008));
    } else if (e.pointerType === 'mouse') {
      el.style.cursor = pick(e) ? 'pointer' : 'grab';
    }
  });
  const end = e => {
    if (!drag.active) return;
    drag.active = false; drag.released = performance.now();
    if (drag.moved < 6 && keyHandler) { const k = pick(e); if (k) { pressKey(k); keyHandler(k); } }
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', () => { drag.active = false; drag.released = performance.now(); });

  // нажатие показываем подсветкой кнопки, положение не трогаем
  const pressed = {};
  function pressKey(id) {
    if (!dev.keys[id]) return;
    pressed[id] = performance.now();
  }
  function glowKeys(now) {
    for (const id in pressed) {
      const pad = dev.keys[id].userData.pad;
      const t = (now - pressed[id]) / 450;            // затухание за 450 мс
      pad.material.emissiveIntensity = t >= 1 ? 0 : 0.9 * (1 - t) * (1 - t);
      if (t >= 1) delete pressed[id];
    }
  }

  // размер
  const fit = () => {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // устройство (около 8 единиц) должно помещаться по меньшей стороне
    const need = 10.5, vFov = THREE.MathUtils.degToRad(camera.fov);
    const distH = need / 2 / Math.tan(vFov / 2);
    const distW = need / 2 / (Math.tan(vFov / 2) * camera.aspect);
    camera.position.z = Math.max(distH, distW);
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(fit); ro.observe(host); fit();

  // цикл рендера только когда сцена видна
  let active = true, t0 = performance.now();
  function frame(now) {
    if (!active) return;
    const t = (now - t0) / 1000;
    const k = reduceMotion ? 1 : 0.06;
    for (const a of ['x', 'y', 'z', 's']) cur[a] += (pose[a] - cur[a]) * k;
    if (!drag.active && now - drag.released > 1800) { drag.yaw *= 0.94; drag.pitch *= 0.94; }
    const idle = reduceMotion ? 0 : 1;
    pivot.rotation.set(cur.x + drag.pitch + Math.sin(t * 0.7) * 0.03 * idle, cur.y + drag.yaw + Math.sin(t * 0.5) * 0.06 * idle, cur.z);
    pivot.position.y = Math.sin(t * 0.9) * 0.08 * idle;
    pivot.scale.setScalar(cur.s);
    glowKeys(now);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  let flashT;
  return {
    setScreen(next, { refresh = false } = {}) {
      screenState = { ...screenState, ...next };
      clearTimeout(flashT);
      if (refresh && !reduceMotion) {
        const real = screenState;
        screenState = { ...real, flash: true }; paint(); screenState = real;
        flashT = setTimeout(paint, 90);
      } else paint();
    },
    getScreen: () => screenState,
    setPose(name) { pose = POSES[name] || POSES.hero; },
    pressKey,
    onKey(fn) { keyHandler = fn; },
    setActive(v) {
      if (v === active) return;
      active = v; if (v) requestAnimationFrame(frame);
    },
  };
}
