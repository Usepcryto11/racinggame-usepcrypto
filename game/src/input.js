// RaceInput — keyboard and mouse, the two ways this game is played.
// Tracks held keys and click targets; the game loop reads a plain
// { throttle, steer, drift } snapshot each frame. Clickable buttons are
// registered by the screens that draw them, so mouse and keyboard agree
// on what "start" and "restart" mean.

import { KEYS } from './config.js';

export class RaceInput {
  constructor(canvas) {
    this.keys = new Set();
    this.buttons = []; // { x, y, w, h, action } in CSS pixels, rebuilt each frame
    this.pressedActions = [];
    this.canvas = canvas;
    window.addEventListener('keydown', (e) => {
      if (KEYS.drift.includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (KEYS.restart.includes(e.code)) this.pressedActions.push('restart');
      if (KEYS.pause.includes(e.code)) this.pressedActions.push('pause');
      if (KEYS.mute.includes(e.code)) this.pressedActions.push('mute');
      if (e.code === 'Enter') this.pressedActions.push('confirm');
      if (e.code === 'Digit1') this.pressedActions.push('car1');
      if (e.code === 'Digit2') this.pressedActions.push('car2');
      if (e.code === 'Digit3') this.pressedActions.push('car3');
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (canvas.width / rect.width);
      const y = (e.clientY - rect.top) * (canvas.height / rect.height);
      for (const b of this.buttons) {
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
          this.pressedActions.push(b.action);
          return;
        }
      }
      this.pressedActions.push('canvasTap');
    });
  }

  held(codes) {
    return codes.some((c) => this.keys.has(c));
  }

  driving() {
    let throttle = 0;
    if (this.held(KEYS.up)) throttle += 1;
    if (this.held(KEYS.down)) throttle -= 1;
    let steer = 0;
    if (this.held(KEYS.left)) steer -= 1;
    if (this.held(KEYS.right)) steer += 1;
    return { throttle, steer, drift: this.held(KEYS.drift) };
  }

  // Actions pressed since the last frame; drains the queue.
  takeActions() {
    const out = this.pressedActions;
    this.pressedActions = [];
    return out;
  }

  // The renderer rebuilds the clickable regions every frame it draws a menu.
  setButtons(buttons) {
    this.buttons = buttons;
  }
}
