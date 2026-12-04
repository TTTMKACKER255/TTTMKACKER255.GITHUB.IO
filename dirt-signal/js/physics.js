import * as CANNON from 'cannon-es';
import { height, inGap, slope } from './levels.js';

export const STEP = 1 / 120;
export const RADIUS = 0.34;
export const TRICKS = [
  { name: 'Tailwhip', time: 0.6, points: 240 },
  { name: 'Barspin', time: 0.38, points: 140 },
  { name: 'Superman', time: 0.53, points: 200 },
  { name: 'No-Hander', time: 0.34, points: 115 },
];
const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const emptyAir = () => ({ time: 0, rotation: 0, names: [], points: 0, trick: null });
const loc = (p, a, x, y) => ({
  x: p.x + x * Math.cos(a) - y * Math.sin(a),
  y: p.y + x * Math.sin(a) + y * Math.cos(a),
});

export class BikePhysics {
  constructor(level, axles, handling) {
    this.level = level;
    this.axles = axles;
    this.handling = handling;
    this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -13.5, 0) });
    const spawn = Math.max(...axles.map((p) => RADIUS - p.y)) + 0.035;
    this.body = new CANNON.Body({
      mass: 80,
      shape: new CANNON.Box(new CANNON.Vec3(0.61, 0.28, 0.16)),
      position: new CANNON.Vec3(2, height(level, 2) + spawn, 0),
      linearDamping: 0.012,
      angularDamping: 0.035,
    });
    this.body.linearFactor.set(1, 1, 0);
    this.body.angularFactor.set(0, 0, 1);
    this.world.addBody(this.body);
    this.wheels = axles.map(() => ({ omega: 0, roll: 0, travel: 0 }));
    this.angle = 0;
    this.air = emptyAir();
    this.grounded = true;
    this.grace = 0;
    this.noContact = 0;
    this.elapsed = 0;
    this.score = 0;
    this.lastCombo = 0;
    this.bestCombo = 0;
    this.done = null;
    this.notice = null;
    this.queuedHop = false;
    this.queuedTrick = -1;
    this.prev = this.pose();
  }
  pose() {
    return {
      x: this.body.position.x,
      y: this.body.position.y,
      angle: this.angle,
      spin: this.wheels.map((w) => w.roll),
      travel: this.wheels.map((w) => w.travel),
    };
  }
  sample(t) {
    const p = this.prev,
      q = this.pose(),
      mix = (a, b) => a + (b - a) * t;
    return {
      x: mix(p.x, q.x),
      y: mix(p.y, q.y),
      angle: mix(p.angle, q.angle),
      spin: p.spin.map((v, i) => mix(v, q.spin[i])),
      travel: p.travel.map((v, i) => mix(v, q.travel[i])),
    };
  }
  hop() {
    this.queuedHop = true;
  }
  trick(index) {
    if (TRICKS[index]) this.queuedTrick = index;
  }

  contact(i, input, dt) {
    const b = this.body,
      axle = this.axles[i],
      w = this.wheels[i];
    const hub = loc(b.position, this.angle, axle.x, axle.y);
    const rx = hub.x - b.position.x,
      ry = hub.y - b.position.y;
    const grade = slope(this.level, hub.x),
      inv = 1 / Math.hypot(1, grade);
    const tx = inv,
      ty = grade * inv,
      nx = -ty,
      ny = tx;
    const gap = (hub.y - height(this.level, hub.x)) * inv;
    const vx = b.velocity.x - b.angularVelocity.z * ry,
      vy = b.velocity.y + b.angularVelocity.z * rx;
    const along = vx * tx + vy * ty;
    const attached = !inGap(this.level, hub.x) && this.grace <= 0 && gap < RADIUS + 0.075;
    let torque = 0;
    if (i === 0) {
      if (input.go && !input.brake)
        torque = this.handling.drive * clamp(1 - b.velocity.x / this.handling.speed, 0, 1.35);
      if (input.brake) torque = b.velocity.x > 0.7 ? -220 : -90 * clamp(1 + b.velocity.x / 4.2, 0, 1);
    } else if (input.brake && along > 0.7) torque = -120;
    w.omega += (torque / 1.45) * dt;
    if (attached) {
      const normal = clamp(15100 * (RADIUS + 0.075 - gap) - 870 * (vx * nx + vy * ny), 0, 12000);
      const grip = Math.min(950, normal * 1.35);
      const traction = clamp((w.omega * RADIUS - along) * 180, -grip, grip);
      b.applyForce(new CANNON.Vec3(nx * normal, ny * normal, 0), new CANNON.Vec3(rx, ry, 0));
      b.applyForce(
        new CANNON.Vec3(tx * traction, ty * traction, 0),
        new CANNON.Vec3(rx * 0.2, (ry - RADIUS) * 0.22, 0),
      );
      w.omega -= ((traction * RADIUS) / 1.45) * dt;
      w.travel += (clamp((RADIUS - gap) / Math.max(0.5, ny), -0.075, 0.12) - w.travel) * 0.38;
    } else {
      w.omega *= Math.exp(-0.42 * dt);
      w.travel += (-0.045 - w.travel) * 0.12;
    }
    w.omega = clamp(w.omega, -65, 85);
    w.roll -= w.omega * dt;
    return attached;
  }

  land() {
    const a = this.air;
    if (a.time < 0.16) {
      this.air = emptyAir();
      return;
    }
    const grade = Math.atan(slope(this.level, this.body.position.x));
    if (Math.abs(wrap(this.angle - grade)) > 1.16) {
      this.end('crash', 'Landed off-axis');
      return;
    }
    if (a.trick) {
      this.notice = { text: 'Trick unfinished', points: 0, type: 'miss' };
    } else {
      const flips = Math.floor((Math.abs(a.rotation) + 0.15) / TAU);
      const count = a.names.length + flips;
      const base = a.points + flips * 320 + Math.round(a.time * 48);
      const points = Math.round(base * (1 + Math.max(0, count - 1) * 0.35));
      const labels = [...a.names];
      if (flips) labels.push((flips > 1 ? flips + '× ' : '') + (a.rotation > 0 ? 'Backflip' : 'Frontflip'));
      this.score += points;
      this.lastCombo = points;
      this.bestCombo = Math.max(this.bestCombo, points);
      this.notice = { text: labels.join(' + ') || 'Clean air', points, type: 'land' };
    }
    this.air = emptyAir();
  }
  end(reason, message) {
    if (this.done) return;
    this.done = {
      reason,
      message,
      score: this.score,
      bestCombo: this.bestCombo,
      metres: Math.min(this.level.length, Math.max(0, Math.floor(this.body.position.x))),
    };
    this.air = emptyAir();
  }
  step(input, dt = STEP) {
    if (this.done) return;
    this.prev = this.pose();
    this.elapsed += dt;
    this.grace = Math.max(0, this.grace - dt);
    const b = this.body,
      contact = this.wheels.map((_, i) => this.contact(i, input, dt)).some(Boolean);
    const lean = Number(input.back) - Number(input.forward);
    if (this.queuedHop && this.grounded && (contact || this.noContact < 0.065)) {
      b.velocity.y = Math.max(0, b.velocity.y) + this.handling.hop;
      this.grace = 0.12;
      this.grounded = false;
      this.noContact = 0.065;
      this.air = emptyAir();
    }
    this.queuedHop = false;
    const supported = contact && this.grace <= 0;
    this.noContact = supported ? 0 : this.noContact + dt;
    if (!supported && this.noContact >= 0.05 && this.grounded) {
      this.grounded = false;
      this.air = emptyAir();
    }
    if (!this.grounded && supported) {
      this.land();
      this.grounded = true;
    }
    if (this.done) return;
    if (!this.grounded) {
      const a = this.air;
      a.time += dt;
      if (this.queuedTrick >= 0 && !a.trick) a.trick = { index: this.queuedTrick, time: 0 };
      if (a.trick) {
        a.trick.time += dt;
        const spec = TRICKS[a.trick.index];
        if (a.trick.time >= spec.time) {
          a.points += spec.points;
          a.names.push(spec.name);
          a.trick = null;
        }
      }
    }
    this.queuedTrick = -1;
    const target = Math.atan(slope(this.level, b.position.x)),
      omega = b.angularVelocity.z;
    let acceleration;
    if (supported) acceleration = 86 * wrap(target + lean * 0.31 - this.angle) - 12 * omega;
    else if (lean) acceleration = lean * this.handling.flip - 0.95 * omega;
    else acceleration = 2.6 * wrap(target - this.angle) - 4.6 * omega;
    b.torque.z += b.inertia.z * acceleration;
    b.force.x -= 0.25 * b.velocity.x * Math.abs(b.velocity.x) + b.velocity.x * 1.8;
    b.angularVelocity.z = clamp(omega, -8.9, 8.9);
    this.world.step(dt);
    const dq = wrap(2 * Math.atan2(b.quaternion.z, b.quaternion.w) - this.angle);
    this.angle += dq;
    if (!this.grounded) this.air.rotation += dq;
    const head = loc(b.position, this.angle, 0.13, 1.03);
    const floor = height(this.level, b.position.x);
    if (!inGap(this.level, head.x) && head.y - 0.15 <= height(this.level, head.x))
      this.end('crash', 'Helmet touched down');
    else if (b.position.y < floor - 3 || (!inGap(this.level, b.position.x) && b.position.y < floor - 0.12))
      this.end('crash', 'Missed the landing');
    else if (b.position.x < -4) this.end('crash', 'Left the trail');
    else if (b.position.x >= this.level.length && this.grounded) this.end('finish', 'Finish line');
  }
}
