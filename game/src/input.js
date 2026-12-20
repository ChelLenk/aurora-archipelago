// Keyboard and mouse input: arrows/WASD fly, Q/E rudder, Shift boost,
// F flaps, G floats, B brake, C camera, V difficulty, H help, P pause,
// M mute, R restart, 1–5 sorties. Mouse drag steers, wheel trims throttle.

export function makeInput(canvas, hooks) {
  const keys = new Set();
  const input = {
    throttleUp: false, throttleDown: false, pitchUp: false, pitchDown: false,
    bankLeft: false, bankRight: false, rudderLeft: false, rudderRight: false,
    boost: false, brake: false, mouseBank: 0, mousePitch: 0,
  };
  let dragging = false, lastX = 0, lastY = 0;

  const sync = () => {
    input.throttleUp = keys.has('KeyW');
    input.throttleDown = keys.has('KeyS');
    input.pitchUp = keys.has('ArrowUp') || input.mousePitch > 0.35;
    input.pitchDown = keys.has('ArrowDown') || input.mousePitch < -0.35;
    input.bankLeft = keys.has('ArrowLeft') || keys.has('KeyA');
    input.bankRight = keys.has('ArrowRight') || keys.has('KeyD');
    input.rudderLeft = keys.has('KeyQ');
    input.rudderRight = keys.has('KeyE');
    input.boost = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Space');
    input.brake = keys.has('KeyB');
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code); sync();
    if (e.code.startsWith('Digit')) hooks.sortie(Number(e.code.slice(5)) - 1);
    else if (e.code === 'KeyF') hooks.flaps();
    else if (e.code === 'KeyG') hooks.floats();
    else if (e.code === 'KeyC') hooks.camera();
    else if (e.code === 'KeyV') hooks.difficulty();
    else if (e.code === 'KeyH') hooks.help();
    else if (e.code === 'KeyP' || e.code === 'Escape') hooks.pause();
    else if (e.code === 'KeyM') hooks.mute();
    else if (e.code === 'KeyR') hooks.restart();
    else if (e.code === 'Enter') hooks.confirm();
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); sync(); });
  window.addEventListener('blur', () => { keys.clear(); input.mouseBank = 0; input.mousePitch = 0; sync(); });

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true; lastX = e.clientX; lastY = e.clientY;
    hooks.click(e);
  });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    input.mouseBank = Math.max(-1, Math.min(1, (e.clientX - lastX) / 90));
    input.mousePitch = Math.max(-1, Math.min(1, (lastY - e.clientY) / 70));
    sync();
  });
  window.addEventListener('pointerup', () => {
    dragging = false; input.mouseBank = 0; input.mousePitch = 0; sync();
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    hooks.wheel(e.deltaY < 0 ? 0.06 : -0.06);
  }, { passive: false });

  return input;
}
