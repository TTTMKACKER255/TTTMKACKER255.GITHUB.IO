import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CHAPTERS,
  LEVELS,
  byId,
  chapterLevels,
  chapterOpen,
  height,
  inGap,
  spans,
  random,
} from './levels.js';
import { BikePhysics, STEP, TRICKS } from './physics.js';
import {
  GROUPS,
  ITEMS,
  getItem,
  buildBike,
  treeModel,
  save,
  canSave,
  DAILY_COINS,
  dailyStatus,
  claimDaily,
  purchase,
  equip,
  settle,
} from './shopAndLocker.js?v=exo1';

const $ = (name) => document.getElementById(name);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pad = (n) => String(n).padStart(2, '0');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
function element(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}
let statusTimer;
function say(message) {
  $('status').textContent = message;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => {
    $('status').textContent = '';
  }, 3200);
}
function errorMessage(error) {
  const b = $('boot-error');
  b.hidden = false;
  b.textContent =
    'Could not open the 3D view. ' + error.message + ' Check the files or reload with WebGL 2 enabled.';
}
let tab = 'play',
  mode = 'menu',
  chapter = 0,
  selected = LEVELS[0],
  slot = 'bike',
  previewId = save.gear.bike;
let generation = 0,
  renderer,
  camera,
  reflection,
  garage,
  rig = null,
  trail = null,
  simulation = null,
  runId = '';
let accumulator = 0,
  lastFrame = 0,
  worldTime = 0,
  lastNotice = null,
  noticeUntil = 0,
  lastHUD = '';
let turn = 0.42,
  turnGoal = 0.42,
  garageStamp = '',
  yawDrag = null;
const held = { go: false, brake: false, back: false, forward: false };
const resetInput = () => {
  keys.clear();
  touches.clear();
  for (const key of Object.keys(held)) held[key] = false;
};
const keys = new Set(),
  touches = new Map();
function money() {
  document.querySelectorAll('.balance').forEach((n) => {
    n.textContent = String(save.coins);
  });
}
function setView(name) {
  document.body.dataset.view = name;
  $('play-view').hidden = name !== 'play';
  $('gear-view').hidden = name !== 'gear';
  $('ride-view').hidden = name !== 'ride';
  $('mast').hidden = name === 'ride';
  $('boot-error').hidden = true;
  document.querySelectorAll('.mast nav [data-tab]').forEach((b) => {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
}
function chart(level) {
  const canvas = element('canvas', 'profile');
  canvas.width = 320;
  canvas.height = 72;
  canvas.setAttribute('aria-hidden', 'true');
  const c = canvas.getContext('2d'),
    scale = 5.4;
  c.strokeStyle = '#c8cbb9';
  c.lineWidth = 1;
  for (let y = 16; y < 72; y += 18) {
    c.beginPath();
    c.moveTo(0, y + 0.5);
    c.lineTo(320, y + 0.5);
    c.stroke();
  }
  for (const [s, e] of spans(level)) {
    const a = clamp(s, 0, level.length),
      b = clamp(e, 0, level.length),
      x = (v) => (v / level.length) * 320,
      y = (v) => 58 - height(level, v) * scale;
    const line = new Path2D();
    line.moveTo(x(a), y(a));
    for (let v = a + 1; v < b; v += 1) line.lineTo(x(v), y(v));
    line.lineTo(x(b), y(b));
    const fill = new Path2D(line);
    fill.lineTo(x(b), 68);
    fill.lineTo(x(a), 68);
    fill.closePath();
    c.fillStyle = level.id === selected.id ? '#d3af78' : '#c9d3bf';
    c.fill(fill);
    c.strokeStyle = level.id === selected.id ? '#9f492d' : '#617567';
    c.lineWidth = 3;
    c.stroke(line);
  }
  return canvas;
}
function drawPlay() {
  const levels = chapterLevels(chapter),
    clears = levels.filter((l) => save.cleared.includes(l.id)).length,
    open = chapterOpen(chapter, save.cleared);
  const ch = CHAPTERS[chapter];
  $('chapter-name').replaceChildren(
    ...ch.name
      .toUpperCase()
      .split(' ')
      .flatMap((word, i) =>
        i ? [document.createElement('br'), document.createTextNode(word)] : [document.createTextNode(word)],
      ),
  );
  const forest = chapter === 1;
  const art = $('hero').querySelector('.gate-art');
  art.src = forest ? './assets/art/dirt-trails.webp' : './assets/art/start-gate.webp';
  art.alt = forest ? 'BMX rider above the pines at Forest Ridge' : 'Number 27 at the Red Mesa start gate';
  $('hero').classList.toggle('forest', forest);
  $('trail-title').textContent = ch.name;
  $('active-trail').textContent = selected.name;
  $('loadout-name').textContent = getItem(save.gear.outfit).name;
  $('feature-price').textContent = save.owned.includes('signal') ? 'Owned' : '$' + getItem('signal').price;
  $('use-trail').textContent = open ? 'Use trail' : 'Back to lobby';
  $('chapter-label').textContent = 'CHAPTER ' + pad(chapter + 1) + ' / 02';
  $('chapter-count').textContent = pad(chapter + 1) + ' / 02';
  $('chapter-region').textContent = ch.landscape;
  $('chapter-progress').textContent = open
    ? clears + ' of ' + levels.length + ' trails cleared'
    : 'Locked • clear all five Dirt Trails';
  const list = $('course-list');
  list.replaceChildren();
  list.style.setProperty('--count', levels.length);
  for (const l of levels) {
    const b = element('button', 'course');
    b.dataset.level = l.id;
    b.setAttribute('aria-pressed', String(l === selected));
    const header = element('span', 'course-head'),
      stamp = save.cleared.includes(l.id) ? '✓' : l === selected ? '●' : '';
    header.append(
      element('span', 'course-no', 'TRAIL ' + pad(l.number)),
      element('span', 'course-state' + (l === selected ? ' active' : ''), stamp),
    );
    const foot = element('span', 'course-foot');
    foot.append(element('span', '', l.grade), element('strong', '', l.target + ' pts'));
    b.append(header, chart(l), element('span', 'course-name', l.name), foot);
    list.append(b);
  }
  $('level-meta').textContent =
    selected.length +
    ' M  /  ' +
    (selected.gaps.length === 1 ? '1 GAP' : selected.gaps.length + ' GAPS') +
    '  /  BEST ' +
    (save.best[selected.id] || 0) +
    ' PTS';
  $('level-tip').textContent = open
    ? selected.tip
    : 'Clear every Dirt Trails score target to unlock this chapter.';
  $('choose-trail').disabled = $('show-controls').disabled = mode === 'loading';
  $('launch').disabled = !open || mode === 'loading';
  $('play-label').textContent = mode === 'loading' ? 'Loading…' : open ? 'Play' : 'Locked';
  drawRewards();
}
function drawRewards() {
  const { count, available } = dailyStatus();
  const list = $('reward-days');
  if (!list.children.length) {
    DAILY_COINS.forEach((amount, index) => {
      const card = element('div', 'reward');
      const top = element('span', 'reward-day', 'Day ' + (index + 1));
      const coins = element('span', 'coin-pile pile-' + Math.min(3, Math.floor(index / 2)));
      coins.setAttribute('aria-hidden', 'true');
      const value = element('b', 'reward-value', '$' + amount);
      const claim = element('button', 'reward-claim', 'Claim');
      claim.setAttribute('aria-label', 'Claim day ' + (index + 1) + ' reward of ' + amount + ' coins');
      claim.onclick = async () => {
        claim.disabled = true;
        try {
          const coins = await claimDaily();
          if (coins) say('Day ' + (index + 1) + ' claimed · +$' + coins);
        } finally {
          drawRewards();
        }
      };
      card.append(top, coins, value, claim);
      list.append(card);
    });
  }
  for (const [i, card] of [...list.children].entries()) {
    const ready = i === count && available;
    card.classList.toggle('ready', ready);
    card.classList.toggle('collected', i < count);
    card.querySelector('.reward-claim').hidden = !ready;
    card.querySelector('.reward-claim').disabled = !ready;
    card.querySelector('.reward-day').textContent = 'Day ' + (i + 1) + (i < count ? ' ✓' : '');
  }
  $('daily-status').textContent = available
    ? 'Day ' + (count + 1) + ' ready to claim'
    : 'Next claim at 00:00 UTC';
}
function watchRewardDate() {
  setTimeout(
    () => {
      if (tab === 'play' && mode === 'menu') drawRewards();
      watchRewardDate();
    },
    86400000 - (Date.now() % 86400000) + 100,
  );
}
watchRewardDate();
$('choose-trail').onclick = () => $('trail-dialog').showModal();
function switchChapter() {
  chapter = 1 - chapter;
  selected = chapterLevels(chapter)[0];
  drawPlay();
}
$('prev-chapter').onclick = switchChapter;
$('next-chapter').onclick = switchChapter;
$('course-list').onclick = (e) => {
  const b = e.target.closest('[data-level]');
  if (b) {
    selected = byId(b.dataset.level);
    drawPlay();
    $('course-list').querySelector('[aria-pressed=true]').focus({ preventScroll: true });
  }
};
$('show-controls').onclick = () => $('controls-dialog').showModal();
function clearRig() {
  if (rig) {
    rig.dispose();
    rig = null;
  }
  garageStamp = '';
}
function cleanRide() {
  if (trail) {
    trail.dispose();
    trail = null;
  }
  simulation = null;
  clearRig();
  resetInput();
}
function showTab(next, initialSlot = 'bike', initialItem) {
  const stamp = ++generation;
  tab = next;
  mode = 'menu';
  cleanRide();
  if ($('run-dialog').open) $('run-dialog').close();
  if ($('trail-dialog').open) $('trail-dialog').close();
  if (next === 'play') {
    setView('play');
    drawPlay();
    return;
  }
  setView('gear');
  slot = initialSlot;
  previewId = initialItem || save.gear[slot];
  drawGear();
  refreshGarage(stamp);
}
document.querySelectorAll('[data-tab]').forEach((b) => {
  b.onclick = () => showTab(b.dataset.tab, b.dataset.slot, b.dataset.preview);
});
function drawGear() {
  $('gear-title').textContent = tab === 'shop' ? 'Item Shop' : 'Locker';
  $('gear-intro').textContent =
    tab === 'shop'
      ? 'Inspect a part, then buy it with the coins you earn on the trail.'
      : 'Inspect your bike and equip the parts you own.';
  const groups = $('group-tabs');
  groups.replaceChildren();
  for (const [id, label] of Object.entries(GROUPS)) {
    const b = element('button', '', label);
    b.dataset.group = id;
    b.setAttribute('aria-pressed', String(id === slot));
    groups.append(b);
  }
  const items = ITEMS.filter((i) => i.slot === slot && (tab === 'shop' || save.owned.includes(i.id)));
  if (!items.some((i) => i.id === previewId)) previewId = save.gear[slot];
  const list = $('item-list');
  list.replaceChildren();
  for (const i of items) {
    const b = element('button', 'stock-item');
    b.dataset.item = i.id;
    b.setAttribute('aria-pressed', String(i.id === previewId));
    b.append(
      element('span', '', i.name),
      element(
        'small',
        '',
        save.gear[slot] === i.id ? 'Equipped' : save.owned.includes(i.id) ? 'Owned' : '$ ' + i.price,
      ),
    );
    list.append(b);
  }
  const i = getItem(previewId),
    owned = save.owned.includes(i.id),
    active = save.gear[slot] === i.id;
  $('part-name').textContent = i.name;
  $('part-detail').textContent = i.detail;
  const b = $('part-button');
  b.disabled = active || (!owned && save.coins < i.price);
  b.textContent = active
    ? 'Equipped'
    : owned
      ? 'Equip part'
      : save.coins < i.price
        ? 'Need $ ' + (i.price - save.coins) + ' more'
        : 'Buy  ·  $ ' + i.price;
}
$('group-tabs').onclick = (e) => {
  const b = e.target.closest('[data-group]');
  if (b) {
    slot = b.dataset.group;
    previewId = save.gear[slot];
    drawGear();
    refreshGarage(++generation);
  }
};
$('item-list').onclick = (e) => {
  const b = e.target.closest('[data-item]');
  if (b) {
    previewId = b.dataset.item;
    drawGear();
    refreshGarage(++generation);
  }
};
$('part-button').onclick = async () => {
  const id = previewId;
  const owned = save.owned.includes(id);
  $('part-button').disabled = true;
  say(await (owned ? equip(id) : purchase(id)));
};
window.addEventListener('gear-save', () => {
  money();
  if (tab === 'play' && mode === 'menu') drawPlay();
  else if (tab !== 'play') {
    drawGear();
    refreshGarage(++generation);
  }
});
$('rotate-left').onclick = () => {
  turnGoal -= Math.PI / 5;
};
$('rotate-right').onclick = () => {
  turnGoal += Math.PI / 5;
};
const port = $('garage-port');
port.onpointerdown = (e) => {
  yawDrag = { id: e.pointerId, x: e.clientX };
  port.setPointerCapture(e.pointerId);
};
port.onpointermove = (e) => {
  if (yawDrag?.id === e.pointerId) {
    turnGoal += (e.clientX - yawDrag.x) * 0.012;
    yawDrag.x = e.clientX;
  }
};
port.onlostpointercapture = () => {
  yawDrag = null;
};
port.onkeydown = (e) => {
  if (['ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
    turnGoal += e.code === 'ArrowLeft' ? -0.32 : 0.32;
  }
};

function setupRenderer(host) {
  if (!renderer) {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    camera = new T.PerspectiveCamera(38, 1, 0.07, 290);
    const pmrem = new T.PMREMGenerator(renderer),
      room = new RoomEnvironment();
    reflection = pmrem.fromScene(room, 0.025);
    pmrem.dispose();
    room.dispose();
    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (mode === 'ride') pauseRun();
      say('Graphics context lost. Reload to restore the 3D view.');
    });
  }
  if (renderer.domElement.parentNode !== host) host.append(renderer.domElement);
  resize(host);
}
function resize(host = renderer?.domElement.parentElement) {
  if (!renderer || !host || !host.clientWidth || !host.clientHeight) return;
  const w = host.clientWidth,
    h = host.clientHeight;
  renderer.setSize(w, h, false);
  renderer.domElement.style.width = w + 'px';
  renderer.domElement.style.height = h + 'px';
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
const observer = new ResizeObserver((entries) => {
  for (const e of entries) if (renderer?.domElement.parentNode === e.target) resize(e.target);
});
observer.observe(port);
observer.observe($('ride-port'));
function light(scene, garageMode = false) {
  const hemi = new T.HemisphereLight(
    garageMode ? 0xf8f2d5 : 0xe6f1e6,
    garageMode ? 0x8f9b88 : 0x936b52,
    garageMode ? 1.75 : 1.55,
  );
  scene.add(hemi);
  const sun = new T.DirectionalLight(garageMode ? 0xffe3bc : 0xffe1b4, garageMode ? 2.8 : 2.45);
  sun.position.set(-5, 9, 5);
  sun.castShadow = true;
  const b = garageMode ? 3.5 : 12;
  Object.assign(sun.shadow.camera, { left: -b, right: b, top: b, bottom: -b, near: 0.3, far: 60 });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.018;
  sun.shadow.bias = -0.00022;
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, sun.target);
  scene.environment = reflection.texture;
  scene.environmentIntensity = garageMode ? 0.8 : 0.52;
  return sun;
}
function makeGarage() {
  const scene = new T.Scene();
  scene.background = new T.Color('#cdd0bb');
  scene.fog = new T.FogExp2('#cdd0bb', 0.065);
  light(scene, true);
  const floor = new T.Mesh(
    new T.PlaneGeometry(90, 90),
    new T.MeshStandardMaterial({ color: '#a9b6a3', roughness: 0.91 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.54;
  floor.receiveShadow = true;
  scene.add(floor);
  const grid = new T.GridHelper(45, 90, '#819485', '#97a697');
  grid.position.y = -0.538;
  scene.add(grid);
  const deck = new T.Mesh(
    new T.CylinderGeometry(1.53, 1.6, 0.048, 96),
    new T.MeshStandardMaterial({ color: '#454f45', roughness: 0.66, metalness: 0.18 }),
  );
  deck.position.y = -0.545;
  deck.receiveShadow = true;
  scene.add(deck);
  const ring = new T.Mesh(
    new T.RingGeometry(1.405, 1.418, 96),
    new T.MeshBasicMaterial({ color: '#cba774', side: T.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.519;
  scene.add(ring);
  return scene;
}
async function refreshGarage(stamp) {
  if (tab === 'play') return;
  $('boot-error').hidden = true;
  port.setAttribute('aria-busy', 'true');
  const label = port.parentElement.querySelector('.stage-tag');
  label.textContent = 'Loading bike…';
  try {
    setupRenderer(port);
    garage ||= makeGarage();
    const gear = { ...save.gear, [slot]: previewId };
    const signature = JSON.stringify(gear);
    if (signature === garageStamp && rig) return;
    const next = await buildBike(gear);
    if (stamp !== generation || tab === 'play') {
      next.dispose();
      return;
    }
    clearRig();
    rig = next;
    garageStamp = signature;
    rig.root.position.y = 0.01;
    garage.add(rig.root);
    lastHUD = '';
    garageCamera();
    renderer.render(garage, camera);
  } catch (err) {
    if (stamp === generation) errorMessage(err);
  } finally {
    if (stamp === generation) {
      port.setAttribute('aria-busy', 'false');
      label.textContent = '3D inspection';
    }
  }
}
function garageCamera() {
  const helmet = slot === 'helmet',
    kit = slot === 'outfit';
  const distance = (helmet ? 1.28 : kit ? 2.43 : 3.1) * (camera.aspect < 0.95 ? 1.18 : 1);
  const focusY = helmet ? 1.04 : kit ? 0.59 : 0.36;
  const focusX = helmet ? 0.105 : 0;
  camera.fov = 37;
  camera.position.set(
    focusX + Math.sin(turn) * distance,
    focusY + distance * 0.22,
    Math.cos(turn) * distance,
  );
  camera.lookAt(focusX, focusY, 0);
  camera.updateProjectionMatrix();
}

let dirtMaps;
function dirtTextures() {
  if (dirtMaps) return dirtMaps;
  const n = 128,
    rng = random(891),
    heights = new Float32Array(n * n),
    colors = new Uint8Array(n * n * 4),
    normals = new Uint8Array(n * n * 4),
    rough = new Uint8Array(n * n * 4);
  const grids = [4, 12, 32].map((size) => ({ size, v: Float32Array.from({ length: size * size }, rng) }));
  function noise(g, x, y) {
    const sx = (x * g.size) / n,
      sy = (y * g.size) / n,
      ix = Math.floor(sx),
      iy = Math.floor(sy);
    const a = sx - ix,
      b = sy - iy,
      get = (i, j) => g.v[(j % g.size) * g.size + (i % g.size)];
    return (
      (get(ix, iy) * (1 - a) + get(ix + 1, iy) * a) * (1 - b) +
      (get(ix, iy + 1) * (1 - a) + get(ix + 1, iy + 1) * a) * b
    );
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x,
        v =
          noise(grids[0], x, y) * 0.38 +
          noise(grids[1], x, y) * 0.3 +
          noise(grids[2], x, y) * 0.16 +
          rng() * 0.16;
      const pebble = rng() > 0.967 ? 0.26 : 0;
      heights[i] = v + pebble;
      const k = 0.74 + v * 0.44 + pebble;
      colors.set([Math.min(255, 215 * k), Math.min(255, 180 * k), Math.min(255, 144 * k), 255], i * 4);
      const r = clamp(224 + (v - 0.5) * 45 - pebble * 120, 160, 248);
      rough.set([r, r, r, 255], i * 4);
    }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const at = (i, j) => heights[((j + n) % n) * n + ((i + n) % n)],
        u = (at(x - 1, y) - at(x + 1, y)) * 1.8,
        v = (at(x, y - 1) - at(x, y + 1)) * 1.8;
      const l = 1 / Math.hypot(u, v, 1);
      normals.set([(u * l + 1) * 127.5, (v * l + 1) * 127.5, (l + 1) * 127.5, 255], (y * n + x) * 4);
    }
  const texture = (data, srgb = false) => {
    const tex = new T.DataTexture(data, n, n);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.magFilter = T.LinearFilter;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    if (srgb) tex.colorSpace = T.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };
  dirtMaps = { map: texture(colors, true), normalMap: texture(normals), roughnessMap: texture(rough) };
  return dirtMaps;
}
function meshGeometry(vertices, indices, uv, colors) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  g.setIndex(indices);
  if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  if (colors) g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
const backHeight = (l, x, z) => {
  const blend = clamp((-z - 3) / 10, 0, 1);
  return (
    height(l, x) * (1 - 0.66 * blend) -
    0.38 +
    blend * (Math.sin(x * 0.072 + z * 0.135) * 1.35 + Math.cos(x * 0.037 - z * 0.13) * 1.05 - 0.3)
  );
};
function addGround(w, l) {
  const base = new T.Color(CHAPTERS[l.chapter].palette[3]),
    sand = new T.Color(l.chapter ? '#b2a178' : '#e2a373');
  const dirt = w.own(
    new T.MeshStandardMaterial({
      ...dirtTextures(),
      vertexColors: true,
      roughness: 1,
      normalScale: new T.Vector2(0.54, 0.54),
      side: T.DoubleSide,
    }),
  );
  const profiles = [
    [-3.6, -0.38, 0.58],
    [-2.4, -0.06, 0.82],
    [-1.15, 0, 0.9],
    [-0.54, 0, 1],
    [0.54, 0, 1],
    [1.08, -0.04, 0.89],
    [1.56, -0.19, 0.71],
    [1.91, -0.51, 0.55],
    [2.02, -0.92, 0.48],
    [2.03, -1.24, 0.56],
    [2.13, -1.39, 0.42],
    [2.18, -2.35, 0.43],
    [2.32, -2.53, 0.36],
    [2.54, -4.4, 0.36],
    [2.8, -8.3, 0.26],
  ];
  for (const [start, end] of spans(l)) {
    const p = [],
      ix = [],
      uv = [],
      color = [],
      n = Math.ceil((end - start) / 0.44),
      width = profiles.length;
    for (let i = 0; i <= n; i++) {
      const x = start + ((end - start) * i) / n,
        y = height(l, x);
      profiles.forEach(([z, off, t], j) => {
        const crag = j > 6 ? Math.sin(x * 1.13 + j * 0.8) * 0.07 + Math.sin(x * 0.34) * 0.15 : 0;
        const yy = y + off + crag,
          c = base.clone().lerp(sand, t + Math.sin(x * 0.92 + j) * 0.035);
        p.push(x, yy, z + crag * 0.32);
        uv.push(x * 0.61, (j < 7 ? z : yy) * 0.67);
        color.push(c.r, c.g, c.b);
        if (i < n && j < width - 1) {
          const a = i * width + j;
          ix.push(a, a + 1, a + width, a + 1, a + width + 1, a + width);
        }
      });
    }
    // Close each cut at the lip so a gap has a visible rock face on both sides.
    for (const [x, reverse] of [
      [start, true],
      [end, false],
    ]) {
      const first = p.length / 3,
        yy = height(l, x);
      for (const z of [-3.6, 1.56])
        for (const y of [yy - 0.18, yy - 8]) {
          p.push(x, y, z);
          uv.push(z * 0.5, y * 0.5);
          color.push(base.r, base.g, base.b);
        }
      if (reverse) ix.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
      else ix.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
    }
    const mesh = new T.Mesh(w.own(meshGeometry(p, ix, uv, color)), dirt);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    w.scene.add(mesh);
  }
  const p = [],
    ix = [],
    uv = [],
    c = [],
    zs = [-52, -33, -20, -11, -6, -3.55];
  const steps = Math.ceil((l.length + 68) / 1.65);
  for (let i = 0; i <= steps; i++)
    for (let j = 0; j < zs.length; j++) {
      const x = -32 + i * 1.65,
        z = zs[j],
        y = backHeight(l, x, z);
      p.push(x, y, z);
      uv.push(x * 0.32, z * 0.32);
      const color = new T.Color(l.chapter ? '#6c7957' : '#8c8763').multiplyScalar(
        0.91 + 0.11 * Math.sin(x * 0.2 + z),
      );
      c.push(color.r, color.g, color.b);
      if (i < steps && j < zs.length - 1) {
        const a = i * zs.length + j;
        ix.push(a, a + 1, a + zs.length, a + 1, a + zs.length + 1, a + zs.length);
      }
    }
  const back = new T.Mesh(w.own(meshGeometry(p, ix, uv, c)), dirt);
  back.receiveShadow = true;
  w.scene.add(back);
}
function addMountains(w, l, rng) {
  const shades = l.chapter ? ['#85a19f', '#78978a', '#547a6e'] : ['#c38b79', '#a77a66', '#698673'];
  for (let layer = 0; layer < 3; layer++) {
    const p = [],
      ix = [],
      colors = [],
      z = [-101, -67, -41][layer],
      spacing = 2.8,
      points = [];
    const start = -140,
      count = Math.ceil((l.length + 320) / spacing),
      amp = [5.8, 4.5, 3][layer];
    const offset = rng() * 120;
    for (let i = 0; i < count; i++) {
      const x = start + i * spacing;
      const crag = 1 - Math.abs(Math.sin(x * 0.042 + offset));
      const ridge =
        [6.1, 4.35, 2.1][layer] + crag * amp + Math.sin(x * 0.089 + offset) * amp * 0.25 + rng() * amp * 0.17;
      points.push([x, ridge, z]);
    }
    const col = new T.Color(shades[layer]);
    function triangle(a, b, c, k) {
      const n = p.length / 3;
      p.push(...a, ...b, ...c);
      ix.push(n, n + 1, n + 2);
      for (const tint of [k, k, k * 0.95]) colors.push(col.r * tint, col.g * tint, col.b * tint);
    }
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i],
        b = points[i + 1],
        base = [a[0] - 4, -7, z + 1.8],
        base2 = [b[0] - 4, -7, z + 1.8];
      triangle(a, b, base, 0.9 + (b[1] - a[1]) * 0.03);
      triangle(b, base2, base, 0.88);
      if (i % 3 === 0) {
        const mid = [a[0] - 0.8, a[1] - (2 + rng() * 3), z + 0.2];
        triangle(a, [a[0] + 0.65, a[1] - 0.36, z + 0.04], mid, 1.16);
      }
    }
    const m = new T.Mesh(
      w.own(meshGeometry(p, ix, null, colors)),
      w.own(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })),
    );
    w.scene.add(m);
    w.ridges.push(m);
  }
}
function addSky(w, l) {
  const spec = CHAPTERS[l.chapter],
    material = w.own(
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTime: { value: 0 },
          top: { value: new T.Color(spec.palette[1]) },
          horizon: { value: new T.Color(spec.palette[0]) },
        },
        vertexShader:
          'varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `
      varying vec3 vDir; uniform float uTime; uniform vec3 top,horizon;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      void main(){vec3 d=normalize(vDir);float h=max(d.y,0.);vec3 c=mix(horizon,top,smoothstep(-.07,.61,h));
        vec2 p=d.xz/max(.065,d.y+.12)*vec2(1.5,4.)+vec2(uTime*.009,0.);
        float cloud=noise(p)*.63+noise(p*2.1)*.27+noise(p*5.)*.10;
        c=mix(c,vec3(1.,.82,.61),smoothstep(.55,.79,cloud)*smoothstep(0.,.14,h)*.54);
        vec3 s=normalize(vec3(.35+.025*sin(uTime*.015),.142,-.94));float a=dot(d,s);
        c+=vec3(.29,.175,.07)*pow(max(0.,a),60.);
        c=mix(c,vec3(1.6,1.23,.76),smoothstep(.9981,.9987,a));gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
      }),
    );
  w.sky = new T.Mesh(w.own(new T.SphereGeometry(195, 28, 16)), material);
  w.sky.renderOrder = -10;
  w.sky.frustumCulled = false;
  w.scene.add(w.sky);
}
function addGrass(w, l, rng) {
  const p = [],
    cl = [],
    bend = [],
    phase = [],
    indices = [],
    colors = ['#708249', '#96a05e', '#b0aa6c', '#596e46'].map((c) => new T.Color(c));
  for (let i = 0; i < l.length * 18; i++) {
    const x = -8 + rng() * (l.length + 16);
    if (inGap(l, x)) continue;
    const z = rng() < 0.47 ? -0.85 - rng() * 1.5 : 1.05 + rng() * 0.48;
    const y = height(l, x) - (z > 0 ? 0.04 + (z - 1.05) * 0.32 : 0.05),
      sway = rng() * 6.28;
    for (let b = 0; b < 3; b++) {
      const xx = x + rng() * 0.23,
        zz = z + rng() * 0.12,
        h = 0.13 + rng() * 0.23,
        wd = 0.018 + rng() * 0.016,
        lean = (rng() - 0.4) * 0.14;
      const n = p.length / 3,
        c = colors[Math.floor(rng() * colors.length)];
      p.push(
        xx - wd,
        y,
        zz,
        xx + wd,
        y,
        zz,
        xx + lean * 0.42 - wd * 0.45,
        y + h * 0.6,
        zz,
        xx + lean * 0.42 + wd * 0.46,
        y + h * 0.6,
        zz,
        xx + lean,
        y + h,
        zz - 0.03,
      );
      bend.push(0, 0, 0.42, 0.42, 1);
      phase.push(sway, sway, sway, sway, sway);
      for (const k of [0.6, 0.6, 0.94, 0.94, 1.17]) cl.push(c.r * k, c.g * k, c.b * k);
      indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4);
    }
  }
  const g = w.own(meshGeometry(p, indices, null, cl));
  g.setAttribute('bend', new T.Float32BufferAttribute(bend, 1));
  g.setAttribute('phase', new T.Float32BufferAttribute(phase, 1));
  w.wind = w.own(
    new T.ShaderMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      fog: true,
      uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { uTime: { value: 0 } }]),
      vertexShader: `attribute float bend,phase;uniform float uTime;varying vec3 vColorOut;
      #include <fog_pars_vertex>
      void main(){vec3 p=position;float gust=sin(p.x*.56+uTime*2.6)+.45*sin(p.z*2.+p.x*1.42+uTime*4.+phase);
      p.x+=bend*(.05+.07*gust);p.z+=bend*.043*sin(uTime*2.1+phase);vColorOut=color;
      vec4 mvPosition=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
      fragmentShader: `varying vec3 vColorOut;
      #include <fog_pars_fragment>
      void main(){gl_FragColor=vec4(vColorOut,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
      }`,
    }),
  );
  w.scene.add(new T.Mesh(g, w.wind));
}
function addTrees(w, l, assets, rng) {
  const temp = new T.Object3D(),
    world = new T.Matrix4();
  for (const [i, asset] of assets.entries()) {
    const chunks = new Map();
    for (let row = 0; row < 3; row++) {
      let x = -19 + rng() * 4;
      while (x < l.length + 27) {
        const z = [-6.7, -15.2, -27.8][row] - rng() * (row + 1) * 2.3;
        const size = (0.7 + rng() * 0.46) * (row === 2 ? 1.15 : 1);
        temp.position.set(x, backHeight(l, x, z) - 0.04, z);
        temp.rotation.set(0, rng() * Math.PI * 2, 0);
        temp.scale.setScalar(size);
        temp.updateMatrix();
        const key = row + '-' + Math.floor(x / 34);
        if (!chunks.has(key)) chunks.set(key, { placements: [], near: row === 0 });
        chunks.get(key).placements.push(temp.matrix.clone());
        x += (i === 0 ? 7.4 : 16.2) + rng() * (i === 0 ? 5 : 13);
      }
    }
    asset.scene.updateWorldMatrix(true, true);
    asset.scene.traverse((n) => {
      if (!n.isMesh) return;
      for (const { placements, near } of chunks.values()) {
        const instances = new T.InstancedMesh(n.geometry, n.material, placements.length);
        for (let j = 0; j < placements.length; j++)
          instances.setMatrixAt(j, world.multiplyMatrices(placements[j], n.matrixWorld));
        instances.computeBoundingSphere();
        instances.castShadow = near;
        instances.receiveShadow = near;
        w.scene.add(instances);
        w.own(instances);
      }
    });
  }
}
function addMarkers(w, l) {
  const orange = w.own(new T.MeshStandardMaterial({ color: '#e16938', side: T.DoubleSide, roughness: 0.78 }));
  const post = w.own(new T.MeshStandardMaterial({ color: '#4a4940' }));
  const pole = w.own(new T.CylinderGeometry(0.023, 0.032, 1.45, 6));
  const flag = w.own(
    meshGeometry(
      [0, 0, 0, 0.49, -0.07, 0.035, 0.37, -0.18, 0.07, 0.49, -0.28, 0.035, 0, -0.34, 0],
      [0, 1, 2, 0, 2, 4, 2, 3, 4],
    ),
  );
  for (const x of [2, ...l.gaps.flat()]) {
    const y = height(l, x),
      z = -0.96,
      p = new T.Mesh(pole, post);
    p.position.set(x, y + 0.69, z);
    p.castShadow = true;
    w.scene.add(p);
    const f = new T.Mesh(flag, orange);
    f.position.set(x, y + 1.38, z);
    w.scene.add(f);
  }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 80;
  const c = canvas.getContext('2d');
  c.fillStyle = '#eee7cf';
  c.fillRect(0, 0, 256, 80);
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 5; j++)
      if ((i + j) % 2 === 0) {
        c.fillStyle = '#223a33';
        c.fillRect(i * 16, j * 16, 16, 16);
      }
  c.fillStyle = '#20322d';
  c.fillRect(56, 18, 144, 44);
  c.fillStyle = '#f8e8cb';
  c.font = 'bold 29px sans-serif';
  c.textAlign = 'center';
  c.fillText('FINISH', 128, 51);
  const tex = w.own(new T.CanvasTexture(canvas));
  tex.colorSpace = T.SRGBColorSpace;
  const material = w.own(new T.MeshStandardMaterial({ map: tex, side: T.DoubleSide, roughness: 0.85 }));
  const banner = new T.Mesh(w.own(new T.PlaneGeometry(1.75, 0.59)), material);
  banner.position.set(l.length, height(l, l.length) + 1.64, -1.03);
  w.scene.add(banner);
  for (const dx of [-0.84, 0.84]) {
    const p = new T.Mesh(pole, post);
    p.scale.y = 1.35;
    p.position.set(l.length + dx, height(l, l.length) + 0.94, -1.05);
    w.scene.add(p);
  }
}
function addDust(w) {
  const p = new Float32Array(48 * 3);
  p.fill(-100);
  const g = w.own(new T.BufferGeometry()),
    attr = new T.BufferAttribute(p, 3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position', attr);
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d'),
    gr = ctx.createRadialGradient(16, 16, 1, 16, 16, 16);
  gr.addColorStop(0, '#ffffffe0');
  gr.addColorStop(1, '#ffffff00');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 32, 32);
  const mat = w.own(
    new T.PointsMaterial({
      color: '#d9bb88',
      size: 0.18,
      map: w.own(new T.CanvasTexture(c)),
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    }),
  );
  const points = new T.Points(g, mat);
  points.frustumCulled = false;
  w.scene.add(points);
  let next = 0,
    credit = 0;
  const ages = new Float32Array(48);
  w.updateDust = (p0, dt, speed, ground) => {
    for (let i = 0; i < 48; i++)
      if (ages[i] > 0) {
        ages[i] -= dt;
        p[3 * i] -= dt * 0.62;
        p[3 * i + 1] += dt * 0.41;
        if (ages[i] <= 0) p[3 * i + 1] = -100;
      }
    credit += ground ? dt * Math.min(32, Math.abs(speed) * 2.8) : 0;
    while (credit >= 1) {
      credit--;
      const i = next++ % 48;
      ages[i] = 0.32 + Math.random() * 0.26;
      p[3 * i] = p0.x - 0.68;
      p[3 * i + 1] = p0.y - 0.46 + Math.random() * 0.14;
      p[3 * i + 2] = 0.04 + Math.random() * 0.12;
    }
    attr.needsUpdate = true;
  };
}
async function buildTrail(l) {
  const assets = await Promise.all([treeModel('pine'), treeModel('oak')]);
  const owned = [],
    scene = new T.Scene(),
    w = {
      scene,
      ridges: [],
      own(x) {
        owned.push(x);
        return x;
      },
      dispose() {
        for (const x of owned) x.dispose?.();
        scene.clear();
      },
    };
  try {
    scene.fog = new T.FogExp2(l.chapter ? '#b1c2b0' : '#e1b79a', 0.01);
    const rng = random(CHAPTERS[l.chapter].seed + l.index * 31);
    w.sun = light(scene);
    w.own(w.sun.shadow);
    addSky(w, l);
    addMountains(w, l, rng);
    addGround(w, l);
    addTrees(w, l, assets, rng);
    addGrass(w, l, rng);
    addMarkers(w, l);
    addDust(w);
    return w;
  } catch (err) {
    w.dispose();
    throw err;
  }
}

const focus = { x: 0, y: 0, z: 7, vx: 0, vy: 0, vz: 0 };
function smooth(axis, target, dt, k, snap) {
  const v = 'v' + axis;
  if (snap) {
    focus[axis] = target;
    focus[v] = 0;
    return;
  }
  const diff = focus[axis] - target,
    decay = Math.exp(-k * dt),
    a = (focus[v] + k * diff) * dt;
  focus[axis] = target + (diff + a) * decay;
  focus[v] = (focus[v] - k * a) * decay;
}
function follow(p, dt, snap = false) {
  const level = simulation.level,
    base = height(level, p.x),
    air = Math.max(0, p.y - base - 0.55),
    vx = simulation.body.velocity.x;
  const ahead = camera.aspect < 0.85 ? 0.6 : 1.12 + clamp(vx, -3, 18) * 0.087;
  smooth('x', p.x + ahead, dt, 8.8, snap);
  smooth('y', base + 0.74 + air * 0.8, dt, 9.6, snap);
  smooth('z', (camera.aspect < 0.8 ? 8.2 : 6.9) + Math.min(3.7, air * 0.8), dt, 4.2, snap);
  camera.fov = 40;
  camera.position.set(focus.x + 0.15, focus.y + 0.9, focus.z);
  camera.lookAt(focus.x, focus.y, 0);
  camera.updateProjectionMatrix();
  trail.sky.position.copy(camera.position);
  trail.sky.material.uniforms.uTime.value = worldTime;
  trail.wind.uniforms.uTime.value = worldTime;
  for (let i = 0; i < trail.ridges.length; i++) trail.ridges[i].position.x = focus.x * [0.47, 0.3, 0.13][i];
  trail.sun.position.set(p.x - 6, p.y + 12, 8);
  trail.sun.target.position.set(p.x + 1.3, p.y - 0.4, 0);
}
function updateHUD() {
  const s = simulation,
    l = s.level,
    metres = clamp(Math.floor(s.body.position.x), 0, l.length);
  $('hud-score').textContent = s.score;
  $('hud-speed').textContent = Math.round(Math.abs(s.body.velocity.x) * 3.6);
  $('hud-distance').textContent = metres + ' / ' + l.length + ' M';
  $('distance-fill').style.width = (metres / l.length) * 100 + '%';
  if (s.notice) {
    lastNotice = s.notice;
    noticeUntil = s.elapsed + 1.2;
    s.notice = null;
  }
  let title = '',
    subtitle = '';
  if (!s.grounded && (s.air.trick || s.air.names.length)) {
    title = s.air.trick ? TRICKS[s.air.trick.index].name : s.air.names.join(' + ');
    subtitle = s.air.points ? s.air.points + ' unbanked points' : 'In the air';
  } else if (lastNotice && s.elapsed < noticeUntil) {
    title = lastNotice.text;
    subtitle = lastNotice.points ? '+' + lastNotice.points + ' banked' : 'Combo lost';
  }
  const signature = title + '|' + subtitle;
  if (signature !== lastHUD) {
    const out = $('combo');
    out.replaceChildren();
    if (title) out.append(element('small', '', subtitle), document.createTextNode(title));
    lastHUD = signature;
  }
}
let audioContext;
function sound(kind) {
  if (!audioContext || audioContext.state !== 'running') return;
  const ctx = audioContext,
    t = ctx.currentTime;
  if (kind === 'land') {
    const n = Math.floor(ctx.sampleRate * 0.1),
      buffer = ctx.createBuffer(1, n, ctx.sampleRate),
      data = buffer.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    src.buffer = buffer;
    filter.type = 'lowpass';
    filter.frequency.value = 740;
    gain.gain.value = 0.105;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
  } else {
    const source = ctx.createOscillator(),
      g = ctx.createGain();
    source.type = 'sine';
    source.frequency.setValueAtTime(kind === 'finish' ? 440 : 115, t);
    source.frequency.exponentialRampToValueAtTime(kind === 'finish' ? 660 : 54, t + 0.13);
    g.gain.setValueAtTime(0.038, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
    source.connect(g).connect(ctx.destination);
    source.start(t);
    source.stop(t + 0.23);
  }
}
function wakeAudio() {
  try {
    audioContext ||= new AudioContext();
    audioContext.resume().catch(() => {});
  } catch {
    /* Audio is optional on devices without Web Audio. */
  }
}
function cancelLoad() {
  if (mode === 'loading') {
    generation++;
    mode = 'menu';
  }
}
$('course-list').addEventListener('click', cancelLoad, true);
$('prev-chapter').addEventListener('click', cancelLoad, true);
$('next-chapter').addEventListener('click', cancelLoad, true);
async function startRun(level = selected) {
  if (!chapterOpen(level.chapter, save.cleared)) return;
  wakeAudio();
  const stamp = ++generation;
  tab = 'play';
  mode = 'loading';
  selected = level;
  chapter = level.chapter;
  if ($('run-dialog').open) $('run-dialog').close();
  if ($('trail-dialog').open) $('trail-dialog').close();
  cleanRide();
  setView('play');
  drawPlay();
  let nextTrail, nextBike;
  try {
    setupRenderer($('ride-port'));
    const [a, b] = await Promise.allSettled([buildTrail(level), buildBike({ ...save.gear })]);
    nextTrail = a.value;
    nextBike = b.value;
    if (a.status === 'rejected') throw a.reason;
    if (b.status === 'rejected') throw b.reason;
    if (stamp !== generation) {
      nextTrail.dispose();
      nextBike.dispose();
      return;
    }
    trail = nextTrail;
    rig = nextBike;
    simulation = new BikePhysics(level, rig.axles, rig.handling);
    runId =
      globalThis.crypto?.randomUUID?.() ||
      Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
    trail.scene.add(rig.root);
    mode = 'ride';
    setView('ride');
    resize($('ride-port'));
    $('ride-name').textContent = level.name;
    $('ride-course').textContent = 'CH ' + pad(chapter + 1) + '  /  TRAIL ' + pad(level.number);
    $('hud-target').textContent = level.target;
    lastNotice = null;
    noticeUntil = 0;
    lastHUD = '';
    accumulator = 0;
    lastFrame = performance.now();
    const p = simulation.pose();
    rig.root.position.set(p.x, p.y, 0);
    rig.root.rotation.z = p.angle;
    rig.animate(p, null, 0);
    follow(p, 0, true);
    updateHUD();
    renderer.render(trail.scene, camera);
  } catch (err) {
    nextTrail?.dispose();
    nextBike?.dispose();
    if (stamp === generation) {
      trail = null;
      rig = null;
      simulation = null;
      mode = 'menu';
      setView('play');
      drawPlay();
      errorMessage(err);
    }
  }
}
$('launch').onclick = () => startRun();
function modal(tag, title, copy, stats, actions) {
  $('dialog-tag').textContent = tag;
  $('dialog-title').textContent = title;
  $('dialog-copy').textContent = copy;
  const g = $('result-grid');
  g.replaceChildren();
  for (const [name, value] of stats) {
    const box = element('div');
    box.append(element('small', '', name), element('b', '', value));
    g.append(box);
  }
  const list = $('dialog-actions');
  list.replaceChildren();
  actions.forEach(([name, fn], i) => {
    const b = element('button', 'action' + (i ? ' secondary' : ''), name);
    b.onclick = fn;
    list.append(b);
  });
  if (!$('run-dialog').open) $('run-dialog').showModal();
}
function pauseRun() {
  if (mode !== 'ride') return;
  mode = 'pause';
  resetInput();
  accumulator = 0;
  modal(
    'RUN PAUSED',
    simulation.level.name,
    'Resume from this spot. Leaving or restarting forfeits this unfinished run.',
    [],
    [
      ['Resume', resumeRun],
      ['Restart', () => startRun(simulation.level)],
      ['Trails', () => showTab('play')],
    ],
  );
}
function resumeRun() {
  if (mode !== 'pause') return;
  $('run-dialog').close();
  mode = 'ride';
  accumulator = 0;
  lastFrame = performance.now();
}
$('pause').onclick = pauseRun;
$('run-dialog').addEventListener('cancel', (e) => {
  e.preventDefault();
  if (mode === 'pause') resumeRun();
});
async function finishRun() {
  if (mode !== 'ride' || !simulation?.done) return;
  mode = 'result';
  resetInput();
  const stamp = generation,
    l = simulation.level,
    r = simulation.done;
  sound(r.reason === 'finish' ? 'finish' : 'crash');
  const receipt = await settle(runId, l, r);
  if (stamp !== generation) return;
  const title = r.reason === 'crash' ? 'Wipeout' : receipt.success ? 'Trail cleared' : 'Finish reached';
  let copy =
    r.reason === 'crash'
      ? r.message + '. Your last airborne combo was lost.'
      : receipt.success
        ? 'You hit the ' + l.target + '-point target.'
        : 'You need ' + l.target + ' points to stamp this trail.';
  if (receipt.unlocked) copy += ' Forest Ridge is now open.';
  const actions = [];
  if (receipt.success) {
    const next =
      LEVELS.slice(l.index + 1).find(
        (n) => chapterOpen(n.chapter, save.cleared) && !save.cleared.includes(n.id),
      ) || LEVELS.find((n) => chapterOpen(n.chapter, save.cleared) && !save.cleared.includes(n.id));
    if (next) actions.push(['Next trail', () => startRun(next)]);
  }
  actions.push(['Ride again', () => startRun(l)], ['Trails', () => showTab('play')]);
  modal(
    l.name.toUpperCase() + '  /  ' + r.metres + ' M',
    title,
    copy,
    [
      ['Banked', r.score],
      ['Best combo', r.bestCombo],
      ['Coins', '+$' + receipt.coins],
    ],
    actions,
  );
}
const bindings = {
  KeyW: 'go',
  ArrowUp: 'go',
  KeyS: 'brake',
  ArrowDown: 'brake',
  KeyA: 'back',
  ArrowLeft: 'back',
  KeyD: 'forward',
  ArrowRight: 'forward',
};
function syncHeld() {
  for (const action of Object.keys(held))
    held[action] = [...keys].some((k) => bindings[k] === action) || [...touches.values()].includes(action);
}
window.addEventListener('keydown', (e) => {
  if (mode === 'pause' && e.code === 'KeyP') {
    e.preventDefault();
    if (!e.repeat) resumeRun();
    return;
  }
  if (mode !== 'ride' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (bindings[e.code]) {
    e.preventDefault();
    keys.add(e.code);
    syncHeld();
    return;
  }
  if (
    [
      'Escape',
      'KeyP',
      'Space',
      'Digit1',
      'Digit2',
      'Digit3',
      'Digit4',
      'Numpad1',
      'Numpad2',
      'Numpad3',
      'Numpad4',
    ].includes(e.code)
  ) {
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyP') pauseRun();
    else if (e.code === 'Space') simulation.hop();
    else simulation.trick(Number(e.code.at(-1)) - 1);
  }
});
window.addEventListener('keyup', (e) => {
  if (keys.delete(e.code)) {
    e.preventDefault();
    syncHeld();
  }
});
$('touch-pad').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('button');
  if (!b || mode !== 'ride') return;
  e.preventDefault();
  b.setPointerCapture(e.pointerId);
  if (b.dataset.trick !== undefined) simulation.trick(Number(b.dataset.trick));
  else if (b.dataset.control === 'hop') simulation.hop();
  else {
    touches.set(e.pointerId, b.dataset.control);
    syncHeld();
  }
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
  $('touch-pad').addEventListener(event, (e) => {
    touches.delete(e.pointerId);
    syncHeld();
  });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseRun();
});
window.addEventListener('blur', pauseRun);
let hudClock = 0;
let renderSeconds = 0,
  renderFrames = 0;
function tuneResolution(seconds) {
  renderSeconds += Math.min(seconds, 1);
  renderFrames++;
  if (renderSeconds < 2.4 || renderFrames < 5) return;
  const fps = renderFrames / renderSeconds,
    current = renderer.getPixelRatio();
  const ceiling = Math.min(devicePixelRatio || 1, 1.6);
  const next =
    fps < 36 ? Math.max(0.65, current * 0.82) : fps > 57 ? Math.min(ceiling, current + 0.06) : current;
  if (Math.abs(next - current) > 0.025) renderer.setPixelRatio(next);
  renderFrames = 0;
  renderSeconds = 0;
}
function loop(now) {
  requestAnimationFrame(loop);
  const realDt = Math.max(0, (now - (lastFrame || now)) / 1000);
  const dt = Math.min(0.125, realDt);
  lastFrame = now;
  if (mode === 'ride' && simulation) {
    tuneResolution(realDt);
    accumulator += dt;
    worldTime += dt;
    while (accumulator >= STEP && !simulation.done) {
      simulation.step(held);
      accumulator -= STEP;
    }
    const p = simulation.done ? simulation.pose() : simulation.sample(accumulator / STEP);
    rig.root.position.set(p.x, p.y, 0);
    rig.root.rotation.z = p.angle;
    rig.animate(p, simulation.air.trick, held.go && simulation.grounded ? 1 : 0);
    follow(p, dt);
    trail.updateDust(p, dt, simulation.body.velocity.x, simulation.grounded);
    hudClock += dt;
    if (hudClock > 0.05 || simulation.notice || simulation.done) {
      if (simulation.notice?.type === 'land') sound('land');
      updateHUD();
      hudClock = 0;
    }
    renderer.render(trail.scene, camera);
    if (simulation.done) finishRun();
  } else if (mode === 'menu' && tab !== 'play' && rig && garage) {
    if (!reduced && yawDrag === null) turnGoal += dt * 0.075;
    turn += (turnGoal - turn) * (1 - Math.exp(-12 * dt));
    garageCamera();
    renderer.render(garage, camera);
  }
}
money();
drawPlay();
if (!canSave) say('Progress will last for this session. Browser storage is unavailable.');
requestAnimationFrame(loop);
