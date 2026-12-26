export type InputFrame = Readonly<{
  left: boolean; right: boolean; jump: boolean; pressed: boolean; released: boolean;
  dash: boolean; dashPressed: boolean;
}>;

export type InputAction = 'left' | 'right' | 'jump' | 'dash';

export const KEY_ACTIONS: Readonly<Record<string, InputAction>> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Space: 'jump', KeyZ: 'jump', ArrowUp: 'jump',
  ShiftLeft: 'dash', ShiftRight: 'dash', KeyK: 'dash', KeyX: 'dash',
};

/** 按来源记录状态，松开一个触点或按键不会取消另一个来源的按压。 */
export function createInput() {
  const sources = new Map<string, InputAction>();
  let pressed = false;
  let released = false;
  let dashPressed = false;
  const held = (action: InputAction) => [...sources.values()].includes(action);
  return {
    set(source: string, action: InputAction, down: boolean) {
      const wasJumping = held('jump');
      const wasDashing = held('dash');
      if (down) sources.set(source, action);
      else sources.delete(source);
      if (!wasJumping && held('jump')) pressed = true;
      if (wasJumping && !held('jump')) released = true;
      if (!wasDashing && held('dash')) dashPressed = true;
    },
    sample(): InputFrame {
      const frame = {
        left: held('left'), right: held('right'), jump: held('jump'), pressed, released,
        dash: held('dash'), dashPressed,
      };
      pressed = false;
      released = false;
      dashPressed = false;
      return frame;
    },
    clear() { sources.clear(); pressed = false; released = false; dashPressed = false; },
  };
}
export type GameInput = ReturnType<typeof createInput>;
