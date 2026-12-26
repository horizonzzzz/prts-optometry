import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { GameInput } from '../core/input';

export type JoystickDirections = Readonly<{
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
}>;

export type JoystickState = Readonly<{
  knobX: number;
  knobY: number;
  directions: JoystickDirections;
}>;

const NEUTRAL_DIRECTIONS: JoystickDirections = {
  left: false,
  right: false,
  up: false,
  down: false,
};

/**
 * 将相对底座中心的指针位移映射为摇杆帽坐标与 4 向输入。
 * 水平方向使用较宽松阈值便于快速变向，上下方向要求更明确的纵向分量，防止跑动时误触蹲下或下劈。
 */
export function computeJoystickState(dx: number, dy: number, maxRadius: number): JoystickState {
  const safeRadius = Math.max(1, maxRadius);
  const dist = Math.hypot(dx, dy);
  const clamped = Math.min(dist, safeRadius);
  const angle = Math.atan2(dy, dx);
  const knobX = dist > 0 ? Math.cos(angle) * clamped : 0;
  const knobY = dist > 0 ? Math.sin(angle) * clamped : 0;

  const nx = knobX / safeRadius;
  const ny = knobY / safeRadius;
  const deadzone = 0.22;
  if (dist / safeRadius < deadzone) {
    return { knobX, knobY, directions: NEUTRAL_DIRECTIONS };
  }

  const left = nx <= -0.25;
  const right = nx >= 0.25;
  const absX = Math.abs(nx);
  const absY = Math.abs(ny);
  const down = ny >= 0.44 && absY >= absX * 0.72;
  const up = ny <= -0.46 && absY >= absX * 0.75;

  return {
    knobX,
    knobY,
    directions: { left, right, up, down },
  };
}

export type M3TouchJoystickProps = Readonly<{
  active: boolean;
  nearVine?: boolean;
  input: GameInput;
  onInteract?: () => void;
}>;

export function M3TouchJoystick({ active, nearVine = false, input, onInteract }: M3TouchJoystickProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dirs, setDirs] = useState<JoystickDirections>(NEUTRAL_DIRECTIONS);

  function applyDirections(next: JoystickDirections) {
    input.set('joystick:left', 'left', next.left);
    input.set('joystick:right', 'right', next.right);
    input.set('joystick:up', 'up', next.up);
    input.set('joystick:down', 'down', next.down);
    setDirs(next);
  }

  function resetStick() {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    applyDirections(NEUTRAL_DIRECTIONS);
  }

  useEffect(() => {
    if (!active) resetStick();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  useEffect(() => () => {
    input.set('joystick:left', 'left', false);
    input.set('joystick:right', 'right', false);
    input.set('joystick:up', 'up', false);
    input.set('joystick:down', 'down', false);
  }, [input]);

  function updateFromClient(clientX: number, clientY: number) {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxRadius = Math.max(24, (Math.min(rect.width, rect.height) || 104) * 0.34);
    const next = computeJoystickState(clientX - cx, clientY - cy, maxRadius);
    setKnob({ x: next.knobX, y: next.knobY });
    applyDirections(next.directions);
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!active || event.button !== 0) return;
    event.preventDefault();
    onInteract?.();
    pointerIdRef.current = event.pointerId;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    updateFromClient(event.clientX, event.clientY);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!active || pointerIdRef.current !== event.pointerId) return;
    event.preventDefault();
    updateFromClient(event.clientX, event.clientY);
  }

  function handlePointerEnd(event: ReactPointerEvent<HTMLDivElement>) {
    if (pointerIdRef.current !== event.pointerId) return;
    resetStick();
  }

  const engaged = pointerIdRef.current !== null;

  return (
    <div className="m3-controls m3-controls--move" aria-label="移动控制">
      <div
        ref={padRef}
        role="application"
        aria-label="移动摇杆"
        aria-disabled={!active}
        className={`m3-joystick ${engaged ? 'm3-joystick--active' : ''} ${nearVine ? 'm3-joystick--vine' : ''} ${!active ? 'm3-joystick--disabled' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onLostPointerCapture={handlePointerEnd}
      >
        <span className={`m3-joystick__dir m3-joystick__dir--left ${dirs.left ? 'm3-joystick__dir--on' : ''}`} aria-hidden="true">‹</span>
        <span className={`m3-joystick__dir m3-joystick__dir--right ${dirs.right ? 'm3-joystick__dir--on' : ''}`} aria-hidden="true">›</span>
        <span className={`m3-joystick__dir m3-joystick__dir--down ${dirs.down ? 'm3-joystick__dir--on' : ''}`} aria-hidden="true">⌄</span>
        <span className={`m3-joystick__dir m3-joystick__dir--up ${nearVine ? 'm3-joystick__dir--vine' : ''} ${dirs.up ? 'm3-joystick__dir--on' : ''}`} aria-hidden="true">⌃</span>
        <span className="m3-joystick__ring" aria-hidden="true" />
        <span
          className="m3-joystick__knob"
          aria-hidden="true"
          style={{ transform: `translate3d(${knob.x.toFixed(1)}px, ${knob.y.toFixed(1)}px, 0)` }}
        />
      </div>
    </div>
  );
}
