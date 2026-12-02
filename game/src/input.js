// input.js — keyboard and mouse input for the race.
// Arrow keys / WASD drive, Enter or a click starts, R restarts, M mutes,
// P pauses. Mouse position is tracked for the menu buttons.

export function makeInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    mouseX: 0,
    mouseY: 0,
    clicked: false,
    pressedEnter: false,
    pressedR: false,
    pressedM: false,
    pressedP: false,
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function bindInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    const field = KEYMAP[e.code];
    if (field) {
      input[field] = true;
      e.preventDefault();
    }
    if (e.code === 'Enter') input.pressedEnter = true;
    if (e.code === 'KeyR') input.pressedR = true;
    if (e.code === 'KeyM') input.pressedM = true;
    if (e.code === 'KeyP') input.pressedP = true;
    if (e.code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    const field = KEYMAP[e.code];
    if (field) input[field] = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
    input.clicked = true;
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
  });
}

// One-shot flags are consumed once per frame by the game loop.
export function consumePresses(input) {
  const out = {
    clicked: input.clicked,
    enter: input.pressedEnter,
    restart: input.pressedR,
    mute: input.pressedM,
    pause: input.pressedP,
  };
  input.clicked = false;
  input.pressedEnter = false;
  input.pressedR = false;
  input.pressedM = false;
  input.pressedP = false;
  return out;
}
