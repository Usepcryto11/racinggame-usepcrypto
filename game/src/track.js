// RidgeTrack — the circuit geometry. Builds a smooth closed loop from the
// control points in config.js (Catmull-Rom spline), resamples it into even
// steps, and answers the two questions the race needs every frame:
// "how far along the lap is this point?" and "how far off the asphalt is it?"

import { TRACK_POINTS, TRACK_HALF_WIDTH, BOOST_PADS } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export class RidgeTrack {
  constructor() {
    this.samples = this.buildSamples();
    this.length = this.samples.length;
    // Cumulative distance along the loop, in px, for lap progress in metres.
    this.cumulative = new Float64Array(this.length + 1);
    for (let i = 1; i <= this.length; i++) {
      const a = this.samples[i - 1];
      const b = this.samples[i % this.length];
      this.cumulative[i] = this.cumulative[i - 1] + Math.hypot(b.x - a.x, b.y - a.y);
    }
    this.totalLength = this.cumulative[this.length];
    this.boostZones = BOOST_PADS.map((pad) => ({
      start: pad.progress * this.totalLength,
      end: pad.progress * this.totalLength + pad.length,
    }));
  }

  buildSamples() {
    const pts = TRACK_POINTS;
    const n = pts.length;
    const raw = [];
    const stepsPerSegment = 24;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];
      for (let s = 0; s < stepsPerSegment; s++) {
        raw.push(catmullRom(p0, p1, p2, p3, s / stepsPerSegment));
      }
    }
    // Resample to even ~6 px steps so progress is uniform around the lap.
    const out = [];
    let acc = 0;
    let prev = raw[0];
    out.push({ x: prev[0], y: prev[1], angle: 0 });
    for (let i = 1; i <= raw.length; i++) {
      const cur = raw[i % raw.length];
      const d = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
      acc += d;
      while (acc >= 6) {
        const t = 1 - (acc - 6) / d;
        const x = prev[0] + (cur[0] - prev[0]) * t;
        const y = prev[1] + (cur[1] - prev[1]) * t;
        out.push({ x, y, angle: 0 });
        acc -= 6;
      }
      prev = cur;
    }
    for (let i = 0; i < out.length; i++) {
      const a = out[i];
      const b = out[(i + 1) % out.length];
      a.angle = Math.atan2(b.y - a.y, b.x - a.x);
    }
    return out;
  }

  // Nearest sample to (x, y): coarse scan every 8th sample, then refine.
  // The loop is ~1,400 samples; the coarse pass keeps this cheap per frame.
  nearestIndex(x, y) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < this.length; i += 8) {
      const s = this.samples[i];
      const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    for (let k = -10; k <= 10; k++) {
      const i = (best + k + this.length) % this.length;
      const s = this.samples[i];
      const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  // Progress 0..1, lateral offset in px (negative = left of direction), and
  // distance from the centreline for one point on the circuit.
  locate(x, y) {
    const i = this.nearestIndex(x, y);
    const s = this.samples[i];
    const dx = x - s.x;
    const dy = y - s.y;
    const along = this.cumulative[i] / this.totalLength;
    const lateral = dx * -Math.sin(s.angle) + dy * Math.cos(s.angle);
    return {
      index: i,
      progress: along,
      distance: Math.hypot(dx, dy),
      lateral,
      onTrack: Math.abs(lateral) < TRACK_HALF_WIDTH,
      angle: s.angle,
    };
  }

  pointAt(progress) {
    const dist = ((progress % 1) + 1) % 1 * this.totalLength;
    let lo = 0;
    let hi = this.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.cumulative[mid] < dist) lo = mid + 1;
      else hi = mid;
    }
    const i = Math.max(0, lo - 1);
    const s = this.samples[i % this.length];
    return { x: s.x, y: s.y, angle: s.angle, index: i % this.length };
  }

  isOnBoostPad(distanceAlongLap) {
    return this.boostZones.some((z) => distanceAlongLap >= z.start && distanceAlongLap <= z.end);
  }

  // Checkpoints at 1/4, 1/2 and 3/4 of the lap: a lap only counts when the
  // car passes them in order, so cutting a corner cannot fake a lap.
  checkpointProgresses() {
    return [0.25, 0.5, 0.75];
  }
}
