import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { byId, chapterOpen } from './levels.js';
import { TRICKS } from './physics.js';

export const GROUPS = {
  bike: 'Bikes',
  frame: 'Frames',
  wheel: 'Wheels',
  bar: 'Bars',
  outfit: 'Outfits',
  helmet: 'Helmets',
};
const item = (id, slot, name, price, detail, extra = {}) => ({ id, slot, name, price, detail, ...extra });
export const ITEMS = [
  item('bmx', 'bike', 'Foundry BMX', 0, 'A light street frame with a quick rotation.', {
    file: 'frames/frame_bmx.glb',
    kit: 'FrameBMX',
    drive: 225,
    speed: 16,
    hop: 5.9,
    flip: 21,
  }),
  item('jumper', 'bike', 'Dirt Jumper', 115, 'Higher bunny hops and a long, stable front end.', {
    file: 'frames/frame_jumper.glb',
    kit: 'FrameJumper',
    drive: 242,
    speed: 17,
    hop: 6.45,
    flip: 20,
  }),
  item('downhill', 'bike', 'Downhill MTB', 210, 'Long-travel forks and extra speed on descents.', {
    file: 'frames/frame_downhill.glb',
    kit: 'FrameDownhill',
    drive: 257,
    speed: 20,
    hop: 5.9,
    flip: 18.5,
  }),
  item('moto', 'bike', 'Moto-Trial', 320, 'Motor torque for steep technical climbs.', {
    file: 'frames/frame_moto.glb',
    kit: 'FrameMoto',
    drive: 335,
    speed: 21,
    hop: 6.65,
    flip: 17.8,
  }),
  item('factory', 'frame', 'Factory Frame', 0, 'The original frame supplied with your bike.'),
  item('copper', 'frame', 'Copperline Frame', 75, 'A braced, slope-style frame in burnt copper.', {
    file: 'frames/frame_copper.glb',
    kit: 'FrameJumper',
    paint: '#c86637',
  }),
  item('ridge', 'frame', 'Ridge Alloy', 110, 'A reinforced twin-link frame with a pale finish.', {
    file: 'frames/frame_ridge.glb',
    kit: 'FrameDownhill',
    paint: '#c7ceaa',
  }),
  item('knobby', 'wheel', 'Knobby 20', 0, 'Block tread, crossed spokes and a steel rotor.', {
    file: 'wheels/wheel_knobby.glb',
    kit: 'WheelKnobby',
  }),
  item('tanwall', 'wheel', 'Gumwall Trail', 50, 'Tan sidewalls with a reinforced spoke pattern.', {
    file: 'wheels/wheel_tanwall.glb',
    kit: 'WheelTrail',
    wall: '#c1884e',
  }),
  item('riser', 'bar', 'Riser Bars', 0, 'Compact rise with a welded crossbrace.', {
    file: 'bars/bars_riser.glb',
    kit: 'BarsRiser',
  }),
  item('sweep', 'bar', 'Wide Sweep', 45, 'Wider control bars with bronze fittings.', {
    file: 'bars/bars_sweep.glb',
    kit: 'BarsSweep',
    bars: '#ac854e',
  }),
  item(
    'ember',
    'outfit',
    'Ember Exo',
    0,
    'Number 27 race jersey, graphite riding trousers and articulated carbon knee, elbow and spine protection.',
    {
      jersey: null,
    },
  ),
  item('glacier', 'outfit', 'Glacier Kit', 55, 'Glacier-blue jersey with dark storm panels.', {
    file: 'riders/rider_glacier.glb',
    jersey: '#7cc6d2',
  }),
  item('sage', 'outfit', 'Sage Kit', 55, 'Sage-green jersey with forest panels.', {
    file: 'riders/rider_sage.glb',
    jersey: '#94b46b',
  }),
  item('chalk', 'helmet', 'Chalk Full-Face', 0, 'Warm ivory shell with an amber goggle lens.'),
  item('cinder', 'helmet', 'Cinder Full-Face', 40, 'A dark shell with a copper-mirrored lens.', {
    shell: '#3a4954',
    lens: '#d88245',
  }),
  item('signal', 'helmet', 'Signal Full-Face', 55, 'Safety-orange shell with a smoked blue lens.', {
    shell: '#ff783c',
    lens: '#5e9fb2',
  }),
];
const catalog = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
const starters = ITEMS.filter((i) => i.price === 0).map((i) => i.id);
const starterGear = Object.fromEntries(starters.map((id) => [catalog[id].slot, id]));
const key = 'dirt-signal.save.v1';
export const DAILY_COINS = Object.freeze([10, 15, 20, 25, 30, 40, 60]);
const utcDay = () => Math.floor(Date.now() / 86400000);
const whole = (n) => (Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0);
function clean(raw = {}) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const owned = [
    ...new Set([
      ...starters,
      ...(Array.isArray(s.owned) ? s.owned.filter((id) => Object.hasOwn(catalog, id)) : []),
    ]),
  ];
  const gear = { ...starterGear };
  for (const slot of Object.keys(gear)) {
    const id = s.gear?.[slot];
    if (owned.includes(id) && catalog[id].slot === slot) gear[slot] = id;
  }
  const cleared = Array.isArray(s.cleared) ? [...new Set(s.cleared.filter((id) => byId(id)))] : [];
  const best = Object.fromEntries(
    Object.entries(s.best || {})
      .filter(([id]) => byId(id))
      .map(([id, n]) => [id, whole(n)]),
  );
  const paid = Array.isArray(s.paid)
    ? s.paid.filter((p) => p && typeof p.id === 'string' && Number.isFinite(p.coins)).slice(-80)
    : [];
  const stamp = s.daily;
  const daily =
    stamp &&
    Number.isInteger(stamp.day) &&
    stamp.day >= 0 &&
    Number.isInteger(stamp.count) &&
    stamp.count >= 1 &&
    stamp.count <= DAILY_COINS.length
      ? { day: stamp.day, count: stamp.count }
      : { day: -1, count: 0 };
  return { version: 1, coins: whole(s.coins), owned, gear, cleared, best, paid, daily };
}
let memory = clean();
export let canSave = true;
try {
  localStorage.setItem(key + '.probe', '1');
  localStorage.removeItem(key + '.probe');
} catch {
  canSave = false;
}
function read() {
  if (canSave) {
    try {
      const value = localStorage.getItem(key);
      return value ? clean(JSON.parse(value)) : clean();
    } catch {
      return clean(memory);
    }
  }
  return clean(memory);
}
export let save = read();
export const getItem = (id) => catalog[id];
function update(fn) {
  const write = () => {
    const s = read(),
      result = fn(s);
    memory = clean(s);
    if (canSave) {
      try {
        localStorage.setItem(key, JSON.stringify(memory));
      } catch {
        canSave = false;
      }
    }
    save = memory;
    window.dispatchEvent(new Event('gear-save'));
    return result;
  };
  return navigator.locks?.request ? navigator.locks.request(key, write) : Promise.resolve(write());
}
window.addEventListener('storage', (e) => {
  if (e.key === key || e.key === null) {
    save = read();
    window.dispatchEvent(new Event('gear-save'));
  }
});
export function dailyStatus(s = save) {
  const available = utcDay() > s.daily.day;
  const count = available && s.daily.count === DAILY_COINS.length ? 0 : s.daily.count;
  return { count, available };
}
export const claimDaily = () =>
  update((s) => {
    const { count, available } = dailyStatus(s);
    if (!available) return 0;
    const reward = DAILY_COINS[count];
    s.coins += reward;
    s.daily = { day: utcDay(), count: count + 1 };
    return reward;
  });
export const purchase = (id) =>
  update((s) => {
    const part = catalog[id];
    if (!part || s.owned.includes(id)) return 'Already owned';
    if (s.coins < part.price) return 'Need ' + (part.price - s.coins) + ' more coins';
    s.coins -= part.price;
    s.owned.push(id);
    return part.name + ' purchased';
  });
export const equip = (id) =>
  update((s) => {
    if (!s.owned.includes(id) || !catalog[id]) return 'Item is locked';
    s.gear[catalog[id].slot] = id;
    return catalog[id].name + ' equipped';
  });
export const settle = (id, level, result) =>
  update((s) => {
    const previous = s.paid.find((p) => p.id === id);
    if (previous) return previous;
    const coins = Math.floor(whole(result.score) / 10);
    const success =
      result.reason === 'finish' && result.score >= level.target && chapterOpen(level.chapter, s.cleared);
    const newClear = success && !s.cleared.includes(level.id);
    if (newClear) s.cleared.push(level.id);
    const unlocked = newClear && level.chapter === 0 && chapterOpen(1, s.cleared);
    if (result.reason === 'finish') s.best[level.id] = Math.max(s.best[level.id] || 0, whole(result.score));
    s.coins += coins;
    const receipt = { id, coins, success, newClear, unlocked };
    s.paid.push(receipt);
    s.paid = s.paid.slice(-80);
    return receipt;
  });

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const assetBase = new URL('../assets/models/', import.meta.url);
const kitURL = new URL('../assets/art/trail-kit.glb', import.meta.url);
const requests = new Map();
let kit;
function optional(path) {
  if (!requests.has(path)) {
    const job = (async () => {
      const url = new URL(path, assetBase),
        response = await fetch(url);
      if (response.status === 404 || response.status === 410) return null;
      if (!response.ok) throw new Error(path + ' returned HTTP ' + response.status);
      try {
        return await loader.parseAsync(await response.arrayBuffer(), new URL('.', url).href);
      } catch (err) {
        throw new Error('Check ' + path + ' — ' + err.message);
      }
    })().catch((err) => {
      requests.delete(path);
      throw err;
    });
    requests.set(path, job);
  }
  return requests.get(path);
}
async function fallback(name) {
  kit ||= loader.loadAsync(kitURL.href).catch((e) => {
    kit = null;
    throw e;
  });
  const source = (await kit).scene.getObjectByName(name);
  if (!source) throw new Error('Missing built-in art: ' + name);
  return { scene: source, animations: [] };
}
async function model(paths, name) {
  for (const path of paths.filter(Boolean)) {
    const asset = await optional(path);
    if (asset) return asset;
  }
  return fallback(name);
}
export const treeModel = (kind) =>
  model(['environment/' + kind + '_tree.glb'], kind === 'oak' ? 'Oak' : 'Pine');

const coords = {
  frontWheelSocket: [0.66, -0.18, 0],
  rearWheelSocket: [-0.66, -0.18, 0],
  handlebarSocket: [0.48, 0.47, 0],
  riderSocket: [-0.17, 0.4, 0],
};
function socket(frame, name) {
  let n = frame.getObjectByName(name);
  if (!n)
    frame.traverse((obj) => {
      if (obj.userData.socket === name) n = obj;
    });
  if (!n) {
    n = new THREE.Group();
    n.name = name;
    n.position.fromArray(coords[name]);
    frame.add(n);
  }
  return n;
}
function mount(parent, matrix) {
  const g = new THREE.Group();
  matrix.decompose(g.position, g.quaternion, g.scale);
  parent.add(g);
  return g;
}
function part(source, colors, ownedMaterials) {
  const obj = cloneSkeleton(source.scene);
  const cache = new Map();
  const finish = (m) => {
    if (!colors[m.name] || !m.color) return m;
    if (!cache.has(m)) {
      const copy = m.clone();
      copy.color.set(colors[m.name]);
      cache.set(m, copy);
      ownedMaterials.push(copy);
    }
    return cache.get(m);
  };
  obj.traverse((n) => {
    if (!n.isMesh) return;
    n.castShadow = n.receiveShadow = true;
    n.material = Array.isArray(n.material) ? n.material.map(finish) : finish(n.material);
  });
  return obj;
}
const raceTextures = new Map();
function raceTexture(id) {
  if (!raceTextures.has(id)) {
    const image = new URL('../assets/art/racewear-' + id + '.webp', import.meta.url);
    const job = new THREE.TextureLoader()
      .loadAsync(image.href)
      .then((map) => {
        map.flipY = false;
        map.colorSpace = THREE.SRGBColorSpace;
        return map;
      })
      .catch((err) => {
        raceTextures.delete(id);
        throw err;
      });
    raceTextures.set(id, job);
  }
  return raceTextures.get(id);
}

// Solve each leg in the bike plane, keeping the ankle over its rotating pedal.
function pedalLeg(joints, side) {
  const knee = joints['shin' + side]?.obj.position;
  const ankle = joints['foot' + side]?.obj.position;
  if (!knee || !ankle) return null;
  const upper = Math.hypot(knee.x, knee.y),
    lower = Math.hypot(ankle.x, ankle.y);
  const upperRest = Math.atan2(knee.y, knee.x);
  const kneeRest = Math.atan2(knee.x * ankle.y - knee.y * ankle.x, knee.x * ankle.x + knee.y * ankle.y);
  return (dx, dy) => {
    const x = knee.x + ankle.x + dx,
      y = knee.y + ankle.y + dy;
    const cosine = THREE.MathUtils.clamp(
      (x * x + y * y - upper * upper - lower * lower) / (2 * upper * lower),
      -1,
      1,
    );
    const bend = Math.sign(kneeRest) * Math.acos(cosine);
    const angle = Math.atan2(y, x) - Math.atan2(lower * Math.sin(bend), upper + lower * Math.cos(bend));
    return [angle - upperRest, bend - kneeRest];
  };
}
export async function buildBike(gear) {
  const bike = catalog[gear.bike],
    frameOpt = catalog[gear.frame],
    wheel = catalog[gear.wheel],
    bars = catalog[gear.bar];
  const outfit = catalog[gear.outfit],
    helmet = catalog[gear.helmet];
  const [frameArt, wheelArt, barArt, riderArt] = await Promise.all([
    model([frameOpt.file || bike.file], frameOpt.kit || bike.kit),
    model([wheel.file], wheel.kit),
    model([bars.file], bars.kit),
    model([outfit.file, 'riders/rider_default.glb'], 'Rider'),
  ]);
  let dye;
  if (outfit.jersey && riderArt.scene.getObjectByName('EmberExo')) {
    dye = await raceTexture(outfit.id);
  }
  const ownedMaterials = [],
    root = new THREE.Group(),
    frame = part(frameArt, { Paint: frameOpt.paint }, ownedMaterials);
  const sockets = Object.fromEntries(Object.keys(coords).map((name) => [name, socket(frame, name)]));
  // Capture full socket transforms at rest. The front end and rider stay with the steering pivot during a whip.
  frame.updateMatrixWorld(true);
  const rest = Object.fromEntries(Object.entries(sockets).map(([k, v]) => [k, v.matrixWorld.clone()]));
  const head = mount(root, rest.handlebarSocket),
    whip = new THREE.Group();
  head.add(whip);
  mount(whip, rest.handlebarSocket.clone().invert()).add(frame);
  const steering = new THREE.Group();
  head.add(steering);
  steering.add(part(barArt, { Steel: bars.bars }, ownedMaterials));
  let fork = frame.getObjectByName('steeringFork');
  if (!fork)
    frame.traverse((n) => {
      if (n.userData.part === 'fork') fork = n;
    });
  if (fork) {
    root.updateWorldMatrix(true, true);
    steering.attach(fork);
  }
  const frontMount = mount(steering, rest.handlebarSocket.clone().invert().multiply(rest.frontWheelSocket));
  const wheelParts = [sockets.rearWheelSocket, frontMount].map((s) => {
    const travel = new THREE.Group(),
      axle = new THREE.Group();
    s.add(travel);
    travel.add(axle);
    axle.add(part(wheelArt, { Sidewall: wheel.wall }, ownedMaterials));
    return { travel, axle };
  });
  const riderMount = mount(root, rest.riderSocket),
    riderPose = new THREE.Group();
  riderMount.add(riderPose);
  const rider = part(
    riderArt,
    { Jersey: outfit.jersey, Helmet: helmet.shell, Goggles: helmet.lens },
    ownedMaterials,
  );
  if (dye) {
    rider.traverse((n) => {
      if (n.material?.name === 'RaceTextile') {
        n.material = n.material.clone();
        n.material.map = dye;
        ownedMaterials.push(n.material);
      }
    });
  }
  riderPose.add(rider);
  const anatomical = Boolean(rider.getObjectByName('EmberExo'));
  const joints = {};
  for (const name of [
    'armL',
    'armR',
    'forearmL',
    'forearmR',
    'thighL',
    'thighR',
    'shinL',
    'shinR',
    'footL',
    'footR',
    'chest',
    'head',
  ]) {
    const obj = rider.getObjectByName(name);
    if (obj) joints[name] = { obj, rest: obj.quaternion.clone() };
  }
  let crank = frame.getObjectByName('crankSet');
  if (!crank)
    frame.traverse((n) => {
      if (n.userData.part === 'crank') crank = n;
    });
  const pedals = crank
    ? crank.children.filter((n) => n.userData.part === 'pedal' || /^pedal[RL]$/.test(n.name))
    : [];
  const legs = anatomical && crank ? { R: pedalLeg(joints, 'R'), L: pedalLeg(joints, 'L') } : {};
  let crankAngle = 0,
    previousRoll = 0;
  const mixer = new THREE.AnimationMixer(rider);
  const clips = {};
  for (const clip of riderArt.animations || []) {
    const n = clip.name.toLowerCase().replace(/[^a-z]/g, '');
    if (n === 'superman' || n === 'nohander') clips[n] = mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1);
  }
  let lastClip = null;
  const q = new THREE.Quaternion(),
    euler = new THREE.Euler();
  function joint(name, x, y, z) {
    const j = joints[name];
    if (j) j.obj.quaternion.copy(j.rest).multiply(q.setFromEuler(euler.set(x, y, z)));
  }
  const axles = [rest.rearWheelSocket, rest.frontWheelSocket].map((m) =>
    new THREE.Vector3().setFromMatrixPosition(m),
  );
  function animate(p, trick, pedal) {
    for (let i = 0; i < wheelParts.length; i++) {
      wheelParts[i].axle.rotation.z = p.spin[i];
      wheelParts[i].travel.position.y = p.travel[i];
    }
    if (crank) {
      crankAngle = (crankAngle + (p.spin[0] - previousRoll) * 0.42 * pedal) % (Math.PI * 2);
      crank.rotation.z = crankAngle;
      for (const platform of pedals) platform.rotation.z = -crankAngle;
    }
    previousRoll = p.spin[0];
    const k = trick?.index ?? -1,
      t = k < 0 ? 0 : Math.min(1, trick.time / TRICKS[k].time);
    const s = t * t * (3 - 2 * t),
      hold = Math.sin(t * Math.PI);
    whip.rotation.y = k === 0 ? s * Math.PI * 2 : 0;
    steering.rotation.y = k === 1 ? s * Math.PI * 2 : 0;
    const name = k === 2 ? 'superman' : k === 3 ? 'nohander' : '';
    const clip = clips[name];
    if (lastClip && lastClip !== clip) {
      lastClip.stop();
      mixer.update(0);
      lastClip = null;
    }
    riderPose.position.set(0, 0, 0);
    riderPose.rotation.z = 0;
    for (const j of Object.values(joints)) j.obj.quaternion.copy(j.rest);
    if (clip) {
      if (clip !== lastClip) {
        clip.reset().play();
        lastClip = clip;
      }
      clip.time = t * clip.getClip().duration;
      mixer.update(0);
    } else {
      const fly = k === 2 ? hold : 0,
        release = k === 3 ? hold : 0;
      riderPose.position.set(-0.31 * fly - 0.05 * release, 0.14 * fly + 0.055 * release, 0);
      riderPose.rotation.z = -1.03 * fly + 0.17 * release;
      const pedalPhase = Math.sin(p.spin[0] * 0.42) * pedal;
      joint('chest', 0, 0, -0.065 * fly + 0.075 * release);
      joint('head', 0, 0, 0.32 * fly - 0.12 * release);
      for (const [side, sign] of [
        ['L', anatomical ? -1 : 1],
        ['R', anatomical ? 1 : -1],
      ]) {
        joint('arm' + side, sign * release * 0.45, -sign * release * 1.17, fly * 0.64 + release * 0.79);
        joint('forearm' + side, 0, -sign * release * 0.34, fly * 0.2 + release * 0.31);
        let hipTurn = pedalPhase * 0.18 * sign,
          kneeTurn = -pedalPhase * 0.27 * sign;
        if (legs[side]) {
          const end = side === 'R' ? 1 : -1;
          const cos = Math.cos(crankAngle),
            sin = Math.sin(crankAngle);
          [hipTurn, kneeTurn] = legs[side](
            end * (0.125 * (cos - 1) + 0.055 * sin),
            end * (0.125 * sin - 0.055 * (cos - 1)),
          );
        }
        joint('thigh' + side, 0, 0, hipTurn * (1 - fly) - fly * (anatomical ? 0.93 : 0.48));
        joint('shin' + side, 0, 0, kneeTurn * (1 - fly) + fly * 0.85);
        joint('foot' + side, 0, 0, -(hipTurn + kneeTurn) * (1 - fly) + fly * 0.2);
      }
    }
  }
  return {
    root,
    axles,
    handling: bike,
    animate,
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(rider);
      ownedMaterials.forEach((m) => m.dispose());
      root.removeFromParent();
    },
  };
}
