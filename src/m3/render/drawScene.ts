import Phaser from 'phaser';
import type { CatAnimKey } from '../core/animation';
import { RULES } from '../core/rules';
import { ABILITY_UNLOCKS, type AbilityUnlockId } from '../core/story';
import type { Rect } from '../world/level';
import type { ExitSide, MovingPlatformDef, RoomTheme, WorldRoom } from '../world/worldMap';
import { ensureM3PixelTextures, TEX, TILE_FRAME, TILE_FRAME_COUNT } from './pixelTextures';
import { THEME } from './theme';

export const CAT_SHEET_KEY = 'm3-cat-sheet';
export const NPC_SHEET_KEY = 'm3-npcs-sheet';
export const NPC_EXTRA_SHEET_KEY = 'm3-npcs-extra-sheet';
export const ENEMY_SHEET_KEY = 'm3-enemies-sheet';
export const MIMIC_SHEET_KEY = 'm3-mimics-sheet';
export const COMBAT_VFX_SHEET_KEY = 'm3-combat-vfx-sheet';
export const KALTSIT_CHASE_SHEET_KEY = 'm3-kaltsit-chase-sheet';
export const DOCTOR_CHASE_SHEET_KEY = 'm3-doctor-chase-sheet';
export const PRTS_BOSS_SHEET_KEY = 'm3-prts-boss-sheet';
export const BG_INFIRMARY_KEY = 'm3-art-bg-infirmary';
export const BG_INTERIOR_KEY = 'm3-art-bg-interior';
export const BG_FAR_KEY = 'm3-art-bg-far';
export const BG_MID_KEY = 'm3-art-bg-mid';
export const BG_SUN_FAR_KEY = 'm3-art-bg-sun-far';
export const BG_GREENHOUSE_KEY = 'm3-art-bg-greenhouse';
export const BG_TRAINING_KEY = 'm3-art-bg-training';
export const BG_WORKSHOP_KEY = 'm3-art-bg-workshop';
export const BG_CARGO_KEY = 'm3-art-bg-cargo';
export const BG_PIPEWAY_KEY = 'm3-art-bg-pipeway';
export const BG_COMMAND_KEY = 'm3-art-bg-command';
export const BG_PRTS_CORE_KEY = 'm3-art-bg-prts-core';
export const ITEM_SANITY_KEY = 'm3-item-sanity';
export const ITEM_DEVICE_KEY = 'm3-item-device';
export const ITEM_ORIGINITE_KEY = 'm3-item-originite';
export const ITEM_LMD_KEY = 'm3-item-lmd';

export type DecoyVisual = {
  rect: Rect;
  sprite: Phaser.GameObjects.Image;
  baseX: number;
  baseY: number;
};

export type InvisibleVisual = {
  rect: Rect;
  sprite: Phaser.GameObjects.Image;
  baseX: number;
  baseY: number;
};

export type FallingTrapVisual = {
  rect: Rect;
  sprite: Phaser.GameObjects.Image;
  cable: Phaser.GameObjects.Rectangle;
  glow: Phaser.GameObjects.Image;
  baseX: number;
  baseY: number;
};

export type PickupVisual = {
  rect: Rect;
  sprite: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  baseY: number;
};

export type MovingPlatformVisual = {
  def: MovingPlatformDef;
  container: Phaser.GameObjects.Container;
};

export type PlayerRenderOptions = Readonly<{
  invuln?: boolean;
  dashing?: boolean;
  dashInvuln?: boolean;
  climbing?: boolean;
  shield?: number;
  timeMs?: number;
  attackSeq?: number;
  attackTimeScale?: number;
}>;

export type RoomVisualInitState = Readonly<{
  hasDoubleJump: boolean;
  metClosure: boolean;
  metThorns: boolean;
  hitFakeGoal: boolean;
  discoveredPrtsCore: boolean;
  activatedCheckpoints: ReadonlySet<number>;
  collectedSanity: ReadonlySet<number>;
  collectedShield: ReadonlySet<number>;
  collectedOriginite: ReadonlySet<number>;
  collectedLmd: ReadonlySet<number>;
}>;

export type SlashFxOptions = Readonly<{
  amp?: boolean;
  reach?: boolean;
  haste?: boolean;
  defeated?: boolean;
  deflect?: boolean;
}>;

export type SceneVisuals = {
  playerSprite: Phaser.GameObjects.Sprite;
  decoys: DecoyVisual[];
  invisibles: InvisibleVisual[];
  fallingTraps: FallingTrapVisual[];
  movingPlatforms: MovingPlatformVisual[];
  sanityPickups: PickupVisual[];
  shieldPickups: PickupVisual[];
  originitePickups: PickupVisual[];
  lmdPickups: PickupVisual[];
  updatePlayer(x: number, y: number, anim: CatAnimKey, facing: 1 | -1, opts?: PlayerRenderOptions): void;
  updateCameraEffects(camera: Phaser.Cameras.Scene2D.Camera, timeMs: number, dtMs: number, windActive: boolean): void;
  updateSecretWallProximity(playerCx: number, playerCy: number): void;
  setClosurePromptVisible(visible: boolean): void;
  setPrtsCoreVisualVisible(visible: boolean, tagText?: string): void;
  triggerSpringFx(index: number): void;
  triggerPrtsCoreScareFx(): void;
  spawnLandDust(x: number, y: number): void;
  spawnDoubleJumpFx(x: number, y: number, facing: 1 | -1): void;
  spawnDashFx(x: number, y: number, facing: 1 | -1, destreza?: boolean): void;
  spawnHitFx(x: number, y: number, absorbedByShield: boolean): void;
  spawnSlashFx(x: number, y: number, dir: 'left' | 'right' | 'down', opts?: SlashFxOptions): void;
  spawnSlashHitFx(x: number, y: number, dir: 'left' | 'right' | 'down', opts?: SlashFxOptions): void;
  spawnAbilityUnlockFx(x: number, y: number, id: AbilityUnlockId): void;
  spawnElysiumRescueFx(): void;
  spawnThornsFx(): void;
  spawnClosureGiftFx(): void;
  revealFakeDoctor(): void;
  revealInvisible(index: number): void;
  activateCheckpointVisual(index: number): void;
  collectPickupVisual(kind: 'sanity' | 'shield' | 'originite' | 'lmd', index: number): void;
  spawnDecoyBreakFx(x: number, y: number): void;
  syncPersistentState(state: RoomVisualInitState): void;
};

type ThemeVisualProfile = Readonly<{
  accent: number;
  accentHex: string;
  dustA: number;
  dustB: number;
  solidTint: number;
  hazeAlpha: number;
  fgBeamAlpha: number;
  vignetteAlpha: number;
  lampAlpha: number;
  lampTint: number;
  sunBeamAlpha: number;
  sunBeamTint: number;
}>;

const THEME_PROFILES: Readonly<Record<RoomTheme, ThemeVisualProfile>> = {
  infirmary: {
    accent: THEME.cyanBright,
    accentHex: '#7dd3fc',
    dustA: THEME.cyanBright,
    dustB: THEME.green,
    solidTint: 0xe2f3ff,
    hazeAlpha: 0.45,
    fgBeamAlpha: 0.34,
    vignetteAlpha: 0.68,
    lampAlpha: 0.3,
    lampTint: THEME.cyanBright,
    sunBeamAlpha: 0.1,
    sunBeamTint: THEME.cyanBright,
  },
  interior: {
    accent: THEME.cyan,
    accentHex: '#38bdf8',
    dustA: THEME.cyanBright,
    dustB: THEME.amber,
    solidTint: 0xffffff,
    hazeAlpha: 0.72,
    fgBeamAlpha: 0.62,
    vignetteAlpha: 0.85,
    lampAlpha: 0.34,
    lampTint: THEME.amber,
    sunBeamAlpha: 0,
    sunBeamTint: THEME.sunBeam,
  },
  hangar: {
    accent: THEME.cyanBright,
    accentHex: '#38bdf8',
    dustA: THEME.cyanBright,
    dustB: THEME.amber,
    solidTint: 0xf4f9ff,
    hazeAlpha: 0.82,
    fgBeamAlpha: 0.72,
    vignetteAlpha: 0.9,
    lampAlpha: 0.38,
    lampTint: THEME.amber,
    sunBeamAlpha: 0,
    sunBeamTint: THEME.sunBeam,
  },
  cargo: {
    accent: THEME.orange,
    accentHex: '#f5b82e',
    dustA: THEME.orange,
    dustB: THEME.amber,
    solidTint: 0xffeeda,
    hazeAlpha: 0.78,
    fgBeamAlpha: 0.74,
    vignetteAlpha: 0.95,
    lampAlpha: 0.42,
    lampTint: THEME.orange,
    sunBeamAlpha: 0,
    sunBeamTint: THEME.sunBeam,
  },
  workshop: {
    accent: THEME.closureRed,
    accentHex: '#fb7185',
    dustA: THEME.closureRed,
    dustB: THEME.cyanBright,
    solidTint: 0xfce7f0,
    hazeAlpha: 0.65,
    fgBeamAlpha: 0.56,
    vignetteAlpha: 0.82,
    lampAlpha: 0.36,
    lampTint: THEME.closureRed,
    sunBeamAlpha: 0,
    sunBeamTint: THEME.sunBeam,
  },
  pipeway: {
    accent: THEME.shieldCyan,
    accentHex: '#22d3ee',
    dustA: THEME.shieldCyan,
    dustB: THEME.orange,
    solidTint: 0xeadfd2,
    hazeAlpha: 0.62,
    fgBeamAlpha: 0.66,
    vignetteAlpha: 0.88,
    lampAlpha: 0.36,
    lampTint: THEME.orange,
    sunBeamAlpha: 0,
    sunBeamTint: THEME.sunBeam,
  },
  command: {
    accent: THEME.cyanBright,
    accentHex: '#60a5fa',
    dustA: THEME.cyanBright,
    dustB: THEME.yellow,
    solidTint: 0xd9e8f5,
    hazeAlpha: 0.68,
    fgBeamAlpha: 0.48,
    vignetteAlpha: 0.86,
    lampAlpha: 0.32,
    lampTint: THEME.cyanBright,
    sunBeamAlpha: 0.12,
    sunBeamTint: THEME.cyanBright,
  },
  greenhouse: {
    accent: THEME.green,
    accentHex: '#4ade80',
    dustA: THEME.green,
    dustB: THEME.sunGold,
    solidTint: 0xd4f2dc,
    hazeAlpha: 0.25,
    fgBeamAlpha: 0.14,
    vignetteAlpha: 0.4,
    lampAlpha: 0.24,
    lampTint: THEME.sunGold,
    sunBeamAlpha: 0.28,
    sunBeamTint: THEME.green,
  },
  training: {
    accent: THEME.yellow,
    accentHex: '#f0d878',
    dustA: THEME.cyanBright,
    dustB: THEME.yellow,
    solidTint: 0xf7f2df,
    hazeAlpha: 0.58,
    fgBeamAlpha: 0.45,
    vignetteAlpha: 0.76,
    lampAlpha: 0.32,
    lampTint: THEME.cyanBright,
    sunBeamAlpha: 0.14,
    sunBeamTint: THEME.cyanBright,
  },
  sunlit: {
    accent: THEME.yellow,
    accentHex: '#ffd802',
    dustA: THEME.sunGold,
    dustB: THEME.sunBeam,
    solidTint: 0xfff5e0,
    hazeAlpha: 0.12,
    fgBeamAlpha: 0.06,
    vignetteAlpha: 0.32,
    lampAlpha: 0.14,
    lampTint: THEME.sunGold,
    sunBeamAlpha: 0.44,
    sunBeamTint: THEME.sunBeam,
  },
  prts_core: {
    accent: THEME.hazard,
    accentHex: '#d93848',
    dustA: THEME.hazard,
    dustB: THEME.thornsGlow,
    solidTint: 0x62536b,
    hazeAlpha: 0.88,
    fgBeamAlpha: 0.35,
    vignetteAlpha: 1,
    lampAlpha: 0.2,
    lampTint: THEME.hazard,
    sunBeamAlpha: 0,
    sunBeamTint: THEME.hazard,
  },
};

const EXIT_ARROW: Readonly<Record<ExitSide, string>> = {
  left: '◀',
  right: '▶',
  top: '▲',
  bottom: '▼',
};

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function registerTileFrames(scene: Phaser.Scene) {
  const tex = scene.textures.get(TEX.tiles);
  if (!tex) return;
  for (let i = 0; i < TILE_FRAME_COUNT; i += 1) {
    if (!tex.has(String(i))) {
      tex.add(String(i), 0, i * 16, 0, 16, 16);
    }
  }
}

function registerAnimations(scene: Phaser.Scene) {
  const catAnims: ReadonlyArray<{ key: CatAnimKey; row: number; count: number; frameRate: number; repeat: number }> = [
    { key: 'idle', row: 0, count: 4, frameRate: 6, repeat: -1 },
    { key: 'run', row: 1, count: 6, frameRate: 14, repeat: -1 },
    { key: 'jump_rise', row: 2, count: 2, frameRate: 10, repeat: 0 },
    { key: 'jump_apex', row: 3, count: 2, frameRate: 8, repeat: -1 },
    { key: 'jump_fall', row: 4, count: 2, frameRate: 10, repeat: -1 },
    { key: 'land', row: 5, count: 3, frameRate: 16, repeat: 0 },
    { key: 'air_jump', row: 6, count: 4, frameRate: 16, repeat: 0 },
    { key: 'cheer', row: 7, count: 4, frameRate: 8, repeat: -1 },
    { key: 'attack', row: 8, count: 6, frameRate: 17, repeat: 0 },
    { key: 'pogo', row: 9, count: 6, frameRate: 17, repeat: 0 },
  ];

  for (const def of catAnims) {
    const animKey = `m3-${def.key}`;
    if (scene.anims.exists(animKey)) continue;
    scene.anims.create({
      key: animKey,
      frames: scene.anims.generateFrameNumbers(CAT_SHEET_KEY, {
        start: def.row * 6,
        end: def.row * 6 + def.count - 1,
      }),
      frameRate: def.frameRate,
      repeat: def.repeat,
    });
  }

  const npcAnims = [
    { key: 'npc-elysium', sheet: NPC_SHEET_KEY, start: 0, end: 3, frameRate: 5, repeat: -1 },
    { key: 'npc-thorns', sheet: NPC_SHEET_KEY, start: 4, end: 7, frameRate: 5, repeat: -1 },
    { key: 'npc-doctor', sheet: NPC_SHEET_KEY, start: 8, end: 11, frameRate: 4, repeat: -1 },
    { key: 'npc-closure', sheet: NPC_EXTRA_SHEET_KEY, start: 0, end: 3, frameRate: 5, repeat: -1 },
    { key: 'npc-fake-doctor-idle', sheet: NPC_EXTRA_SHEET_KEY, start: 4, end: 5, frameRate: 3, repeat: -1 },
    { key: 'npc-fake-doctor-fall', sheet: NPC_EXTRA_SHEET_KEY, start: 6, end: 7, frameRate: 8, repeat: 0 },
    { key: 'kaltsit-chase-run', sheet: KALTSIT_CHASE_SHEET_KEY, start: 0, end: 3, frameRate: 11, repeat: -1 },
    { key: 'doctor-chase-run', sheet: DOCTOR_CHASE_SHEET_KEY, start: 0, end: 3, frameRate: 11, repeat: -1 },
  ] as const;

  for (const def of npcAnims) {
    if (scene.anims.exists(def.key) || !scene.textures.exists(def.sheet)) continue;
    scene.anims.create({
      key: def.key,
      frames: scene.anims.generateFrameNumbers(def.sheet, { start: def.start, end: def.end }),
      frameRate: def.frameRate,
      repeat: def.repeat,
    });
  }
}

export function drawScene(
  scene: Phaser.Scene,
  room: WorldRoom,
  reducedMotion: boolean,
  checkpointCodePrefix: ReadonlyArray<string>,
  options?: Readonly<{ isChaseEscape?: boolean }>,
): SceneVisuals {
  ensureM3PixelTextures(scene);
  registerTileFrames(scene);
  registerAnimations(scene);

  const level = room.level;
  const profile = THEME_PROFILES[room.theme];
  const viewW = RULES.width;
  const viewH = RULES.height;

  // =========================================================================
  // L0 - L3：11 套主题视差背景与光照氛围
  // =========================================================================
  scene.add.image(0, 0, TEX.sky).setOrigin(0, 0).setDisplaySize(viewW, viewH).setScrollFactor(0).setDepth(0);

  let panBg: Phaser.GameObjects.Image | undefined;
  let tileBgFar: Phaser.GameObjects.TileSprite | undefined;
  let tileBgMid: Phaser.GameObjects.TileSprite | undefined;
  let clouds: Phaser.GameObjects.TileSprite | undefined;

  if (room.theme === 'hangar') {
    clouds = scene.add.tileSprite(0, 12, viewW, 180, TEX.clouds).setOrigin(0, 0).setScrollFactor(0).setDepth(1).setAlpha(0.36);
    tileBgFar = scene.textures.exists(BG_FAR_KEY)
      ? scene.add.tileSprite(0, 0, viewW, viewH, BG_FAR_KEY).setOrigin(0, 0).setScrollFactor(0).setDepth(2).setAlpha(0.95)
      : scene.add.tileSprite(0, 134, viewW, 220, TEX.farHull).setOrigin(0, 0).setScrollFactor(0).setDepth(2).setAlpha(0.9);
    tileBgMid = scene.textures.exists(BG_MID_KEY)
      ? scene.add.tileSprite(0, viewH - 272, viewW, 272, BG_MID_KEY).setOrigin(0, 0).setScrollFactor(0).setDepth(3).setAlpha(0.86)
      : scene.add.tileSprite(0, 128, viewW, 300, TEX.midHull).setOrigin(0, 0).setScrollFactor(0).setDepth(3).setAlpha(0.85);
  } else if (room.theme === 'interior') {
    tileBgFar = scene.textures.exists(BG_INTERIOR_KEY)
      ? scene.add.tileSprite(0, 0, viewW, viewH, BG_INTERIOR_KEY).setOrigin(0, 0).setScrollFactor(0).setDepth(2).setAlpha(0.94)
      : scene.add.tileSprite(0, 134, viewW, 220, TEX.farHull).setOrigin(0, 0).setScrollFactor(0).setDepth(2).setAlpha(0.9);
  } else {
    const bgKeyByTheme: Partial<Record<RoomTheme, string>> = {
      infirmary: BG_INFIRMARY_KEY,
      cargo: BG_CARGO_KEY,
      workshop: BG_WORKSHOP_KEY,
      pipeway: BG_PIPEWAY_KEY,
      command: BG_COMMAND_KEY,
      greenhouse: BG_GREENHOUSE_KEY,
      training: BG_TRAINING_KEY,
      sunlit: BG_SUN_FAR_KEY,
      prts_core: BG_PRTS_CORE_KEY,
    };
    const key = bgKeyByTheme[room.theme];
    if (key && scene.textures.exists(key)) {
      panBg = scene.add.image(0, 0, key).setOrigin(0, 0).setDisplaySize(864, viewH).setScrollFactor(0).setDepth(2);
    }
  }

  if (room.theme === 'sunlit') {
    const sunTint = scene.add.graphics().setScrollFactor(0).setDepth(4);
    sunTint.fillGradientStyle(THEME.sunGold, THEME.sunSkyLow, THEME.sunGold, THEME.sunSkyTop, 0.18, 0.06, 0.04, 0.08);
    sunTint.fillRect(0, 0, viewW, viewH);
  } else if (room.theme === 'greenhouse') {
    const bioTint = scene.add.graphics().setScrollFactor(0).setDepth(4);
    bioTint.fillGradientStyle(THEME.green, THEME.cyanBright, THEME.sunGold, THEME.green, 0.08, 0.06, 0.04, 0.06);
    bioTint.fillRect(0, 0, viewW, viewH);
  } else if (room.theme === 'workshop') {
    const shopTint = scene.add.graphics().setScrollFactor(0).setDepth(4);
    shopTint.fillGradientStyle(THEME.closureRed, THEME.cyan, THEME.shadow, THEME.shadow, 0.10, 0.08, 0.14, 0.14);
    shopTint.fillRect(0, 0, viewW, viewH);
  } else if (room.theme === 'prts_core') {
    const coreTint = scene.add.graphics().setScrollFactor(0).setDepth(4);
    coreTint.fillGradientStyle(THEME.shadow, THEME.hazard, THEME.shadow, THEME.shadow, 0.42, 0.12, 0.36, 0.42);
    coreTint.fillRect(0, 0, viewW, viewH);
  }

  const sunBeams = profile.sunBeamAlpha > 0
    ? [64, 296, 524].map((bx) =>
      scene.add.image(bx, -10, TEX.sunBeam)
        .setOrigin(0.25, 0)
        .setDisplaySize(220, viewH + 24)
        .setTint(profile.sunBeamTint)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScrollFactor(0)
        .setDepth(17)
        .setAlpha(profile.sunBeamAlpha))
    : [];

  const haze = scene.add.graphics().setScrollFactor(0).setDepth(6).setAlpha(profile.hazeAlpha);
  haze.fillGradientStyle(THEME.skyLow, THEME.skyLow, THEME.horizonGlow, THEME.horizonGlow, 0.06, 0.06, 0.22, 0.22);
  haze.fillRect(0, viewH * 0.45, viewW, viewH * 0.55);

  // 世界坐标内的房间识别铭牌
  const plateX = 54;
  const plateY = 128;
  const bgPlate = scene.add.graphics().setDepth(8);
  bgPlate.fillStyle(THEME.steelDark, room.theme === 'prts_core' ? 0.8 : 0.64).fillRect(plateX - 8, plateY - 6, 198, 34);
  bgPlate.fillStyle(profile.accent, 0.9).fillRect(plateX - 8, plateY - 6, 3, 34);
  scene.add.text(plateX, plateY - 2, room.theme === 'prts_core' ? 'ROOT // PRTS-00' : `RI // ${room.title.split('·')[0].trim()}`, {
    fontFamily: 'Bender, sans-serif',
    fontSize: '11px',
    fontStyle: 'bold',
    color: room.theme === 'prts_core' ? '#ff8a95' : '#d9edf7',
  }).setDepth(8).setAlpha(0.84);
  scene.add.text(plateX, plateY + 13, room.shortLabel, {
    fontFamily: "SourceHan, 'Noto Sans SC', sans-serif",
    fontSize: '9px',
    color: profile.accentHex,
  }).setDepth(8).setAlpha(0.82);

  // 区域环境装饰（管道廊金属管网、温室藤蔓光束）
  if (room.theme === 'pipeway') {
    const pipeDeco = scene.add.graphics().setDepth(7).setAlpha(0.55);
    pipeDeco.fillStyle(0x1f2d38, 1).fillRect(0, 34, level.width, 10);
    pipeDeco.fillStyle(0x3a5266, 1).fillRect(0, 35, level.width, 2);
    pipeDeco.fillStyle(0x19232c, 1).fillRect(0, 52, level.width, 6);
    for (let px = 48; px < level.width; px += 128) {
      pipeDeco.fillStyle(0x4b6478, 1).fillRect(px, 31, 8, 16);
      pipeDeco.fillStyle(THEME.orange, 0.85).fillRect(px + 2, 37, 4, 4);
    }
  }

  // =========================================================================
  // 门洞与岔路出口引导（隐藏通道用裂缝伪装墙替代亮门牌）
  // =========================================================================
  const exitGlows: Phaser.GameObjects.Image[] = [];
  const secretWallTiles: { sprite: Phaser.GameObjects.Image; cx: number; cy: number }[] = [];
  const exitGfx = scene.add.graphics().setDepth(10);
  for (const exit of room.exits) {
    const z = exit.zone;
    if (exit.hidden) {
      // 类银河恶魔城隐藏假墙：带微弱红青裂缝的伪装钢板，靠近后淡出显露密道
      for (let ty = z.y; ty < z.y + z.height; ty += RULES.tile) {
        const sp = scene.add.image(z.x, ty, TEX.tiles, String(TILE_FRAME.secretWall))
          .setOrigin(0, 0)
          .setDepth(16)
          .setTint(profile.solidTint);
        secretWallTiles.push({ sprite: sp, cx: z.x + 8, cy: ty + 8 });
      }
      continue;
    }

    const cx = z.x + z.width / 2;
    const cy = z.y + z.height / 2;
    const isHorizontal = exit.side === 'left' || exit.side === 'right';
    const markerColor = exit.requiresDash || exit.hint?.includes('冲刺') || exit.hint?.includes('二段跳')
      ? THEME.yellow
      : room.theme === 'prts_core' ? THEME.hazard : THEME.cyanBright;

    exitGfx.fillStyle(markerColor, 0.16).fillRect(z.x, z.y, z.width, z.height);
    if (isHorizontal) {
      const edgeX = exit.side === 'left' ? z.x + 2 : z.x + z.width - 4;
      exitGfx.fillStyle(markerColor, 0.88).fillRect(edgeX, z.y, 2, z.height);
    } else {
      const edgeY = exit.side === 'top' ? z.y + 2 : z.y + z.height - 4;
      exitGfx.fillStyle(markerColor, 0.88).fillRect(z.x, edgeY, z.width, 2);
    }

    const orb = scene.add.image(cx, cy, TEX.glowOrb)
      .setTint(markerColor)
      .setDisplaySize(isHorizontal ? 54 : 76, isHorizontal ? 68 : 44)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.35)
      .setDepth(10);
    exitGlows.push(orb);

    const labelText = `${EXIT_ARROW[exit.side]} ${exit.hint ?? '通道'}`;
    let lx = cx;
    let ly = cy;
    let ox = 0.5;
    let oy = 0.5;
    if (exit.side === 'left') { lx = z.x + 22; ly = cy - 2; ox = 0; }
    else if (exit.side === 'right') { lx = z.x - 6; ly = cy - 2; ox = 1; }
    else if (exit.side === 'top') { lx = cx; ly = z.y + 24; oy = 0; }
    else { lx = cx; ly = z.y - 12; oy = 1; }

    scene.add.text(lx, ly, labelText, {
      fontFamily: "Bender, SourceHan, 'Noto Sans SC', sans-serif",
      fontSize: '9px',
      fontStyle: 'bold',
      color: markerColor === THEME.yellow ? '#ffd802' : markerColor === THEME.hazard ? '#ff8a95' : '#7dd3fc',
      backgroundColor: '#0b1016cc',
      padding: { x: 4, y: 2 },
    }).setOrigin(ox, oy).setDepth(19);
  }

  // =========================================================================
  // L4：玩法层瓦片（实心钢板、单向平台、藤蔓/缆网、气流、跳板、输送带、移动吊台等）
  // =========================================================================
  const solidSet = new Set(level.solids.map(({ x, y }) => `${x},${y}`));
  const platformSet = new Set(level.platforms.map(({ x, y }) => `${x},${y}`));

  for (const tile of level.solids) {
    const hasTop = solidSet.has(`${tile.x},${tile.y - RULES.tile}`);
    const hasLeft = solidSet.has(`${tile.x - RULES.tile},${tile.y}`);
    const hasRight = solidSet.has(`${tile.x + RULES.tile},${tile.y}`);
    let frame: number;
    if (!hasTop) {
      if (!hasLeft && !hasRight) frame = TILE_FRAME.deckTopSolo;
      else if (!hasLeft) frame = TILE_FRAME.deckTopLeft;
      else if (!hasRight) frame = TILE_FRAME.deckTopRight;
      else frame = TILE_FRAME.deckTopMid;
    } else {
      frame = ((tile.x / RULES.tile + tile.y / RULES.tile) % 7 === 0) ? TILE_FRAME.bulkheadB : TILE_FRAME.bulkheadA;
    }
    const img = scene.add.image(tile.x, tile.y, TEX.tiles, String(frame)).setOrigin(0, 0).setDepth(12);
    if (profile.solidTint !== 0xffffff) img.setTint(profile.solidTint);
  }

  const cables = scene.add.graphics().setDepth(11);
  const platformStyleGfx = scene.add.graphics().setDepth(12.5);

  // 1. 独立竖向立柱/高台（宽度 2~3 格且突出主地面 2 格以上）饰以罗德岛工业管道柱（凸缘管口 + 金属高光）
  const visitedPipeCols = new Set<string>();
  const pipePalette = room.theme === 'greenhouse' || room.theme === 'pipeway'
    ? { body: 0x1d4d44, hi: 0x34d399, rim: 0x0f2e28, band: 0x4ade80 }
    : room.theme === 'cargo' || room.theme === 'workshop'
      ? { body: 0x4a3423, hi: 0xf59e0b, rim: 0x261a11, band: 0xfbbf24 }
      : room.theme === 'sunlit' || room.theme === 'training'
        ? { body: 0x334155, hi: 0xfde047, rim: 0x1e293b, band: 0xffd802 }
        : { body: 0x22384a, hi: 0x38bdf8, rim: 0x111f2b, band: 0x7dd3fc };

  for (const tile of level.solids) {
    // 只从顶面最左格开始识别独立柱体（排除最外侧边界墙和 row 24 主地面）
    if (tile.x <= RULES.tile || tile.x >= level.width - RULES.tile * 2 || tile.y >= 23 * RULES.tile || tile.y <= RULES.tile) {
      continue;
    }
    const key = `${tile.x},${tile.y}`;
    if (visitedPipeCols.has(key)) continue;
    if (solidSet.has(`${tile.x},${tile.y - RULES.tile}`) || solidSet.has(`${tile.x - RULES.tile},${tile.y}`)) continue;
    let spanCols = 1;
    while (solidSet.has(`${tile.x + spanCols * RULES.tile},${tile.y}`) && !solidSet.has(`${tile.x + spanCols * RULES.tile},${tile.y - RULES.tile}`)) {
      spanCols += 1;
    }
    if (spanCols < 2 || spanCols > 3) continue;
    let spanRows = 1;
    while (
      tile.y + spanRows * RULES.tile < 24 * RULES.tile
      && Array.from({ length: spanCols }, (_, c) => solidSet.has(`${tile.x + c * RULES.tile},${tile.y + spanRows * RULES.tile}`)).every(Boolean)
    ) {
      spanRows += 1;
    }
    if (spanRows < 2) continue;
    for (let r = 0; r < spanRows; r += 1) {
      for (let c = 0; c < spanCols; c += 1) visitedPipeCols.add(`${tile.x + c * RULES.tile},${tile.y + r * RULES.tile}`);
    }
    const px = tile.x;
    const py = tile.y;
    const pw = spanCols * RULES.tile;
    const ph = spanRows * RULES.tile;
    // 管身 + 竖向高光条 + 顶部凸缘管口（马里奥工业风管道柱）
    platformStyleGfx.fillStyle(pipePalette.body, 0.96).fillRect(px + 2, py + 7, pw - 4, ph - 7);
    platformStyleGfx.fillStyle(pipePalette.hi, 0.32).fillRect(px + 5, py + 8, 4, ph - 9);
    platformStyleGfx.fillStyle(pipePalette.rim, 0.65).fillRect(px + pw - 6, py + 8, 3, ph - 9);
    // 顶部凸缘法兰口
    platformStyleGfx.fillStyle(pipePalette.body, 1).fillRect(px, py, pw, 8);
    platformStyleGfx.fillStyle(pipePalette.hi, 0.55).fillRect(px + 2, py + 1, pw - 4, 2);
    platformStyleGfx.lineStyle(1, pipePalette.rim, 0.95).strokeRect(px + 0.5, py + 0.5, pw - 1, 7);
    platformStyleGfx.fillStyle(pipePalette.band, 0.85).fillRect(px + 4, py + 4, 5, 2).fillRect(px + pw - 9, py + 4, 5, 2);
  }

  // 2. 按房间生态区分单向平台（=）材质：横管 / 货箱 / 温室花槽 / 甲板钢桁架
  const platSpans: Array<{ x: number; y: number; width: number }> = [];
  for (const platform of level.platforms) {
    const hasLeft = platformSet.has(`${platform.x - RULES.tile},${platform.y}`);
    const hasRight = platformSet.has(`${platform.x + RULES.tile},${platform.y}`);
    const frame = (!hasLeft || !hasRight) ? TILE_FRAME.platformEnd : TILE_FRAME.platformMid;
    scene.add.image(platform.x, platform.y, TEX.tiles, String(frame)).setOrigin(0, 0).setDepth(12);
    if (!hasLeft) {
      cables.lineStyle(1, THEME.steelLit, 0.4).lineBetween(platform.x + 5, platform.y, platform.x + 5, Math.max(0, platform.y - 54));
      let w = RULES.tile;
      while (platformSet.has(`${platform.x + w},${platform.y}`)) w += RULES.tile;
      platSpans.push({ x: platform.x, y: platform.y, width: w });
    }
    if (!hasRight) {
      cables.lineStyle(1, THEME.steelLit, 0.4).lineBetween(platform.x + 11, platform.y, platform.x + 11, Math.max(0, platform.y - 54));
    }
  }

  for (const span of platSpans) {
    const { x, y, width } = span;
    if (room.theme === 'pipeway' || room.theme === 'infirmary' || room.theme === 'interior' || room.theme === 'hangar') {
      // 横向工业压力管平台（法兰端头 + 管体高光 + 中间管箍）
      platformStyleGfx.fillStyle(pipePalette.body, 0.95).fillRect(x + 2, y + 1, width - 4, 10);
      platformStyleGfx.fillStyle(pipePalette.hi, 0.48).fillRect(x + 3, y + 2, width - 6, 2);
      platformStyleGfx.fillStyle(pipePalette.rim, 0.85).fillRect(x + 2, y + 9, width - 4, 2);
      // 左右法兰套环
      platformStyleGfx.fillStyle(pipePalette.body, 1).fillRect(x, y, 5, 12).fillRect(x + width - 5, y, 5, 12);
      platformStyleGfx.lineStyle(1, pipePalette.band, 0.85).strokeRect(x + 0.5, y + 0.5, 4, 11).strokeRect(x + width - 4.5, y + 0.5, 4, 11);
      for (let rx = x + 24; rx < x + width - 16; rx += 32) {
        platformStyleGfx.fillStyle(pipePalette.band, 0.85).fillRect(rx, y, 3, 12);
      }
    } else if (room.theme === 'cargo' || room.theme === 'workshop') {
      // 货舱集装箱 / 工程箱平台（瓦楞竖肋 + 工业黄黑警示边）
      platformStyleGfx.fillStyle(0x3a2a1d, 0.96).fillRect(x, y, width, 12);
      platformStyleGfx.fillStyle(0xf59e0b, 0.95).fillRect(x, y, width, 2);
      for (let rx = x + 4; rx < x + width - 4; rx += 8) {
        platformStyleGfx.fillStyle(0x24180f, 0.85).fillRect(rx, y + 3, 2, 7);
        platformStyleGfx.fillStyle(0xfbbf24, 0.75).fillRect(rx, y, 3, 2);
      }
      platformStyleGfx.lineStyle(1, 0x160f0a, 0.95).strokeRect(x + 0.5, y + 0.5, width - 1, 11);
    } else if (room.theme === 'greenhouse') {
      // 温室生态花槽木栅桥（翠绿藤叶垂边 + 青铜边框）
      platformStyleGfx.fillStyle(0x1f3a2c, 0.95).fillRect(x, y + 1, width, 10);
      platformStyleGfx.fillStyle(0x4ade80, 0.92).fillRect(x, y, width, 3);
      for (let rx = x + 4; rx < x + width - 4; rx += 10) {
        platformStyleGfx.fillStyle(0x22c55e, 0.9).fillRect(rx, y + 3, 4, 3);
        platformStyleGfx.fillStyle(0x86efac, 0.8).fillRect(rx + 2, y + 1, 3, 2);
      }
      platformStyleGfx.lineStyle(1, 0x0d261a, 0.95).strokeRect(x + 0.5, y + 1.5, width - 1, 9);
    } else {
      // 舰桥 / 训练室 / 晴空甲板：航空钢桁架（X 形斜撑钢梁 + 亮黄顶缘）
      platformStyleGfx.fillStyle(0x1e293b, 0.94).fillRect(x, y, width, 11);
      platformStyleGfx.fillStyle(room.theme === 'sunlit' ? 0xffd802 : 0x38bdf8, 0.92).fillRect(x, y, width, 2);
      platformStyleGfx.lineStyle(1, 0x64748b, 0.85);
      for (let rx = x + 2; rx + 12 <= x + width - 2; rx += 12) {
        platformStyleGfx.lineBetween(rx, y + 2, rx + 12, y + 10);
        platformStyleGfx.lineBetween(rx + 12, y + 2, rx, y + 10);
      }
      platformStyleGfx.lineStyle(1, 0x0f172a, 0.95).strokeRect(x + 0.5, y + 0.5, width - 1, 10);
    }
  }

  // 可攀爬藤蔓 / 露天甲板缆绳网（V）
  const vineSprites: { sprite: Phaser.GameObjects.Image; baseX: number; row: number }[] = [];
  const vineFrame = room.theme === 'greenhouse' ? TILE_FRAME.vineGreen : TILE_FRAME.vineRigging;
  let vineHintPlaced = false;
  for (const vine of level.vines) {
    const sp = scene.add.image(vine.x, vine.y, TEX.tiles, String(vineFrame)).setOrigin(0, 0).setDepth(13);
    vineSprites.push({ sprite: sp, baseX: vine.x, row: vine.y / RULES.tile });
    if (!vineHintPlaced && vine.y >= 160) {
      vineHintPlaced = true;
      scene.add.text(vine.x + 8, vine.y - 12, '▲ 攀爬', {
        fontFamily: "Bender, SourceHan, 'Noto Sans SC', sans-serif",
        fontSize: '8px',
        fontStyle: 'bold',
        color: room.theme === 'greenhouse' ? '#86efac' : '#fde047',
        backgroundColor: '#0b1016cc',
        padding: { x: 4, y: 1 },
      }).setOrigin(0.5).setDepth(19);
    }
  }

  // 上升蒸汽 / 生态花粉气流（U）
  const updraftSet = new Set(level.updrafts.map(({ x, y }) => `${x},${y}`));
  const updraftStreams: Phaser.GameObjects.TileSprite[] = [];
  const updraftTint = room.theme === 'greenhouse' ? THEME.green : THEME.cyanBright;
  for (const u of level.updrafts) {
    const hasBelow = updraftSet.has(`${u.x},${u.y + RULES.tile}`);
    if (!hasBelow) {
      scene.add.image(u.x, u.y, TEX.tiles, String(TILE_FRAME.updraftVent)).setOrigin(0, 0).setDepth(13);
    }
    const stream = scene.add.tileSprite(u.x, u.y, RULES.tile, RULES.tile, TEX.updraftStream)
      .setOrigin(0, 0)
      .setTint(updraftTint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.52)
      .setDepth(11);
    updraftStreams.push(stream);
  }

  // 气压弹力跳板（P）
  const springVisuals = level.springs.map((rect) => {
    const glow = scene.add.image(rect.x + 8, rect.y + 10, TEX.glowOrb)
      .setTint(THEME.cyanBright)
      .setDisplaySize(32, 24)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.36)
      .setDepth(12);
    const sprite = scene.add.image(rect.x, rect.y, TEX.tiles, String(TILE_FRAME.springIdle))
      .setOrigin(0, 0)
      .setDepth(13);
    return { sprite, glow, x: rect.x + 8, y: rect.y + 8 };
  });

  // 工业物流输送带（> / <，贴合地面顶边铺设，动画帧滚动）
  const conveyorRightSprites = level.conveyorsRight.map((rect) =>
    scene.add.image(rect.x, rect.y + 10, TEX.tiles, String(TILE_FRAME.conveyorRightA))
      .setOrigin(0, 0)
      .setCrop(0, 0, 16, 6)
      .setDepth(13),
  );
  const conveyorLeftSprites = level.conveyorsLeft.map((rect) =>
    scene.add.image(rect.x, rect.y + 10, TEX.tiles, String(TILE_FRAME.conveyorLeftA))
      .setOrigin(0, 0)
      .setCrop(0, 0, 16, 6)
      .setDepth(13),
  );

  // 轨道移动工业吊台（movingPlatforms）
  const railGfx = scene.add.graphics().setDepth(10);
  const movingPlatforms: MovingPlatformVisual[] = room.movingPlatforms.map((def) => {
    if (def.axis === 'x') {
      const x1 = def.x - def.range + def.width / 2;
      const x2 = def.x + def.range + def.width / 2;
      const ry = def.y + 5;
      railGfx.lineStyle(2, THEME.steelLit, 0.65).lineBetween(x1, ry, x2, ry);
      railGfx.fillStyle(THEME.yellow, 0.85).fillRect(x1 - 2, ry - 3, 4, 6).fillRect(x2 - 2, ry - 3, 4, 6);
    } else {
      const rx = def.x + def.width / 2;
      const y1 = def.y - def.range + 5;
      const y2 = def.y + def.range + 5;
      railGfx.lineStyle(2, THEME.steelLit, 0.65).lineBetween(rx, y1, rx, y2);
      railGfx.fillStyle(THEME.yellow, 0.85).fillRect(rx - 3, y1 - 2, 6, 4).fillRect(rx - 3, y2 - 2, 6, 4);
    }
    const container = scene.add.container(def.x, def.y).setDepth(13);
    const tileCount = Math.max(1, Math.round(def.width / RULES.tile));
    for (let i = 0; i < tileCount; i += 1) {
      container.add(scene.add.image(i * RULES.tile, 0, TEX.tiles, String(TILE_FRAME.movingPlatform)).setOrigin(0, 0));
    }
    return { def, container };
  });

  const decoys: DecoyVisual[] = level.decoys.map((rect) => {
    const sprite = scene.add.image(rect.x, rect.y, TEX.tiles, String(TILE_FRAME.decoyPlate)).setOrigin(0, 0).setDepth(12);
    return { rect, sprite, baseX: rect.x, baseY: rect.y };
  });

  const invisibles: InvisibleVisual[] = level.invisibles.map((rect) => {
    const sprite = scene.add.image(rect.x, rect.y, TEX.tiles, String(TILE_FRAME.invisibleBlock))
      .setOrigin(0, 0)
      .setDepth(13)
      .setVisible(false);
    return { rect, sprite, baseX: rect.x, baseY: rect.y };
  });

  const fallingTraps: FallingTrapVisual[] = level.fallingTraps.map((rect) => {
    const cx = rect.x + rect.width / 2;
    const cable = scene.add.rectangle(cx, 0, 2, rect.y, THEME.hazard, 0.55).setOrigin(0.5, 0).setDepth(11);
    const sprite = scene.add.image(rect.x, rect.y, TEX.tiles, String(TILE_FRAME.fallingTrap)).setOrigin(0, 0).setDepth(13);
    const glow = scene.add.image(cx, rect.y + 8, TEX.glowOrb)
      .setTint(THEME.hazard)
      .setDisplaySize(34, 34)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.24)
      .setDepth(12);
    return { rect, sprite, cable, glow, baseX: rect.x, baseY: rect.y };
  });

  for (const hazard of level.hazards) {
    scene.add.image(hazard.x, hazard.y, TEX.tiles, String(TILE_FRAME.hazardSpike)).setOrigin(0, 0).setDepth(13);
  }
  const hazardGlow = scene.add.graphics().setDepth(11);
  for (const hazard of level.hazards) {
    hazardGlow.fillStyle(THEME.hazard, 0.15).fillRect(hazard.x, hazard.y - 4, hazard.width, 10);
  }

  const checkpointVisuals = level.checkpoints.map((rect, idx) => {
    const code = checkpointCodePrefix[idx] ?? `CP-0${idx + 1}`;
    const sprite = scene.add.image(rect.x, rect.y, TEX.tiles, String(TILE_FRAME.checkpointOff)).setOrigin(0, 0).setDepth(13);
    const glow = scene.add.image(rect.x + 8, rect.y + 5, TEX.glowOrb)
      .setTint(THEME.orange)
      .setDisplaySize(38, 38)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.32)
      .setDepth(12);
    const label = scene.add.text(rect.x + 8, rect.y - 12, code, {
      fontFamily: 'Bender, sans-serif',
      fontSize: '8px',
      fontStyle: 'bold',
      color: '#f5b82e',
      backgroundColor: '#0b1016b8',
      padding: { x: 3, y: 1 },
    }).setOrigin(0.5).setDepth(18);
    return { sprite, glow, label, code, x: rect.x + 8, y: rect.y + 6 };
  });

  const createPickups = (rects: readonly Rect[], texKey: string, tint: number, scale: number): PickupVisual[] =>
    rects.map((rect) => {
      const cx = rect.x + rect.width / 2;
      const cy = rect.y + rect.height / 2 - 4;
      const glow = scene.add.image(cx, cy, TEX.glowOrb)
        .setTint(tint)
        .setDisplaySize(40, 40)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.45)
        .setDepth(13);
      const sprite = scene.add.image(cx, cy, texKey)
        .setOrigin(0.5)
        .setScale(scale)
        .setDepth(14);
      return { rect, sprite, glow, baseY: cy };
    });

  const sanityPickups = createPickups(level.sanityPickups, ITEM_SANITY_KEY, THEME.orange, 0.72);
  const shieldPickups = createPickups(level.shieldPickups, ITEM_DEVICE_KEY, THEME.shieldCyan, 0.72);
  const originitePickups = createPickups(level.originitePickups, ITEM_ORIGINITE_KEY, THEME.yellow, 0.75);
  const lmdPickups = createPickups(level.lmdPickups, ITEM_LMD_KEY, THEME.cyanBright, 0.76);

  // =========================================================================
  // 体积工业吊灯与光柱
  // =========================================================================
  const lampCones: Phaser.GameObjects.Image[] = [];
  const lampOrbs: Phaser.GameObjects.Image[] = [];
  const lampFixtures = scene.add.graphics().setDepth(11);
  for (const lamp of level.lamps) {
    const cx = lamp.x + lamp.width / 2;
    const cy = lamp.y + lamp.height / 2;
    lampFixtures.lineStyle(2, THEME.steelLit, room.theme === 'sunlit' ? 0.45 : 0.7).lineBetween(cx, 0, cx, cy);
    lampFixtures.fillStyle(THEME.steelDark, 1).fillRect(cx - 8, cy - 3, 16, 6);
    lampFixtures.fillStyle(profile.lampTint, 1).fillRect(cx - 5, cy + 2, 10, 2);

    const cone = scene.add.image(cx, cy + 2, TEX.lampCone)
      .setOrigin(0.5, 0)
      .setDisplaySize(132, 220)
      .setTint(profile.lampTint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(profile.lampAlpha)
      .setDepth(18);
    lampCones.push(cone);

    const orb = scene.add.image(cx, cy + 4, TEX.glowOrb)
      .setTint(profile.lampTint)
      .setDisplaySize(48, 48)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.45)
      .setDepth(18);
    lampOrbs.push(orb);
  }

  // =========================================================================
  // PRTS 核心终端（仅隐藏房 prts_core）
  // =========================================================================
  let prtsCoreOrb: Phaser.GameObjects.Image | undefined;
  let prtsCoreGlow: Phaser.GameObjects.Image | undefined;
  let prtsCoreTag: Phaser.GameObjects.Text | undefined;
  let prtsCoreBaseY = 0;
  if (level.prtsCore) {
    const rx = level.prtsCore.x + level.prtsCore.width / 2;
    const ry = level.prtsCore.y - 24;
    prtsCoreBaseY = ry;
    prtsCoreGlow = scene.add.image(rx, ry, TEX.glowOrb)
      .setTint(THEME.hazard)
      .setDisplaySize(148, 148)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.42)
      .setDepth(12);
    prtsCoreOrb = scene.add.image(rx, ry, TEX.prtsCoreOrb)
      .setOrigin(0.5)
      .setScale(1.35)
      .setDepth(14);
    prtsCoreTag = scene.add.text(rx, ry - 58, 'PRTS // ROOT CORE', {
      fontFamily: 'Bender, sans-serif',
      fontSize: '9px',
      fontStyle: 'bold',
      color: '#ff8a95',
      backgroundColor: '#12080ee6',
      padding: { x: 6, y: 2 },
    }).setOrigin(0.5).setDepth(19);
  }

  // =========================================================================
  // 明日方舟 NPC（极境 / 棘刺 / 可露希尔+商店提示 / 假博士 / 真博士）
  // =========================================================================
  let elysiumSprite: Phaser.GameObjects.Sprite | undefined;
  let elysiumRope: Phaser.GameObjects.Rectangle | undefined;
  let elysiumGlow: Phaser.GameObjects.Image | undefined;
  let elysiumTag: Phaser.GameObjects.Text | undefined;
  let elysiumPos = { x: 0, y: 0 };
  if (level.elysium) {
    const ex = level.elysium.x + level.elysium.width / 2;
    const ey = level.elysium.y + level.elysium.height / 2 - 14;
    elysiumPos = { x: ex, y: ey };
    elysiumRope = scene.add.rectangle(ex, 0, 2, Math.max(8, ey - 22), THEME.yellow, 0.78).setOrigin(0.5, 0).setDepth(11);
    elysiumSprite = scene.add.sprite(ex, ey, NPC_SHEET_KEY, 0).setOrigin(0.5, 0.5).setDepth(14).play('npc-elysium');
    elysiumGlow = scene.add.image(ex, ey + 14, TEX.glowOrb)
      .setTint(THEME.cyanBright)
      .setDisplaySize(78, 78)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.55)
      .setDepth(13);
    elysiumTag = scene.add.text(ex, ey - 38, 'SIGNAL // 极境', {
      fontFamily: "Bender, SourceHan, 'Noto Sans SC', sans-serif",
      fontSize: '9px',
      fontStyle: 'bold',
      color: '#38bdf8',
      backgroundColor: '#0b141ecc',
      padding: { x: 5, y: 2 },
    }).setOrigin(0.5).setDepth(19);
  }

  let thornsSprite: Phaser.GameObjects.Sprite | undefined;
  let thornsGlow: Phaser.GameObjects.Image | undefined;
  let thornsTag: Phaser.GameObjects.Text | undefined;
  let thornsPos = { x: 0, y: 0 };
  if (level.thorns) {
    const tx = level.thorns.x + level.thorns.width / 2;
    const ty = level.thorns.y + level.thorns.height + 2;
    thornsPos = { x: tx, y: ty - 28 };
    thornsSprite = scene.add.sprite(tx, ty, NPC_SHEET_KEY, 4).setOrigin(0.5, 1).setDepth(14).play('npc-thorns');
    thornsGlow = scene.add.image(tx + 8, ty - 34, TEX.glowOrb)
      .setTint(THEME.amber)
      .setDisplaySize(72, 72)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.45)
      .setDepth(13);
    thornsTag = scene.add.text(tx, ty - 66, 'DESTREZA // 棘刺', {
      fontFamily: "Bender, SourceHan, 'Noto Sans SC', sans-serif",
      fontSize: '9px',
      fontStyle: 'bold',
      color: '#f0d878',
      backgroundColor: '#19140acc',
      padding: { x: 5, y: 2 },
    }).setOrigin(0.5).setDepth(19);
  }

  let closureGlow: Phaser.GameObjects.Image | undefined;
  let closureTag: Phaser.GameObjects.Text | undefined;
  let closureShopPrompt: Phaser.GameObjects.Text | undefined;
  let closurePos = { x: 0, y: 0 };
  if (level.closure) {
    const cx = level.closure.x + level.closure.width / 2;
    const cy = level.closure.y + level.closure.height + 2;
    closurePos = { x: cx, y: cy - 28 };
    scene.add.sprite(cx, cy, NPC_EXTRA_SHEET_KEY, 0).setOrigin(0.5, 1).setDepth(14).play('npc-closure');
    closureGlow = scene.add.image(cx, cy - 28, TEX.glowOrb)
      .setTint(THEME.closureRed)
      .setDisplaySize(82, 82)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.48)
      .setDepth(13);
    closureTag = scene.add.text(cx, cy - 66, 'WORKSHOP // 可露希尔', {
      fontFamily: "Bender, SourceHan, 'Noto Sans SC', sans-serif",
      fontSize: '9px',
      fontStyle: 'bold',
      color: '#fb7185',
      backgroundColor: '#1c0d14cc',
      padding: { x: 5, y: 2 },
    }).setOrigin(0.5).setDepth(19);
    closureShopPrompt = scene.add.text(cx, cy - 84, '[E] 进入采购部商店', {
      fontFamily: "Bender, SourceHan, 'Noto Sans SC', sans-serif",
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#ffd802',
      backgroundColor: '#121a22f0',
      padding: { x: 6, y: 2 },
    }).setOrigin(0.5).setDepth(21).setVisible(false);
  }

  let fakeDocSprite: Phaser.GameObjects.Sprite | undefined;
  let fakeDocTag: Phaser.GameObjects.Text | undefined;
  let fakeDocPos = { x: 0, y: 0 };
  if (level.fakeGoal) {
    const fx = level.fakeGoal.x + level.fakeGoal.width / 2;
    const fy = level.fakeGoal.y + level.fakeGoal.height + 4;
    fakeDocPos = { x: fx, y: fy - 24 };
    fakeDocSprite = scene.add.sprite(fx, fy, NPC_EXTRA_SHEET_KEY, 4)
      .setOrigin(0.5, 1)
      .setDepth(14);
    fakeDocSprite.play('npc-fake-doctor-idle');
    fakeDocTag = scene.add.text(fx, fy - 62, 'TARGET // 博士？', {
      fontFamily: "Bender, SourceHan, 'Noto Sans SC', sans-serif",
      fontSize: '9px',
      fontStyle: 'bold',
      color: '#ffd802',
      backgroundColor: '#14120acc',
      padding: { x: 5, y: 2 },
    }).setOrigin(0.5).setDepth(19);
  }

  let goalGlow: Phaser.GameObjects.Image | undefined;
  if (level.goal) {
    const gx = level.goal.x + level.goal.width / 2;
    const gy = level.goal.y + level.goal.height / 2 - 14;
    if (options?.isChaseEscape) {
      // 追捕终章终点：罗德岛逃生艇气密出口闸门（不再重复摆放第二个博士）
      const floorY = level.goal.y + level.goal.height;
      const doorGfx = scene.add.graphics().setDepth(14);
      // 工业重型气密门外框
      doorGfx.fillStyle(0x0b121a, 1).fillRect(gx - 22, floorY - 56, 44, 56);
      doorGfx.fillStyle(0x2b3947, 1).fillRect(gx - 20, floorY - 54, 40, 54);
      doorGfx.lineStyle(1, 0x64748b, 0.9).strokeRect(gx - 20.5, floorY - 54.5, 41, 55);
      // 发光撤离通道内门（翡翠绿 + 战术天青能量门帘）
      doorGfx.fillStyle(0x052e1c, 1).fillRect(gx - 14, floorY - 46, 28, 46);
      doorGfx.fillStyle(0x22c55e, 0.42).fillRect(gx - 12, floorY - 44, 24, 44);
      doorGfx.fillStyle(0x7dd3fc, 0.55).fillRect(gx - 7, floorY - 42, 14, 42);
      // 门内发光向右引导箭头 ▶▶
      doorGfx.fillStyle(0xdcfce7, 0.95)
        .fillTriangle(gx - 6, floorY - 29, gx + 4, floorY - 23, gx - 6, floorY - 17)
        .fillTriangle(gx + 1, floorY - 29, gx + 10, floorY - 23, gx + 1, floorY - 17);
      // 顶部黄黑警戒横梁与亮绿通行灯
      doorGfx.fillStyle(0xffd802, 1).fillRect(gx - 20, floorY - 54, 40, 5);
      for (let sx = gx - 18; sx < gx + 18; sx += 8) {
        doorGfx.fillStyle(0x0d131a, 1).fillRect(sx, floorY - 54, 4, 5);
      }
      doorGfx.fillStyle(0x4ade80, 1).fillRect(gx - 4, floorY - 59, 8, 4);
      goalGlow = scene.add.image(gx, floorY - 26, TEX.glowOrb)
        .setTint(THEME.green)
        .setDisplaySize(116, 116)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.55)
        .setDepth(13);
      scene.add.text(gx, floorY - 68, 'ESCAPE POD // 逃生艇出口 ▶', {
        fontFamily: "Bender, SourceHan, 'Noto Sans SC', sans-serif",
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#86efac',
        backgroundColor: '#052e1ce6',
        padding: { x: 6, y: 2 },
      }).setOrigin(0.5).setDepth(19);
    } else {
      cables.lineStyle(2, THEME.yellow, 0.9).lineBetween(gx, 0, gx, gy - 20);
      scene.add.sprite(gx, gy, NPC_SHEET_KEY, 8).setOrigin(0.5, 0.5).setDepth(14).play('npc-doctor');
      goalGlow = scene.add.image(gx, gy + 8, TEX.glowOrb)
        .setTint(THEME.sunGold)
        .setDisplaySize(104, 104)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.6)
        .setDepth(13);
      scene.add.text(gx, gy - 42, 'TARGET // 博士', {
        fontFamily: "Bender, SourceHan, 'Noto Sans SC', sans-serif",
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#ffd802',
        backgroundColor: '#14120ad9',
        padding: { x: 6, y: 2 },
      }).setOrigin(0.5).setDepth(19);
    }
  }

  // =========================================================================
  // 主角 M3
  // =========================================================================
  const startX = level.spawn?.x ?? 64;
  const startY = level.spawn?.y ?? 358;
  const playerGlow = scene.add.image(startX, startY, TEX.glowOrb)
    .setTint(THEME.green)
    .setDisplaySize(44, 44)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setAlpha(0.24)
    .setDepth(14);

  const shieldRing = scene.add.circle(startX, startY, 18)
    .setStrokeStyle(2, THEME.shieldCyan, 0.85)
    .setFillStyle(THEME.shieldCyan, 0.08)
    .setDepth(16)
    .setVisible(false);

  const playerSprite = scene.add.sprite(startX, startY, CAT_SHEET_KEY, 0)
    .setOrigin(0.5, 1)
    .setDepth(15);
  playerSprite.play('m3-idle');

  // =========================================================================
  // L5：前景暗色钢梁遮挡层 + 主题飘尘/孢子 + 露天阵风风丝
  // =========================================================================
  const fgBeams = scene.add.tileSprite(0, 0, viewW, viewH, TEX.fgBeams)
    .setOrigin(0, 0)
    .setScrollFactor(0)
    .setDepth(24)
    .setAlpha(profile.fgBeamAlpha);

  const dustParticles = Array.from({ length: reducedMotion ? 0 : 30 }, (_, index) => {
    const px = (index * 71) % viewW;
    const py = (index * 47) % viewH;
    const sprite = scene.add.image(px, py, TEX.dust)
      .setScrollFactor(0)
      .setDepth(22)
      .setTint(index % 3 === 0 ? profile.dustB : profile.dustA)
      .setAlpha(0.22 + (index % 5) * 0.08);
    const vy = room.theme === 'prts_core' ? 4 + (index % 3) * 2 : -3 - (index % 3) * 2;
    return { sprite, vx: -6 - (index % 4) * 3, vy, phase: index * 0.7 };
  });

  const windStreaks = Array.from({ length: reducedMotion || !room.hasWind ? 0 : 12 }, (_, index) => {
    const sprite = scene.add.image((index * 83) % viewW, 36 + (index * 31) % (viewH - 72), TEX.windStreak)
      .setScrollFactor(0)
      .setDepth(23)
      .setAlpha(0);
    return { sprite, speed: 320 + (index % 4) * 75 };
  });

  const vignette = scene.add.graphics().setScrollFactor(0).setDepth(25).setAlpha(profile.vignetteAlpha);
  vignette.fillGradientStyle(THEME.shadow, THEME.shadow, THEME.shadow, THEME.shadow, 0.42, 0.42, 0, 0).fillRect(0, 0, viewW, 34);
  vignette.fillGradientStyle(THEME.shadow, THEME.shadow, THEME.shadow, THEME.shadow, 0, 0, 0.44, 0.44).fillRect(0, viewH - 36, viewW, 36);

  type FxItem = {
    obj: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | Phaser.GameObjects.Arc | Phaser.GameObjects.Rectangle | Phaser.GameObjects.Ellipse;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
    grow?: number;
    gravity?: number;
    rotSpeed?: number;
    startAlpha?: number;
    baseScale?: number;
    shrink?: boolean;
  };
  const fxList: FxItem[] = [];

  function addCrystalShard(
    x: number,
    y: number,
    vx: number,
    vy: number,
    color: number,
    size = 4,
    maxLife = 260,
    gravity = 180,
  ) {
    if (reducedMotion) return;
    const shard = scene.add.rectangle(x, y, size * 1.4, size * 0.72, color, 1)
      .setRotation(Math.atan2(vy, vx))
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(22);
    fxList.push({
      obj: shard,
      vx,
      vy,
      life: 0,
      maxLife,
      gravity,
      rotSpeed: (vx >= 0 ? 1 : -1) * (5 + (size % 3) * 2.5),
      startAlpha: 0.96,
      baseScale: 1,
      shrink: true,
    });
  }

  function addSparkBurst(x: number, y: number, color: number, count: number, speed = 80) {
    if (reducedMotion) return;
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + (i % 2) * 0.25;
      const spd = speed * (0.5 + (i % 3) * 0.28);
      const sp = scene.add.image(x, y, TEX.spark)
        .setTint(color)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(20);
      fxList.push({ obj: sp, vx: Math.cos(angle) * spd, vy: Math.sin(angle) * spd - 20, life: 0, maxLife: 320 });
    }
  }

  let currentAnim: CatAnimKey = 'idle';
  let lastAttackSeq = -1;

  function updatePlayer(x: number, y: number, anim: CatAnimKey, facing: 1 | -1, opts?: PlayerRenderOptions) {
    const px = Math.round(x + RULES.bodyWidth / 2);
    const py = Math.round(y + RULES.bodyHeight + 3);
    playerSprite.setPosition(px, py);
    playerSprite.setFlipX(facing === -1);
    playerGlow.setPosition(px + facing * 3, py - 15);

    const invuln = Boolean(opts?.invuln);
    const dashInvuln = Boolean(opts?.dashInvuln);
    const t = opts?.timeMs ?? 0;
    if (dashInvuln) {
      playerSprite.setAlpha(0.68);
    } else {
      playerSprite.setAlpha(invuln && Math.floor(t / 65) % 2 === 0 ? 0.32 : 1);
    }

    if (dashInvuln) playerSprite.setTint(THEME.yellow);
    else if (opts?.dashing) playerSprite.setTint(THEME.cyanBright);
    else if (opts?.climbing) playerSprite.setTint(0xd9f99d);
    else playerSprite.clearTint();

    const shield = opts?.shield ?? 0;
    if (dashInvuln) {
      shieldRing.setVisible(true);
      shieldRing.setPosition(px, py - 14);
      shieldRing.setStrokeStyle(2.5, THEME.yellow, 0.95);
      shieldRing.setScale(reducedMotion ? 1.08 : 1.06 + Math.sin(t * 0.03) * 0.12);
    } else if (shield > 0) {
      shieldRing.setVisible(true);
      shieldRing.setPosition(px, py - 14);
      const ringColor = shield >= 3 ? THEME.green : shield >= 2 ? THEME.yellow : THEME.shieldCyan;
      shieldRing.setStrokeStyle(shield >= 2 ? 2.5 : 1.5, ringColor, 0.85);
      shieldRing.setScale(reducedMotion ? 1 : 0.96 + Math.sin(t * 0.008) * 0.08);
    } else {
      shieldRing.setVisible(false);
    }

    const isAttackAnim = anim === 'attack' || anim === 'pogo';
    playerSprite.anims.timeScale = isAttackAnim ? (opts?.attackTimeScale ?? 1) : 1;
    const attackRestarted = isAttackAnim && opts?.attackSeq !== undefined && opts.attackSeq !== lastAttackSeq;
    if (anim !== currentAnim || attackRestarted) {
      currentAnim = anim;
      if (isAttackAnim && opts?.attackSeq !== undefined) {
        lastAttackSeq = opts.attackSeq;
      }
      playerSprite.play(`m3-${anim}`, !attackRestarted);
    }
  }

  const maxScrollX = Math.max(1, level.width - viewW);
  let lastConveyorPhase = -1;

  function updateCameraEffects(camera: Phaser.Cameras.Scene2D.Camera, timeMs: number, dtMs: number, windActive: boolean) {
    const scrollX = camera.scrollX;
    const t = timeMs * 0.001;

    if (!reducedMotion) {
      if (clouds) clouds.tilePositionX = Math.round(scrollX * 0.08 + t * 5);
      if (tileBgFar) tileBgFar.tilePositionX = Math.round(scrollX * 0.26);
      if (tileBgMid) tileBgMid.tilePositionX = Math.round(scrollX * 0.5);
      if (panBg) panBg.setPosition(-Math.round(clamp01(scrollX / maxScrollX) * 94), 0);
      fgBeams.tilePositionX = Math.round(scrollX * 1.24);

      for (const stream of updraftStreams) {
        stream.tilePositionY = Math.round(t * 96);
      }
      for (const v of vineSprites) {
        v.sprite.setX(Math.round(v.baseX + Math.sin(t * 2.1 + v.row * 0.45) * 1.2));
      }
      const conveyorPhase = Math.floor(timeMs / 130) % 2;
      if (conveyorPhase !== lastConveyorPhase) {
        lastConveyorPhase = conveyorPhase;
        const rFrame = String(conveyorPhase === 0 ? TILE_FRAME.conveyorRightA : TILE_FRAME.conveyorRightB);
        const lFrame = String(conveyorPhase === 0 ? TILE_FRAME.conveyorLeftA : TILE_FRAME.conveyorLeftB);
        for (const sp of conveyorRightSprites) sp.setFrame(rFrame);
        for (const sp of conveyorLeftSprites) sp.setFrame(lFrame);
      }
      if (prtsCoreOrb && prtsCoreGlow) {
        const y = Math.round(prtsCoreBaseY + Math.sin(t * 1.9) * 5);
        prtsCoreOrb.setY(y);
        prtsCoreGlow.setY(y).setAlpha(0.32 + Math.abs(Math.sin(t * 2.3)) * 0.34);
      }
      if (closureShopPrompt?.visible) {
        closureShopPrompt.setY(Math.round(closurePos.y - 56 + Math.sin(t * 4.5) * 2.5));
      }
    }

    for (let i = 0; i < sunBeams.length; i += 1) {
      const shimmer = reducedMotion ? 1 : 0.84 + Math.sin(t * 1.4 + i * 1.7) * 0.16;
      sunBeams[i].setAlpha(profile.sunBeamAlpha * shimmer);
    }

    for (let i = 0; i < lampCones.length; i += 1) {
      const pulse = reducedMotion ? 1 : 0.9 + Math.sin(t * 2.1 + i * 1.3) * 0.1;
      lampCones[i].setAlpha(profile.lampAlpha * pulse);
      lampOrbs[i].setAlpha(0.45 * pulse);
    }

    for (let i = 0; i < exitGlows.length; i += 1) {
      exitGlows[i].setAlpha(reducedMotion ? 0.36 : 0.24 + Math.abs(Math.sin(t * 2.6 + i)) * 0.24);
    }

    if (elysiumGlow?.visible) elysiumGlow.setAlpha(reducedMotion ? 0.5 : 0.36 + Math.abs(Math.sin(t * 3.4)) * 0.32);
    if (thornsGlow?.visible) thornsGlow.setAlpha(reducedMotion ? 0.45 : 0.34 + Math.abs(Math.sin(t * 2.5 + 1)) * 0.28);
    if (closureGlow) closureGlow.setAlpha(reducedMotion ? 0.48 : 0.36 + Math.abs(Math.sin(t * 2.9 + 0.5)) * 0.28);
    if (goalGlow) goalGlow.setAlpha(reducedMotion ? 0.55 : 0.45 + Math.abs(Math.sin(t * 2.8)) * 0.28);

    for (const group of [sanityPickups, shieldPickups, originitePickups, lmdPickups]) {
      for (let i = 0; i < group.length; i += 1) {
        const item = group[i];
        if (!item.sprite.visible) continue;
        const y = Math.round(item.baseY + (reducedMotion ? 0 : Math.sin(t * 3.6 + i * 1.1) * 3));
        item.sprite.setY(y);
        item.glow.setY(y);
      }
    }

    const dt = Math.min(dtMs, 50) * 0.001;
    const dustWindBoost = windActive ? -110 : 0;
    for (const dust of dustParticles) {
      let nx = dust.sprite.x + (dust.vx + dustWindBoost) * dt;
      let ny = dust.sprite.y + (dust.vy + Math.sin(t * 1.4 + dust.phase) * 4) * dt;
      if (nx < -4) nx += viewW + 8;
      if (ny < -4) ny += viewH + 8;
      if (ny > viewH + 4) ny -= viewH + 8;
      dust.sprite.setPosition(nx, ny);
    }

    for (const streak of windStreaks) {
      if (windActive) {
        let nx = streak.sprite.x - streak.speed * dt;
        if (nx < -40) nx = viewW + 40;
        streak.sprite.setX(nx);
        streak.sprite.setAlpha(0.52);
      } else {
        streak.sprite.setAlpha(Math.max(0, streak.sprite.alpha - dt * 2.5));
      }
    }

    for (let i = fxList.length - 1; i >= 0; i -= 1) {
      const fx = fxList[i];
      fx.life += dtMs;
      const ratio = fx.life / fx.maxLife;
      if (ratio >= 1) {
        fx.obj.destroy();
        fxList.splice(i, 1);
        continue;
      }
      if (fx.gravity) fx.vy += fx.gravity * dt;
      fx.obj.x += fx.vx * dt;
      fx.obj.y += fx.vy * dt;
      if (fx.rotSpeed && (fx.obj instanceof Phaser.GameObjects.Rectangle || fx.obj instanceof Phaser.GameObjects.Image || fx.obj instanceof Phaser.GameObjects.Sprite)) {
        fx.obj.rotation += fx.rotSpeed * dt;
      }
      const startAlpha = fx.startAlpha ?? 1;
      fx.obj.setAlpha(startAlpha * (1 - ratio));
      const base = fx.baseScale ?? 1;
      if (fx.grow) fx.obj.setScale(base * (1 + ratio * fx.grow));
      else if (fx.shrink) fx.obj.setScale(base * Math.max(0.15, 1 - ratio * 0.72));
    }
  }

  function updateSecretWallProximity(playerCx: number, playerCy: number) {
    if (secretWallTiles.length === 0) return;
    for (const tile of secretWallTiles) {
      const dist = Math.hypot(playerCx - tile.cx, playerCy - tile.cy);
      const alpha = dist < 56 ? 0.18 : dist < 96 ? 0.55 : 0.94;
      tile.sprite.setAlpha(alpha);
    }
  }

  function setClosurePromptVisible(visible: boolean) {
    closureShopPrompt?.setVisible(visible);
  }

  function setPrtsCoreVisualVisible(visible: boolean, tagText?: string) {
    prtsCoreOrb?.setVisible(visible);
    prtsCoreGlow?.setVisible(visible);
    if (prtsCoreTag) {
      prtsCoreTag.setVisible(visible || Boolean(tagText));
      if (tagText) prtsCoreTag.setText(tagText);
    }
  }

  function triggerSpringFx(index: number) {
    const sp = springVisuals[index];
    if (!sp) return;
    sp.sprite.setFrame(String(TILE_FRAME.springBoost));
    sp.glow.setAlpha(0.85);
    scene.time.delayedCall(180, () => {
      if (sp.sprite.active) {
        sp.sprite.setFrame(String(TILE_FRAME.springIdle));
        sp.glow.setAlpha(0.36);
      }
    });
    if (reducedMotion) return;
    const ring = scene.add.circle(sp.x, sp.y, 7).setStrokeStyle(2, THEME.cyanBright, 1).setDepth(20);
    fxList.push({ obj: ring, vx: 0, vy: -24, life: 0, maxLife: 280, grow: 2.6 });
    addSparkBurst(sp.x, sp.y - 4, THEME.yellow, 8, 95);
  }

  function triggerPrtsCoreScareFx() {
    if (prtsCoreTag) {
      prtsCoreTag.setText('OVERRIDE // FOUND YOU').setColor('#ffffff');
    }
    if (!reducedMotion) {
      scene.cameras.main.shake(420, 0.011);
      scene.cameras.main.flash(180, 180, 20, 42);
    }
    if (prtsCoreOrb) {
      addSparkBurst(prtsCoreOrb.x, prtsCoreOrb.y, THEME.hazard, 18, 120);
    }
  }

  function spawnLandDust(x: number, y: number) {
    if (reducedMotion) return;
    for (const dir of [-1, 1]) {
      const sp = scene.add.image(x + dir * 4, y - 2, TEX.spark).setTint(THEME.edge).setDepth(16);
      fxList.push({ obj: sp, vx: dir * 48, vy: -18, life: 0, maxLife: 200 });
    }
  }

  function spawnDoubleJumpFx(x: number, y: number, facing: 1 | -1) {
    if (reducedMotion) return;
    const ring = scene.add.circle(x, y - 8, 8).setStrokeStyle(2, THEME.cyanBright, 0.95).setDepth(16);
    fxList.push({ obj: ring, vx: 0, vy: 12, life: 0, maxLife: 240, grow: 2.2 });
    const ghost = scene.add.sprite(x, y + 3, CAT_SHEET_KEY, 36)
      .setOrigin(0.5, 1)
      .setFlipX(facing === -1)
      .setTint(THEME.green)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.8)
      .setDepth(14);
    fxList.push({ obj: ghost, vx: -facing * 24, vy: 18, life: 0, maxLife: 220 });
    addSparkBurst(x, y - 4, THEME.green, 8, 76);
  }

  function spawnDashFx(x: number, y: number, facing: 1 | -1, destreza = false) {
    if (reducedMotion) return;
    const ghostTint = destreza ? THEME.amber : THEME.shieldCyan;
    const sparkTint = destreza ? THEME.thornsPurple : THEME.orange;
    const ghost = scene.add.sprite(x, y + 3, CAT_SHEET_KEY, 6)
      .setOrigin(0.5, 1)
      .setFlipX(facing === -1)
      .setTint(ghostTint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.8)
      .setDepth(14);
    fxList.push({ obj: ghost, vx: -facing * 45, vy: 0, life: 0, maxLife: 210 });
    addSparkBurst(x - facing * 8, y - 12, sparkTint, destreza ? 7 : 5, destreza ? 85 : 70);
  }

  function spawnHitFx(x: number, y: number, absorbedByShield: boolean) {
    if (!reducedMotion) {
      scene.cameras.main.shake(120, absorbedByShield ? 0.004 : 0.007);
    }
    const color = absorbedByShield ? THEME.shieldCyan : THEME.hazardGlow;
    const ring = scene.add.circle(x, y - 10, 10).setStrokeStyle(2.5, color, 1).setDepth(21);
    fxList.push({ obj: ring, vx: 0, vy: 0, life: 0, maxLife: 280, grow: 2.8 });
    addSparkBurst(x, y - 10, color, 12, 110);
  }

  /** Mon3tr 三技能风格四爪向中心聚点穿刺粒子：严格收敛于实际判定框焦点内，不再飘出判定区。 */
  function spawnSlashFx(x: number, y: number, dir: 'left' | 'right' | 'down', opts?: SlashFxOptions) {
    if (reducedMotion) return;
    const amp = Boolean(opts?.amp);
    const reach = Boolean(opts?.reach);
    const haste = Boolean(opts?.haste);
    const rangeScale = reach ? 1.45 : 1;
    const baseAngle = dir === 'down' ? Math.PI * 0.5 : dir === 'left' ? Math.PI : 0;
    const dirX = Math.cos(baseAngle);
    const dirY = Math.sin(baseAngle);
    const perpX = -dirY;
    const perpY = dirX;
    // 判定框起点（猫身前沿）与中心穿刺焦点（恰好落在 30px / 26px 判定前沿内）
    const startX = x + dirX * (dir === 'down' ? 0 : 8);
    const startY = dir === 'down' ? y - 2 : y - 13;
    const focalDist = (dir === 'down' ? 23 : 28) * rangeScale;
    const focalX = startX + dirX * focalDist;
    const focalY = startY + dirY * focalDist;

    const primaryColor = amp ? 0xffd802 : 0x8ef01a;
    const secondaryColor = amp ? 0x8ef01a : THEME.cyanBright;
    const coreColor = amp ? 0xfef08a : 0xecfeff;

    // 4 道从外围向中心焦点斜向汇聚的穿刺能量针（复刻四爪向一点刺出）
    const outerOffsets = [-11, -4.5, 4.5, 11];
    for (let i = 0; i < 4; i += 1) {
      const off = outerOffsets[i] * (reach ? 1.2 : 1);
      const sx = startX + perpX * off;
      const sy = startY + perpY * off;
      const dx = focalX - sx;
      const dy = focalY - sy;
      const ang = Math.atan2(dy, dx);
      const needleLen = (amp ? 11 : 8) * (reach ? 1.15 : 1);
      const needleThick = amp ? 2.2 : 1.5;
      const needle = scene.add.rectangle(sx + dx * 0.25, sy + dy * 0.25, needleLen, needleThick, i % 2 === 0 ? primaryColor : coreColor, 0.9)
        .setRotation(ang)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(22);
      // 约 180ms 内收束到焦点位置，绝不越过实际判定范围
      const travelSec = 0.18;
      fxList.push({
        obj: needle,
        vx: (dx * 0.72) / travelSec,
        vy: (dy * 0.72) / travelSec,
        life: 0,
        maxLife: amp ? 210 : 185,
        startAlpha: 0.9,
        shrink: true,
      });
    }

    // 焦点位置处绽放的小型碎晶微爆（留在判定框尖端附近，强化“刺中一点”手感）
    const shardCount = (amp ? 5 : 3) + (reach ? 2 : 0);
    for (let i = 0; i < shardCount; i += 1) {
      const frac = shardCount === 1 ? 0 : i / (shardCount - 1) - 0.5;
      const ang = baseAngle + frac * 0.9;
      const speed = (amp ? 68 : 50) * (0.75 + (i % 3) * 0.18);
      const col = i % 3 === 0 ? coreColor : i % 2 === 0 ? primaryColor : secondaryColor;
      addCrystalShard(
        focalX - dirX * 4,
        focalY - dirY * 4,
        Math.cos(ang) * speed,
        Math.sin(ang) * speed,
        col,
        amp ? 3.4 : 2.6,
        amp ? 210 : 175,
        50,
      );
    }

    if (reach) {
      const wave = scene.add.circle(focalX - dirX * 3, focalY - dirY * 3, 5)
        .setStrokeStyle(1.8, amp ? 0xffd802 : 0x8ef01a, 0.85)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(21);
      fxList.push({
        obj: wave,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 190,
        grow: 1.4,
        startAlpha: 0.85,
      });
    }

    if (haste) {
      const ghostFrame = dir === 'down' ? (amp ? 32 : 8) : (amp ? 26 : 2);
      const trail = scene.add.image(
        startX + dirX * (focalDist * 0.52),
        startY + dirY * (focalDist * 0.52),
        COMBAT_VFX_SHEET_KEY,
        ghostFrame,
      )
        .setFlipX(dir === 'left')
        .setScale(rangeScale)
        .setTint(amp ? 0xffd802 : 0x8ef01a)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.48)
        .setDepth(20);
      fxList.push({
        obj: trail,
        vx: dirX * 18,
        vy: dirY * 18,
        life: 0,
        maxLife: 155,
        startAlpha: 0.48,
        baseScale: rangeScale,
        shrink: true,
      });
    }
  }

  /** 猫爪斩击命中目标时的专属晶簇爆裂与真伤冲击波（区别于玩家受伤红闪）。 */
  function spawnSlashHitFx(x: number, y: number, dir: 'left' | 'right' | 'down', opts?: SlashFxOptions) {
    const amp = Boolean(opts?.amp);
    const defeated = Boolean(opts?.defeated);
    const deflect = Boolean(opts?.deflect);
    const cy = y - 10;
    const baseAngle = dir === 'down' ? Math.PI * 0.5 : dir === 'left' ? Math.PI : 0;

    if (!reducedMotion && (amp || defeated || deflect)) {
      scene.cameras.main.shake(defeated ? 110 : 75, defeated ? 0.0055 : amp ? 0.004 : 0.003);
    }

    const ringColor = deflect ? THEME.cyanBright : amp ? 0xffd802 : 0x8ef01a;
    const ring = scene.add.circle(x, cy, defeated ? 11 : 8)
      .setStrokeStyle(amp || defeated ? 2.8 : 2, ringColor, 1)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(22);
    fxList.push({ obj: ring, vx: 0, vy: 0, life: 0, maxLife: defeated ? 260 : 190, grow: defeated ? 3.2 : 2.3 });

    if (amp || deflect) {
      const innerRing = scene.add.circle(x, cy, 5)
        .setStrokeStyle(2, deflect ? 0xffffff : 0x8ef01a, 0.95)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(22);
      fxList.push({ obj: innerRing, vx: 0, vy: 0, life: 0, maxLife: 170, grow: 2.9 });
    }

    if (!reducedMotion) {
      const slashLen = defeated ? 28 : amp ? 24 : 16;
      for (const tilt of [0.68, -0.68]) {
        const cross = scene.add.rectangle(x, cy, slashLen, amp || defeated ? 3 : 2, amp ? 0xfef08a : 0xecfeff, 1)
          .setRotation(tilt)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(23);
        fxList.push({ obj: cross, vx: 0, vy: 0, life: 0, maxLife: 140, grow: 0.6, startAlpha: 1 });
      }
      const shardCount = defeated ? 12 : amp ? 9 : 6;
      for (let i = 0; i < shardCount; i += 1) {
        const spread = defeated ? Math.PI * 2 : 1.9;
        const ang = defeated
          ? (i / shardCount) * Math.PI * 2 + (i % 2) * 0.2
          : baseAngle + (i / Math.max(1, shardCount - 1) - 0.5) * spread;
        const speed = (defeated ? 155 : amp ? 140 : 112) * (0.65 + (i % 3) * 0.24);
        const col = deflect
          ? (i % 2 === 0 ? THEME.cyanBright : 0xffffff)
          : amp
            ? (i % 3 === 0 ? 0xfef08a : i % 2 === 0 ? 0xffd802 : 0x8ef01a)
            : (i % 2 === 0 ? 0x8ef01a : THEME.cyanBright);
        addCrystalShard(x, cy, Math.cos(ang) * speed, Math.sin(ang) * speed - 22, col, defeated ? 5 : 3.8, defeated ? 320 : 240, 210);
      }
    }
  }

  function spawnAbilityUnlockFx(x: number, y: number, id: AbilityUnlockId) {
    const def = ABILITY_UNLOCKS[id];
    const palette = def.accent === 'cyan'
      ? { main: THEME.cyanBright, hex: '#7dd3fc', bg: '#072236ee', r: 30, g: 112, b: 160 }
      : def.accent === 'rose'
        ? { main: THEME.closureRed, hex: '#fda4af', bg: '#380b18ee', r: 160, g: 48, b: 78 }
        : { main: THEME.yellow, hex: '#fef08a', bg: '#2e2206ee', r: 156, g: 126, b: 24 };

    const cy = y - 14;
    if (!reducedMotion) {
      scene.cameras.main.flash(240, palette.r, palette.g, palette.b, true);
      scene.cameras.main.shake(180, 0.004);
      const pillar = scene.add.rectangle(x, cy, 26, viewH * 2, palette.main, 0.28)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(20);
      scene.tweens.add({
        targets: pillar,
        scaleX: 2.6,
        alpha: 0,
        duration: 520,
        ease: 'Cubic.easeOut',
        onComplete: () => pillar.destroy(),
      });
      const ringSpecs = [
        { radius: 10, stroke: 3, color: palette.main, maxLife: 460, grow: 5.2 },
        { radius: 14, stroke: 2, color: THEME.yellow, maxLife: 560, grow: 6.4 },
        { radius: 8, stroke: 2, color: 0xffffff, maxLife: 340, grow: 4.0 },
      ];
      for (const spec of ringSpecs) {
        const ring = scene.add.circle(x, cy, spec.radius)
          .setStrokeStyle(spec.stroke, spec.color, 0.95)
          .setDepth(21);
        fxList.push({ obj: ring, vx: 0, vy: 0, life: 0, maxLife: spec.maxLife, grow: spec.grow });
      }
      addSparkBurst(x, cy, palette.main, 18, 138);
      addSparkBurst(x, cy, THEME.yellow, 10, 96);
    }

    const callout = scene.add.text(x, cy - 28, `★ ${def.title} ${def.badge}`, {
      fontFamily: "Bender, SourceHan, 'Noto Sans SC', sans-serif",
      fontSize: '12px',
      fontStyle: 'bold',
      color: palette.hex,
      backgroundColor: palette.bg,
      padding: { x: 8, y: 4 },
    }).setOrigin(0.5).setDepth(26);
    if (reducedMotion) {
      scene.time.delayedCall(1500, () => {
        if (callout.active) callout.destroy();
      });
    } else {
      callout.setScale(0.7);
      scene.tweens.add({
        targets: callout,
        scaleX: 1.08,
        scaleY: 1.08,
        y: cy - 52,
        duration: 280,
        ease: 'Back.easeOut',
        onComplete: () => {
          scene.tweens.add({
            targets: callout,
            scaleX: 1,
            scaleY: 1,
            y: cy - 66,
            alpha: 0,
            delay: 1200,
            duration: 460,
            ease: 'Quad.easeIn',
            onComplete: () => callout.destroy(),
          });
        },
      });
    }
  }

  function hideElysium() {
    elysiumSprite?.setVisible(false);
    elysiumRope?.setVisible(false);
    elysiumGlow?.setVisible(false);
    elysiumTag?.setVisible(false);
  }

  function hideThorns() {
    thornsSprite?.setVisible(false);
    thornsGlow?.setVisible(false);
    thornsTag?.setVisible(false);
  }

  function spawnElysiumRescueFx() {
    if (!level.elysium) return;
    elysiumRope?.setVisible(false);
    elysiumGlow?.setVisible(false);
    if (reducedMotion) {
      hideElysium();
      return;
    }
    if (elysiumTag) {
      elysiumTag.setText('SIGNAL ONLINE // 先溜了！').setColor('#4ade80');
      scene.tweens.add({
        targets: elysiumTag,
        y: elysiumTag.y - 26,
        alpha: 0,
        duration: 720,
        ease: 'Quad.easeOut',
        onComplete: () => elysiumTag?.setVisible(false),
      });
    }
    const ring = scene.add.circle(elysiumPos.x, elysiumPos.y, 12).setStrokeStyle(2, THEME.cyanBright, 1).setDepth(20);
    fxList.push({ obj: ring, vx: 0, vy: 0, life: 0, maxLife: 420, grow: 3.6 });
    addSparkBurst(elysiumPos.x, elysiumPos.y, THEME.cyanBright, 14, 115);

    if (elysiumSprite) {
      elysiumSprite.setFlipX(false);
      for (let i = 0; i < 3; i += 1) {
        const ghost = scene.add.sprite(elysiumPos.x + i * 28, elysiumPos.y + 8 - i * 16, NPC_SHEET_KEY, 0)
          .setOrigin(0.5, 0.5)
          .setTint(THEME.cyanBright)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0.55 - i * 0.14)
          .setDepth(13);
        fxList.push({ obj: ghost, vx: 55 + i * 25, vy: -35, life: 0, maxLife: 340 + i * 90 });
      }
      scene.tweens.add({
        targets: elysiumSprite,
        x: elysiumPos.x + 150,
        y: elysiumPos.y - 68,
        angle: -18,
        alpha: 0,
        duration: 660,
        ease: 'Back.easeIn',
        onComplete: () => hideElysium(),
      });
    }
  }

  function spawnThornsFx() {
    if (!level.thorns) return;
    thornsGlow?.setVisible(false);
    if (reducedMotion) {
      hideThorns();
      return;
    }
    if (thornsTag) {
      thornsTag.setText('DESTREZA // 至高之术').setColor('#ffd802');
      scene.tweens.add({
        targets: thornsTag,
        y: thornsTag.y - 28,
        alpha: 0,
        duration: 820,
        ease: 'Quad.easeOut',
        onComplete: () => thornsTag?.setVisible(false),
      });
    }
    const ring = scene.add.circle(thornsPos.x, thornsPos.y, 12).setStrokeStyle(2.5, THEME.amber, 1).setDepth(20);
    fxList.push({ obj: ring, vx: 0, vy: 0, life: 0, maxLife: 440, grow: 3.6 });
    const slashRing = scene.add.circle(thornsPos.x, thornsPos.y, 8).setStrokeStyle(2, THEME.thornsPurple, 0.9).setDepth(20);
    fxList.push({ obj: slashRing, vx: 0, vy: 0, life: 0, maxLife: 360, grow: 4.2 });
    addSparkBurst(thornsPos.x, thornsPos.y, THEME.yellow, 14, 110);
    addSparkBurst(thornsPos.x, thornsPos.y, THEME.thornsPurple, 10, 95);

    if (thornsSprite) {
      for (let i = 0; i < 3; i += 1) {
        const ghost = scene.add.sprite(thornsPos.x + i * 26, thornsPos.y + 28 - i * 24, NPC_SHEET_KEY, 4)
          .setOrigin(0.5, 1)
          .setTint(i % 2 === 0 ? THEME.amber : THEME.thornsPurple)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0.6 - i * 0.15)
          .setDepth(13);
        fxList.push({ obj: ghost, vx: 40 + i * 20, vy: -50, life: 0, maxLife: 380 + i * 90 });
      }
      scene.tweens.add({
        targets: thornsSprite,
        x: thornsPos.x + 130,
        y: thornsPos.y - 90,
        alpha: 0,
        duration: 680,
        ease: 'Cubic.easeIn',
        onComplete: () => hideThorns(),
      });
    }
  }

  function spawnClosureGiftFx() {
    if (closureTag) closureTag.setText('SHOP OPEN // 可露希尔采购部').setColor('#4ade80');
    if (reducedMotion || !level.closure) return;
    const ring = scene.add.circle(closurePos.x, closurePos.y, 12).setStrokeStyle(2.5, THEME.closureRed, 1).setDepth(20);
    fxList.push({ obj: ring, vx: 0, vy: 0, life: 0, maxLife: 440, grow: 3.8 });
    addSparkBurst(closurePos.x, closurePos.y, THEME.yellow, 14, 115);
  }

  function revealFakeDoctor() {
    if (fakeDocSprite) fakeDocSprite.play('npc-fake-doctor-fall', true);
    if (fakeDocTag) fakeDocTag.setText('DECOY // 博士纸板立牌!').setColor('#fb7185');
    if (reducedMotion || !level.fakeGoal) return;
    addSparkBurst(fakeDocPos.x, fakeDocPos.y, THEME.yellow, 12, 105);
    addSparkBurst(fakeDocPos.x, fakeDocPos.y, THEME.closureRed, 8, 85);
  }

  function revealInvisible(index: number) {
    const inv = invisibles[index];
    if (!inv) return;
    inv.sprite.setVisible(true);
    if (!reducedMotion) {
      inv.sprite.setY(inv.baseY - 4);
      scene.tweens.add({ targets: inv.sprite, y: inv.baseY, duration: 110, ease: 'Quad.easeOut' });
    }
    addSparkBurst(inv.baseX + 8, inv.baseY + 8, THEME.yellow, 8, 70);
  }

  function activateCheckpointVisual(index: number) {
    const cp = checkpointVisuals[index];
    if (!cp) return;
    cp.sprite.setFrame(String(TILE_FRAME.checkpointOn));
    cp.glow.setTint(THEME.green).setAlpha(0.55);
    cp.label.setText(`${cp.code} · SYNC`).setColor('#4ade80');
    addSparkBurst(cp.x, cp.y, THEME.green, 10, 85);
  }

  function collectPickupVisual(kind: 'sanity' | 'shield' | 'originite' | 'lmd', index: number) {
    const list = kind === 'sanity'
      ? sanityPickups
      : kind === 'shield'
        ? shieldPickups
        : kind === 'originite'
          ? originitePickups
          : lmdPickups;
    const item = list[index];
    if (!item) return;
    item.sprite.setVisible(false);
    item.glow.setVisible(false);
    const color = kind === 'sanity'
      ? THEME.orange
      : kind === 'shield'
        ? THEME.shieldCyan
        : kind === 'originite'
          ? THEME.yellow
          : THEME.cyanBright;
    addSparkBurst(item.sprite.x, item.sprite.y, color, 10, 90);
  }

  function spawnDecoyBreakFx(x: number, y: number) {
    addSparkBurst(x + 8, y + 6, THEME.orange, 6, 65);
  }

  function syncPersistentState(state: RoomVisualInitState) {
    if (state.hasDoubleJump) {
      hideElysium();
    } else if (elysiumTag) {
      elysiumTag.setText('SIGNAL // 极境').setColor('#38bdf8');
    }
    if (state.metThorns) {
      hideThorns();
    }
    if (closureTag) {
      closureTag
        .setText(state.metClosure ? 'SHOP OPEN // 可露希尔采购部' : 'WORKSHOP // 可露希尔')
        .setColor(state.metClosure ? '#4ade80' : '#fb7185');
    }
    if (fakeDocSprite && fakeDocTag && state.hitFakeGoal) {
      fakeDocSprite.setFrame(7);
      fakeDocTag.setText('DECOY // 博士纸板立牌!').setColor('#fb7185');
    }
    if (prtsCoreTag && state.discoveredPrtsCore) {
      prtsCoreTag.setText('OVERRIDE // WATCHING').setColor('#ff8a95');
    }
    checkpointVisuals.forEach((cp, idx) => {
      if (state.activatedCheckpoints.has(idx)) {
        cp.sprite.setFrame(String(TILE_FRAME.checkpointOn));
        cp.glow.setTint(THEME.green).setAlpha(0.55);
        cp.label.setText(`${cp.code} · SYNC`).setColor('#4ade80');
      }
    });
    sanityPickups.forEach((item, idx) => {
      const taken = state.collectedSanity.has(idx);
      item.sprite.setVisible(!taken);
      item.glow.setVisible(!taken);
    });
    shieldPickups.forEach((item, idx) => {
      const taken = state.collectedShield.has(idx);
      item.sprite.setVisible(!taken);
      item.glow.setVisible(!taken);
    });
    originitePickups.forEach((item, idx) => {
      const taken = state.collectedOriginite.has(idx);
      item.sprite.setVisible(!taken);
      item.glow.setVisible(!taken);
    });
    lmdPickups.forEach((item, idx) => {
      const taken = state.collectedLmd.has(idx);
      item.sprite.setVisible(!taken);
      item.glow.setVisible(!taken);
    });
  }

  return {
    playerSprite,
    decoys,
    invisibles,
    fallingTraps,
    movingPlatforms,
    sanityPickups,
    shieldPickups,
    originitePickups,
    lmdPickups,
    updatePlayer,
    updateCameraEffects,
    updateSecretWallProximity,
    setClosurePromptVisible,
    setPrtsCoreVisualVisible,
    triggerSpringFx,
    triggerPrtsCoreScareFx,
    spawnLandDust,
    spawnDoubleJumpFx,
    spawnDashFx,
    spawnHitFx,
    spawnSlashFx,
    spawnSlashHitFx,
    spawnAbilityUnlockFx,
    spawnElysiumRescueFx,
    spawnThornsFx,
    spawnClosureGiftFx,
    revealFakeDoctor,
    revealInvisible,
    activateCheckpointVisual,
    collectPickupVisual,
    spawnDecoyBreakFx,
    syncPersistentState,
  };
}
