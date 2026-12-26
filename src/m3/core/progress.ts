import { RULES } from './rules';

export type Run = Readonly<{
  status: 'playing' | 'recalled' | 'complete';
  hp: number;
  maxHp: number;
  shield: number;
  hasDoubleJump: boolean;
  hasDash: boolean;
  recallCount: number;
  rescuedElysium: boolean;
  metThorns: boolean;
  metClosure: boolean;
  hitFakeGoal: boolean;
  originiteCount: number;
  totalOriginite: number;
  checkpointIndex: number;
  zoneIndex: 0 | 1 | 2;
  sectionTitle: string;
}>;

export function createRun(totalOriginite = 3): Run {
  return {
    status: 'playing',
    hp: RULES.maxHp,
    maxHp: RULES.maxHp,
    shield: 0,
    hasDoubleJump: false,
    hasDash: false,
    recallCount: 0,
    rescuedElysium: false,
    metThorns: false,
    metClosure: false,
    hitFakeGoal: false,
    originiteCount: 0,
    totalOriginite,
    checkpointIndex: -1,
    zoneIndex: 0,
    sectionTitle: 'INTERIOR-01 · 舰体舱廊',
  };
}

export function finishStep(run: Run, failed: boolean, reachedGoal: boolean): Run {
  if (run.status !== 'playing') return run;
  let status: Run['status'] = 'playing';
  if (failed) status = 'recalled';
  else if (reachedGoal) status = 'complete';
  return {
    ...run,
    status,
    recallCount: run.recallCount + Number(failed),
  };
}

export type DamageResult = Readonly<{ run: Run; absorbedByShield: boolean; recalled: boolean }>;

export function applyDamage(run: Run, amount = 1): DamageResult {
  if (run.status !== 'playing') return { run, absorbedByShield: false, recalled: false };
  if (run.shield > 0) {
    return { run: { ...run, shield: run.shield - 1 }, absorbedByShield: true, recalled: false };
  }
  const nextHp = Math.max(0, run.hp - amount);
  if (nextHp === 0) {
    return {
      run: { ...run, hp: 0, status: 'recalled', recallCount: run.recallCount + 1 },
      absorbedByShield: false,
      recalled: true,
    };
  }
  return { run: { ...run, hp: nextHp }, absorbedByShield: false, recalled: false };
}

export type HealResult = Readonly<{ run: Run; granted: 'hp' | 'shield' | 'none' }>;

export function healOrShield(run: Run): HealResult {
  if (run.hp < run.maxHp) return { run: { ...run, hp: run.hp + 1 }, granted: 'hp' };
  if (run.shield < 2) return { run: { ...run, shield: run.shield + 1 }, granted: 'shield' };
  return { run, granted: 'none' };
}

export function grantShield(run: Run): Run {
  const shield = Math.min(2, run.shield + 1);
  return shield === run.shield ? run : { ...run, shield };
}

export function retryRun(run: Run): Run {
  return { ...run, status: 'playing', hp: run.maxHp };
}

export function unlockDoubleJump(run: Run): Run {
  if (run.hasDoubleJump && run.rescuedElysium) return run;
  return { ...run, hasDoubleJump: true, rescuedElysium: true };
}

export function unlockClosureGear(run: Run): Run {
  if (run.hasDash && run.metClosure) return run;
  const first = !run.metClosure;
  return {
    ...run,
    hasDash: true,
    metClosure: true,
    ...(first ? { shield: Math.min(2, run.shield + 1) } : {}),
  };
}

export function markThornsMet(run: Run): Run {
  if (run.metThorns) return run;
  return { ...run, metThorns: true };
}

export function markFakeGoalHit(run: Run): Run {
  if (run.hitFakeGoal) return run;
  return { ...run, hitFakeGoal: true };
}

export function collectOriginite(run: Run): Run {
  return { ...run, originiteCount: run.originiteCount + 1 };
}

export function activateCheckpoint(run: Run, index: number): Run {
  if (index <= run.checkpointIndex) return run;
  return { ...run, checkpointIndex: index };
}

export function setSection(run: Run, title: string, zoneIndex: 0 | 1 | 2): Run {
  if (run.sectionTitle === title && run.zoneIndex === zoneIndex) return run;
  return { ...run, sectionTitle: title, zoneIndex };
}

export function setSectionTitle(run: Run, title: string): Run {
  if (run.sectionTitle === title) return run;
  return { ...run, sectionTitle: title };
}
