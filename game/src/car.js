// RaceCar — one car's physics. Acceleration, braking, steering that bites
// harder at low speed, handbrake drift, grass slowdown and boost pads.
// Pure numbers in, pure numbers out: no canvas, no sound, so the race
// logic can be tested without a browser.

import { PHYSICS } from './config.js';

export class RaceCar {
  constructor(spec, track) {
    this.name = spec.name;
    this.color = spec.color;
    this.dark = spec.dark;
    this.shape = spec.shape || 'coupe';
    this.topSpeed = spec.topSpeed;
    this.accel = spec.accel;
    this.grip = spec.grip;
    this.track = track;
    this.x = 0;
    this.y = 0;
    this.angle = 0;
    this.speed = 0;
    this.steer = 0;
    this.drifting = false;
    this.offTrack = false;
    this.boostTimer = 0;
    this.distanceAlongLap = 0;
    this.lap = 1;
    this.lapStartTime = 0;
    this.lastLapMs = 0;
    this.bestLapMs = 0;
    this.checkpoint = 0;
    this.finished = false;
    this.finishMs = 0;
    this.skidAmount = 0;
    this.lastProgress = 0.99;
  }

  placeAtStart(slot, totalCars) {
    // Staggered two-wide grid behind the start line, facing along the track.
    const start = this.track.pointAt(0);
    const row = Math.floor(slot / 2);
    const side = slot % 2 === 0 ? -1 : 1;
    const back = 46 + row * 52;
    const across = side * 42;
    const nx = Math.cos(start.angle);
    const ny = Math.sin(start.angle);
    this.x = start.x - nx * back - ny * across;
    this.y = start.y - ny * back + nx * across;
    this.angle = start.angle;
    this.speed = 0;
    this.distanceAlongLap = this.track.totalLength - back;
    this.lastProgress = (this.track.totalLength - back) / this.track.totalLength;
    this.lap = 1;
    this.checkpoint = 0;
    this.finished = false;
    this.finishMs = 0;
    this.boostTimer = 0;
  }

  placeAtProgress(progress, speed, lateral = 0) {
    const p = this.track.pointAt(progress);
    const nx = Math.cos(p.angle);
    const ny = Math.sin(p.angle);
    this.x = p.x - ny * lateral;
    this.y = p.y + nx * lateral;
    this.angle = p.angle;
    this.speed = speed;
    this.distanceAlongLap = progress * this.track.totalLength;
    this.lastProgress = progress;
    this.lap = 1;
    this.checkpoint = 0;
  }

  // input: { throttle: -1..1, steer: -1..1, drift: bool }, dt in seconds.
  // Returns events the game turns into feedback: skid, scrape, boost.
  update(input, dt) {
    const events = { skid: false, scrape: false, boostStart: false };
    const top = this.boostTimer > 0 ? PHYSICS.boostTop : this.topSpeed;
    if (this.boostTimer > 0) this.boostTimer -= dt;

    if (input.throttle > 0) {
      const a = this.accel * input.throttle + (this.boostTimer > 0 ? PHYSICS.boostAccel : 0);
      this.speed += a * dt;
    } else if (input.throttle < 0) {
      if (this.speed > 12) this.speed += PHYSICS.brake * input.throttle * dt;
      else this.speed += this.accel * 0.45 * input.throttle * dt;
    } else {
      this.speed -= Math.sign(this.speed) * 130 * dt;
      if (Math.abs(this.speed) < 4) this.speed = 0;
    }

    // Steering: full lock at crawling speed, gentler as speed rises.
    const speedFactor = 1 / (1 + Math.abs(this.speed) / 260);
    const steerRate = PHYSICS.steerAtSpeed * speedFactor * this.grip * 0.32;
    const targetSteer = input.steer;
    this.steer += (targetSteer - this.steer) * Math.min(1, dt * 10);
    const driftBonus = input.drift && Math.abs(this.speed) > 180 ? PHYSICS.driftSteerBonus : 1;
    this.angle += this.steer * steerRate * driftBonus * dt * Math.sign(this.speed || 1);

    // Drag and the off-track penalty: grass and rock bleed speed fast.
    const loc = this.track.locate(this.x, this.y);
    this.offTrack = !loc.onTrack;
    const dragRate = this.offTrack ? 0.55 : 0.06;
    this.speed -= this.speed * dragRate * dt;
    const cap = this.offTrack ? PHYSICS.offTrackTop : top;
    if (this.speed > cap) this.speed = Math.max(cap, this.speed - 900 * dt);
    if (this.speed < -PHYSICS.reverseTop) this.speed = -PHYSICS.reverseTop;
    if (Math.abs(this.speed) < 3 && input.throttle === 0) this.speed = 0;

    this.x += Math.cos(this.angle) * this.speed * dt;
    this.y += Math.sin(this.angle) * this.speed * dt;

    // Drift state: handbrake at speed, turning hard — leaves skid marks.
    this.drifting = Boolean(input.drift && Math.abs(this.speed) > 180 && Math.abs(this.steer) > 0.45);
    if (this.drifting) {
      this.speed -= this.speed * PHYSICS.driftDrag * dt * 0.35;
      this.skidAmount = Math.min(1, this.skidAmount + dt * 3);
      events.skid = true;
    } else {
      this.skidAmount = Math.max(0, this.skidAmount - dt * 2);
    }

    // Scrape: fast and off the asphalt.
    if (this.offTrack && Math.abs(this.speed) > 240) events.scrape = true;

    // Boost pads only reward cars on the asphalt, at racing speed.
    const along = this.track.locate(this.x, this.y);
    this.distanceAlongLap = along.progress * this.track.totalLength;
    if (!this.offTrack && this.track.isOnBoostPad(this.distanceAlongLap) && this.boostTimer <= 0 && this.speed > 120) {
      this.boostTimer = PHYSICS.boostSeconds;
      events.boostStart = true;
    }
    return events;
  }

  // Lap bookkeeping. Call with the race clock (ms) once per frame while racing.
  // Returns 'lap' when a lap completes, 'finish' on the final lap, else null.
  // A lap counts only when the start line is crossed (progress wraps 1 -> 0)
  // after every checkpoint was visited in order.
  updateLap(nowMs, totalLaps) {
    if (this.finished) return null;
    const loc = this.track.locate(this.x, this.y);
    const cps = this.track.checkpointProgresses();
    if (this.checkpoint < cps.length && loc.progress >= cps[this.checkpoint] && loc.progress < cps[this.checkpoint] + 0.2) {
      this.checkpoint++;
    }
    const crossedStart = this.lastProgress > 0.9 && loc.progress < 0.1;
    this.lastProgress = loc.progress;
    if (crossedStart && this.checkpoint >= cps.length) {
      const lapMs = nowMs - this.lapStartTime;
      this.lastLapMs = lapMs;
      if (this.bestLapMs === 0 || lapMs < this.bestLapMs) this.bestLapMs = lapMs;
      this.lapStartTime = nowMs;
      this.checkpoint = 0;
      if (this.lap >= totalLaps) {
        this.finished = true;
        this.finishMs = nowMs;
        return 'finish';
      }
      this.lap++;
      return 'lap';
    }
    return null;
  }

  // Total race distance, for live positions: laps done plus progress now.
  raceDistance() {
    return (this.lap - 1) * this.track.totalLength + this.distanceAlongLap;
  }

  speedKmh() {
    return Math.round(Math.abs(this.speed) * 0.32);
  }
}

// Soft car-to-car shove: push overlapping cars apart and trade a little speed.
export function separateCars(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 44;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const avg = (a.speed + b.speed) / 2;
        a.speed = avg * 0.985;
        b.speed = avg * 0.985;
      }
    }
  }
}
