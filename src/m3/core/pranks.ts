import { overlaps } from '../world/level';
import type { Rect } from '../world/level';

export const PRANK_RULES = Object.freeze({
  dropFloorShakeFrames: 9,
  dropFloorGravity: 1200,
  dropFloorMaxVy: 560,
  killerPropRevealFrames: 18,
  popupSpikeArmFrames: 4,
  defaultFlyingSpikeSpeed: 340,
});

export type DropFloorDef = { id: string; x: number; y: number; width: number; height: number };
export type DropFloorState = DropFloorDef & {
  baseY: number;
  state: 'intact' | 'shaking' | 'falling' | 'gone';
  timerFrames: number;
  vy: number;
  scarShown: boolean;
};

export type KillerPropStyle = 'safe_sign' | 'lamp_bot';
export type KillerPropDef = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  style: KillerPropStyle;
};
export type KillerPropState = KillerPropDef & {
  state: 'innocent' | 'revealed';
  revealFrames: number;
};

export type PopupSpikeDef = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  triggerPadX?: number;
  triggerPadTop?: number;
};
export type PopupSpikeState = PopupSpikeDef & {
  state: 'hidden' | 'arming' | 'extended';
  timerFrames: number;
  extendRatio: number;
};

export type FlyingSpikeDir = 'left' | 'right' | 'up';
export type FlyingSpikeDef = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  dir: FlyingSpikeDir;
  speed?: number;
  triggerRect: Rect;
};
export type FlyingSpikeState = Omit<FlyingSpikeDef, 'speed'> & {
  speed: number;
  baseX: number;
  baseY: number;
  state: 'idle' | 'flying' | 'gone';
};

export type PrankSpawns = {
  dropFloors: readonly DropFloorDef[];
  killerProps: readonly KillerPropDef[];
  popupSpikes: readonly PopupSpikeDef[];
  flyingSpikes: readonly FlyingSpikeDef[];
};

export type PrankWorldState = {
  dropFloors: readonly DropFloorState[];
  killerProps: readonly KillerPropState[];
  popupSpikes: readonly PopupSpikeState[];
  flyingSpikes: readonly FlyingSpikeState[];
};

export type PrankStepEvents = Readonly<{
  droppedFloorIds: readonly string[];
  revealedPropIds: readonly string[];
  armedPopupIds: readonly string[];
  extendedPopupIds: readonly string[];
  launchedFlyingIds: readonly string[];
  damageSourceX: number | null;
}>;

export function createPrankWorldState(spawns: PrankSpawns): PrankWorldState {
  return {
    dropFloors: spawns.dropFloors.map((def): DropFloorState => ({
      ...def,
      baseY: def.y,
      state: 'intact',
      timerFrames: 0,
      vy: 0,
      scarShown: false,
    })),
    killerProps: spawns.killerProps.map((def): KillerPropState => ({
      ...def,
      state: 'innocent',
      revealFrames: 0,
    })),
    popupSpikes: spawns.popupSpikes.map((def): PopupSpikeState => ({
      ...def,
      state: 'hidden',
      timerFrames: 0,
      extendRatio: 0,
    })),
    flyingSpikes: spawns.flyingSpikes.map((def): FlyingSpikeState => ({
      ...def,
      speed: def.speed ?? PRANK_RULES.defaultFlyingSpikeSpeed,
      baseX: def.x,
      baseY: def.y,
      state: 'idle',
      triggerRect: { ...def.triggerRect },
    })),
  };
}

export function triggerDropFloor(
  state: PrankWorldState,
  id: string,
): { state: PrankWorldState; justTriggered: boolean } {
  let justTriggered = false;
  const dropFloors = state.dropFloors.map((floor): DropFloorState => {
    if (floor.id !== id || floor.state !== 'intact') return floor;
    justTriggered = true;
    return {
      ...floor,
      state: 'shaking',
      timerFrames: PRANK_RULES.dropFloorShakeFrames,
      scarShown: true,
    };
  });
  if (!justTriggered) return { state, justTriggered: false };
  return { state: { ...state, dropFloors }, justTriggered: true };
}

export function stepPrankWorld(
  state: PrankWorldState,
  playerRect: Rect,
  dtSec: number,
  worldWidth: number,
  worldHeight: number,
): { state: PrankWorldState; events: PrankStepEvents } {
  const droppedFloorIds: string[] = [];
  const revealedPropIds: string[] = [];
  const armedPopupIds: string[] = [];
  const extendedPopupIds: string[] = [];
  const launchedFlyingIds: string[] = [];
  let damageSourceX: number | null = null;

  const dropFloors = state.dropFloors.map((floor): DropFloorState => {
    if (floor.state === 'shaking') {
      const timerFrames = floor.timerFrames - 1;
      if (timerFrames <= 0) {
        droppedFloorIds.push(floor.id);
        return { ...floor, state: 'falling', timerFrames, vy: 90 };
      }
      return { ...floor, timerFrames };
    }
    if (floor.state === 'falling') {
      const vy = Math.min(
        PRANK_RULES.dropFloorMaxVy,
        floor.vy + PRANK_RULES.dropFloorGravity * dtSec,
      );
      const y = floor.y + vy * dtSec;
      return { ...floor, y, vy, state: y > worldHeight + 32 ? 'gone' : 'falling' };
    }
    return floor;
  });

  const killerProps = state.killerProps.map((prop): KillerPropState => {
    let next = prop;
    if (next.revealFrames > 0) {
      next = { ...next, revealFrames: next.revealFrames - 1 };
    }
    const hitRect: Rect = {
      x: prop.x + 2,
      y: prop.y + 2,
      width: Math.max(4, prop.width - 4),
      height: Math.max(4, prop.height - 4),
    };
    if (overlaps(playerRect, hitRect)) {
      if (next.state === 'innocent') {
        next = {
          ...next,
          state: 'revealed',
          revealFrames: PRANK_RULES.killerPropRevealFrames,
        };
        revealedPropIds.push(prop.id);
      }
      if (damageSourceX === null) damageSourceX = prop.x + prop.width / 2;
    }
    return next;
  });

  const popupSpikes = state.popupSpikes.map((spike): PopupSpikeState => {
    if (spike.state === 'hidden') {
      const padX = spike.triggerPadX ?? 14;
      const padTop = spike.triggerPadTop ?? 28;
      const triggerRect: Rect = {
        x: spike.x - padX,
        y: spike.y - padTop,
        width: spike.width + padX * 2,
        height: spike.height + padTop,
      };
      if (!overlaps(playerRect, triggerRect)) return spike;
      armedPopupIds.push(spike.id);
      return {
        ...spike,
        state: 'arming',
        timerFrames: PRANK_RULES.popupSpikeArmFrames,
        extendRatio: 0.25,
      };
    }
    if (spike.state === 'arming') {
      const timerFrames = spike.timerFrames - 1;
      if (timerFrames <= 0) {
        extendedPopupIds.push(spike.id);
        return { ...spike, state: 'extended', timerFrames, extendRatio: 1 };
      }
      return { ...spike, timerFrames };
    }
    const hitRect: Rect = {
      x: spike.x + 2,
      y: spike.y + 3,
      width: Math.max(4, spike.width - 4),
      height: Math.max(4, spike.height - 3),
    };
    if (overlaps(playerRect, hitRect) && damageSourceX === null) {
      damageSourceX = spike.x + spike.width / 2;
    }
    return spike;
  });

  const flyingSpikes = state.flyingSpikes.map((spike): FlyingSpikeState => {
    if (spike.state === 'idle') {
      if (!overlaps(playerRect, spike.triggerRect)) return spike;
      launchedFlyingIds.push(spike.id);
      return { ...spike, state: 'flying' };
    }
    if (spike.state === 'flying') {
      let nextX = spike.x;
      let nextY = spike.y;
      if (spike.dir === 'left') nextX -= spike.speed * dtSec;
      else if (spike.dir === 'right') nextX += spike.speed * dtSec;
      else nextY -= spike.speed * dtSec;
      if (nextX < -32 || nextX > worldWidth + 32 || nextY < -32 || nextY > worldHeight + 32) {
        return { ...spike, x: nextX, y: nextY, state: 'gone' };
      }
      const hitRect: Rect = {
        x: nextX + 2,
        y: nextY + 2,
        width: Math.max(4, spike.width - 4),
        height: Math.max(4, spike.height - 4),
      };
      if (overlaps(playerRect, hitRect) && damageSourceX === null) {
        damageSourceX = nextX + spike.width / 2;
      }
      return { ...spike, x: nextX, y: nextY };
    }
    return spike;
  });

  return {
    state: { dropFloors, killerProps, popupSpikes, flyingSpikes },
    events: {
      droppedFloorIds,
      revealedPropIds,
      armedPopupIds,
      extendedPopupIds,
      launchedFlyingIds,
      damageSourceX,
    },
  };
}
