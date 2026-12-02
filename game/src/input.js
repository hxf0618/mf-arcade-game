// Keyboard and pointer input. Held keys steer the ship around the core; one-shot
// presses (fire, start, restart, pause) are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost and never counted twice.
// Moving the mouse steers the ship toward the pointer's angle around the core.

export const ACTION_FIRE = 1;
export const ACTION_CONFIRM = 2;
export const ACTION_PAUSE = 4;
export const ACTION_MUTE = 8;

const CCW = new Set(['ArrowLeft', 'KeyA']);
const CW = new Set(['ArrowRight', 'KeyD']);
const LANE_IN = new Set(['ArrowUp', 'KeyW']);
const LANE_OUT = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  let ccw = false;
  let cw = false;
  let laneIn = false;
  let laneOut = false;
  let actions = 0;
  /** Target angle from the pointer, or null when the pointer is not steering. */
  let pointerAngle = null;
  /** True while a pointer button is held: hold to keep firing. */
  let pointerDown = false;
  /** True while Space or Enter is held: hold to keep firing. */
  let fireHeld = false;

  function keydown(event) {
    if (CCW.has(event.code)) ccw = true;
    else if (CW.has(event.code)) cw = true;
    else if (LANE_IN.has(event.code)) laneIn = true;
    else if (LANE_OUT.has(event.code)) laneOut = true;
    else if (CONFIRM.has(event.code)) {
      fireHeld = true;
      if (!event.repeat) actions |= ACTION_CONFIRM | ACTION_FIRE;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  }

  function keyup(event) {
    if (CCW.has(event.code)) ccw = false;
    else if (CW.has(event.code)) cw = false;
    else if (LANE_IN.has(event.code)) laneIn = false;
    else if (LANE_OUT.has(event.code)) laneOut = false;
    else if (CONFIRM.has(event.code)) fireHeld = false;
  }

  function pointer(event) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    // The canvas is letterboxed to the 1280x720 field; map the pointer into it.
    const scale = Math.min(canvas.width / 1280, canvas.height / 720);
    const ox = (canvas.width - 1280 * scale) / 2;
    const oy = (canvas.height - 720 * scale) / 2;
    const fx = (x - ox) / scale;
    const fy = (y - oy) / scale;
    pointerAngle = Math.atan2(fy - 360, fx - 640);
  }

  window.addEventListener('keydown', keydown);
  window.addEventListener('keyup', keyup);
  window.addEventListener('blur', () => {
    ccw = false;
    cw = false;
    laneIn = false;
    laneOut = false;
    pointerDown = false;
  });
  canvas.addEventListener('pointermove', pointer);
  canvas.addEventListener('pointerdown', (event) => {
    pointer(event);
    pointerDown = true;
    actions |= ACTION_FIRE | ACTION_CONFIRM;
  });
  canvas.addEventListener('pointerup', () => {
    pointerDown = false;
  });

  return {
    /** -1 counter-clockwise, +1 clockwise, 0 still — keys, or toward the pointer. */
    steerAngle() {
      if (ccw && !cw) return -1;
      if (cw && !ccw) return 1;
      return 0;
    },
    /** -1 inner lane, +1 outer lane, 0 stay. */
    steerLane() {
      if (laneIn && !laneOut) return -1;
      if (laneOut && !laneIn) return 1;
      return 0;
    },
    pointerAngle() {
      return pointerAngle;
    },
    pointerFiring() {
      return pointerDown;
    },
    keysFiring() {
      return fireHeld;
    },
    /** Take and clear the queued one-shot actions. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
