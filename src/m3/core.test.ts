import { describe, expect, it } from 'vitest';
import { createCatAnimState, updateCatAnim } from './core/animation';
import { createInput, KEY_ACTIONS, type InputFrame } from './core/input';
import { createFixedLoop } from './core/loop';
import { createMovement, decideMovement, type MovementOptions } from './core/movement';
import {
  activateCheckpoint,
  applyDamage,
  collectOriginite,
  createRun,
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
import { overlaps, parseLevel, type Rect } from './world/level';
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
      totalOriginite: 3,
      checkpointIndex: -1,
      zoneIndex: 0,
      sectionTitle: 'INTERIOR-01 · 舰体舱廊',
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
      totalOriginite: 3,
      checkpointIndex: -1,
      zoneIndex: 0,
      sectionTitle: 'INTERIOR-01 · 舰体舱廊',
    });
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

    expect(markThornsMet(base).metThorns).toBe(true);
    const thorns = markThornsMet(base);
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
      status: 'playing', hp: 3, maxHp: 3,
      hasDoubleJump: true, hasDash: true, rescuedElysium: true, metClosure: true,
      metThorns: true, hitFakeGoal: true, originiteCount: 1, checkpointIndex: 2,
      recallCount: 1, zoneIndex: 2, sectionTitle: 'UPPERDECK-03 · 露天阳光甲板', shield: 1,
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

  it('provides Chinese lines for every trigger including Closure and new events', () => {
    expect(keys).toEqual(expect.arrayContaining([
      'start', 'elysium_near', 'elysium_rescue', 'thorns_cameo', 'decoy_trap', 'goal_doctor',
      'invisible_trap', 'checkpoint', 'closure_near', 'closure_gift', 'falling_trap',
      'sunlit_deck', 'fake_doctor', 'originite_pickup', 'sanity_pickup',
    ]));
    expect(keys).toHaveLength(15);
    for (const key of keys) {
      expect(STORY_TRIGGERS[key].length).toBeGreaterThan(0);
      for (const line of STORY_TRIGGERS[key]) {
        expect(line.text).toMatch(/[\u4e00-\u9fff]/);
        expect(line.durationMs).toBeGreaterThan(0);
        expect(line.speakerName.length).toBeGreaterThan(0);
        expect(line.speakerCode.length).toBeGreaterThan(0);
      }
    }
    expect(STORY_TRIGGERS.closure_gift[0]).toMatchObject({
      speaker: 'closure', speakerName: '可露希尔', speakerCode: 'CLOSURE',
    });
    expect(STORY_TRIGGERS.closure_gift[0].text).toContain('冲刺推进器');
    expect(STORY_TRIGGERS.fake_doctor[0].text).toContain('纸板立牌');
  });

  it('dedupes triggers per run and schedules sequential lines', () => {
    let feed = createStoryFeed();
    expect(getActiveStoryLine(feed, 0)).toBeUndefined();
    feed = triggerStory(feed, 'start', 1000);
    expect(feed.triggered).toEqual(['start']);
    expect(getActiveStoryLine(feed, 999)).toBeUndefined();
    expect(getActiveStoryLine(feed, 1000)?.id).toBe('start-1');
    const startEnd = STORY_TRIGGERS.start[0].durationMs;
    expect(getActiveStoryLine(feed, 1000 + startEnd)?.id).toBe('start-2');
    expect(triggerStory(feed, 'start', 5000)).toBe(feed);

    const total = STORY_TRIGGERS.start.reduce((sum, line) => sum + line.durationMs, 0);
    const next = triggerStory(feed, 'elysium_near', 1000);
    expect(next.entries[2].startsAt).toBe(1000 + total);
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
