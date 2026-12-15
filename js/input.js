// Keyboard, gamepad and touch input, merged into one state object.
const PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();
    this.touch = { steer: 0, vert: 0, jump: false, grab: 0 };
    this.prevJump = false;
    this.prevPad = {};
    this.padPressed = new Set();
    addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (PREVENT.has(e.code)) e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());
  }

  any(...codes) { return codes.some((c) => this.down.has(c)); }
  hit(code) { return this.pressed.has(code) || this.padPressed.has(code); }

  read() {
    let steer = (this.any('KeyA', 'ArrowLeft') ? 1 : 0) - (this.any('KeyD', 'ArrowRight') ? 1 : 0);
    let vert = (this.any('KeyW', 'ArrowUp') ? 1 : 0) - (this.any('KeyS', 'ArrowDown') ? 1 : 0);
    let jump = this.any('Space');
    let grab = this.any('KeyJ', 'Digit1') ? 1 : this.any('KeyK', 'Digit2') ? 2 : this.any('KeyL', 'Digit3') ? 3 : 0;

    const t = this.touch;
    if (Math.abs(t.steer) > 0.2) steer = Math.max(-1, Math.min(1, t.steer * 1.25));
    if (Math.abs(t.vert) > 0.2) vert = t.vert;
    jump = jump || t.jump;
    grab = grab || t.grab;

    this.padPressed.clear();
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp) continue;
      const ax = gp.axes, b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
      if (Math.abs(ax[0]) > 0.22) steer = -ax[0];
      if (Math.abs(ax[1]) > 0.35) vert = -ax[1];
      if (b(12)) vert = 1; if (b(13)) vert = -1; if (b(14)) steer = 1; if (b(15)) steer = -1;
      if (b(7)) vert = Math.max(vert, 0.6);
      if (b(6)) vert = Math.min(vert, -0.6);
      jump = jump || b(0);
      grab = grab || (b(2) ? 1 : b(3) ? 2 : b(1) ? 3 : 0);
      for (const [i, code] of [[9, 'Escape'], [8, 'KeyR'], [5, 'KeyC'], [4, 'KeyF']]) {
        if (b(i) && !this.prevPad[i]) this.padPressed.add(code);
        this.prevPad[i] = b(i);
      }
      if (b(0) && !this.prevPad.a) this.padPressed.add('PadA');
      this.prevPad.a = b(0);
      break;
    }

    const jumpPressed = jump && !this.prevJump;
    this.prevJump = jump;
    return {
      steer: Math.max(-1, Math.min(1, steer)),
      flip: vert > 0.5 ? 1 : vert < -0.5 ? -1 : 0,
      tuck: vert > 0.3,
      brake: vert < -0.3,
      jump,
      jumpPressed,
      grab,
    };
  }

  endFrame() { this.pressed.clear(); }

  bindTouch() {
    const stick = document.getElementById('stick');
    if (!stick) return;
    const knob = stick.querySelector('i');
    let id = null, cx = 0, cy = 0;
    const move = (e) => {
      const R = 52;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const l = Math.hypot(dx, dy);
      if (l > R) { dx *= R / l; dy *= R / l; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.touch.steer = -dx / R;
      this.touch.vert = -dy / R;
    };
    stick.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      id = e.pointerId;
      stick.setPointerCapture(id);
      const r = stick.getBoundingClientRect();
      cx = r.left + r.width / 2; cy = r.top + r.height / 2;
      move(e);
    });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
    const end = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      this.touch.steer = 0; this.touch.vert = 0;
      knob.style.transform = '';
    };
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);
    document.querySelectorAll('[data-touch]').forEach((b) => {
      const k = b.dataset.touch;
      const on = (e) => { e.preventDefault(); b.classList.add('on'); if (k === 'pop') this.touch.jump = true; else this.touch.grab = +k; };
      const off = () => { b.classList.remove('on'); if (k === 'pop') this.touch.jump = false; else if (this.touch.grab === +k) this.touch.grab = 0; };
      b.addEventListener('pointerdown', on);
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
      b.addEventListener('pointerleave', off);
    });
  }
}
