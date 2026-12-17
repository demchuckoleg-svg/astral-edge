// Unified Mobile-First Touch + Desktop Keyboard/Mouse Controller
const AE = (window.AE = window.AE || {});

AE.Controls = class Controls {
  constructor(canvas, hudRoot, game) {
    this.canvas = canvas;
    this.hudRoot = hudRoot;
    this.game = game;

    this.keys = new Set();
    this.moveX = 0;
    this.moveY = 0;
    this.moveMag = 0;
    this.aimAngle = null;
    this.aimActive = false;
    this.touchMode = false;
    this.attackHeld = false;

    // Virtual joystick state (floating anchor on left half of screen)
    this.joy = {
      active: false,
      pointerId: null,
      originX: 0,
      originY: 0,
      knobX: 0,
      knobY: 0,
      maxR: 54,
    };

    this.joyBaseEl = document.getElementById('joy-base');
    this.joyKnobEl = document.getElementById('joy-knob');
    this.joyZoneEl = document.getElementById('joy-zone');

    this._bindKeyboard();
    this._bindMouse();
    this._bindTouch();
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      AE.Audio.unlock();
      this.touchMode = false;
      this.keys.add(code);

      if (e.repeat) return;
      if (code === 'Space' || code === 'KeyJ') {
        this.attackHeld = true;
        this.game.onAction('attack');
      } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') {
        this.game.onAction('dash');
      } else if (code === 'KeyQ' || code === 'Digit1') {
        this.game.onAction('skill1');
      } else if (code === 'KeyE' || code === 'Digit2') {
        this.game.onAction('skill2');
      } else if (code === 'KeyR' || code === 'Digit3') {
        this.game.onAction('skill3');
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Space' || e.code === 'KeyJ') this.attackHeld = false;
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.attackHeld = false;
    });
  }

  _bindMouse() {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      AE.Audio.unlock();
      this.touchMode = false;
      this._updateMouseAim(e);
      if (e.button === 0) {
        this.attackHeld = true;
        this.game.onAction('attack');
      } else if (e.button === 2) {
        this.game.onAction('dash');
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      if (e.buttons & 1) this._updateMouseAim(e);
    });

    window.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'touch') return;
      if (e.button === 0) this.attackHeld = false;
      this.aimActive = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _updateMouseAim(e) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const p = AE.project(
      this.game.player.x,
      this.game.player.y,
      this.game.player.z + 20,
      this.game.cam,
      this.game.vw,
      this.game.vh
    );
    const dx = sx - p.x;
    const dy = (sy - p.y) / AE.ISO_Y;
    if (Math.hypot(dx, dy) > 8) {
      this.aimAngle = Math.atan2(dy, dx);
      this.aimActive = true;
    }
  }

  _bindTouch() {
    // Floating left-side virtual joystick using Pointer Events (clean multi-touch with action buttons!)
    if (this.joyZoneEl) {
      this.joyZoneEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        AE.Audio.unlock();
        this.touchMode = true;
        if (this.joy.active) return;
        this.joy.active = true;
        this.joy.pointerId = e.pointerId;
        this.joy.originX = e.clientX;
        this.joy.originY = e.clientY;
        this.joy.knobX = 0;
        this.joy.knobY = 0;
        this.joyZoneEl.setPointerCapture(e.pointerId);
        this._positionJoystickVisual(true);
      });

      this.joyZoneEl.addEventListener('pointermove', (e) => {
        if (!this.joy.active || e.pointerId !== this.joy.pointerId) return;
        e.preventDefault();
        const dx = e.clientX - this.joy.originX;
        const dy = e.clientY - this.joy.originY;
        const dist = Math.hypot(dx, dy);
        const clamped = Math.min(dist, this.joy.maxR);
        const ang = Math.atan2(dy, dx);
        this.joy.knobX = Math.cos(ang) * clamped;
        this.joy.knobY = Math.sin(ang) * clamped;
        this._positionJoystickVisual(true);
      });

      const endJoy = (e) => {
        if (!this.joy.active || e.pointerId !== this.joy.pointerId) return;
        this.joy.active = false;
        this.joy.pointerId = null;
        this.joy.knobX = 0;
        this.joy.knobY = 0;
        this._positionJoystickVisual(false);
      };
      this.joyZoneEl.addEventListener('pointerup', endJoy);
      this.joyZoneEl.addEventListener('pointercancel', endJoy);
    }

    // Bind ergonomic right-thumb action buttons (works for both touch & mouse clicks!)
    const bindBtn = (id, action, holdable = false) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        AE.Audio.unlock();
        if (e.pointerType === 'touch') this.touchMode = true;
        el.classList.add('pressed');
        if (holdable) this.attackHeld = true;
        this.game.onAction(action);
      });
      const up = () => {
        el.classList.remove('pressed');
        if (holdable) this.attackHeld = false;
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', up);
    };

    bindBtn('btn-atk', 'attack', true);
    bindBtn('btn-dash', 'dash', false);
    bindBtn('btn-s1', 'skill1', false);
    bindBtn('btn-s2', 'skill2', false);
    bindBtn('btn-s3', 'skill3', false);
  }

  _positionJoystickVisual(active) {
    if (!this.joyBaseEl || !this.joyKnobEl) return;
    if (active) {
      this.joyBaseEl.classList.add('active');
      this.joyBaseEl.style.left = `${this.joy.originX}px`;
      this.joyBaseEl.style.top = `${this.joy.originY}px`;
      this.joyKnobEl.style.transform = `translate(${this.joy.knobX}px, ${this.joy.knobY}px)`;
    } else {
      this.joyBaseEl.classList.remove('active');
      this.joyBaseEl.style.left = '';
      this.joyBaseEl.style.top = '';
      this.joyKnobEl.style.transform = 'translate(0px, 0px)';
    }
  }

  update() {
    // Compute movement vector from either virtual joystick or keyboard
    let mx = 0;
    let my = 0;

    if (this.joy.active) {
      mx = this.joy.knobX / this.joy.maxR;
      my = this.joy.knobY / this.joy.maxR;
    } else {
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
    }

    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    this.moveX = mx;
    this.moveY = my;
    this.moveMag = Math.min(1, len);

    // Continuous combo chaining when holding Attack!
    if (this.attackHeld && this.game.running) {
      this.game.onAction('attack');
    }
  }
};
