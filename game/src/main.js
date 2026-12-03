// RaceGame — the race itself. Owns the state machine (title → countdown →
// racing → results), the clock, the positions, the banners and the loop.
// Physics lives in car.js, rivals in rivals.js, sound in audio.js and all
// drawing in render.js; this file only wires them together.

import { PLAYER_CARS, RIVALS, TOTAL_LAPS } from './config.js';
import { RidgeTrack } from './track.js';
import { RaceCar, separateCars } from './car.js';
import { RivalDriver } from './rivals.js';
import { RaceAudio } from './audio.js';
import { RaceRenderer } from './render.js';
import { RaceInput } from './input.js';
import { applyShotPreset } from './shots.js';

const COUNTDOWN_MS = 750;

export class RaceGame {
  constructor() {
    this.canvas = document.getElementById('game');
    this.statusEl = document.getElementById('status');
    this.track = new RidgeTrack();
    this.renderer = new RaceRenderer(this.canvas, this.track);
    this.input = new RaceInput(this.canvas);
    this.audio = new RaceAudio();
    this.mode = 'title';
    this.selectedCar = 0;
    this.cars = [];
    this.player = null;
    this.drivers = [];
    this.autodrive = new URLSearchParams(window.location.search).get('autodrive') === '1';
    this.raceStartMs = 0;
    this.countdownStartedAt = 0;
    this.countdownStep = 0;
    this.countdownBeeped = -1;
    this.playerPosition = 6;
    this.standings = [];
    this.banner = '';
    this.bannerColor = '#ffcf3f';
    this.bannerLife = 0;
    this.resultsAt = 0;
    this.lastFrame = performance.now();
    this.buildField();
  }

  buildField() {
    const spec = PLAYER_CARS[this.selectedCar];
    this.player = new RaceCar({ ...spec, shape: 'coupe' }, this.track);
    this.cars = [this.player];
    this.drivers = [];
    RIVALS.forEach((rival) => {
      const car = new RaceCar({ name: rival.name, color: rival.color, dark: rival.dark, shape: rival.shape, topSpeed: 600 + rival.skill * 60, accel: 400, grip: 3.2 }, this.track);
      this.cars.push(car);
      this.drivers.push(new RivalDriver(car, rival.skill));
    });
    this.playerDriver = new RivalDriver(this.player, 0.97);
    this.cars.forEach((car, i) => car.placeAtStart(i, this.cars.length));
    this.updatePositions();
  }

  toTitle() {
    this.mode = 'title';
    this.freezeRace = false;
    this.buildField();
    this.banner = '';
  }

  startRace() {
    this.buildField();
    this.freezeRace = false;
    this.mode = 'countdown';
    this.countdownStartedAt = performance.now();
    this.countdownStep = 0;
    this.countdownBeeped = -1;
    this.raceStartMs = 0;
    this.banner = '';
    this.playerPosition = 6;
    this.standings = [];
    this.cars.forEach((car) => {
      car.lapStartTime = 0;
    });
  }

  beginRacing(now) {
    this.mode = 'racing';
    this.raceStartMs = now;
    this.cars.forEach((car) => {
      car.lapStartTime = now;
    });
    this.audio.countdownTick(true);
  }

  updatePositions() {
    const score = (car) => (car.finished ? 1e12 - car.finishMs : car.raceDistance());
    const ordered = [...this.cars].sort((a, b) => score(b) - score(a));
    this.playerPosition = ordered.indexOf(this.player) + 1;
    return ordered;
  }

  buildStandings() {
    const winnerMs = Math.min(...this.cars.filter((c) => c.finished).map((c) => c.finishMs));
    const ordered = this.updatePositions();
    this.standings = ordered.map((car) => ({
      car,
      timeText: car.finished
        ? this.renderer.formatTime(car.finishMs - this.raceStartMs)
        : `+${Math.max(0.1, (car.raceDistance() ? (this.track.totalLength * TOTAL_LAPS - car.raceDistance()) / 520 : 0)).toFixed(1)}s behind`,
    }));
    return winnerMs;
  }

  raceClockText(now) {
    if (!this.raceStartMs) return '0:00.000';
    return this.renderer.formatTime(now - this.raceStartMs);
  }

  handleActions(actions) {
    for (const action of actions) {
      if (action === 'mute') {
        const muted = this.audio.toggleMute();
        this.banner = muted ? 'SOUND OFF' : 'SOUND ON';
        this.bannerColor = '#ffffff';
        this.bannerLife = 1.2;
        continue;
      }
      if (action === 'pause' && (this.mode === 'racing' || this.mode === 'paused')) {
        this.mode = this.mode === 'paused' ? 'racing' : 'paused';
        continue;
      }
      if (action === 'restart' && this.mode !== 'title') {
        this.startRace();
        continue;
      }
      if (action === 'menu') {
        this.toTitle();
        continue;
      }
      if (action === 'start' || action === 'confirm') {
        if (this.mode === 'title') {
          this.audio.ensure();
          this.startRace();
        } else if (this.mode === 'results') {
          this.startRace();
        }
        continue;
      }
      if (action === 'car1' || action === 'car2' || action === 'car3') {
        const idx = Number(action.slice(3)) - 1;
        if (this.mode === 'title' && PLAYER_CARS[idx]) {
          this.selectedCar = idx;
          this.buildField();
        }
        continue;
      }
      if (action === 'canvasTap') this.audio.ensure();
    }
  }

  update(now, dt) {
    this.handleActions(this.input.takeActions());
    // Photo mode: a ?shot= preset holds the race exactly as placed, so the
    // screenshot shows the designed moment; the frame is still rendered
    // live by the game's own loop. Restart or menu clears the hold.
    if (this.freezeRace) return;
    if (this.mode === 'countdown') {
      const elapsed = now - this.countdownStartedAt;
      const step = Math.min(3, Math.floor(elapsed / COUNTDOWN_MS));
      if (step !== this.countdownStep) {
        this.countdownStep = step;
        if (step !== this.countdownBeeped) {
          this.audio.ensure();
          this.audio.countdownTick(step === 3);
          this.countdownBeeped = step;
        }
      }
      if (elapsed >= COUNTDOWN_MS * 4) this.beginRacing(now);
      return;
    }
    if (this.mode !== 'racing') return;
    const input = this.autodrive ? { throttle: 1, steer: 0, drift: false } : this.input.driving();
    // Autodrive steers through the driver; manual input comes from keys.
    let events;
    if (this.autodrive) {
      events = this.playerDriver.drive(this.track, this.player, dt);
    } else {
      events = this.player.update(input, dt);
    }
    this.drivers.forEach((d) => d.drive(this.track, this.player, dt));
    separateCars(this.cars);
    // Feedback from the player's car: skids, sparks, boost.
    const p = this.player;
    if (p.drifting) {
      const bx = p.x - Math.cos(p.angle) * 16;
      const by = p.y - Math.sin(p.angle) * 16;
      this.renderer.addSkid(bx, by, p.angle);
      if (Math.random() < 0.5) this.renderer.addParticles('smoke', bx, by, 1);
      this.audio.setSkid(p.skidAmount);
    } else {
      this.audio.setSkid(0);
    }
    if (events && events.scrape) this.renderer.addParticles('spark', p.x, p.y, 3);
    if (events && events.boostStart) {
      this.audio.boostWhoosh();
      this.renderer.addParticles('spark', p.x, p.y, 6);
    }
    this.audio.setEngine(p.speedKmh(), input.throttle);
    // Lap bookkeeping for every car.
    for (const car of this.cars) {
      const result = car.updateLap(now, TOTAL_LAPS);
      if (result === 'lap' && car === p) {
        this.audio.lapChime();
        this.banner = car.lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${car.lap}/${TOTAL_LAPS}`;
        this.bannerColor = '#ffcf3f';
        this.bannerLife = 1.6;
      }
      if (result === 'finish' && car === p) {
        this.audio.finishFanfare();
        this.banner = 'FINISH!';
        this.bannerColor = '#2ee6a8';
        this.bannerLife = 2.5;
        this.resultsAt = now + 1400;
      }
    }
    this.updatePositions();
    if (this.bannerLife > 0) this.bannerLife -= dt;
    if (p.finished && this.resultsAt && now >= this.resultsAt) {
      this.buildStandings();
      this.mode = 'results';
      this.resultsAt = 0;
    }
  }

  frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    this.update(now, dt);
    this.renderer.tick(dt);
    const state = {
      mode: this.mode,
      cars: this.cars,
      player: this.player,
      raceClock: this.raceClockText(now),
      position: this.playerPosition,
      banner: this.bannerLife > 0 ? this.banner : '',
      bannerColor: this.bannerColor,
      bannerLife: this.bannerLife,
      countdownStep: this.countdownStep,
      selectedCar: this.selectedCar,
      standings: this.standings,
      playerPosition: this.playerPosition,
      raceStartMs: this.raceStartMs,
    };
    const buttons = this.renderer.draw(state, dt);
    this.input.setButtons(buttons);
    // Screen-reader status + a hook headless checks can read from the DOM.
    if (this.statusEl) {
      this.statusEl.textContent =
        this.mode === 'racing'
          ? `Racing lap ${this.player.lap} of ${TOTAL_LAPS}, position ${this.playerPosition} of ${this.cars.length}, speed ${this.player.speedKmh()} km/h`
          : this.mode === 'results'
            ? `Finished position ${this.playerPosition} of ${this.cars.length}`
            : this.mode;
    }
    requestAnimationFrame((t) => this.frame(t));
  }

  start() {
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    if (shot) {
      applyShotPreset(this, shot, Number(params.get('seed') || 1));
    }
    requestAnimationFrame((t) => this.frame(t));
  }
}

const game = new RaceGame();
window.__race = game;
game.start();
