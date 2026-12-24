// Keyboard and mouse: WASD / arrows move, Shift sprints, Space jumps, E interacts, M opens the map,
// N hurries the hour, drag or pointer-lock turns the camera, the wheel zooms.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { dx: 0, dy: 0, wheel: 0, dragging: false };
  const CODE = {
    KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r',
    ShiftLeft: 'sprint', ShiftRight: 'sprint', Space: 'jump', KeyE: 'interact', KeyM: 'map', Tab: 'map', KeyN: 'hour',
  };
  window.addEventListener('keydown', (e) => {
    const k = CODE[e.code];
    if (!k) return;
    e.preventDefault();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => {
    const k = CODE[e.code];
    if (k) keys.delete(k);
  });
  canvas.addEventListener('mousedown', (e) => {
    mouse.dragging = true;
    if (e.button === 0 && canvas.requestPointerLock && !document.pointerLockElement) {
      try { canvas.requestPointerLock(); } catch { /* pointer lock is optional */ }
    }
  });
  window.addEventListener('mouseup', () => { mouse.dragging = false; });
  window.addEventListener('mousemove', (e) => {
    if (mouse.dragging || document.pointerLockElement === canvas) {
      mouse.dx += e.movementX;
      mouse.dy += e.movementY;
    }
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    mouse.wheel += e.deltaY;
  }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    /** Read this frame's movement and one-shot actions, and consume mouse deltas. */
    read() {
      const out = {
        forward: (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0),
        strafe: (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0),
        sprint: keys.has('sprint'),
        jump: pressed.has('jump'),
        interact: pressed.has('interact'),
        map: pressed.has('map'),
        hour: pressed.has('hour'),
        dx: mouse.dx,
        dy: mouse.dy,
        wheel: mouse.wheel,
      };
      pressed.clear();
      mouse.dx = 0; mouse.dy = 0; mouse.wheel = 0;
      return out;
    },
  };
}
