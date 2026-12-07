// DOM-overlay mobile controls — always on top of Phaser canvas,
// activated/deactivated by GameScene so the menu remains tappable.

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
  joyCtx.beginPath();
  joyCtx.arc(ox, oy, JOY_TRAVEL, 0, Math.PI * 2);
  joyCtx.strokeStyle = 'rgba(255,255,255,0.4)';
  joyCtx.lineWidth   = 3;
  joyCtx.stroke();
  joyCtx.fillStyle = 'rgba(255,255,255,0.08)';
  joyCtx.fill();
  joyCtx.beginPath();
  joyCtx.arc(tx, ty, 32, 0, Math.PI * 2);
  joyCtx.fillStyle   = 'rgba(255,255,255,0.65)';
  joyCtx.fill();
  joyCtx.strokeStyle = 'rgba(255,215,0,0.9)';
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
  // Reset state
  joyActive = false;
  joyTouchId = null;
  joyState.x = 0; joyState.y = 0;
  fireDown   = false;
  _carQueued = false;
  drawJoy(false, 0, 0, 0, 0);
}

export function initMobileControls(canvas: HTMLCanvasElement): void {
  // ── Overlay ──────────────────────────────────────────────────────────────
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:999;pointer-events:none;overflow:hidden;';
  document.body.appendChild(overlay);

  // Joystick draw canvas (full-screen transparent)
  const joyCanvas = document.createElement('canvas');
  joyCanvas.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
  overlay.appendChild(joyCanvas);
  joyCtx = joyCanvas.getContext('2d')!;

  // Joystick hit zone (left half of game canvas, starts disabled)
  const zone = document.createElement('div');
  zone.style.cssText = 'position:absolute;pointer-events:none;';
  overlay.appendChild(zone);
  joyZoneEl = zone;

  // Joystick hint ring (always visible, non-interactive)
  const hint = document.createElement('div');
  hint.style.cssText = [
    'position:absolute', 'border-radius:50%',
    'border:2px solid rgba(255,255,255,0.22)',
    'background:rgba(255,255,255,0.05)',
    'pointer-events:none',
    'display:flex', 'align-items:center', 'justify-content:center',
  ].join(';');
  hint.textContent = '🕹';
  overlay.appendChild(hint);

  // FIRE button (starts disabled)
  const fire = makeBtn('FIRE', '#bb0000', '#ff4444');
  overlay.appendChild(fire);
  fireBtnEl = fire;

  // CAR button (starts disabled)
  const car = makeBtn('CAR', '#bb5500', '#ffaa00');
  overlay.appendChild(car);
  carBtnEl = car;

  // ── Layout (recalculate on resize) ───────────────────────────────────────
  const relayout = () => {
    const r  = canvas.getBoundingClientRect();
    const sx = r.width  / 800;
    const sy = r.height / 600;

    joyCanvas.width  = window.innerWidth;
    joyCanvas.height = window.innerHeight;

    // Joystick zone: left half of canvas
    zone.style.left   = `${r.left}px`;
    zone.style.top    = `${r.top}px`;
    zone.style.width  = `${r.width / 2}px`;
    zone.style.height = `${r.height}px`;

    // Hint ring at game coord (100, 500), radius 60
    const hr = 60 * sx;
    posEl(hint, r.left + 100 * sx, r.top + 500 * sy, hr);
    hint.style.fontSize = `${Math.max(12, hr * 0.9)}px`;

    // FIRE: game coord (555, 545), radius 44
    const fr = 44 * sx;
    posEl(fire, r.left + 555 * sx, r.top + 545 * sy, fr);
    fire.style.fontSize = `${Math.max(9, fr * 0.42)}px`;

    // CAR: game coord (460, 490), radius 34
    const cr = 34 * sx;
    posEl(car, r.left + 460 * sx, r.top + 490 * sy, cr);
    car.style.fontSize = `${Math.max(9, cr * 0.42)}px`;
  };

  window.addEventListener('resize', relayout);
  relayout();
  setTimeout(relayout, 250); // catch Phaser's post-init canvas resize

  // ── Joystick touch ───────────────────────────────────────────────────────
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

  // Desktop mouse joystick (for local testing)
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

  // ── FIRE button ──────────────────────────────────────────────────────────
  fire.addEventListener('touchstart', (e) => {
    e.preventDefault();
    fireDown = true;
    setPressed(fire, true);
  }, { passive: false });
  fire.addEventListener('touchend',    () => { fireDown = false; setPressed(fire, false); });
  fire.addEventListener('touchcancel', () => { fireDown = false; setPressed(fire, false); });
  fire.addEventListener('mousedown', () => { fireDown = true;  });
  fire.addEventListener('mouseup',   () => { fireDown = false; });

  // ── CAR button ───────────────────────────────────────────────────────────
  car.addEventListener('touchstart', (e) => {
    e.preventDefault();
    _carQueued = true;
    setPressed(car, true);
  }, { passive: false });
  car.addEventListener('touchend',    () => { setPressed(car, false); });
  car.addEventListener('touchcancel', () => { setPressed(car, false); });
  car.addEventListener('mousedown', () => { _carQueued = true; });
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeBtn(label: string, bg: string, border: string): HTMLElement {
  const el = document.createElement('div');
  el.textContent = label;
  el.style.cssText = [
    'position:absolute', 'border-radius:50%',
    `background:${bg}`, `border:3px solid ${border}`,
    'color:#fff', 'font-family:monospace', 'font-weight:bold',
    'display:flex', 'align-items:center', 'justify-content:center',
    'pointer-events:none',           // starts disabled
    'user-select:none', '-webkit-user-select:none', 'touch-action:none',
    'opacity:0.88',
    'text-shadow:0 1px 4px rgba(0,0,0,0.9)',
    'box-shadow:0 2px 10px rgba(0,0,0,0.6)',
    'transition:transform 0.05s, opacity 0.05s',
  ].join(';');
  return el;
}

function posEl(el: HTMLElement, cx: number, cy: number, r: number) {
  el.style.left   = `${cx - r}px`;
  el.style.top    = `${cy - r}px`;
  el.style.width  = `${r * 2}px`;
  el.style.height = `${r * 2}px`;
}

function setPressed(el: HTMLElement, on: boolean) {
  el.style.opacity   = on ? '1'        : '0.88';
  el.style.transform = on ? 'scale(1.1)' : 'scale(1)';
}
