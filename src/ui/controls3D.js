// Unified Mobile-First Floating Thumbstick + Ergonomic Right-Thumb SVG Arc + Desktop WASD/Mouse
import * as THREE from 'three';
import { audio } from '../core/audio.js';

export class Controls3D {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game;

    this.keys = new Set();
    this.moveX = 0;
    this.moveZ = 0;
    this.moveMag = 0;
    this.aimYaw = null;
    this.aimActive = false;
    this.touchMode = window.matchMedia('(pointer: coarse)').matches;
    this.attackHeld = false;

    this._raycaster = new THREE.Raycaster();
    this._groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._hitPt = new THREE.Vector3();
    this._ndc = new THREE.Vector2();

    this.joy = { active: false, pointerId: null, originX: 0, originY: 0, knobX: 0, knobY: 0, maxR: 52 };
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
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault();
      audio.unlock();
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
      } else if (code === 'Escape') {
        this.game.togglePause();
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
      audio.unlock();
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
    this._ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this._ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera(this._ndc, this.game.camera);
    if (this._raycaster.ray.intersectPlane(this._groundPlane, this._hitPt)) {
      const dx = this._hitPt.x - this.game.player.x;
      const dz = this._hitPt.z - this.game.player.z;
      if (Math.hypot(dx, dz) > 0.3) {
        this.aimYaw = Math.atan2(dx, dz);
        this.aimActive = true;
      }
    }
  }

  _bindTouch() {
    if (this.joyZoneEl) {
      this.joyZoneEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        audio.unlock();
        this.touchMode = true;
        if (this.joy.active) return;
        this.joy.active = true;
        this.joy.pointerId = e.pointerId;
        this.joy.originX = e.clientX;
        this.joy.originY = e.clientY;
        this.joy.knobX = 0;
        this.joy.knobY = 0;
        this.joyZoneEl.setPointerCapture(e.pointerId);
        this._syncJoyVisual(true);
      });

      this.joyZoneEl.addEventListener('pointermove', (e) => {
        if (!this.joy.active || e.pointerId !== this.joy.pointerId) return;
        e.preventDefault();
        const dx = e.clientX - this.joy.originX;
        const dy = e.clientY - this.joy.originY;
        const d = Math.hypot(dx, dy);
        const cl = Math.min(d, this.joy.maxR);
        const a = Math.atan2(dy, dx);
        this.joy.knobX = Math.cos(a) * cl;
        this.joy.knobY = Math.sin(a) * cl;
        this._syncJoyVisual(true);
      });

      const end = (e) => {
        if (!this.joy.active || e.pointerId !== this.joy.pointerId) return;
        this.joy.active = false;
        this.joy.pointerId = null;
        this.joy.knobX = 0;
        this.joy.knobY = 0;
        this._syncJoyVisual(false);
      };
      this.joyZoneEl.addEventListener('pointerup', end);
      this.joyZoneEl.addEventListener('pointercancel', end);
    }

    const bind = (id, action, holdable = false) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        audio.unlock();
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

    bind('btn-atk', 'attack', true);
    bind('btn-dash', 'dash', false);
    bind('btn-s1', 'skill1', false);
    bind('btn-s2', 'skill2', false);
    bind('btn-s3', 'skill3', false);
  }

  _syncJoyVisual(active) {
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
    let mx = 0;
    let mz = 0;
    if (this.joy.active) {
      mx = this.joy.knobX / this.joy.maxR;
      mz = this.joy.knobY / this.joy.maxR;
    } else {
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) mz -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) mz += 1;
    }

    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }
    this.moveX = mx;
    this.moveZ = mz;
    this.moveMag = Math.min(1, len);

    if (this.attackHeld && this.game.running) {
      this.game.onAction('attack');
    }
  }
}
