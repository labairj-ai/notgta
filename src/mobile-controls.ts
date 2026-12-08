// DOM-overlay mobile controls.
// Buttons and joystick are positioned WITHIN the game canvas area,
// calculated from canvas.getBoundingClientRect() with rAF retry until valid.

export const joyState = { x: 0, y: 0 }; // -1..1
export let   fireDown = false;

let _carQueued = false;
export function consumeCarPress(): boolean {
  const v = _carQueued; _carQueued = false; return v;
}

const JOY_TRAVEL = 72;

let joyActive   = false;
let joyTouchId: number | null = null;
let joyOriginX  = 0;
let joyOriginY  = 0;

let _joyZone: HTMLElement | null = null;
let _fireBtn: HTMLElement | null = null;
let _carBtn:  HTMLElement | null = null;
let _joyHint: HTMLElement | null = null;
let _joyCtx:  CanvasRenderingContext2D | null = null;
let _canvas:  HTMLCanvasElement | null = null;

// ── Draw joystick ring + thumb ────────────────────────────────────────────
function drawJoy(active: boolean, ox: number, oy: number, tx: number, ty: number) {
  if (!_joyCtx) return;
  _joyCtx.clearRect(0, 0, _joyCtx.canvas.width, _joyCtx.canvas.height);
  if (!active) return;
  _joyCtx.beginPath();
  _joyCtx.arc(ox, oy, JOY_TRAVEL, 0, Math.PI * 2);
  _joyCtx.strokeStyle = 'rgba(255,255,255,0.45)';
  _joyCtx.lineWidth   = 3;
  _joyCtx.stroke();
  _joyCtx.fillStyle = 'rgba(255,255,255,0.1)';
  _joyCtx.fill();
  _joyCtx.beginPath();
  _joyCtx.arc(tx, ty, 32, 0, Math.PI * 2);
  _joyCtx.fillStyle   = 'rgba(255,255,255,0.7)';
  _joyCtx.fill();
  _joyCtx.strokeStyle = 'rgba(255,215,0,1)';
  _joyCtx.lineWidth   = 3;
  _joyCtx.stroke();
}

function calcJoy(dx: number, dy: number) {
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 5) { joyState.x = 0; joyState.y = 0; return; }
  const a    = Math.atan2(dy, dx);
  const norm = Math.min(dist, JOY_TRAVEL) / JOY_TRAVEL;
  joyState.x = Math.cos(a) * norm;
  joyState.y = Math.sin(a) * norm;
}

// ── Enable / disable ──────────────────────────────────────────────────────
export function enableMobileControls(): void {
  const ov = document.getElementById('mobile-controls-overlay');
  if (ov) ov.style.display = 'block';
  if (_joyZone) _joyZone.style.pointerEvents = 'auto';
  if (_fireBtn) _fireBtn.style.pointerEvents  = 'auto';
  if (_carBtn)  _carBtn.style.pointerEvents   = 'auto';
  relayout(); // recalculate positions now that canvas is fully laid out
}

export function disableMobileControls(): void {
  const ov = document.getElementById('mobile-controls-overlay');
  if (ov) ov.style.display = 'none';
  if (_joyZone) _joyZone.style.pointerEvents = 'none';
  if (_fireBtn) _fireBtn.style.pointerEvents  = 'none';
  if (_carBtn)  _carBtn.style.pointerEvents   = 'none';
  joyActive = false; joyTouchId = null;
  joyState.x = 0; joyState.y = 0;
  fireDown   = false; _carQueued = false;
  drawJoy(false, 0, 0, 0, 0);
}

// ── Layout: position everything inside the actual canvas rect ─────────────
function relayout() {
  if (!_canvas) return;
  const r = _canvas.getBoundingClientRect();
  if (r.width < 10) {
    // Canvas not laid out yet — retry next frame
    requestAnimationFrame(relayout);
    return;
  }

  const W   = r.width;
  const H   = r.height;
  const MIN = 28; // minimum button radius in px

  // Resize joystick draw canvas
  if (_joyCtx) {
    _joyCtx.canvas.width  = window.innerWidth;
    _joyCtx.canvas.height = window.innerHeight;
  }

  // Joystick zone — left 45% of canvas
  if (_joyZone) {
    _joyZone.style.left   = r.left + 'px';
    _joyZone.style.top    = r.top  + 'px';
    _joyZone.style.width  = (W * 0.45) + 'px';
    _joyZone.style.height = H + 'px';
  }

  // Joystick hint ring — 8% from left, 76% down
  if (_joyHint) {
    const hr = Math.max(MIN, W * 0.055);
    circlePos(_joyHint, r.left + W * 0.08, r.top + H * 0.76, hr);
    _joyHint.style.fontSize = Math.max(16, hr * 0.72) + 'px';
  }

  // FIRE button — 90% from left, 78% down
  if (_fireBtn) {
    const fr = Math.max(MIN, W * 0.055);
    circlePos(_fireBtn, r.left + W * 0.90, r.top + H * 0.78, fr);
    _fireBtn.style.fontSize = Math.max(11, fr * 0.42) + 'px';
  }

  // CAR button — 76% from left, 64% down
  if (_carBtn) {
    const cr = Math.max(MIN, W * 0.044);
    circlePos(_carBtn, r.left + W * 0.76, r.top + H * 0.64, cr);
    _carBtn.style.fontSize = Math.max(11, cr * 0.42) + 'px';
  }
}

// ── Init ──────────────────────────────────────────────────────────────────
export function initMobileControls(canvas: HTMLCanvasElement): void {
  _canvas = canvas;

  // Full-screen overlay — just a container, pointer-events:none so canvas
  // receives events everywhere except on our interactive child elements.
  const overlay = document.createElement('div');
  overlay.id             = 'mobile-controls-overlay';
  overlay.style.position = 'fixed';
  overlay.style.top      = '0';
  overlay.style.left     = '0';
  overlay.style.right    = '0';
  overlay.style.bottom   = '0';
  overlay.style.zIndex   = '9999';
  overlay.style.pointerEvents = 'none';
  overlay.style.overflow = 'hidden';
  overlay.style.display  = 'none';   // hidden until GameScene calls enableMobileControls()
  document.body.appendChild(overlay);

  // Joystick draw canvas
  const joyCanvas = document.createElement('canvas');
  joyCanvas.style.position = 'fixed';
  joyCanvas.style.top      = '0';
  joyCanvas.style.left     = '0';
  joyCanvas.style.width    = '100%';
  joyCanvas.style.height   = '100%';
  joyCanvas.style.pointerEvents = 'none';
  joyCanvas.width  = window.innerWidth;
  joyCanvas.height = window.innerHeight;
  overlay.appendChild(joyCanvas);
  _joyCtx = joyCanvas.getContext('2d');

  // Joystick zone (left half of canvas, starts non-interactive)
  const zone = document.createElement('div');
  zone.style.position     = 'fixed';
  zone.style.pointerEvents = 'none';
  overlay.appendChild(zone);
  _joyZone = zone;

  // Joystick hint ring
  const hint = document.createElement('div');
  hint.style.position     = 'fixed';
  hint.style.borderRadius = '50%';
  hint.style.border       = '3px solid rgba(255,255,255,0.3)';
  hint.style.background   = 'rgba(255,255,255,0.07)';
  hint.style.display      = 'flex';
  hint.style.alignItems   = 'center';
  hint.style.justifyContent = 'center';
  hint.style.pointerEvents = 'none';
  hint.textContent = '🕹';
  overlay.appendChild(hint);
  _joyHint = hint;

  // FIRE button
  const fire = makeBtn('FIRE', '#cc0000', '#ff4444');
  overlay.appendChild(fire);
  _fireBtn = fire;

  // CAR button
  const car = makeBtn('CAR', '#cc6600', '#ffaa00');
  overlay.appendChild(car);
  _carBtn = car;

  // ── Layout (retry until canvas has real dimensions) ─────────────────────
  relayout();
  setTimeout(relayout, 200);
  setTimeout(relayout, 800);

  window.addEventListener('resize', relayout);

  // ── Joystick zone events ─────────────────────────────────────────────────
  zone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    for (const t of Array.from(e.changedTouches)) {
      if (!joyActive) {
        joyActive  = true;
        joyTouchId = t.identifier;
        joyOriginX = t.clientX;
        joyOriginY = t.clientY;
        joyState.x = 0; joyState.y = 0;
        drawJoy(true, joyOriginX, joyOriginY, joyOriginX, joyOriginY);
      }
    }
  }, { passive: false });

  zone.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier !== joyTouchId) continue;
      const dx = t.clientX - joyOriginX;
      const dy = t.clientY - joyOriginY;
      calcJoy(dx, dy);
      const dist = Math.min(Math.sqrt(dx * dx + dy * dy), JOY_TRAVEL);
      const a    = Math.atan2(dy, dx);
      drawJoy(true, joyOriginX, joyOriginY,
              joyOriginX + Math.cos(a) * dist,
              joyOriginY + Math.sin(a) * dist);
    }
  }, { passive: false });

  const joyRelease = (e: TouchEvent) => {
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === joyTouchId) {
        joyActive = false; joyTouchId = null;
        joyState.x = 0; joyState.y = 0;
        drawJoy(false, 0, 0, 0, 0);
      }
    }
  };
  zone.addEventListener('touchend',    joyRelease, { passive: false });
  zone.addEventListener('touchcancel', joyRelease, { passive: false });

  // Desktop mouse joystick (testing)
  let mouseActive = false;
  zone.addEventListener('mousedown', (e) => {
    mouseActive = true;
    joyOriginX = e.clientX; joyOriginY = e.clientY;
    drawJoy(true, joyOriginX, joyOriginY, joyOriginX, joyOriginY);
  });
  window.addEventListener('mousemove', (e) => {
    if (!mouseActive) return;
    const dx = e.clientX - joyOriginX, dy = e.clientY - joyOriginY;
    calcJoy(dx, dy);
    const dist = Math.min(Math.sqrt(dx * dx + dy * dy), JOY_TRAVEL);
    const a    = Math.atan2(dy, dx);
    drawJoy(true, joyOriginX, joyOriginY,
            joyOriginX + Math.cos(a) * dist, joyOriginY + Math.sin(a) * dist);
  });
  window.addEventListener('mouseup', () => {
    if (!mouseActive) return;
    mouseActive = false;
    joyState.x = 0; joyState.y = 0;
    drawJoy(false, 0, 0, 0, 0);
  });

  // ── FIRE button events ────────────────────────────────────────────────────
  fire.addEventListener('touchstart', (e) => {
    e.preventDefault(); fireDown = true; setPressed(fire, true);
  }, { passive: false });
  fire.addEventListener('touchend',    () => { fireDown = false; setPressed(fire, false); });
  fire.addEventListener('touchcancel', () => { fireDown = false; setPressed(fire, false); });
  fire.addEventListener('mousedown', () => { fireDown = true;  });
  fire.addEventListener('mouseup',   () => { fireDown = false; });

  // ── CAR button events ─────────────────────────────────────────────────────
  car.addEventListener('touchstart', (e) => {
    e.preventDefault(); _carQueued = true; setPressed(car, true);
  }, { passive: false });
  car.addEventListener('touchend',    () => { setPressed(car, false); });
  car.addEventListener('touchcancel', () => { setPressed(car, false); });
  car.addEventListener('mousedown', () => { _carQueued = true; });
}

// ── Helpers ───────────────────────────────────────────────────────────────

function makeBtn(label: string, bg: string, border: string): HTMLElement {
  const el = document.createElement('div');
  el.textContent = label;
  el.style.position       = 'fixed';
  el.style.borderRadius   = '50%';
  el.style.background     = bg;
  el.style.border         = `4px solid ${border}`;
  el.style.color          = '#fff';
  el.style.fontFamily     = 'monospace';
  el.style.fontWeight     = 'bold';
  el.style.display        = 'flex';
  el.style.alignItems     = 'center';
  el.style.justifyContent = 'center';
  el.style.pointerEvents  = 'none';   // enabled by enableMobileControls()
  el.style.userSelect     = 'none';
  (el.style as any).webkitUserSelect = 'none';
  el.style.touchAction    = 'none';
  el.style.opacity        = '0.9';
  el.style.textShadow     = '0 1px 4px rgba(0,0,0,0.9)';
  el.style.boxShadow      = '0 3px 12px rgba(0,0,0,0.6)';
  el.style.transition     = 'transform 0.05s, opacity 0.05s';
  return el;
}

function circlePos(el: HTMLElement, cx: number, cy: number, r: number) {
  el.style.left   = (cx - r) + 'px';
  el.style.top    = (cy - r) + 'px';
  el.style.width  = (r * 2)  + 'px';
  el.style.height = (r * 2)  + 'px';
}

function setPressed(el: HTMLElement, on: boolean) {
  el.style.opacity   = on ? '1'           : '0.9';
  el.style.transform = on ? 'scale(1.12)' : 'scale(1)';
}
