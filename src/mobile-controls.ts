// DOM-overlay mobile controls.
// Uses fixed viewport-relative positioning — no canvas size math needed.
// Activated by GameScene on start, deactivated on shutdown.

export const joyState = { x: 0, y: 0 }; // -1..1
export let   fireDown = false;

let _carQueued = false;
export function consumeCarPress(): boolean {
  const v = _carQueued; _carQueued = false; return v;
}

const JOY_TRAVEL = 72; // max thumb displacement in CSS px

let joyActive   = false;
let joyTouchId: number | null = null;
let joyOriginX  = 0;
let joyOriginY  = 0;

let joyZoneEl: HTMLElement | null   = null;
let fireBtnEl: HTMLElement | null   = null;
let carBtnEl:  HTMLElement | null   = null;
let joyCtx:    CanvasRenderingContext2D | null = null;

function drawJoy(active: boolean, ox: number, oy: number, tx: number, ty: number) {
  if (!joyCtx) return;
  joyCtx.clearRect(0, 0, joyCtx.canvas.width, joyCtx.canvas.height);
  if (!active) return;
  // base ring
  joyCtx.beginPath();
  joyCtx.arc(ox, oy, JOY_TRAVEL, 0, Math.PI * 2);
  joyCtx.strokeStyle = 'rgba(255,255,255,0.45)';
  joyCtx.lineWidth   = 3;
  joyCtx.stroke();
  joyCtx.fillStyle = 'rgba(255,255,255,0.1)';
  joyCtx.fill();
  // thumb
  joyCtx.beginPath();
  joyCtx.arc(tx, ty, 32, 0, Math.PI * 2);
  joyCtx.fillStyle   = 'rgba(255,255,255,0.7)';
  joyCtx.fill();
  joyCtx.strokeStyle = 'rgba(255,215,0,1)';
  joyCtx.lineWidth   = 3;
  joyCtx.stroke();
}

function calcJoy(dx: number, dy: number) {
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 5) { joyState.x = 0; joyState.y = 0; return; }
  const a    = Math.atan2(dy, dx);
  const norm = Math.min(dist, JOY_TRAVEL) / JOY_TRAVEL;
  joyState.x = Math.cos(a) * norm;
  joyState.y = Math.sin(a) * norm;
}

export function enableMobileControls(): void {
  if (joyZoneEl) joyZoneEl.style.pointerEvents = 'auto';
  if (fireBtnEl) fireBtnEl.style.pointerEvents  = 'auto';
  if (carBtnEl)  carBtnEl.style.pointerEvents   = 'auto';
}

export function disableMobileControls(): void {
  if (joyZoneEl) joyZoneEl.style.pointerEvents = 'none';
  if (fireBtnEl) fireBtnEl.style.pointerEvents  = 'none';
  if (carBtnEl)  carBtnEl.style.pointerEvents   = 'none';
  joyActive = false; joyTouchId = null;
  joyState.x = 0; joyState.y = 0;
  fireDown   = false; _carQueued = false;
  drawJoy(false, 0, 0, 0, 0);
}

export function initMobileControls(): void {
  // ── Full-screen overlay ───────────────────────────────────────────────────
  const overlay = document.createElement('div');
  overlay.style.cssText = [
    'position:fixed', 'top:0', 'right:0', 'bottom:0', 'left:0',
    'z-index:9999', 'pointer-events:none', 'overflow:hidden',
  ].join(';');
  document.body.appendChild(overlay);

  // ── Joystick draw canvas ──────────────────────────────────────────────────
  const joyCanvas = document.createElement('canvas');
  joyCanvas.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;';
  overlay.appendChild(joyCanvas);
  joyCtx = joyCanvas.getContext('2d')!;

  const resizeJoyCanvas = () => {
    joyCanvas.width  = window.innerWidth;
    joyCanvas.height = window.innerHeight;
  };
  resizeJoyCanvas();
  window.addEventListener('resize', resizeJoyCanvas);

  // ── Joystick zone (bottom-left, starts disabled) ──────────────────────────
  const zone = document.createElement('div');
  zone.style.cssText = [
    'position:absolute', 'bottom:0', 'left:0',
    'width:45%', 'height:55%',
    'pointer-events:none',          // enabled by enableMobileControls()
  ].join(';');
  overlay.appendChild(zone);
  joyZoneEl = zone;

  // ── Joystick hint ring ────────────────────────────────────────────────────
  const hint = document.createElement('div');
  hint.style.cssText = [
    'position:absolute', 'bottom:30px', 'left:30px',
    'width:80px', 'height:80px', 'border-radius:50%',
    'border:3px solid rgba(255,255,255,0.3)',
    'background:rgba(255,255,255,0.07)',
    'display:flex', 'align-items:center', 'justify-content:center',
    'pointer-events:none', 'font-size:36px',
  ].join(';');
  hint.textContent = '🕹';
  overlay.appendChild(hint);

  // ── FIRE button ───────────────────────────────────────────────────────────
  const fire = makeBtn('FIRE', '#cc0000', '#ff4444');
  fire.style.cssText += ';position:absolute;bottom:30px;right:30px;width:84px;height:84px;';
  overlay.appendChild(fire);
  fireBtnEl = fire;

  // ── CAR button ────────────────────────────────────────────────────────────
  const car = makeBtn('CAR', '#cc6600', '#ffaa00');
  car.style.cssText += ';position:absolute;bottom:90px;right:130px;width:68px;height:68px;';
  overlay.appendChild(car);
  carBtnEl = car;

  // ── Joystick touch ────────────────────────────────────────────────────────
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

  // Desktop mouse joystick
  let mouseJoyActive = false;
  zone.addEventListener('mousedown', (e) => {
    mouseJoyActive = true;
    joyOriginX = e.clientX; joyOriginY = e.clientY;
    drawJoy(true, joyOriginX, joyOriginY, joyOriginX, joyOriginY);
  });
  window.addEventListener('mousemove', (e) => {
    if (!mouseJoyActive) return;
    const dx = e.clientX - joyOriginX, dy = e.clientY - joyOriginY;
    calcJoy(dx, dy);
    const dist = Math.min(Math.sqrt(dx * dx + dy * dy), JOY_TRAVEL);
    const a    = Math.atan2(dy, dx);
    drawJoy(true, joyOriginX, joyOriginY,
            joyOriginX + Math.cos(a) * dist, joyOriginY + Math.sin(a) * dist);
  });
  window.addEventListener('mouseup', () => {
    if (!mouseJoyActive) return;
    mouseJoyActive = false;
    joyState.x = 0; joyState.y = 0;
    drawJoy(false, 0, 0, 0, 0);
  });

  // ── FIRE touch ────────────────────────────────────────────────────────────
  fire.addEventListener('touchstart', (e) => {
    e.preventDefault(); fireDown = true; setPressed(fire, true);
  }, { passive: false });
  fire.addEventListener('touchend',    () => { fireDown = false; setPressed(fire, false); });
  fire.addEventListener('touchcancel', () => { fireDown = false; setPressed(fire, false); });
  fire.addEventListener('mousedown', () => { fireDown = true;  });
  fire.addEventListener('mouseup',   () => { fireDown = false; });

  // ── CAR touch ─────────────────────────────────────────────────────────────
  car.addEventListener('touchstart', (e) => {
    e.preventDefault(); _carQueued = true; setPressed(car, true);
  }, { passive: false });
  car.addEventListener('touchend',    () => { setPressed(car, false); });
  car.addEventListener('touchcancel', () => { setPressed(car, false); });
  car.addEventListener('mousedown', () => { _carQueued = true; });
}

function makeBtn(label: string, bg: string, border: string): HTMLElement {
  const el = document.createElement('div');
  el.textContent = label;
  // base styles — position/size overridden by caller
  el.style.cssText = [
    'border-radius:50%',
    `background:${bg}`,
    `border:4px solid ${border}`,
    'color:#fff',
    'font-family:monospace',
    'font-weight:bold',
    'font-size:17px',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'pointer-events:none',          // starts disabled
    'user-select:none',
    '-webkit-user-select:none',
    'touch-action:none',
    'opacity:0.9',
    'text-shadow:0 1px 4px rgba(0,0,0,0.9)',
    'box-shadow:0 3px 12px rgba(0,0,0,0.6)',
    'transition:transform 0.05s, opacity 0.05s',
  ].join(';');
  return el;
}

function setPressed(el: HTMLElement, on: boolean) {
  el.style.opacity   = on ? '1'          : '0.9';
  el.style.transform = on ? 'scale(1.12)' : 'scale(1)';
}
