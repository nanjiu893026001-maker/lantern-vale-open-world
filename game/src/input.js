// Lantern Vale — keyboard and mouse input: WASD movement relative to the
// camera, drag to orbit, wheel to zoom, single-press actions queued for main.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.dragging = false;
    this.lastX = 0;
    this.lastY = 0;
    this.orbitX = 0;
    this.orbitY = 0;
    this.zoomDelta = 0;
    this.clicked = false;

    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(key);
      this.keys.add(key);
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointerdown', (event) => {
      this.dragging = true;
      this.clicked = true;
      this.lastX = event.clientX;
      this.lastY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!this.dragging) return;
      this.orbitX += event.clientX - this.lastX;
      this.orbitY += event.clientY - this.lastY;
      this.lastX = event.clientX;
      this.lastY = event.clientY;
    });
    const endDrag = () => { this.dragging = false; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.zoomDelta += Math.sign(event.deltaY);
    }, { passive: false });
  }

  down(...keys) { return keys.some((k) => this.keys.has(k)); }
  justPressed(key) { return this.pressed.has(key); }

  // Movement axes in camera space: forward/back and strafe, each -1..1.
  moveAxes() {
    let forward = 0, strafe = 0;
    if (this.down('w', 'arrowup')) forward += 1;
    if (this.down('s', 'arrowdown')) forward -= 1;
    if (this.down('a', 'arrowleft')) strafe -= 1;
    if (this.down('d', 'arrowright')) strafe += 1;
    return { forward, strafe };
  }

  endFrame() {
    this.pressed.clear();
    this.orbitX = 0;
    this.orbitY = 0;
    this.zoomDelta = 0;
    this.clicked = false;
  }
}
