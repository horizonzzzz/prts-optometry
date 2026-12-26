import { describe, expect, it } from 'vitest';
import { createCatAnimState, updateCatAnim } from './core/animation';
import { createInput, KEY_ACTIONS, type InputFrame } from './core/input';
import { createFixedLoop } from './core/loop';
import { createMovement, decideMovement, type MovementOptions } from './core/movement';
import {
  activateCheckpoint,
  activateRoomCheckpoint,
  applyDamage,
  collectOriginite,
  collectOriginiteById,
  createRun,
  enterRoom,
  finishStep,
  grantShield,
  healOrShield,
  markFakeGoalHit,
  markThornsMet,
  retryRun,
  setSection,
  setSectionTitle,
  unlockClosureGear,
  unlockDoubleJump,
} from './core/progress';
import { RULES } from './core/rules';
import { createStoryFeed, getActiveStoryLine, STORY_TRIGGERS, triggerStory, type StoryTriggerKey } from './core/story';
import { DECK_LEVEL, DECK_ROWS, DECK_SECTIONS } from './world/deckLevel';
import { overlaps, parseLevel, parseRoom, type Rect, type RoomLevel } from './world/level';
import {
  INITIAL_ROOM_ID,
  TOTAL_ORIGINITE_COUNT,
  WORLD_ROOMS,
  WORLD_ROOM_LIST,
  type RoomId,
} from './world/worldMap';
import { SANDBOX, SANDBOX_ROWS } from './world/sandbox';

const idle: InputFrame = {
  left: false, right: false, jump: false, pressed: false, released: false,
  dash: false, dashPressed: false,
};
const jump = { ...idle, jump: true, pressed: true };

function trajectory(heldFrames: number) {
  let movement = createMovement();
  let y = 0;
  let vy = 0;
  const positions: number[] = [];
  for (let frame = 0; frame < 60; frame += 1) {
    const result = decideMovement(movement, { ...idle, jump: frame < heldFrames, pressed: frame === 0, released: frame === heldFrames }, frame === 0, vy);
    movement = result.state;
    vy = Math.min(result.vy + RULES.gravity * 60, RULES.maxFall * 60);
    y += vy / 60;
    positions.push(y);
  }
  return positions;
}

type JumpOptions = Readonly<{
  hold1?: number;
  secondJumpAt?: number | null;
  hold2?: number;
  dashAt?: number | null;
  hasDash?: boolean;
  hasDoubleJump?: boolean;
  windVx?: number;
  frames?: number;
}>;

type SimPoint = Readonly<{ frame: number; x: number; y: number; vy: number; dashing: boolean }>;

/** 用真实 decideMovement 做固定步积分，验证关卡落差与水平间距是否可达。 */
function simulateJump(options: JumpOptions = {}): SimPoint[] {
  const opts = { hold1: 20, secondJumpAt: null, hold2: 20, dashAt: null, hasDash: false, hasDoubleJump: false, windVx: 0, frames: 240, ...options };
  let movement = createMovement();
  let vy = 0;
  let x = 0;
  let y = 0;
  const points: SimPoint[] = [];
  for (let frame = 0; frame < opts.frames; frame += 1) {
    const second = opts.secondJumpAt;
    const jumpHeld = frame < opts.hold1 || (second !== null && frame >= second && frame < second + opts.hold2);
    const released = frame === opts.hold1 || (second !== null && frame === second + opts.hold2);
    const dashPressed = opts.dashAt !== null && frame === opts.dashAt;
    const input: InputFrame = {
      ...idle,
      right: true,
      jump: jumpHeld,
      pressed: frame === 0 || frame === second,
      released,
      dash: dashPressed,
      dashPressed,
    };
    const movementOptions: MovementOptions = { hasDash: opts.hasDash, windVx: opts.windVx };
    const result = decideMovement(movement, input, frame === 0, vy, opts.hasDoubleJump, movementOptions);
    movement = result.state;
    if (result.dashing) {
      vy = 0;
    } else {
      vy = Math.min(result.vy + RULES.gravity * 60, RULES.maxFall * 60);
      y += vy / 60;
    }
    x += result.vx / 60;
    points.push({ frame, x, y, vy, dashing: result.dashing });
  }
  return points;
}

function maxRise(points: readonly SimPoint[]): number {
  return -Math.min(...points.map((point) => point.y));
}

/** 越过最高点后下降到指定抬升高度时的累计水平位移。 */
function travelAtRise(points: readonly SimPoint[], rise: number): number {
  let apex = 0;
  points.forEach((point, index) => { if (point.y < points[apex].y) apex = index; });
  for (let index = apex; index < points.length; index += 1) {
    if (points[index].y >= -rise) return points[index].x;
  }
  return Number.NaN;
}

describe('M3 fixed-step movement', () => {
  it('has instant horizontal movement and cancellation', () => {
    expect(decideMovement(createMovement(), { ...idle, right: true }, true, 0).vx).toBe(210);
    expect(decideMovement(createMovement(), { ...idle, left: true, right: true }, true, 0).vx).toBe(0);
    expect(decideMovement(createMovement(), idle, true, 0).vx).toBe(0);
  });
  it('simulates hold, release, apex and descent using discrete integration', () => {
    const short = trajectory(1);
    const long = trajectory(20);
    long.slice(0, 4).forEach((y, i) => expect(y).toBeCloseTo(-8.4 * (i + 1)));
    expect(Math.min(...long)).toBeCloseTo(-88.2);
    expect(Math.min(...short)).toBeCloseTo(-57.8);
    expect(long[59]).toBeGreaterThan(0);
    const first = decideMovement(createMovement(), jump, true, 0);
    const cut = decideMovement(first.state, { ...idle, released: true }, false, -504);
    expect(cut.vy).toBe(-480);
    expect(decideMovement(cut.state, idle, false, -444).vy).toBe(-444);
  });
  it('allows coyote jump for exactly five off-ground steps', () => {
    const grounded = decideMovement(createMovement(), idle, true, 0).state;
    for (const delay of [4, 5]) {
      let state = grounded;
      for (let frame = 0; frame < delay; frame += 1) state = decideMovement(state, idle, false, 60).state;
      const result = decideMovement(state, jump, false, 60);
      expect(result.vy < 0).toBe(delay === 4);
    }
  });
  it('keeps a jump buffer through five steps, expires on the sixth', () => {
    for (const delay of [4, 5]) {
      let state = createMovement();
      for (let frame = 0; frame < delay; frame += 1) state = decideMovement(state, frame === 0 ? jump : { ...idle, jump: true }, false, 60).state;
      const result = decideMovement(state, { ...idle, jump: true }, true, 0);
      expect(result.vy < 0).toBe(delay === 4);
    }
  });
  it('permits only one air jump when the ability is enabled', () => {
    const first = decideMovement(createMovement(), jump, false, 60, true);
    expect(first.vy).toBe(-540);
    expect(decideMovement(first.state, jump, false, 60, true).vy).toBe(60);
    expect(decideMovement(createMovement(), jump, false, 60, false).vy).toBe(60);
  });
  it('tracks facing and applies wind only when provided', () => {
    const right = decideMovement(createMovement(), { ...idle, right: true }, true, 0);
    expect(right.state.facing).toBe(1);
    const left = decideMovement(right.state, { ...idle, left: true }, true, 0);
    expect(left.state.facing).toBe(-1);
    expect(decideMovement(left.state, idle, true, 0).state.facing).toBe(-1);
    expect(decideMovement(left.state, { ...idle, left: true, right: true }, true, 0).state.facing).toBe(-1);
    expect(decideMovement(right.state, { ...idle, right: true }, true, 0, false, { windVx: 0 }).vx).toBe(210);
    expect(decideMovement(right.state, { ...idle, right: true }, true, 0, false, { windVx: -RULES.windForce * 60 }).vx)
      .toBeCloseTo((RULES.runSpeed - RULES.windForce) * 60);
  });
  it('starts a dash only with the ability, respects cooldown and air dash limit', () => {
    expect(decideMovement(createMovement(), { ...idle, dashPressed: true }, true, 0).dashing).toBe(false);
    const started = decideMovement(createMovement(), { ...idle, dashPressed: true }, true, 0, false, { hasDash: true });
    expect(started).toMatchObject({ dashing: true, vx: RULES.dashSpeed * 60, vy: 0 });
    expect(started.state).toMatchObject({ dashTimer: RULES.dashFrames - 1, dashCooldown: RULES.dashCooldownFrames, dashDir: 1 });

    let state = started.state;
    let dashFrames = 1;
    while (state.dashTimer > 0) {
      const step = decideMovement(state, idle, false, 0, false, { hasDash: true });
      expect(step.dashing).toBe(true);
      expect(step.vx).toBe(RULES.dashSpeed * 60);
      expect(step.vy).toBe(0);
      state = step.state;
      dashFrames += 1;
    }
    expect(dashFrames).toBe(RULES.dashFrames);
    const cooling = decideMovement(state, { ...idle, dashPressed: true }, true, 0, false, { hasDash: true });
    expect(cooling.dashing).toBe(false);
    expect(cooling.vx).toBe(0);

    let airState = createMovement();
    const airDash = decideMovement(airState, { ...idle, left: true, dashPressed: true }, false, 0, false, { hasDash: true });
    expect(airDash).toMatchObject({ dashing: true, vx: -RULES.dashSpeed * 60 });
    expect(airDash.state.airDashUsed).toBe(true);
    airState = airDash.state;
    for (let frame = 0; frame < RULES.dashFrames; frame += 1) airState = decideMovement(airState, idle, false, 0, false, { hasDash: true }).state;
    for (let frame = 0; frame < RULES.dashCooldownFrames; frame += 1) airState = decideMovement(airState, idle, false, 0, false, { hasDash: true }).state;
    expect(decideMovement(airState, { ...idle, dashPressed: true }, false, 0, false, { hasDash: true }).dashing).toBe(false);
    const landed = decideMovement(airState, idle, true, 0, false, { hasDash: true }).state;
    expect(landed.airDashUsed).toBe(false);
    expect(decideMovement(landed, { ...idle, dashPressed: true }, true, 0, false, { hasDash: true }).dashing).toBe(true);
  });
  it('steps equally at 30/60/120 render Hz and limits catch-up to five', () => {
    for (const fps of [30, 60, 120]) {
      let count = 0;
      const loop = createFixedLoop(() => count++);
      for (let i = 0; i < fps; i += 1) loop.advance(1000 / fps);
      expect(count).toBe(60);
    }
    let count = 0;
    const loop = createFixedLoop(() => count++);
    loop.advance(5000);
    expect(count).toBe(5);
    loop.advance(RULES.stepMs / 2);
    loop.reset();
    loop.advance(RULES.stepMs / 2);
    expect(count).toBe(5);
  });
});

describe('M3 input and run state', () => {
  it('merges multi-touch and keyboard, consumes edges once and clears retry input', () => {
    const input = createInput();
    input.set('pointer:1', 'right', true);
    input.set('pointer:2', 'jump', true);
    input.set('Space', 'jump', true);
    expect(input.sample()).toMatchObject({ right: true, jump: true, pressed: true });
    expect(input.sample().pressed).toBe(false);
    input.set('pointer:2', 'jump', false);
    expect(input.sample()).toMatchObject({ jump: true, released: false });
    input.set('Space', 'jump', false);
    expect(input.sample().released).toBe(true);
    input.clear();
    expect(input.sample()).toEqual(idle);
  });
  it('supports dash keys and consumes dashPressed once per sample', () => {
    expect(KEY_ACTIONS).toMatchObject({
      ShiftLeft: 'dash', ShiftRight: 'dash', KeyK: 'dash', KeyX: 'dash',
      ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
      Space: 'jump', KeyZ: 'jump', ArrowUp: 'jump',
    });
    const input = createInput();
    input.set('ShiftLeft', 'dash', true);
    input.set('KeyK', 'dash', true);
    expect(input.sample()).toMatchObject({ dash: true, dashPressed: true });
    expect(input.sample()).toMatchObject({ dash: true, dashPressed: false });
    input.set('ShiftLeft', 'dash', false);
    expect(input.sample()).toMatchObject({ dash: true, dashPressed: false });
    input.set('KeyK', 'dash', false);
    expect(input.sample()).toMatchObject({ dash: false, dashPressed: false });
    input.set('KeyX', 'dash', true);
    input.clear();
    expect(input.sample()).toEqual(idle);
  });
  it('counts recall once, prioritizes failure and preserves progress on retry', () => {
    const run = finishStep({ ...createRun(), hasDoubleJump: true }, true, true);
    expect(run).toMatchObject({ status: 'recalled', recallCount: 1 });
    expect(finishStep(run, true, false)).toBe(run);
    expect(retryRun(run)).toEqual({
      status: 'playing',
      hp: RULES.maxHp,
      maxHp: RULES.maxHp,
      shield: 0,
      recallCount: 1,
      hasDoubleJump: true,
      hasDash: false,
      rescuedElysium: false,
      metThorns: false,
      metClosure: false,
      hitFakeGoal: false,
      originiteCount: 0,
      totalOriginite: 6,
      checkpointIndex: -1,
      zoneIndex: 0,
      sectionTitle: 'MED-01 · 医务室逃脱廊',
      currentRoomId: 'med_corridor',
      visitedRooms: ['med_corridor'],
      collectedOriginiteIds: [],
      visitedGreenhouse: false,
      visitedTraining: false,
    });
    expect(finishStep(createRun(), false, true).status).toBe('complete');
  });
});

describe('M3 damage, pickups and progression', () => {
  it('creates a fresh run with expected defaults', () => {
    expect(createRun()).toEqual({
      status: 'playing',
      hp: 3,
      maxHp: 3,
      shield: 0,
      hasDoubleJump: false,
      hasDash: false,
      recallCount: 0,
      rescuedElysium: false,
      metThorns: false,
      metClosure: false,
      hitFakeGoal: false,
      originiteCount: 0,
      totalOriginite: 6,
      checkpointIndex: -1,
      zoneIndex: 0,
      sectionTitle: 'MED-01 · 医务室逃脱廊',
      currentRoomId: 'med_corridor',
      visitedRooms: ['med_corridor'],
      collectedOriginiteIds: [],
      visitedGreenhouse: false,
      visitedTraining: false,
    });
    expect(TOTAL_ORIGINITE_COUNT).toBe(6);
    expect(createRun(5).totalOriginite).toBe(5);
  });
  it('absorbs damage with shield first, then loses hp and recalls at zero', () => {
    const shielded = { ...createRun(), shield: 1 };
    const absorbed = applyDamage(shielded, 2);
    expect(absorbed).toMatchObject({ absorbedByShield: true, recalled: false });
    expect(absorbed.run).toMatchObject({ hp: 3, shield: 0, status: 'playing', recallCount: 0 });

    const hit = applyDamage(absorbed.run, 2);
    expect(hit).toMatchObject({ absorbedByShield: false, recalled: false });
    expect(hit.run).toMatchObject({ hp: 1, status: 'playing', recallCount: 0 });

    const down = applyDamage(hit.run, 1);
    expect(down).toMatchObject({ absorbedByShield: false, recalled: true });
    expect(down.run).toMatchObject({ hp: 0, status: 'recalled', recallCount: 1 });

    const finished = applyDamage({ ...createRun(), status: 'complete' }, 1);
    expect(finished.run.status).toBe('complete');
    expect(finished.recalled).toBe(false);
  });
  it('heals hp before granting shield and caps shield at two', () => {
    const damaged = { ...createRun(), hp: 1 };
    const healed = healOrShield(damaged);
    expect(healed.granted).toBe('hp');
    expect(healed.run.hp).toBe(2);

    const full = createRun();
    const firstShield = healOrShield(full);
    expect(firstShield.granted).toBe('shield');
    expect(firstShield.run.shield).toBe(1);
    const secondShield = healOrShield(firstShield.run);
    expect(secondShield.granted).toBe('shield');
    expect(secondShield.run.shield).toBe(2);
    const capped = healOrShield(secondShield.run);
    expect(capped.granted).toBe('none');
    expect(capped.run).toBe(secondShield.run);

    expect(grantShield(secondShield.run)).toBe(secondShield.run);
    expect(grantShield(firstShield.run).shield).toBe(2);
  });
  it('unlocks double jump, Closure gear, fake goal, originite, checkpoints and sections', () => {
    const base = createRun();
    const doubleJump = unlockDoubleJump(base);
    expect(doubleJump).toMatchObject({ hasDoubleJump: true, rescuedElysium: true });
    expect(unlockDoubleJump(doubleJump)).toBe(doubleJump);

    const gear = unlockClosureGear(base);
    expect(gear).toMatchObject({ hasDash: true, metClosure: true, shield: 1 });
    expect(unlockClosureGear(gear)).toBe(gear);
    expect(unlockClosureGear({ ...createRun(), shield: 2 }).shield).toBe(2);

    const thorns = markThornsMet(base);
    expect(thorns).toMatchObject({ metThorns: true, maxHp: 4, hp: 4, shield: 1 });
    expect(markThornsMet(thorns)).toBe(thorns);
    const fake = markFakeGoalHit(base);
    expect(fake.hitFakeGoal).toBe(true);
    expect(markFakeGoalHit(fake)).toBe(fake);

    expect(collectOriginite(base).originiteCount).toBe(1);
    expect(collectOriginite(collectOriginite(base)).originiteCount).toBe(2);

    const checked = activateCheckpoint(base, 1);
    expect(checked.checkpointIndex).toBe(1);
    expect(activateCheckpoint(checked, 1)).toBe(checked);
    expect(activateCheckpoint(checked, 0)).toBe(checked);
    expect(activateCheckpoint(checked, 2).checkpointIndex).toBe(2);

    const section = setSection(checked, 'ENGINEERING-02 · 工程部机库', 1);
    expect(section).toMatchObject({ sectionTitle: 'ENGINEERING-02 · 工程部机库', zoneIndex: 1 });
    expect(setSection(section, 'ENGINEERING-02 · 工程部机库', 1)).toBe(section);
    expect(setSectionTitle(section, 'UPPERDECK-03 · 露天阳光甲板').sectionTitle).toBe('UPPERDECK-03 · 露天阳光甲板');
    expect(setSectionTitle(section, section.sectionTitle)).toBe(section);
  });
  it('restores hp and playing state on retry while keeping unlocks and progress', () => {
    let run = unlockClosureGear(unlockDoubleJump(createRun()));
    run = markThornsMet(run);
    run = markFakeGoalHit(run);
    run = collectOriginite(run);
    run = activateCheckpoint(run, 2);
    run = setSection(run, 'UPPERDECK-03 · 露天阳光甲板', 2);
    const recalled = finishStep({ ...run, hp: 0 }, true, false);
    const retried = retryRun(recalled);
    expect(retried).toMatchObject({
      status: 'playing', hp: 4, maxHp: 4,
      hasDoubleJump: true, hasDash: true, rescuedElysium: true, metClosure: true,
      metThorns: true, hitFakeGoal: true, originiteCount: 1, checkpointIndex: 2,
      recallCount: 1, zoneIndex: 2, sectionTitle: 'UPPERDECK-03 · 露天阳光甲板', shield: 2,
    });
  });
});

describe('M3 ASCII levels', () => {
  it('loads the 48×27 sandbox and rejects malformed and unsupported data', () => {
    expect(parseLevel(SANDBOX_ROWS).platforms.length).toBeGreaterThan(0);
    expect(() => parseLevel(SANDBOX_ROWS.slice(1))).toThrow('48 × 27');
    const invalid = [...SANDBOX_ROWS] as string[];
    invalid[0] = `X${invalid[0].slice(1)}`;
    expect(() => parseLevel(invalid)).toThrow('未实现');
    invalid[0] = `S${invalid[0].slice(1)}`;
    expect(() => parseLevel(invalid)).toThrow('唯一');
    expect(() => parseLevel(SANDBOX_ROWS.map((row) => row.replace('G', '.')))).toThrow('终点');
  });
  it('keeps the frame 16:9 landscape and the course left-to-right', () => {
    expect(RULES.width / RULES.height).toBeCloseTo(16 / 9);
    expect(RULES.width % RULES.tile).toBe(0);
    expect(RULES.height % RULES.tile).toBe(0);
    expect(SANDBOX.goal.x).toBeGreaterThan(SANDBOX.spawn.x);
  });
  it('centers the 20×26 collision body on the spawn tile and seats it above the floor', () => {
    expect(RULES.bodyWidth).toBe(20);
    expect(RULES.bodyHeight).toBe(26);
    expect(SANDBOX.spawn.x + RULES.bodyWidth / 2).toBe(2.5 * RULES.tile);
    expect(SANDBOX.spawn.y + RULES.bodyHeight).toBe(25 * RULES.tile);
  });
  it('keeps sandbox free of new-symbol data', () => {
    expect(SANDBOX.width).toBe(768);
    expect(SANDBOX.height).toBe(432);
    expect(SANDBOX.lamps).toEqual([]);
    expect(SANDBOX.decoys).toEqual([]);
    expect(SANDBOX.invisibles).toEqual([]);
    expect(SANDBOX.fallingTraps).toEqual([]);
    expect(SANDBOX.checkpoints).toEqual([]);
    expect(SANDBOX.sanityPickups).toEqual([]);
    expect(SANDBOX.shieldPickups).toEqual([]);
    expect(SANDBOX.originitePickups).toEqual([]);
    expect(SANDBOX.elysium).toBeUndefined();
    expect(SANDBOX.thorns).toBeUndefined();
    expect(SANDBOX.closure).toBeUndefined();
    expect(SANDBOX.fakeGoal).toBeUndefined();
  });
  it('rejects duplicate one-off markers in wide levels', () => {
    const mutate = (rowIndex: number, col: number, tile: string) => {
      const rows = [...DECK_ROWS] as string[];
      rows[rowIndex] = `${rows[rowIndex].slice(0, col)}${tile}${rows[rowIndex].slice(col + 1)}`;
      return rows;
    };
    expect(() => parseLevel(mutate(0, 0, 'E'))).toThrow('极境');
    expect(() => parseLevel(mutate(0, 0, 'T'))).toThrow('棘刺');
    expect(() => parseLevel(mutate(0, 0, 'C'))).toThrow('可露希尔');
    expect(() => parseLevel(mutate(0, 0, 'D'))).toThrow('假博士');
    expect(() => parseLevel(DECK_ROWS.map((row, index) => (index === 0 ? row.slice(1) : row)))).toThrow('48 × 27');
    expect(() => parseLevel(mutate(0, 0, 'X'))).toThrow('未实现');
  });
});

describe('M3 360-col three-biome deck level', () => {
  const markerRects = (level: typeof DECK_LEVEL): Rect[] => [
    ...(level.elysium ? [level.elysium] : []),
    ...(level.thorns ? [level.thorns] : []),
    ...(level.closure ? [level.closure] : []),
    ...(level.fakeGoal ? [level.fakeGoal] : []),
    level.goal,
    ...level.checkpoints,
    ...level.sanityPickups,
    ...level.shieldPickups,
    ...level.originitePickups,
    ...level.invisibles,
    ...level.fallingTraps,
  ];

  it('has exact 360×27 rows, width, section metadata and required symbol counts', () => {
    expect(DECK_ROWS).toHaveLength(27);
    expect(new Set(DECK_ROWS.map((row) => row.length))).toEqual(new Set([360]));
    expect(DECK_LEVEL.width).toBe(360 * RULES.tile);
    expect(DECK_LEVEL.height).toBe(27 * RULES.tile);
    expect(DECK_SECTIONS).toEqual([
      { title: 'INTERIOR-01 · 舰体舱廊', zoneIndex: 0, startCol: 0, endCol: 119 },
      { title: 'ENGINEERING-02 · 工程部机库', zoneIndex: 1, startCol: 120, endCol: 239 },
      { title: 'UPPERDECK-03 · 露天阳光甲板', zoneIndex: 2, startCol: 240, endCol: 359 },
    ]);
    expect(DECK_LEVEL.originitePickups).toHaveLength(3);
    expect(DECK_LEVEL.checkpoints).toHaveLength(3);
    expect(DECK_LEVEL.invisibles.length).toBeGreaterThanOrEqual(3);
    expect(DECK_LEVEL.fallingTraps.length).toBeGreaterThanOrEqual(3);
    expect(DECK_LEVEL.sanityPickups).toHaveLength(3);
    expect(DECK_LEVEL.shieldPickups).toHaveLength(2);
    expect(DECK_LEVEL.elysium).toBeDefined();
    expect(DECK_LEVEL.thorns).toBeDefined();
    expect(DECK_LEVEL.closure).toBeDefined();
    expect(DECK_LEVEL.fakeGoal).toBeDefined();
    expect(DECK_LEVEL.lamps.length).toBeGreaterThan(0);
    expect(DECK_LEVEL.decoys.length).toBeGreaterThan(0);
  });

  it('places milestones left-to-right across the three biomes', () => {
    const { spawn, elysium, thorns, closure, fakeGoal, goal } = DECK_LEVEL;
    if (!elysium || !thorns || !closure || !fakeGoal) throw new Error('deck level requires E/T/C/D');
    expect(spawn.x).toBeLessThan(elysium.x);
    expect(elysium.x).toBeLessThan(thorns.x);
    expect(thorns.x).toBeLessThan(closure.x);
    expect(closure.x).toBeLessThan(fakeGoal.x);
    expect(fakeGoal.x).toBeLessThan(goal.x);
    expect((spawn.x + RULES.bodyWidth / 2) / RULES.tile).toBe(3.5);
    expect([elysium.x, thorns.x, closure.x, fakeGoal.x, goal.x].map((x) => x / RULES.tile))
      .toEqual([74, 96, 134, 306, 350]);
    expect(DECK_LEVEL.checkpoints.map((checkpoint) => checkpoint.x / RULES.tile)).toEqual([46, 124, 244]);
    const columns = (rects: readonly Rect[]) => rects.map((rect) => rect.x / RULES.tile).sort((a, b) => a - b);
    expect(columns(DECK_LEVEL.originitePickups)).toEqual([88, 196, 331]);
    expect(columns(DECK_LEVEL.sanityPickups)).toEqual([68, 212, 305]);
    expect(columns(DECK_LEVEL.shieldPickups)).toEqual([162, 268]);
    expect(columns(DECK_LEVEL.fallingTraps)).toEqual([166, 178, 286]);
    expect(columns(DECK_LEVEL.invisibles)).toEqual([27, 150, 287, 338]);
    for (const section of DECK_SECTIONS) {
      expect(section.startCol).toBeLessThanOrEqual(section.endCol);
    }
  });

  it('keeps spawn, goals, NPCs, pickups and traps off solids and hazards', () => {
    const spawnBody: Rect = { ...DECK_LEVEL.spawn, width: RULES.bodyWidth, height: RULES.bodyHeight };
    const markers = markerRects(DECK_LEVEL);
    for (const rect of [spawnBody, ...markers]) {
      expect(DECK_LEVEL.solids.some((solid) => overlaps(rect, solid))).toBe(false);
      expect(DECK_LEVEL.hazards.some((hazard) => overlaps(rect, hazard))).toBe(false);
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.width).toBeLessThanOrEqual(DECK_LEVEL.width);
      expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.y + rect.height).toBeLessThanOrEqual(DECK_LEVEL.height);
    }
    const decoysOverlapFake = DECK_LEVEL.decoys.some((decoy) => overlaps(decoy, DECK_LEVEL.fakeGoal!));
    expect(decoysOverlapFake).toBe(false);
  });

  it('builds the documented biome beats into the grid', () => {
    // 3-tile spike pits in Zone 0, 10-tile chasm in Zone 1, all-hazard drop under Zone 2.
    for (const [start, end] of [[16, 18], [26, 28], [38, 40], [146, 155], [204, 211]]) {
      for (let col = start; col <= end; col += 1) {
        expect(DECK_ROWS[25][col]).toBe('.');
        expect(DECK_ROWS[26][col]).toBe('^');
      }
    }
    // 8-tile bulkhead wall gates Zone 0's upper walkway.
    for (let row = 17; row <= 24; row += 1) {
      expect(DECK_ROWS[row][84]).toBe('#');
      expect(DECK_ROWS[row][85]).toBe('#');
    }
    expect(DECK_ROWS[16][96]).toBe('T');
    expect(DECK_ROWS[16][250]).toBe('#'); // solid sunlit deck
    expect(DECK_ROWS[15][244]).toBe('K');
    for (let col = 302; col <= 310; col += 1) expect(DECK_ROWS[16][col]).toBe('B');
    expect(DECK_ROWS[15][306]).toBe('D');
    expect(DECK_ROWS[23][305]).toBe('=');
    expect(DECK_ROWS[11][350]).toBe('G');
  });

  it('verifies jump, double-jump, dash and headwind reachability against the layout gaps', () => {
    const floorTop = 25 * RULES.tile;
    const standingHeadTop = floorTop - RULES.bodyHeight;

    // Basic capability envelope.
    const singleFull = maxRise(simulateJump());
    const singleShort = maxRise(simulateJump({ hold1: 1 }));
    expect(singleFull).toBeGreaterThan(4 * RULES.tile);
    expect(singleFull).toBeLessThan(6 * RULES.tile);
    expect(singleShort).toBeLessThan(4 * RULES.tile);
    const doubleJump = maxRise(simulateJump({ hasDoubleJump: true, secondJumpAt: 18 }));
    expect(doubleJump).toBeGreaterThan(8 * RULES.tile);
    expect(doubleJump).toBeGreaterThan(singleFull);

    // Invisible block above the 3-tile pit: short hop passes under, full jump bonks.
    const block = DECK_LEVEL.invisibles.find((item) => item.x === 27 * RULES.tile);
    if (!block) throw new Error('deck level requires invisible block at col 27');
    const blockBottom = block.y + block.height;
    const clearanceToBlock = standingHeadTop - blockBottom;
    expect(clearanceToBlock).toBeGreaterThan(4 * RULES.tile);
    expect(singleShort).toBeLessThan(clearanceToBlock);
    expect(singleFull).toBeGreaterThan(clearanceToBlock);
    const shortCross = travelAtRise(simulateJump({ hold1: 1 }), 0);
    expect(shortCross).toBeGreaterThan(3 * RULES.tile + RULES.bodyWidth);

    // Zone 0 wall: 8 tiles high, unreachable by single jump, reachable with double jump.
    const wallRise = floorTop - 17 * RULES.tile;
    expect(wallRise).toBe(8 * RULES.tile);
    expect(singleFull).toBeLessThan(wallRise);
    expect(doubleJump).toBeGreaterThan(wallRise);

    // 10-tile Zone 1 chasm: double jump + dash clears it comfortably.
    const chasmWidth = 10 * RULES.tile;
    const chasmCross = travelAtRise(
      simulateJump({ hasDoubleJump: true, secondJumpAt: 18, hasDash: true, dashAt: 36 }),
      0,
    );
    expect(chasmCross).toBeGreaterThan(chasmWidth + RULES.bodyWidth);

    // Zone 2 final ascent gap: 8 tiles wide while rising 4 tiles, even under headwind.
    const wind = -RULES.windForce * 60;
    const headwindCross = travelAtRise(
      simulateJump({ hasDoubleJump: true, secondJumpAt: 18, hasDash: true, dashAt: 36, windVx: wind }),
      4 * RULES.tile,
    );
    expect(headwindCross).toBeGreaterThan(8 * RULES.tile + RULES.bodyWidth);

    // Bonus Originite ledge: 8 tiles up with a 2-tile gap, reachable under headwind.
    const bonusLedgeRise = travelAtRise(
      simulateJump({ hasDoubleJump: true, secondJumpAt: 18, windVx: wind }),
      8 * RULES.tile,
    );
    expect(bonusLedgeRise).toBeGreaterThan(2 * RULES.tile + RULES.bodyWidth);

    // The final 5-tile summit gap needs less than a full double-jump range.
    const summitGap = travelAtRise(simulateJump({ hasDoubleJump: true, secondJumpAt: 18, windVx: wind }), 2 * RULES.tile);
    expect(summitGap).toBeGreaterThan(5 * RULES.tile + RULES.bodyWidth);
  });
});

describe('M3 cat animation state', () => {
  const base = { vx: 0, vy: 0, grounded: true, justLanded: false, justAirJumped: false, completed: false, dtMs: 16.7 };

  it('starts idle and flips facing only on horizontal input', () => {
    let state = createCatAnimState();
    expect(state).toEqual({ anim: 'idle', facing: 1, landTimer: 0, airJumpTimer: 0 });
    state = updateCatAnim(state, { ...base, vx: 210 });
    expect(state).toMatchObject({ anim: 'run', facing: 1 });
    state = updateCatAnim(state, { ...base, vx: -210 });
    expect(state).toMatchObject({ anim: 'run', facing: -1 });
    state = updateCatAnim(state, { ...base, vx: 0 });
    expect(state).toMatchObject({ anim: 'idle', facing: -1 });
  });

  it('maps vertical velocity to rise, apex and fall thresholds', () => {
    let state = updateCatAnim(createCatAnimState(), { ...base, grounded: false, vy: -91 });
    expect(state.anim).toBe('jump_rise');
    state = updateCatAnim(state, { ...base, grounded: false, vy: -90 });
    expect(state.anim).toBe('jump_apex');
    state = updateCatAnim(state, { ...base, grounded: false, vy: 90 });
    expect(state.anim).toBe('jump_apex');
    state = updateCatAnim(state, { ...base, grounded: false, vy: 91 });
    expect(state.anim).toBe('jump_fall');
  });

  it('holds air_jump and land timers, and lets run cut landing short', () => {
    let state = updateCatAnim(createCatAnimState(), { ...base, grounded: false, justAirJumped: true, vx: 210 });
    expect(state).toMatchObject({ anim: 'air_jump', airJumpTimer: 260 });
    state = updateCatAnim(state, { ...base, grounded: false, vx: 210, vy: -300, dtMs: 100 });
    expect(state).toMatchObject({ anim: 'air_jump', airJumpTimer: 160 });
    state = updateCatAnim(state, { ...base, grounded: false, vx: 210, vy: -300, dtMs: 200 });
    expect(state).toMatchObject({ anim: 'jump_rise', airJumpTimer: 0 });

    let landed = updateCatAnim(createCatAnimState(), { ...base, justLanded: true, dtMs: 16.7 });
    expect(landed).toMatchObject({ anim: 'land', landTimer: 140 });
    landed = updateCatAnim(landed, { ...base, dtMs: 100 });
    expect(landed).toMatchObject({ anim: 'land', landTimer: 40 });
    landed = updateCatAnim(landed, { ...base, dtMs: 50 });
    expect(landed).toMatchObject({ anim: 'idle', landTimer: 0 });

    const landingRun = updateCatAnim(createCatAnimState(), { ...base, vx: 210, justLanded: true });
    expect(landingRun).toMatchObject({ anim: 'run', landTimer: 140 });
  });

  it('cheers on completion regardless of velocity', () => {
    const state = updateCatAnim(createCatAnimState(), { ...base, completed: true, vx: 210, vy: 100 });
    expect(state).toMatchObject({ anim: 'cheer', facing: 1, landTimer: 0, airJumpTimer: 0 });
  });
});

describe('M3 story feed', () => {
  const keys = Object.keys(STORY_TRIGGERS) as StoryTriggerKey[];

  it('provides concise Chinese lines for every trigger including Greenhouse and Training', () => {
    expect(keys).toEqual(expect.arrayContaining([
      'start', 'elysium_near', 'elysium_rescue', 'thorns_cameo', 'decoy_trap', 'goal_doctor',
      'invisible_trap', 'checkpoint', 'closure_near', 'closure_gift', 'falling_trap',
      'sunlit_deck', 'fake_doctor', 'originite_pickup', 'sanity_pickup',
      'greenhouse_enter', 'training_enter',
    ]));
    expect(keys).toHaveLength(17);
    for (const key of keys) {
      const lines = STORY_TRIGGERS[key];
      expect(lines.length).toBeGreaterThan(0);
      if (key === 'fake_doctor' || key === 'goal_doctor') expect(lines).toHaveLength(2);
      else expect(lines).toHaveLength(1);
      for (const line of lines) {
        expect(line.text).toMatch(/[\u4e00-\u9fff]/);
        expect(line.text.length).toBeLessThanOrEqual(26);
        expect(line.durationMs).toBeGreaterThanOrEqual(2000);
        expect(line.durationMs).toBeLessThanOrEqual(2800);
        expect(line.speakerName.length).toBeGreaterThan(0);
        expect(line.speakerCode.length).toBeGreaterThan(0);
      }
    }
    expect(STORY_TRIGGERS.closure_gift[0]).toMatchObject({
      speaker: 'closure', speakerName: '可露希尔', speakerCode: 'CLOSURE',
    });
    expect(STORY_TRIGGERS.closure_gift[0].text).toContain('冲刺器');
    expect(STORY_TRIGGERS.fake_doctor[0].text).toContain('等身立牌');
    expect(STORY_TRIGGERS.goal_doctor[0].speaker).toBe('doctor');
    expect(STORY_TRIGGERS.goal_doctor[1].speaker).toBe('kaltsit');
  });

  it('dedupes triggers per run and schedules sequential lines', () => {
    let feed = createStoryFeed();
    expect(getActiveStoryLine(feed, 0)).toBeUndefined();
    feed = triggerStory(feed, 'start', 1000);
    expect(feed.triggered).toEqual(['start']);
    expect(getActiveStoryLine(feed, 999)).toBeUndefined();
    expect(getActiveStoryLine(feed, 1000)?.id).toBe('start-1');
    const startEnd = STORY_TRIGGERS.start[0].durationMs;
    expect(getActiveStoryLine(feed, 1000 + startEnd)).toBeUndefined();
    expect(triggerStory(feed, 'start', 5000)).toBe(feed);

    const total = STORY_TRIGGERS.start.reduce((sum, line) => sum + line.durationMs, 0);
    const next = triggerStory(feed, 'elysium_near', 1000);
    expect(next.entries[1].startsAt).toBe(1000 + total);
    expect(getActiveStoryLine(next, 1000 + total)?.id).toBe('elysium-near-1');
    expect(triggerStory(createStoryFeed(), 'start', 0).triggered).toEqual(['start']);
  });

  it('returns undefined after all lines expire', () => {
    const feed = triggerStory(createStoryFeed(), 'thorns_cameo', 0);
    const total = STORY_TRIGGERS.thorns_cameo.reduce((sum, line) => sum + line.durationMs, 0);
    expect(getActiveStoryLine(feed, total - 1)).toBeDefined();
    expect(getActiveStoryLine(feed, total)).toBeUndefined();
  });
});

describe('M3 nine-room interconnected world', () => {
  const roomList = WORLD_ROOM_LIST;
  const bodyOf = (spawn: Readonly<{ x: number; y: number }>): Rect => ({
    x: spawn.x, y: spawn.y, width: RULES.bodyWidth, height: RULES.bodyHeight,
  });
  const separated = (a: Rect, b: Rect, gap = 16): boolean => (
    a.x + a.width <= b.x - gap
    || b.x + b.width <= a.x - gap
    || a.y + a.height <= b.y - gap
    || b.y + b.height <= a.y - gap
  );
  const supportedBelow = (level: RoomLevel, body: Rect): boolean => {
    const feet = body.y + body.height;
    return [...level.solids, ...level.platforms].some((surface) => (
      surface.x < body.x + body.width
      && surface.x + surface.width > body.x
      && surface.y >= feet - 0.01
      && surface.y <= feet + 48
    ));
  };

  it('parses all nine rooms with exact metadata and global marker totals', () => {
    expect(roomList).toHaveLength(9);
    expect(roomList.map((room) => room.id)).toEqual([
      'med_corridor', 'central_hub', 'signal_shaft', 'lower_cargo', 'closure_workshop',
      'greenhouse', 'training_room', 'sunlit_west', 'sunlit_bow',
    ]);
    for (const room of roomList) {
      expect(WORLD_ROOMS[room.id]).toBe(room);
      expect(room.level.height).toBe(RULES.height);
      const cols = room.level.width / RULES.tile;
      expect(cols).toBeGreaterThanOrEqual(72);
      expect(cols).toBeLessThanOrEqual(120);
      expect(room.level.width % RULES.tile).toBe(0);
    }
    expect(WORLD_ROOMS.med_corridor).toMatchObject({
      title: 'MED-01 · 医务室逃脱廊', shortLabel: '医务室', theme: 'interior',
      gridX: 0, gridY: 2, gridW: 2, gridH: 1,
    });
    expect(WORLD_ROOMS.central_hub).toMatchObject({
      title: 'HUB-02 · 舰体中层枢纽', shortLabel: '主枢纽', theme: 'interior',
      gridX: 2, gridY: 1, gridW: 2, gridH: 2,
    });
    expect(WORLD_ROOMS.signal_shaft).toMatchObject({
      title: 'SIGNAL-03 · 外廊信号桁架', shortLabel: '信号桁架', theme: 'hangar',
      gridX: 4, gridY: 2, gridW: 2, gridH: 1,
    });
    expect(WORLD_ROOMS.lower_cargo).toMatchObject({
      title: 'CARGO-04 · 底层动力货舱', shortLabel: '底层货舱', theme: 'cargo',
      gridX: 2, gridY: 3, gridW: 2, gridH: 1,
    });
    expect(WORLD_ROOMS.closure_workshop).toMatchObject({
      title: 'WORKSHOP-05 · 可露希尔工坊', shortLabel: '可露希尔工坊', theme: 'workshop',
      gridX: 4, gridY: 3, gridW: 2, gridH: 1,
    });
    expect(WORLD_ROOMS.greenhouse).toMatchObject({
      title: 'BIO-06 · 生态植物温室', shortLabel: '植物温室', theme: 'greenhouse',
      gridX: 0, gridY: 1, gridW: 2, gridH: 1, enterStory: 'greenhouse_enter', hasWind: false,
    });
    expect(WORLD_ROOMS.training_room).toMatchObject({
      title: 'TRAIN-07 · 舰桥训练中枢', shortLabel: '训练中枢', theme: 'training',
      gridX: 4, gridY: 1, gridW: 2, gridH: 1, enterStory: 'training_enter', hasWind: false,
    });
    expect(WORLD_ROOMS.sunlit_west).toMatchObject({
      title: 'UPPERDECK-08 · 露天阳光甲板', shortLabel: '阳光甲板', theme: 'sunlit',
      gridX: 2, gridY: 0, gridW: 2, gridH: 1, enterStory: 'sunlit_deck', hasWind: true,
    });
    expect(WORLD_ROOMS.sunlit_bow).toMatchObject({
      title: 'BOW-09 · 舰首晴空吊臂', shortLabel: '舰首吊臂', theme: 'sunlit',
      gridX: 4, gridY: 0, gridW: 2, gridH: 1, hasWind: true,
    });

    const levels = roomList.map((room) => room.level);
    const count = (pick: (level: RoomLevel) => number) => levels.reduce((sum, level) => sum + pick(level), 0);
    expect(count((level) => (level.spawn ? 1 : 0))).toBe(1);
    expect(count((level) => (level.goal ? 1 : 0))).toBe(1);
    expect(count((level) => (level.elysium ? 1 : 0))).toBe(1);
    expect(count((level) => (level.thorns ? 1 : 0))).toBe(1);
    expect(count((level) => (level.closure ? 1 : 0))).toBe(1);
    expect(count((level) => (level.fakeGoal ? 1 : 0))).toBe(1);
    expect(count((level) => level.checkpoints.length)).toBe(3);
    expect(count((level) => level.originitePickups.length)).toBe(6);
    expect(TOTAL_ORIGINITE_COUNT).toBe(6);
    expect(WORLD_ROOMS.med_corridor.level.spawn).toBeDefined();
    expect(WORLD_ROOMS.sunlit_bow.level.goal).toBeDefined();
    expect(WORLD_ROOMS.signal_shaft.level.elysium).toBeDefined();
    expect(WORLD_ROOMS.training_room.level.thorns).toBeDefined();
    expect(WORLD_ROOMS.closure_workshop.level.closure).toBeDefined();
    expect(WORLD_ROOMS.sunlit_west.level.fakeGoal).toBeDefined();
    expect(roomList.filter((room) => room.hasWind).map((room) => room.id).sort())
      .toEqual(['sunlit_bow', 'sunlit_west']);
    expect(INITIAL_ROOM_ID).toBe('med_corridor');
  });

  it('keeps minimap grid cells inside 6×4, non-overlapping and aligned with every exit', () => {
    for (const room of roomList) {
      expect(room.gridX).toBeGreaterThanOrEqual(0);
      expect(room.gridY).toBeGreaterThanOrEqual(0);
      expect(room.gridX + room.gridW).toBeLessThanOrEqual(6);
      expect(room.gridY + room.gridH).toBeLessThanOrEqual(4);
      for (const other of roomList) {
        if (other === room) continue;
        const overlapX = room.gridX < other.gridX + other.gridW && room.gridX + room.gridW > other.gridX;
        const overlapY = room.gridY < other.gridY + other.gridH && room.gridY + room.gridH > other.gridY;
        expect(overlapX && overlapY).toBe(false);
      }
      for (const exit of room.exits) {
        const target = WORLD_ROOMS[exit.targetRoom];
        if (exit.side === 'left') expect(target.gridX + target.gridW).toBe(room.gridX);
        if (exit.side === 'right') expect(target.gridX).toBe(room.gridX + room.gridW);
        if (exit.side === 'top') expect(target.gridY + target.gridH).toBe(room.gridY);
        if (exit.side === 'bottom') expect(target.gridY).toBe(room.gridY + room.gridH);
      }
    }
  });

  it('keeps the world connected from the first room and able to return to the hub', () => {
    const neighbors = new Map<RoomId, Set<RoomId>>();
    for (const room of roomList) neighbors.set(room.id, new Set());
    for (const room of roomList) {
      for (const exit of room.exits) {
        expect(WORLD_ROOMS[exit.targetRoom]).toBeDefined();
        neighbors.get(room.id)!.add(exit.targetRoom);
      }
    }
    const reachableFrom = (start: RoomId): Set<RoomId> => {
      const seen = new Set<RoomId>([start]);
      const queue: RoomId[] = [start];
      while (queue.length > 0) {
        const current = queue.shift()!;
        for (const next of neighbors.get(current) ?? []) {
          if (seen.has(next)) continue;
          seen.add(next);
          queue.push(next);
        }
      }
      return seen;
    };
    const fromStart = reachableFrom(INITIAL_ROOM_ID);
    for (const room of roomList) expect(fromStart.has(room.id)).toBe(true);
    for (const room of roomList) expect(reachableFrom(room.id).has('central_hub')).toBe(true);
    for (const room of roomList) {
      if (room.id === 'central_hub') continue;
      expect(neighbors.get(room.id)!.size).toBeGreaterThan(0);
    }
  });

  it('guarantees safe target spawns and unblocked edge zones for every exit', () => {
    for (const room of roomList) {
      for (const exit of room.exits) {
        const target = WORLD_ROOMS[exit.targetRoom];
        expect(target).toBeDefined();
        const spawn = bodyOf(exit.targetSpawn);
        expect(spawn.x).toBeGreaterThanOrEqual(0);
        expect(spawn.y).toBeGreaterThanOrEqual(0);
        expect(spawn.x + spawn.width).toBeLessThanOrEqual(target.level.width);
        expect(spawn.y + spawn.height).toBeLessThanOrEqual(target.level.height);
        expect(target.level.solids.some((solid) => overlaps(spawn, solid))).toBe(false);
        expect(target.level.hazards.some((hazard) => overlaps(spawn, hazard))).toBe(false);
        for (const targetExit of target.exits) {
          expect(overlaps(spawn, targetExit.zone)).toBe(false);
          expect(separated(spawn, targetExit.zone, 16)).toBe(true);
        }
        expect(supportedBelow(target.level, spawn)).toBe(true);
        expect(room.level.solids.some((solid) => overlaps(solid, exit.zone))).toBe(false);

        const zone = exit.zone;
        expect(zone.x).toBeGreaterThanOrEqual(0);
        expect(zone.y).toBeGreaterThanOrEqual(0);
        expect(zone.x + zone.width).toBeLessThanOrEqual(room.level.width);
        expect(zone.y + zone.height).toBeLessThanOrEqual(room.level.height);
        if (exit.side === 'left') {
          expect(zone.x).toBe(0);
          expect(zone.width).toBe(16);
        } else if (exit.side === 'right') {
          expect(zone.x).toBe(room.level.width - 16);
          expect(zone.width).toBe(16);
        } else if (exit.side === 'top') {
          expect(zone.y).toBe(0);
          expect(zone.height).toBe(20);
        } else {
          expect(zone.y).toBe(RULES.height - 22);
          expect(zone.height).toBe(22);
        }
      }
    }
  });

  it('provides reachable landing surfaces below every top exit and keeps sunlit bottom rows empty', () => {
    const singleRise = maxRise(simulateJump());
    for (const room of roomList) {
      for (const exit of room.exits) {
        if (exit.side !== 'top') continue;
        const zone = exit.zone;
        const landing = [...room.level.solids, ...room.level.platforms].find((surface) => (
          surface.x < zone.x + zone.width
          && surface.x + surface.width > zone.x
          && surface.y > zone.y + zone.height
          && surface.y - RULES.bodyHeight - singleRise <= zone.y + zone.height
        ));
        expect(landing).toBeDefined();
      }
    }
    for (const id of ['sunlit_west', 'sunlit_bow'] as const) {
      const level = WORLD_ROOMS[id].level;
      const bottomRow: Rect = { x: 0, y: 26 * RULES.tile, width: level.width, height: RULES.tile };
      expect(level.solids.some((solid) => overlaps(solid, bottomRow))).toBe(false);
      expect(level.hazards.some((hazard) => overlaps(hazard, bottomRow))).toBe(false);
    }
  });

  it('validates parseRoom shapes, optional markers, checkpoint sorting and spawn overlap', () => {
    const noMarkers = SANDBOX_ROWS.map((row) => row.replace('S', '.').replace('G', '.'));
    const bare = parseRoom(noMarkers);
    expect(bare.spawn).toBeUndefined();
    expect(bare.goal).toBeUndefined();
    expect(bare.width).toBe(RULES.width);
    expect(() => parseRoom(SANDBOX_ROWS.slice(1))).toThrow('48 × 27');
    expect(() => parseRoom(SANDBOX_ROWS.map((row) => row.slice(1)))).toThrow('48 × 27');
    const badChar = [...SANDBOX_ROWS] as string[];
    badChar[0] = `X${badChar[0].slice(1)}`;
    expect(() => parseRoom(badChar)).toThrow('未实现');

    const emptyRows = Array.from({ length: 27 }, () => '.'.repeat(48));
    const checkpointRows = emptyRows.map((row, index) => (
      index === 23 ? `${'.'.repeat(5)}K${'.'.repeat(24)}K${'.'.repeat(17)}` : row
    ));
    const sorted = parseRoom(checkpointRows);
    expect(sorted.checkpoints.map((checkpoint) => checkpoint.x)).toEqual([5 * RULES.tile, 30 * RULES.tile]);

    const overlapRows = emptyRows.map((row, index) => (
      index === 23 ? `${'.'.repeat(5)}S#${row.slice(7)}` : row
    ));
    expect(() => parseRoom(overlapRows)).toThrow('出生点');
  });
});

describe('M3 multi-room run progress', () => {
  it('tracks room entry, visit flags and zone metadata without duplicates', () => {
    const start = enterRoom(createRun(), 'med_corridor', 'MED-01 · 医务室逃脱廊', 0);
    expect(createRun().currentRoomId).toBe('med_corridor');
    expect(start.visitedRooms).toEqual(['med_corridor']);
    const hub = enterRoom(start, 'central_hub', 'HUB-02 · 舰体中层枢纽', 0);
    expect(hub).toMatchObject({
      currentRoomId: 'central_hub', sectionTitle: 'HUB-02 · 舰体中层枢纽', zoneIndex: 0,
      visitedRooms: ['med_corridor', 'central_hub'],
    });
    expect(enterRoom(hub, 'central_hub', 'HUB-02 · 舰体中层枢纽', 0)).toBe(hub);
    const back = enterRoom(hub, 'med_corridor', 'MED-01 · 医务室逃脱廊', 0);
    expect(back.visitedRooms).toEqual(['med_corridor', 'central_hub']);
    const greenhouse = enterRoom(back, 'greenhouse', 'BIO-06 · 生态植物温室', 1);
    expect(greenhouse.visitedRooms).toEqual(['med_corridor', 'central_hub', 'greenhouse']);
    expect(greenhouse.visitedGreenhouse).toBe(true);
    expect(greenhouse.visitedTraining).toBe(false);
    const training = enterRoom(greenhouse, 'training_room', 'TRAIN-07 · 舰桥训练中枢', 2);
    expect(training).toMatchObject({
      currentRoomId: 'training_room', zoneIndex: 2,
      visitedGreenhouse: true, visitedTraining: true,
    });
    expect(training.visitedRooms).toEqual(['med_corridor', 'central_hub', 'greenhouse', 'training_room']);
  });

  it('collects each originite by room-qualified id once and keeps the count in sync', () => {
    const base = createRun();
    const first = collectOriginiteById(base, 'med_corridor:0');
    expect(first).toMatchObject({ originiteCount: 1, collectedOriginiteIds: ['med_corridor:0'] });
    expect(collectOriginiteById(first, 'med_corridor:0')).toBe(first);
    const second = collectOriginiteById(first, 'greenhouse:0');
    expect(second).toMatchObject({ originiteCount: 2, collectedOriginiteIds: ['med_corridor:0', 'greenhouse:0'] });
    expect(second.totalOriginite).toBe(6);
    expect(second.originiteCount).toBe(second.collectedOriginiteIds.length);
    expect(collectOriginiteById(collectOriginiteById(second, 'training_room:0'), 'training_room:0').originiteCount).toBe(3);
  });

  it('records checkpoint room and position and allows switching checkpoints', () => {
    const base = createRun();
    const lower = activateRoomCheckpoint(base, 1, 'lower_cargo', { x: 240, y: 358 });
    expect(lower).toMatchObject({
      checkpointIndex: 1,
      checkpointRoomId: 'lower_cargo', checkpointPos: { x: 240, y: 358 },
    });
    expect(activateRoomCheckpoint(lower, 1, 'lower_cargo', { x: 240, y: 358 })).toBe(lower);
    const hub = activateRoomCheckpoint(
      enterRoom(lower, 'central_hub', 'HUB-02 · 舰体中层枢纽', 0),
      0,
      'central_hub',
      { x: 640, y: 228 },
    );
    expect(hub).toMatchObject({
      checkpointIndex: 0, checkpointRoomId: 'central_hub', checkpointPos: { x: 640, y: 228 },
    });
    expect(lower).toMatchObject({ checkpointIndex: 1, checkpointRoomId: 'lower_cargo' });
    const kept = retryRun(enterRoom(hub, 'sunlit_west', 'UPPERDECK-08 · 露天阳光甲板', 2));
    expect(kept).toMatchObject({
      checkpointRoomId: 'central_hub', checkpointPos: { x: 640, y: 228 },
      currentRoomId: 'sunlit_west', visitedRooms: ['med_corridor', 'central_hub', 'sunlit_west'],
    });
  });
});

describe('M3 world physical reachability', () => {
  const wind = -RULES.windForce * 60;

  it('covers single-jump tutorial beats while locking high shortcuts behind double jump', () => {
    const single = simulateJump();
    const singleRise = maxRise(single);
    expect(singleRise).toBeGreaterThan(5 * RULES.tile);
    expect(singleRise).toBeLessThan(6 * RULES.tile);

    // 医务室教学坑为 2 格宽，单跳稳过。
    expect(travelAtRise(single, 0)).toBeGreaterThan(2 * RULES.tile + RULES.bodyWidth);
    // 医务室源石高台距地面 8 格，单跳够不到，二段跳可达。
    const shelfRise = 8 * RULES.tile;
    expect(singleRise).toBeLessThan(shelfRise);
    const doubleJump = maxRise(simulateJump({ hasDoubleJump: true, secondJumpAt: 18 }));
    expect(doubleJump).toBeGreaterThan(shelfRise);
    expect(doubleJump).toBeGreaterThan(8 * RULES.tile);
    // 底层货舱源石高台 7 格，单跳失败，二段跳可达。
    expect(singleRise).toBeLessThan(7 * RULES.tile);
    expect(doubleJump).toBeGreaterThan(7 * RULES.tile);
  });

  it('clears the signal invisible-block pit with a short hop and bonks a full jump', () => {
    const signal = WORLD_ROOMS.signal_shaft.level;
    const invisible = signal.invisibles[0];
    expect(invisible).toBeDefined();
    const standingHeadTop = 24 * RULES.tile - RULES.bodyHeight;
    const clearanceToBlock = standingHeadTop - (invisible.y + invisible.height);
    const singleShort = simulateJump({ hold1: 1 });
    expect(clearanceToBlock).toBeGreaterThan(4 * RULES.tile);
    expect(maxRise(singleShort)).toBeLessThan(clearanceToBlock);
    expect(maxRise(simulateJump())).toBeGreaterThan(clearanceToBlock);
    expect(travelAtRise(singleShort, 0)).toBeGreaterThan(3 * RULES.tile + RULES.bodyWidth);
    const sunlitInvisible = WORLD_ROOMS.sunlit_west.level.invisibles[0];
    expect(sunlitInvisible).toBeDefined();
    const windShort = simulateJump({ hold1: 1, windVx: wind });
    expect(travelAtRise(windShort, 0)).toBeGreaterThan(3 * RULES.tile);
  });

  it('strictly blocks 19-tile dash gaps against optimal double-jump-only attempts, while dash clears them', () => {
    const ledgeRise = 8 * RULES.tile;
    expect(maxRise(simulateJump())).toBeLessThan(ledgeRise);
    const dj = simulateJump({ hasDoubleJump: true, secondJumpAt: 18 });
    expect(maxRise(dj)).toBeGreaterThan(ledgeRise);

    const dashGapPx = 19 * RULES.tile;
    const coyoteBonus = 4 * RULES.runSpeed + RULES.bodyWidth;

    // 穷举所有合法的二段跳起跳时机（含土狼跳+碰撞盒宽），证明纯二段跳绝对跨不过 19 格平地与 19 格抬升 2 格断崖
    let optimalDjFlat = 0;
    let optimalDjRise32 = 0;
    for (let secondAt = 6; secondAt <= 60; secondAt += 1) {
      const pts = simulateJump({ hasDoubleJump: true, secondJumpAt: secondAt });
      const flat = travelAtRise(pts, 0);
      const rise32 = travelAtRise(pts, 2 * RULES.tile);
      if (Number.isFinite(flat)) optimalDjFlat = Math.max(optimalDjFlat, flat);
      if (Number.isFinite(rise32)) optimalDjRise32 = Math.max(optimalDjRise32, rise32);
    }
    expect(optimalDjFlat + coyoteBonus).toBeLessThan(dashGapPx);
    expect(optimalDjRise32 + coyoteBonus).toBeLessThan(dashGapPx);

    // 开启冲刺后，平地与抬升 2 格均可稳定越过 19 格断崖
    const dashPts = simulateJump({ hasDoubleJump: true, secondJumpAt: 32, hasDash: true, dashAt: 52 });
    expect(travelAtRise(dashPts, 0) + RULES.bodyWidth).toBeGreaterThan(dashGapPx + 32);
    expect(travelAtRise(dashPts, 2 * RULES.tile) + RULES.bodyWidth).toBeGreaterThan(dashGapPx + 24);
  });

  it('handles headwind 19-tile sunlit abyss with dash and halves cooldown with Destreza', () => {
    const dashGapPx = 19 * RULES.tile;
    const djDashWind = simulateJump({
      hasDoubleJump: true,
      secondJumpAt: 32,
      hasDash: true,
      dashAt: 52,
      windVx: wind,
    });
    expect(travelAtRise(djDashWind, 0) + RULES.bodyWidth).toBeGreaterThan(dashGapPx);

    // 验证棘刺【至高之术】将冲刺冷却缩短为 RULES.destrezaDashCooldownFrames
    const started = decideMovement(
      createMovement(),
      { ...idle, dashPressed: true },
      true,
      0,
      false,
      { hasDash: true, dashCooldownFrames: RULES.destrezaDashCooldownFrames },
    );
    expect(started.state.dashCooldown).toBe(RULES.destrezaDashCooldownFrames);
    expect(RULES.destrezaDashCooldownFrames).toBeLessThan(RULES.dashCooldownFrames);
  });
});
