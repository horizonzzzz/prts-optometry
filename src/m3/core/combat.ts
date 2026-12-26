import { overlaps } from '../world/level';
import type { Rect } from '../world/level';

export type SlashDirection = 'left' | 'right' | 'down';

export type CombatState = {
  activeFrames: number;
  cooldownFrames: number;
  dir: SlashDirection;
  hitIds: readonly string[];
};

export type CombatModifiers = Readonly<{
  damageBonus?: number;
  rangeMultiplier?: number;
  cooldownFrames?: number;
}>;

export type CombatConstants = Readonly<{
  slashActiveFrames: number;
  slashCooldownFrames: number;
  fastSlashCooldownFrames: number;
  extendedRangeMultiplier: number;
  horizWidth: number;
  horizHeight: number;
  downWidth: number;
  downHeight: number;
  pogoBounceVy: number;
  enemyKnockbackVx: number;
  enemyHitstunFrames: number;
  enemyRespawnFrames: number;
  prankTriggerDistPx: number;
  bombFuseFrames: number;
  bombBlastFrames: number;
  bombBlastRadius: number;
  bombTriggerDistPx: number;
  bombPuntVx: number;
  droneWidth: number;
  droneHeight: number;
  droneMaxHp: number;
  droneSpeed: number;
  droneFireIntervalFrames: number;
  droneChargeFrames: number;
  droneDetectDistPx: number;
  orbSpeed: number;
  orbDeflectMultiplier: number;
  orbRadius: number;
  orbLifeFrames: number;
}>;

export const COMBAT_RULES: CombatConstants = Object.freeze({
  slashActiveFrames: 9,
  slashCooldownFrames: 16,
  fastSlashCooldownFrames: 8,
  extendedRangeMultiplier: 1.45,
  horizWidth: 30,
  horizHeight: 20,
  downWidth: 26,
  downHeight: 26,
  pogoBounceVy: -510,
  enemyKnockbackVx: 180,
  enemyHitstunFrames: 12,
  enemyRespawnFrames: 180,
  prankTriggerDistPx: 96,
  bombFuseFrames: 40,
  bombBlastFrames: 14,
  bombBlastRadius: 52,
  bombTriggerDistPx: 88,
  bombPuntVx: 240,
  droneWidth: 26,
  droneHeight: 18,
  droneMaxHp: 2,
  droneSpeed: 54,
  droneFireIntervalFrames: 110,
  droneChargeFrames: 24,
  droneDetectDistPx: 300,
  orbSpeed: 195,
  orbDeflectMultiplier: 1.65,
  orbRadius: 6,
  orbLifeFrames: 190,
});

export function createCombatState(): CombatState {
  return { activeFrames: 0, cooldownFrames: 0, dir: 'right', hitIds: [] };
}

export function stepCombat(
  prev: CombatState,
  params: { attackPressed: boolean; down: boolean; grounded: boolean; facing: 1 | -1; cooldownFrames?: number },
): { state: CombatState; justStarted: boolean; dir: SlashDirection | null } {
  if (prev.activeFrames === 0 && prev.cooldownFrames === 0 && params.attackPressed) {
    const dir: SlashDirection = !params.grounded && params.down
      ? 'down'
      : params.facing === 1 ? 'right' : 'left';
    const cooldownFrames = params.cooldownFrames ?? COMBAT_RULES.slashCooldownFrames;
    const activeFrames = Math.min(COMBAT_RULES.slashActiveFrames, cooldownFrames);
    return {
      state: {
        activeFrames,
        cooldownFrames,
        dir,
        hitIds: [],
      },
      justStarted: true,
      dir,
    };
  }

  const activeFrames = prev.activeFrames > 0 ? prev.activeFrames - 1 : 0;
  const cooldownFrames = prev.cooldownFrames > 0 ? prev.cooldownFrames - 1 : 0;
  return {
    state: {
      activeFrames,
      cooldownFrames,
      dir: prev.dir,
      hitIds: activeFrames > 0 ? prev.hitIds : [],
    },
    justStarted: false,
    dir: null,
  };
}

export function getSlashHitbox(playerRect: Rect, state: CombatState, rangeMultiplier = 1): Rect | null {
  if (state.activeFrames <= 0) return null;
  const scale = Math.max(1, rangeMultiplier);
  const horizWidth = Math.round(COMBAT_RULES.horizWidth * scale);
  const horizHeight = Math.round(COMBAT_RULES.horizHeight * scale);
  const downWidth = Math.round(COMBAT_RULES.downWidth * scale);
  const downHeight = Math.round(COMBAT_RULES.downHeight * scale);
  const horizOffsetY = Math.round((playerRect.height - horizHeight) / 2);
  if (state.dir === 'right') {
    return {
      x: playerRect.x + playerRect.width - 2,
      y: playerRect.y + horizOffsetY,
      width: horizWidth,
      height: horizHeight,
    };
  }
  if (state.dir === 'left') {
    return {
      x: playerRect.x - horizWidth + 2,
      y: playerRect.y + horizOffsetY,
      width: horizWidth,
      height: horizHeight,
    };
  }
  return {
    x: playerRect.x + (playerRect.width - downWidth) / 2,
    y: playerRect.y + playerRect.height - 2,
    width: downWidth,
    height: downHeight,
  };
}

export type PatrolEnemyKind = 'slug' | 'prank_slug' | 'bomb_slug';

export type PatrolEnemySpawn = {
  id: string;
  kind: PatrolEnemyKind;
  x: number;
  y: number;
  minX: number;
  maxX: number;
};

export type PatrolEnemy = {
  id: string;
  kind: PatrolEnemyKind;
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  minX: number;
  maxX: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  alive: boolean;
  hitstunFrames: number;
  respawnFrames: number;
  prankTriggered: boolean;
  fuseFrames: number;
  blastFrames: number;
  blastX: number;
  blastY: number;
  blastHitPlayer: boolean;
};

const ENEMY_WIDTH = 24;
const ENEMY_HEIGHT = 16;
const ENEMY_MAX_HP = 2;
const ENEMY_PATROL_SPEED = 52;
const PRANK_SURGE_SPEED = 135;
const BOMB_SCOOT_SPEED = 65;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function createPatrolEnemy(spawn: PatrolEnemySpawn): PatrolEnemy {
  return {
    id: spawn.id,
    kind: spawn.kind,
    x: spawn.x,
    y: spawn.y,
    width: ENEMY_WIDTH,
    height: ENEMY_HEIGHT,
    vx: ENEMY_PATROL_SPEED,
    minX: spawn.minX,
    maxX: spawn.maxX,
    facing: 1,
    hp: ENEMY_MAX_HP,
    maxHp: ENEMY_MAX_HP,
    alive: true,
    hitstunFrames: 0,
    respawnFrames: 0,
    prankTriggered: false,
    fuseFrames: 0,
    blastFrames: 0,
    blastX: spawn.x + 12,
    blastY: spawn.y + 8,
    blastHitPlayer: false,
  };
}

export function stepPatrolEnemy(
  enemy: PatrolEnemy,
  playerRect: Rect,
  dtSec: number,
  autoRespawn: boolean,
): PatrolEnemy {
  if (!enemy.alive) {
    const blastFrames = enemy.blastFrames > 0 ? enemy.blastFrames - 1 : 0;
    if (!autoRespawn || enemy.respawnFrames <= 0) {
      return blastFrames === enemy.blastFrames ? enemy : { ...enemy, blastFrames };
    }
    const respawnFrames = enemy.respawnFrames - 1;
    if (respawnFrames > 0) {
      return blastFrames === enemy.blastFrames
        ? { ...enemy, respawnFrames }
        : { ...enemy, blastFrames, respawnFrames };
    }
    return {
      ...enemy,
      hp: enemy.maxHp,
      alive: true,
      hitstunFrames: 0,
      respawnFrames: 0,
      prankTriggered: false,
      vx: ENEMY_PATROL_SPEED * enemy.facing,
      fuseFrames: 0,
      blastFrames: 0,
      blastHitPlayer: false,
    };
  }

  const playerCenterX = playerRect.x + playerRect.width / 2;

  if (enemy.kind === 'bomb_slug' && enemy.fuseFrames > 0) {
    const fuseFrames = enemy.fuseFrames - 1;
    const centerX = enemy.x + enemy.width / 2;
    let nextX: number;
    let hitstunFrames = enemy.hitstunFrames;
    let facing = enemy.facing;
    let vx = enemy.vx;
    if (hitstunFrames > 0) {
      nextX = clamp(enemy.x + enemy.vx * dtSec, enemy.minX, enemy.maxX);
      hitstunFrames -= 1;
      if (hitstunFrames === 0) {
        facing = playerCenterX >= centerX ? 1 : -1;
        vx = BOMB_SCOOT_SPEED * facing;
      }
    } else {
      facing = playerCenterX >= centerX ? 1 : -1;
      vx = BOMB_SCOOT_SPEED * facing;
      nextX = clamp(enemy.x + vx * dtSec, enemy.minX, enemy.maxX);
    }
    if (fuseFrames === 0) {
      return {
        ...enemy,
        x: nextX,
        vx: 0,
        hp: 0,
        alive: false,
        hitstunFrames: 0,
        fuseFrames: 0,
        blastFrames: COMBAT_RULES.bombBlastFrames,
        blastX: nextX + enemy.width / 2,
        blastY: enemy.y + enemy.height / 2,
        blastHitPlayer: false,
        respawnFrames: COMBAT_RULES.enemyRespawnFrames,
      };
    }
    return { ...enemy, x: nextX, vx, facing, fuseFrames, hitstunFrames };
  }

  if (enemy.kind === 'bomb_slug') {
    const centerX = enemy.x + enemy.width / 2;
    const enemyBottom = enemy.y + enemy.height;
    const playerBottom = playerRect.y + playerRect.height;
    const sameElevation = Math.abs(enemyBottom - playerBottom) <= 24;
    if (sameElevation && Math.abs(playerCenterX - centerX) <= COMBAT_RULES.bombTriggerDistPx) {
      const facing: 1 | -1 = playerCenterX >= centerX ? 1 : -1;
      return {
        ...enemy,
        facing,
        vx: BOMB_SCOOT_SPEED * facing,
        fuseFrames: COMBAT_RULES.bombFuseFrames,
        prankTriggered: true,
      };
    }
  }

  if (enemy.hitstunFrames > 0) {
    const hitstunFrames = enemy.hitstunFrames - 1;
    const x = clamp(enemy.x + enemy.vx * dtSec, enemy.minX, enemy.maxX);
    return {
      ...enemy,
      x,
      hitstunFrames,
      vx: hitstunFrames > 0 ? enemy.vx : ENEMY_PATROL_SPEED * enemy.facing,
    };
  }

  const enemyCenterX = enemy.x + enemy.width / 2;
  const enemyBottom = enemy.y + enemy.height;
  const playerBottom = playerRect.y + playerRect.height;
  const sameElevation = Math.abs(enemyBottom - playerBottom) <= 24;
  const prankTriggered = enemy.kind === 'prank_slug'
    && sameElevation
    && Math.abs(playerCenterX - enemyCenterX) <= COMBAT_RULES.prankTriggerDistPx;
  const speed = prankTriggered ? PRANK_SURGE_SPEED : ENEMY_PATROL_SPEED;
  let facing: 1 | -1 = enemy.facing;
  if (prankTriggered) {
    facing = playerCenterX >= enemyCenterX ? 1 : -1;
  }
  let vx = speed * facing;
  let x = enemy.x + vx * dtSec;
  if (x <= enemy.minX) {
    x = enemy.minX;
    facing = 1;
    vx = speed;
  } else if (x >= enemy.maxX) {
    x = enemy.maxX;
    facing = -1;
    vx = -speed;
  }
  return { ...enemy, x, vx, facing, prankTriggered };
}

export function resolveSlashOnEnemies(
  state: CombatState,
  playerRect: Rect,
  enemies: readonly PatrolEnemy[],
  mods?: CombatModifiers,
): {
  state: CombatState;
  enemies: PatrolEnemy[];
  hitCount: number;
  defeatedCount: number;
  pogoTriggered: boolean;
  pogoVy: number;
} {
  const hitbox = getSlashHitbox(playerRect, state, mods?.rangeMultiplier);
  const slashDamage = 1 + (mods?.damageBonus ?? 0);
  if (!hitbox) {
    return {
      state,
      enemies: [...enemies],
      hitCount: 0,
      defeatedCount: 0,
      pogoTriggered: false,
      pogoVy: 0,
    };
  }

  const alreadyHit = new Set(state.hitIds);
  const newHitIds: string[] = [];
  let hitCount = 0;
  let defeatedCount = 0;

  const nextEnemies = enemies.map((enemy) => {
    if (!enemy.alive || alreadyHit.has(enemy.id)) return enemy;
    const enemyRect: Rect = { x: enemy.x, y: enemy.y, width: enemy.width, height: enemy.height };
    if (!overlaps(hitbox, enemyRect)) return enemy;

    hitCount += 1;
    newHitIds.push(enemy.id);

    if (enemy.kind === 'bomb_slug') {
      const wasPrimed = enemy.fuseFrames > 0;
      const nextHp = enemy.hp - slashDamage;
      const x = clamp(enemy.x, enemy.minX, enemy.maxX);
      if (nextHp <= 0 && wasPrimed) {
        defeatedCount += 1;
        return {
          ...enemy,
          x,
          vx: 0,
          hp: 0,
          alive: false,
          hitstunFrames: 0,
          fuseFrames: 0,
          blastFrames: 0,
          blastHitPlayer: false,
          respawnFrames: COMBAT_RULES.enemyRespawnFrames,
          prankTriggered: false,
        };
      }
      const hp = Math.max(1, nextHp);
      const fuseFrames = enemy.fuseFrames === 0 ? COMBAT_RULES.bombFuseFrames : enemy.fuseFrames;
      if (state.dir === 'down') {
        return {
          ...enemy,
          x,
          hp,
          fuseFrames,
          prankTriggered: false,
        };
      }
      const vx = state.dir === 'right' ? COMBAT_RULES.bombPuntVx : -COMBAT_RULES.bombPuntVx;
      return {
        ...enemy,
        x,
        vx,
        hp,
        fuseFrames,
        hitstunFrames: COMBAT_RULES.enemyHitstunFrames,
        prankTriggered: false,
      };
    }

    const hp = enemy.hp - slashDamage;
    const defeated = hp <= 0;
    if (defeated) defeatedCount += 1;

    let vx = enemy.vx;
    const x = clamp(enemy.x, enemy.minX, enemy.maxX);
    if (state.dir !== 'down') {
      vx = state.dir === 'right' ? COMBAT_RULES.enemyKnockbackVx : -COMBAT_RULES.enemyKnockbackVx;
    }

    return {
      ...enemy,
      x,
      vx: defeated ? 0 : vx,
      hp: Math.max(0, hp),
      alive: !defeated,
      hitstunFrames: defeated ? 0 : COMBAT_RULES.enemyHitstunFrames,
      respawnFrames: defeated ? COMBAT_RULES.enemyRespawnFrames : enemy.respawnFrames,
      prankTriggered: false,
    };
  });

  const pogoTriggered = state.dir === 'down' && hitCount > 0;
  return {
    state: hitCount > 0 ? { ...state, hitIds: [...state.hitIds, ...newHitIds] } : state,
    enemies: nextEnemies,
    hitCount,
    defeatedCount,
    pogoTriggered,
    pogoVy: pogoTriggered ? COMBAT_RULES.pogoBounceVy : 0,
  };
}

export function isPlayerInBlast(enemy: PatrolEnemy, playerRect: Rect): boolean {
  if (enemy.blastFrames <= 0 || enemy.blastHitPlayer) return false;
  const dx = Math.max(playerRect.x - enemy.blastX, 0, enemy.blastX - (playerRect.x + playerRect.width));
  const dy = Math.max(playerRect.y - enemy.blastY, 0, enemy.blastY - (playerRect.y + playerRect.height));
  return Math.hypot(dx, dy) <= COMBAT_RULES.bombBlastRadius;
}

export function markBlastHitPlayer(enemy: PatrolEnemy): PatrolEnemy {
  return { ...enemy, blastHitPlayer: true };
}

export type DroneSpawn = {
  id: string;
  x: number;
  y: number;
  minX: number;
  maxX: number;
  hoverAmp?: number;
  fireIntervalFrames?: number;
};

export type ClosureDrone = {
  id: string;
  x: number;
  y: number;
  baseY: number;
  width: number;
  height: number;
  vx: number;
  minX: number;
  maxX: number;
  hoverAmp: number;
  hoverPhase: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  hitstunFrames: number;
  respawnFrames: number;
  fireCooldownFrames: number;
  fireIntervalFrames: number;
  chargingFrames: number;
  facing: 1 | -1;
};

export type EnergyProjectile = {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  owner: 'enemy' | 'player';
  lifeFrames: number;
  deflected: boolean;
};

function circleOverlapsRect(cx: number, cy: number, radius: number, rect: Rect): boolean {
  const nearestX = clamp(cx, rect.x, rect.x + rect.width);
  const nearestY = clamp(cy, rect.y, rect.y + rect.height);
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy <= radius * radius;
}

export function createClosureDrone(spawn: DroneSpawn): ClosureDrone {
  const fireIntervalFrames = spawn.fireIntervalFrames ?? COMBAT_RULES.droneFireIntervalFrames;
  return {
    id: spawn.id,
    x: spawn.x,
    y: spawn.y,
    baseY: spawn.y,
    width: COMBAT_RULES.droneWidth,
    height: COMBAT_RULES.droneHeight,
    vx: COMBAT_RULES.droneSpeed,
    minX: spawn.minX,
    maxX: spawn.maxX,
    hoverAmp: spawn.hoverAmp ?? 6,
    hoverPhase: 0,
    hp: COMBAT_RULES.droneMaxHp,
    maxHp: COMBAT_RULES.droneMaxHp,
    alive: true,
    hitstunFrames: 0,
    respawnFrames: 0,
    fireCooldownFrames: Math.round(fireIntervalFrames * 0.45),
    fireIntervalFrames,
    chargingFrames: 0,
    facing: 1,
  };
}

export function stepClosureDrones(
  drones: readonly ClosureDrone[],
  playerRect: Rect,
  dtSec: number,
  autoRespawn: boolean,
  nextOrbSeq: number,
): {
  drones: ClosureDrone[];
  spawnedOrbs: EnergyProjectile[];
  nextOrbSeq: number;
  firedCount: number;
  startedChargeCount: number;
} {
  let seq = nextOrbSeq;
  const spawnedOrbs: EnergyProjectile[] = [];
  let firedCount = 0;
  let startedChargeCount = 0;
  const playerCenterX = playerRect.x + playerRect.width / 2;
  const playerCenterY = playerRect.y + playerRect.height / 2;

  const nextDrones = drones.map((drone) => {
    if (!drone.alive) {
      if (!autoRespawn || drone.respawnFrames <= 0) return drone;
      const respawnFrames = drone.respawnFrames - 1;
      if (respawnFrames > 0) return { ...drone, respawnFrames };
      return {
        ...drone,
        x: clamp(drone.x, drone.minX, drone.maxX),
        y: drone.baseY,
        hp: drone.maxHp,
        alive: true,
        hitstunFrames: 0,
        respawnFrames: 0,
        chargingFrames: 0,
        fireCooldownFrames: Math.round(drone.fireIntervalFrames * 0.45),
        vx: COMBAT_RULES.droneSpeed * drone.facing,
      };
    }

    const hoverPhase = drone.hoverPhase + dtSec * 3;
    const y = drone.baseY + Math.sin(hoverPhase) * drone.hoverAmp;
    let x: number;
    let facing: 1 | -1 = drone.facing;
    let vx: number;
    let hitstunFrames = drone.hitstunFrames;

    if (hitstunFrames > 0) {
      x = clamp(drone.x + drone.vx * dtSec, drone.minX, drone.maxX);
      hitstunFrames -= 1;
      vx = hitstunFrames > 0 ? drone.vx : COMBAT_RULES.droneSpeed * facing;
    } else {
      vx = drone.vx !== 0 ? drone.vx : COMBAT_RULES.droneSpeed * facing;
      x = drone.x + vx * dtSec;
      if (x <= drone.minX) {
        x = drone.minX;
        facing = 1;
        vx = COMBAT_RULES.droneSpeed;
      } else if (x >= drone.maxX) {
        x = drone.maxX;
        facing = -1;
        vx = -COMBAT_RULES.droneSpeed;
      }
    }

    let fireCooldownFrames = drone.fireCooldownFrames;
    let chargingFrames = drone.chargingFrames;
    const droneCenterX = x + drone.width / 2;
    const droneCenterY = y + drone.height / 2;
    const distToPlayer = Math.hypot(playerCenterX - droneCenterX, playerCenterY - droneCenterY);

    if (chargingFrames > 0) {
      facing = playerCenterX >= droneCenterX ? 1 : -1;
      chargingFrames -= 1;
      if (chargingFrames === 0) {
        const dx = playerCenterX - droneCenterX;
        const dy = playerCenterY - droneCenterY;
        const len = Math.hypot(dx, dy) || 1;
        spawnedOrbs.push({
          id: `${drone.id}_orb_${seq}`,
          x: droneCenterX,
          y: droneCenterY,
          vx: (dx / len) * COMBAT_RULES.orbSpeed,
          vy: (dy / len) * COMBAT_RULES.orbSpeed,
          radius: COMBAT_RULES.orbRadius,
          owner: 'enemy',
          lifeFrames: COMBAT_RULES.orbLifeFrames,
          deflected: false,
        });
        seq += 1;
        firedCount += 1;
        fireCooldownFrames = drone.fireIntervalFrames;
      }
    } else {
      if (fireCooldownFrames > 0) fireCooldownFrames -= 1;
      if (fireCooldownFrames <= 0 && distToPlayer <= COMBAT_RULES.droneDetectDistPx) {
        chargingFrames = COMBAT_RULES.droneChargeFrames;
        facing = playerCenterX >= droneCenterX ? 1 : -1;
        startedChargeCount += 1;
      }
    }

    return {
      ...drone,
      x,
      y,
      vx,
      facing,
      hoverPhase,
      hitstunFrames,
      fireCooldownFrames,
      chargingFrames,
    };
  });

  return {
    drones: nextDrones,
    spawnedOrbs,
    nextOrbSeq: seq,
    firedCount,
    startedChargeCount,
  };
}

export function stepProjectiles(
  orbs: readonly EnergyProjectile[],
  dtSec: number,
  worldWidth: number,
  worldHeight: number,
): EnergyProjectile[] {
  const next: EnergyProjectile[] = [];
  for (const orb of orbs) {
    const lifeFrames = orb.lifeFrames - 1;
    if (lifeFrames <= 0) continue;
    const x = orb.x + orb.vx * dtSec;
    const y = orb.y + orb.vy * dtSec;
    if (
      x + orb.radius < 0
      || x - orb.radius > worldWidth
      || y + orb.radius < 0
      || y - orb.radius > worldHeight
    ) continue;
    next.push({ ...orb, x, y, lifeFrames });
  }
  return next;
}

export function resolveSlashOnDronesAndOrbs(
  state: CombatState,
  playerRect: Rect,
  drones: readonly ClosureDrone[],
  orbs: readonly EnergyProjectile[],
  mods?: CombatModifiers,
): {
  state: CombatState;
  drones: ClosureDrone[];
  orbs: EnergyProjectile[];
  hitDroneCount: number;
  defeatedDroneCount: number;
  deflectedOrbCount: number;
  pogoTriggered: boolean;
  pogoVy: number;
} {
  const hitbox = getSlashHitbox(playerRect, state, mods?.rangeMultiplier);
  const slashDamage = 1 + (mods?.damageBonus ?? 0);
  if (!hitbox) {
    return {
      state,
      drones: [...drones],
      orbs: [...orbs],
      hitDroneCount: 0,
      defeatedDroneCount: 0,
      deflectedOrbCount: 0,
      pogoTriggered: false,
      pogoVy: 0,
    };
  }

  const alreadyHit = new Set(state.hitIds);
  const newHitIds: string[] = [];
  let hitDroneCount = 0;
  let defeatedDroneCount = 0;
  let deflectedOrbCount = 0;

  const nextDrones = drones.map((drone) => {
    if (!drone.alive || alreadyHit.has(drone.id)) return drone;
    const droneRect: Rect = { x: drone.x, y: drone.y, width: drone.width, height: drone.height };
    if (!overlaps(hitbox, droneRect)) return drone;

    hitDroneCount += 1;
    newHitIds.push(drone.id);
    const hp = drone.hp - slashDamage;
    const defeated = hp <= 0;
    if (defeated) defeatedDroneCount += 1;

    let vx = drone.vx;
    if (state.dir !== 'down') {
      vx = state.dir === 'right' ? COMBAT_RULES.enemyKnockbackVx : -COMBAT_RULES.enemyKnockbackVx;
    }

    return {
      ...drone,
      x: clamp(drone.x, drone.minX, drone.maxX),
      vx: defeated ? 0 : vx,
      hp: Math.max(0, hp),
      alive: !defeated,
      hitstunFrames: defeated ? 0 : COMBAT_RULES.enemyHitstunFrames,
      respawnFrames: defeated ? COMBAT_RULES.enemyRespawnFrames : drone.respawnFrames,
      chargingFrames: defeated ? 0 : drone.chargingFrames,
    };
  });

  const nextOrbs = orbs.map((orb) => {
    if (orb.owner !== 'enemy' || alreadyHit.has(orb.id)) return orb;
    if (!circleOverlapsRect(orb.x, orb.y, orb.radius, hitbox)) return orb;

    newHitIds.push(orb.id);
    deflectedOrbCount += 1;

    if (state.dir === 'down') {
      return {
        ...orb,
        vx: orb.vx * 0.25,
        vy: COMBAT_RULES.orbSpeed * 1.4,
        owner: 'player' as const,
        deflected: true,
        lifeFrames: COMBAT_RULES.orbLifeFrames,
      };
    }

    const deflectedSpeed = COMBAT_RULES.orbSpeed * COMBAT_RULES.orbDeflectMultiplier;
    let target: ClosureDrone | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const drone of nextDrones) {
      if (!drone.alive) continue;
      const dx = drone.x + drone.width / 2 - orb.x;
      const dy = drone.y + drone.height / 2 - orb.y;
      const dist = Math.hypot(dx, dy);
      if (dist < bestDist) {
        bestDist = dist;
        target = drone;
      }
    }

    let vx: number;
    let vy: number;
    if (target) {
      const dx = target.x + target.width / 2 - orb.x;
      const dy = target.y + target.height / 2 - orb.y;
      const len = Math.hypot(dx, dy) || 1;
      vx = (dx / len) * deflectedSpeed;
      vy = (dy / len) * deflectedSpeed;
    } else {
      const dirSign = state.dir === 'right' ? 1 : -1;
      const reversedVx = -orb.vx * COMBAT_RULES.orbDeflectMultiplier;
      const reversedVy = -orb.vy * COMBAT_RULES.orbDeflectMultiplier;
      vx = reversedVx === 0
        ? dirSign * deflectedSpeed
        : Math.sign(reversedVx) === dirSign ? reversedVx : -reversedVx;
      vy = reversedVy;
    }

    return {
      ...orb,
      vx,
      vy,
      owner: 'player' as const,
      deflected: true,
      lifeFrames: COMBAT_RULES.orbLifeFrames,
    };
  });

  const hitCount = hitDroneCount + deflectedOrbCount;
  const pogoTriggered = state.dir === 'down' && hitCount > 0;
  return {
    state: hitCount > 0 ? { ...state, hitIds: [...state.hitIds, ...newHitIds] } : state,
    drones: nextDrones,
    orbs: nextOrbs,
    hitDroneCount,
    defeatedDroneCount,
    deflectedOrbCount,
    pogoTriggered,
    pogoVy: pogoTriggered ? COMBAT_RULES.pogoBounceVy : 0,
  };
}

export function resolvePlayerOrbsOnTargets(
  orbs: readonly EnergyProjectile[],
  drones: readonly ClosureDrone[],
  enemies: readonly PatrolEnemy[],
): {
  orbs: EnergyProjectile[];
  drones: ClosureDrone[];
  enemies: PatrolEnemy[];
  hitCount: number;
  defeatedCount: number;
} {
  const nextOrbs: EnergyProjectile[] = [];
  const nextDrones = [...drones];
  const nextEnemies = [...enemies];
  let hitCount = 0;
  let defeatedCount = 0;

  for (const orb of orbs) {
    if (orb.owner !== 'player') {
      nextOrbs.push(orb);
      continue;
    }

    let consumed = false;
    for (let i = 0; i < nextDrones.length; i += 1) {
      const drone = nextDrones[i];
      if (!drone.alive) continue;
      const droneRect: Rect = { x: drone.x, y: drone.y, width: drone.width, height: drone.height };
      if (!circleOverlapsRect(orb.x, orb.y, orb.radius, droneRect)) continue;
      hitCount += 1;
      const hp = drone.hp - 2;
      const defeated = hp <= 0;
      if (defeated) defeatedCount += 1;
      nextDrones[i] = {
        ...drone,
        hp: Math.max(0, hp),
        alive: !defeated,
        vx: defeated ? 0 : drone.vx,
        hitstunFrames: defeated ? 0 : Math.max(drone.hitstunFrames, COMBAT_RULES.enemyHitstunFrames),
        respawnFrames: defeated ? COMBAT_RULES.enemyRespawnFrames : drone.respawnFrames,
        chargingFrames: defeated ? 0 : drone.chargingFrames,
      };
      consumed = true;
      break;
    }
    if (consumed) continue;

    for (let i = 0; i < nextEnemies.length; i += 1) {
      const enemy = nextEnemies[i];
      if (!enemy.alive) continue;
      const enemyRect: Rect = { x: enemy.x, y: enemy.y, width: enemy.width, height: enemy.height };
      if (!circleOverlapsRect(orb.x, orb.y, orb.radius, enemyRect)) continue;
      hitCount += 1;
      const hp = enemy.hp - 2;
      const defeated = hp <= 0;
      if (defeated) defeatedCount += 1;
      nextEnemies[i] = {
        ...enemy,
        hp: Math.max(0, hp),
        alive: !defeated,
        vx: defeated ? 0 : enemy.vx,
        hitstunFrames: defeated ? 0 : COMBAT_RULES.enemyHitstunFrames,
        respawnFrames: defeated ? COMBAT_RULES.enemyRespawnFrames : enemy.respawnFrames,
        fuseFrames: defeated ? 0 : enemy.fuseFrames,
        blastFrames: defeated ? 0 : enemy.blastFrames,
        blastHitPlayer: defeated ? false : enemy.blastHitPlayer,
        prankTriggered: defeated ? false : enemy.prankTriggered,
      };
      consumed = true;
      break;
    }
    if (consumed) continue;
    nextOrbs.push(orb);
  }

  return {
    orbs: nextOrbs,
    drones: nextDrones,
    enemies: nextEnemies,
    hitCount,
    defeatedCount,
  };
}
