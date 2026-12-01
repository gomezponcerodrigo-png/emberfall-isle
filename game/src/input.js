// Emberfall Isle — keyboard and mouse, one small object per frame.
// Keys are edge-triggered for actions (swing, interact, craft, cook, eat)
// and level-triggered for movement.
export function createInput() {
  return {
    keys: new Set(),
    mx: 0, my: 0,
    aimX: 0, aimY: 0,
    mouseDown: false,
    swing: false, interact: false, cook: false,
    craft: null, eat: null,
    pausePressed: false, restartPressed: false, startPressed: false,
    mutePressed: false,
  };
}

export function attachInput(input, canvas, toWorld) {
  const keyMap = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (keyMap[e.code]) input.keys.add(keyMap[e.code]);
    if (e.code === 'Space') { input.swing = true; e.preventDefault(); }
    if (e.code === 'KeyE') input.interact = true;
    if (e.code === 'KeyC') input.cook = true;
    if (e.code === 'Digit1') input.craft = 'campfire';
    if (e.code === 'Digit2') input.craft = 'torch';
    if (e.code === 'Digit3') input.craft = 'spikes';
    if (e.code === 'Digit4') input.eat = 'berries';
    if (e.code === 'Digit5') input.eat = 'cooked';
    if (e.code === 'KeyP' || e.code === 'Escape') input.pausePressed = true;
    if (e.code === 'KeyR') input.restartPressed = true;
    if (e.code === 'KeyM') input.mutePressed = true;
  });
  window.addEventListener('keyup', (e) => {
    if (keyMap[e.code]) input.keys.delete(keyMap[e.code]);
  });
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    const w = toWorld(e.clientX - r.left, e.clientY - r.top);
    input.aimX = w.x;
    input.aimY = w.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    const w = toWorld(e.clientX - r.left, e.clientY - r.top);
    input.aimX = w.x;
    input.aimY = w.y;
    input.mouseDown = true;
    input.swing = true;
    input.startPressed = true;
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function pollMove(input) {
  let mx = 0;
  let my = 0;
  if (input.keys.has('left')) mx -= 1;
  if (input.keys.has('right')) mx += 1;
  if (input.keys.has('up')) my -= 1;
  if (input.keys.has('down')) my += 1;
  return { mx, my };
}

export function clearEdges(input) {
  input.swing = false;
  input.interact = false;
  input.cook = false;
  input.craft = null;
  input.eat = null;
  input.pausePressed = false;
  input.restartPressed = false;
  input.startPressed = false;
  input.mutePressed = false;
}
