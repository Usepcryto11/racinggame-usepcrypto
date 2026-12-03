// RaceRenderer — everything the eye sees. Night sky and aurora, the ridge
// circuit with kerbs and boost pads, six distinct cars, skid marks and
// particles, and the HUD and menus drawn on top. No game logic lives here:
// it only draws the state main.js hands it, so a screenshot is a faithful
// picture of a real race.

import { GAME_TITLE, GAME_SUBTITLE, PLAYER_CARS, TOTAL_LAPS, TRACK_HALF_WIDTH, WORLD } from './config.js';

function hashRand(seed) {
  let h = seed >>> 0;
  return () => {
    h = (h * 1664525 + 1013904223) >>> 0;
    return h / 4294967296;
  };
}

export class RaceRenderer {
  constructor(canvas, track) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.track = track;
    this.skids = [];
    this.particles = [];
    this.trees = this.scatterTrees();
    this.stars = this.scatterStars();
    this.time = 0;
  }

  scatterTrees() {
    const rand = hashRand(20261203);
    const trees = [];
    for (let i = 0; i < 260; i++) {
      const x = rand() * WORLD.width;
      const y = rand() * WORLD.height;
      const loc = this.track.locate(x, y);
      if (loc.distance < TRACK_HALF_WIDTH + 70) continue;
      trees.push({ x, y, r: 14 + rand() * 22, shade: 0.5 + rand() * 0.5 });
    }
    return trees;
  }

  scatterStars() {
    const rand = hashRand(77);
    const stars = [];
    for (let i = 0; i < 130; i++) stars.push({ x: rand(), y: rand() * 0.55, r: 0.6 + rand() * 1.4, tw: rand() * 6 });
    return stars;
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = this.canvas.clientWidth || 1280;
    const h = this.canvas.clientHeight || 800;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    return { w, h, dpr };
  }

  addSkid(x, y, angle) {
    this.skids.push({ x, y, angle, life: 1 });
    if (this.skids.length > 900) this.skids.splice(0, this.skids.length - 900);
  }

  addParticles(kind, x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 20 + Math.random() * 90;
      this.particles.push({
        kind,
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.5 + Math.random() * 0.5,
        max: 1,
        size: kind === 'spark' ? 2 + Math.random() * 2 : 5 + Math.random() * 9,
      });
    }
    if (this.particles.length > 500) this.particles.splice(0, this.particles.length - 500);
  }

  // ---- world drawing ----

  drawSky(w, h) {
    const ctx = this.ctx;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0a1030');
    g.addColorStop(0.55, '#14224e');
    g.addColorStop(1, '#1d3a5e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (const s of this.stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(this.time * 0.7 + s.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#dfe9ff';
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Aurora ribbons drifting across the top of the frame.
    for (let band = 0; band < 3; band++) {
      ctx.beginPath();
      const baseY = h * (0.06 + band * 0.05);
      ctx.moveTo(0, baseY + 30);
      for (let x = 0; x <= w; x += 24) {
        const y = baseY + Math.sin(x / 190 + this.time * 0.35 + band * 2.1) * 26 + Math.sin(x / 61 + band) * 8;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, baseY - 60);
      ctx.lineTo(0, baseY - 60);
      ctx.closePath();
      ctx.fillStyle = ['rgba(46,230,168,0.16)', 'rgba(57,198,255,0.12)', 'rgba(176,107,255,0.13)'][band];
      ctx.fill();
    }
  }

  drawGround(ctx) {
    ctx.fillStyle = '#12261c';
    ctx.fillRect(-200, -200, WORLD.width + 400, WORLD.height + 400);
    // Mown-grass bands for a sense of place outside the asphalt.
    ctx.fillStyle = 'rgba(255,255,255,0.02)';
    for (let y = 0; y < WORLD.height; y += 180) ctx.fillRect(-200, y, WORLD.width + 400, 90);
    for (const t of this.trees) {
      ctx.fillStyle = `rgba(8,42,26,${0.55 * t.shade + 0.25})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(20,70,44,0.5)';
      ctx.beginPath();
      ctx.arc(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawTrack(ctx) {
    const s = this.track.samples;
    const trace = (width, style) => {
      ctx.beginPath();
      ctx.moveTo(s[0].x, s[0].y);
      for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y);
      ctx.closePath();
      ctx.lineWidth = width;
      ctx.strokeStyle = style;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    };
    trace(TRACK_HALF_WIDTH * 2 + 14, '#3d4450'); // shoulder
    trace(TRACK_HALF_WIDTH * 2, '#2b2f38'); // asphalt
    trace(TRACK_HALF_WIDTH * 2 - 10, '#333947');
    // Edge lines.
    trace(TRACK_HALF_WIDTH * 2 - 4, 'rgba(240,244,255,0.85)');
    trace(TRACK_HALF_WIDTH * 2 - 16, '#2b2f38');
    // Centre dashes.
    ctx.setLineDash([26, 30]);
    trace(5, 'rgba(255,214,64,0.75)');
    ctx.setLineDash([]);
    // Red/white kerbs where the circuit bends hard.
    for (let i = 0; i < s.length; i += 6) {
      const a = s[i].angle;
      const b = s[(i + 12) % s.length].angle;
      let d = Math.abs(b - a);
      while (d > Math.PI) d = Math.PI * 2 - d;
      if (d < 0.16) continue;
      const red = Math.floor(i / 6) % 2 === 0;
      ctx.fillStyle = red ? '#d8322e' : '#f2f2ee';
      ctx.save();
      ctx.translate(s[i].x, s[i].y);
      ctx.rotate(a);
      ctx.fillRect(-8, -TRACK_HALF_WIDTH - 7, 16, 14);
      ctx.fillRect(-8, TRACK_HALF_WIDTH - 7, 16, 14);
      ctx.restore();
    }
    // Boost pads: glowing chevrons on the two straights.
    for (const z of this.track.boostZones) {
      const mid = (z.start + z.end) / 2;
      const p = this.track.pointAt(mid / this.track.totalLength);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = 'rgba(57,198,255,0.9)';
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(k * 70 - 26, -52);
        ctx.lineTo(k * 70 + 6, 0);
        ctx.lineTo(k * 70 - 26, 52);
        ctx.lineTo(k * 70 - 2, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    this.drawStartLine(ctx);
  }

  drawStartLine(ctx) {
    const p = this.track.pointAt(0);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    const cols = 8;
    const rows = 2;
    const cw = (TRACK_HALF_WIDTH * 2) / cols;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f5f5f0' : '#14161c';
        ctx.fillRect(-14 + r * 14, -TRACK_HALF_WIDTH + c * cw, 14, cw);
      }
    }
    ctx.restore();
  }

  drawSkids(ctx) {
    ctx.fillStyle = 'rgba(10,10,14,0.5)';
    for (const s of this.skids) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.globalAlpha = 0.65 * s.life;
      ctx.fillRect(-9, -5, 18, 3.5);
      ctx.fillRect(-9, 2, 18, 3.5);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  drawCar(ctx, car, isPlayer, highlight) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    const L = 46;
    const W = 24;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(2, 4, L / 2 + 2, W / 2 + 3, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: silhouette differs by shape so rivals read apart at a glance.
    ctx.fillStyle = car.dark;
    ctx.beginPath();
    if (car.shape === 'hatch') {
      ctx.roundRect(-L / 2, -W / 2, L * 0.82, W, 7);
    } else if (car.shape === 'wagon') {
      ctx.roundRect(-L / 2, -W / 2, L, W, 6);
    } else {
      ctx.moveTo(-L / 2 + 4, -W / 2);
      ctx.lineTo(L / 2 - 8, -W / 2);
      ctx.lineTo(L / 2, 0);
      ctx.lineTo(L / 2 - 8, W / 2);
      ctx.lineTo(-L / 2 + 4, W / 2);
      ctx.lineTo(-L / 2, 0);
      ctx.closePath();
    }
    ctx.fill();
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.roundRect(-L / 2 + 3, -W / 2 + 3, L - 10, W - 6, 5);
    ctx.fill();
    // Cabin + windshield.
    ctx.fillStyle = '#101826';
    ctx.beginPath();
    ctx.roundRect(-4, -W / 2 + 5, 16, W - 10, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(180,220,255,0.85)';
    ctx.beginPath();
    ctx.roundRect(9, -W / 2 + 6, 5, W - 12, 2);
    ctx.fill();
    // Spoiler for coupes, roof rails for wagons.
    if (car.shape === 'coupe') {
      ctx.fillStyle = car.dark;
      ctx.fillRect(-L / 2 + 1, -W / 2 - 2, 5, W + 4);
    } else if (car.shape === 'wagon') {
      ctx.fillStyle = car.dark;
      ctx.fillRect(-L / 2 + 6, -W / 2 + 2, L - 14, 3);
      ctx.fillRect(-L / 2 + 6, W / 2 - 5, L - 14, 3);
    }
    // Headlight beam.
    ctx.fillStyle = 'rgba(255,244,180,0.28)';
    ctx.beginPath();
    ctx.moveTo(L / 2, -8);
    ctx.lineTo(L / 2 + 70, -26);
    ctx.lineTo(L / 2 + 70, 26);
    ctx.lineTo(L / 2, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Boost flame.
    if (car.boostTimer > 0) {
      ctx.save();
      ctx.translate(car.x - Math.cos(car.angle) * (L / 2 + 4), car.y - Math.sin(car.angle) * (L / 2 + 4));
      ctx.fillStyle = 'rgba(57,198,255,0.9)';
      ctx.beginPath();
      ctx.arc(0, 0, 10 + Math.random() * 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (isPlayer) {
      // Player marker: chevron above the car + YOU tag.
      ctx.save();
      ctx.translate(car.x, car.y - 34);
      ctx.fillStyle = '#ffcf3f';
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.lineTo(-8, -4);
      ctx.lineTo(8, -4);
      ctx.closePath();
      ctx.fill();
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('YOU', 0, -8);
      ctx.restore();
    }
    if (highlight) {
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(car.x, car.y, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawParticles(ctx) {
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max) * 0.8;
      ctx.fillStyle = p.kind === 'spark' ? '#ffd24a' : p.kind === 'smoke' ? '#9aa3b2' : '#c9b18a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---- HUD and screens (screen space) ----

  panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(8,12,24,0.72)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  formatTime(ms) {
    if (!ms || ms <= 0) return '--:--.---';
    const m = Math.floor(ms / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    const r = Math.floor(ms % 1000);
    return `${m}:${String(s).padStart(2, '0')}.${String(r).padStart(3, '0')}`;
  }

  drawHud(ctx, w, h, state) {
    const p = state.player;
    const pos = state.position;
    this.panel(ctx, 12, 12, w - 24, 64);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`LAP ${Math.min(p.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 28, 40);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText(p.finished ? 'FINISHED' : state.raceClock, 28, 62);
    // Position.
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = pos === 1 ? '#ffcf3f' : '#ffffff';
    ctx.fillText(`${pos}${pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'} / ${state.cars.length}`, 250, 46);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('POSITION', 250, 64);
    // Speed, big and central.
    ctx.textAlign = 'right';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillStyle = p.boostTimer > 0 ? '#39c6ff' : '#ffffff';
    ctx.fillText(`${p.speedKmh()}`, w - 190, 50);
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('km/h', w - 150, 48);
    // Boost bar.
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(w - 340, 56, 120, 8);
    ctx.fillStyle = '#39c6ff';
    ctx.fillRect(w - 340, 56, 120 * Math.min(1, p.boostTimer / 1.6), 8);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('BOOST', w - 340, 52);
    // Best lap.
    ctx.textAlign = 'right';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`BEST LAP ${this.formatTime(p.bestLapMs)}`, w - 360, 30);
    // Centre message (DRIFT!, LAP 2, FINAL LAP…).
    if (state.banner) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.fillStyle = state.bannerColor || '#ffcf3f';
      ctx.globalAlpha = Math.min(1, state.bannerLife);
      ctx.fillText(state.banner, w / 2, 150);
      ctx.globalAlpha = 1;
    }
    if (p.offTrack && !p.finished) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillStyle = '#ff8a5d';
      ctx.fillText('OFF TRACK — BACK ON THE ASPHALT!', w / 2, 178);
    }
    this.drawMinimap(ctx, w - 212, h - 178, 200, 150, state);
  }

  drawMinimap(ctx, x, y, mw, mh, state) {
    this.panel(ctx, x - 6, y - 6, mw + 12, mh + 30);
    const s = this.track.samples;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of s) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
    const sx = mw / (maxX - minX);
    const sy = mh / (maxY - minY);
    const sc = Math.min(sx, sy);
    const ox = x + (mw - (maxX - minX) * sc) / 2;
    const oy = y + (mh - (maxY - minY) * sc) / 2;
    ctx.beginPath();
    ctx.moveTo(ox + (s[0].x - minX) * sc, oy + (s[0].y - minY) * sc);
    for (let i = 1; i < s.length; i++) ctx.lineTo(ox + (s[i].x - minX) * sc, oy + (s[i].y - minY) * sc);
    ctx.closePath();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#e8ecf4';
    ctx.stroke();
    // Start line tick.
    const st = this.track.pointAt(0);
    ctx.fillStyle = '#ffcf3f';
    ctx.fillRect(ox + (st.x - minX) * sc - 3, oy + (st.y - minY) * sc - 3, 6, 6);
    for (const car of state.cars) {
      ctx.fillStyle = car.color;
      ctx.beginPath();
      ctx.arc(ox + (car.x - minX) * sc, oy + (car.y - minY) * sc, car === state.player ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (car === state.player) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.textAlign = 'left';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('AURORA RIDGE — 3 LAPS', x, y + mh + 16);
  }

  drawCountdown(ctx, w, h, step) {
    const labels = ['3', '2', '1', 'GO!'];
    const colors = ['#ff5d5d', '#ffcf3f', '#ffcf3f', '#2ee6a8'];
    ctx.textAlign = 'center';
    // Lights.
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(w / 2 - 56 + i * 56, h / 2 - 110, 20, 0, Math.PI * 2);
      ctx.fillStyle = i < step ? '#ff3b30' : 'rgba(255,255,255,0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (step < 4) {
      ctx.font = 'bold 92px system-ui, sans-serif';
      ctx.fillStyle = colors[step];
      ctx.fillText(labels[step], w / 2, h / 2 + 30);
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(step === 3 ? 'GO GO GO!' : 'GET READY…', w / 2, h / 2 + 66);
    }
  }

  button(ctx, x, y, w, h, label, action, primary) {
    ctx.fillStyle = primary ? '#ffcf3f' : 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    if (!primary) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillStyle = primary ? '#1a1405' : '#ffffff';
    ctx.fillText(label, x + w / 2, y + h / 2 + 6);
    return { x, y, w, h, action };
  }

  drawTitle(ctx, w, h, state) {
    ctx.fillStyle = 'rgba(6,10,22,0.55)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcf3f';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText(GAME_TITLE, w / 2, 108);
    ctx.fillStyle = '#dfe9ff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(GAME_SUBTITLE, w / 2, 142);
    // Car select cards.
    const cw = 210;
    const gap = 24;
    const total = PLAYER_CARS.length * cw + (PLAYER_CARS.length - 1) * gap;
    const x0 = (w - total) / 2;
    const buttons = [];
    PLAYER_CARS.forEach((spec, i) => {
      const x = x0 + i * (cw + gap);
      const y = 180;
      const selected = state.selectedCar === i;
      ctx.fillStyle = selected ? 'rgba(255,207,63,0.16)' : 'rgba(8,12,24,0.72)';
      ctx.beginPath();
      ctx.roundRect(x, y, cw, 150, 12);
      ctx.fill();
      ctx.strokeStyle = selected ? '#ffcf3f' : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.stroke();
      // Car swatch, drawn as a top-down car.
      ctx.save();
      ctx.translate(x + cw / 2, y + 48);
      ctx.rotate(0.35);
      ctx.fillStyle = spec.dark;
      ctx.beginPath();
      ctx.roundRect(-34, -16, 68, 32, 8);
      ctx.fill();
      ctx.fillStyle = spec.color;
      ctx.beginPath();
      ctx.roundRect(-30, -12, 60, 24, 6);
      ctx.fill();
      ctx.fillStyle = '#101826';
      ctx.beginPath();
      ctx.roundRect(-6, -10, 18, 20, 4);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText(spec.name, x + cw / 2, y + 96);
      ctx.fillStyle = '#9fb4d8';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText(spec.blurb, x + cw / 2, y + 118);
      ctx.fillText(`TOP ${Math.round(spec.topSpeed * 0.32)} km/h`, x + cw / 2, y + 138);
      buttons.push({ x, y, w: cw, h: 150, action: `car${i + 1}` });
    });
    // Start button + controls.
    buttons.push(this.button(ctx, w / 2 - 150, 370, 300, 56, 'START RACE', 'start', true));
    ctx.fillStyle = '#dfe9ff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('↑ / W accelerate · ↓ / S brake · ← → steer · SPACE drift · R restart', w / 2, 462);
    ctx.fillStyle = '#9fb4d8';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('3 laps around Aurora Ridge · 5 rivals · blue chevrons are boost pads · drift the hairpin to keep your speed', w / 2, 490);
    ctx.fillText('Click a car to pick it, or press 1 / 2 / 3 — then START RACE or press Enter.', w / 2, 514);
    // Track preview strip at the bottom.
    this.drawMinimap(ctx, w / 2 - 110, h - 190, 200, 120, state);
    return buttons;
  }

  drawResults(ctx, w, h, state) {
    ctx.fillStyle = 'rgba(6,10,22,0.62)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = state.playerPosition === 1 ? '#ffcf3f' : '#ffffff';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(state.playerPosition === 1 ? 'YOU WIN!' : 'FINISH!', w / 2, 110);
    ctx.fillStyle = '#dfe9ff';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText(`You finished ${state.playerPosition}${state.playerPosition === 1 ? 'st' : state.playerPosition === 2 ? 'nd' : state.playerPosition === 3 ? 'rd' : 'th'} of ${state.cars.length} — total ${this.formatTime(state.player.finishMs - state.raceStartMs)} · best lap ${this.formatTime(state.player.bestLapMs)}`, w / 2, 146);
    // Standings table.
    const rows = state.standings;
    const tw = 520;
    const x0 = (w - tw) / 2;
    const y0 = 190;
    this.panel(ctx, x0, y0, tw, rows.length * 40 + 20);
    ctx.textAlign = 'left';
    rows.forEach((row, i) => {
      const y = y0 + 34 + i * 40;
      ctx.fillStyle = row.car.color;
      ctx.beginPath();
      ctx.arc(x0 + 28, y - 5, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.fillText(`${i + 1}.  ${row.car.name}`, x0 + 48, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#9fb4d8';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(row.timeText, x0 + tw - 20, y);
      ctx.textAlign = 'left';
    });
    const buttons = [];
    buttons.push(this.button(ctx, w / 2 - 160, y0 + rows.length * 40 + 44, 150, 50, 'RACE AGAIN', 'restart', true));
    buttons.push(this.button(ctx, w / 2 + 10, y0 + rows.length * 40 + 44, 150, 50, 'CHANGE CAR', 'menu', false));
    return buttons;
  }

  drawPaused(ctx, w, h) {
    ctx.fillStyle = 'rgba(6,10,22,0.6)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('PAUSED', w / 2, h / 2 - 8);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('P to resume · R to restart', w / 2, h / 2 + 26);
  }

  // ---- main draw ----

  draw(state, dt) {
    this.time += dt;
    const { w, h, dpr } = this.resize();
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawSky(w, h);
    // Camera: follow the player in a race, show the whole ridge on menus.
    let cx;
    let cy;
    let scale;
    if (state.mode === 'title' || state.mode === 'results') {
      cx = WORLD.width / 2;
      cy = WORLD.height / 2;
      scale = Math.min(w / 5800, h / 4200);
    } else {
      cx = state.player.x;
      cy = state.player.y;
      scale = Math.min(w / 1560, h / 980);
    }
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);
    this.drawGround(ctx);
    this.drawTrack(ctx);
    this.drawSkids(ctx);
    // Particles and cars, losers first so the leaders draw on top.
    this.drawParticles(ctx);
    const ordered = [...state.cars].sort((a, b) => a.raceDistance() - b.raceDistance());
    for (const car of ordered) this.drawCar(ctx, car, car === state.player, false);
    ctx.restore();
    // Screen-space overlays.
    if (state.mode === 'racing' || state.mode === 'countdown' || state.mode === 'paused') {
      this.drawHud(ctx, w, h, state);
    }
    if (state.mode === 'countdown') this.drawCountdown(ctx, w, h, state.countdownStep);
    if (state.mode === 'paused') this.drawPaused(ctx, w, h);
    if (state.mode === 'title') return this.drawTitle(ctx, w, h, state);
    if (state.mode === 'results') return this.drawResults(ctx, w, h, state);
    return [];
  }

  // Advance fading marks and particles with real time.
  tick(dt) {
    for (const s of this.skids) s.life -= dt / 5;
    this.skids = this.skids.filter((s) => s.life > 0);
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }
}
