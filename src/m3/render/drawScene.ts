import Phaser from 'phaser';
import type { CatAnimKey } from '../core/animation';
import { RULES } from '../core/rules';
import type { Rect } from '../world/level';
import type { ExitSide, RoomTheme, WorldRoom } from '../world/worldMap';
import { ensureM3PixelTextures, TEX, TILE_FRAME } from './pixelTextures';
import { THEME } from './theme';

export const CAT_SHEET_KEY = 'm3-cat-sheet';
export const NPC_SHEET_KEY = 'm3-npcs-sheet';
export const NPC_EXTRA_SHEET_KEY = 'm3-npcs-extra-sheet';
export const BG_INTERIOR_KEY = 'm3-art-bg-interior';
export const BG_FAR_KEY = 'm3-art-bg-far';
export const BG_MID_KEY = 'm3-art-bg-mid';
export const BG_SUN_FAR_KEY = 'm3-art-bg-sun-far';
export const BG_GREENHOUSE_KEY = 'm3-art-bg-greenhouse';
export const BG_TRAINING_KEY = 'm3-art-bg-training';
export const BG_WORKSHOP_KEY = 'm3-art-bg-workshop';
export const BG_CARGO_KEY = 'm3-art-bg-cargo';
export const ITEM_SANITY_KEY = 'm3-item-sanity';
export const ITEM_DEVICE_KEY = 'm3-item-device';
export const ITEM_ORIGINITE_KEY = 'm3-item-originite';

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

export type PlayerRenderOptions = Readonly<{
  invuln?: boolean;
  dashing?: boolean;
  shield?: number;
  timeMs?: number;
}>;

export type RoomVisualInitState = Readonly<{
  hasDoubleJump: boolean;
  metClosure: boolean;
  metThorns: boolean;
  hitFakeGoal: boolean;
  activatedCheckpoints: ReadonlySet<number>;
  collectedSanity: ReadonlySet<number>;
  collectedShield: ReadonlySet<number>;
  collectedOriginite: ReadonlySet<number>;
}>;

export type SceneVisuals = {
  playerSprite: Phaser.GameObjects.Sprite;
  decoys: DecoyVisual[];
  invisibles: InvisibleVisual[];
  fallingTraps: FallingTrapVisual[];
  sanityPickups: PickupVisual[];
  shieldPickups: PickupVisual[];
  originitePickups: PickupVisual[];
  updatePlayer(x: number, y: number, anim: CatAnimKey, facing: 1 | -1, opts?: PlayerRenderOptions): void;
  updateCameraEffects(camera: Phaser.Cameras.Scene2D.Camera, timeMs: number, dtMs: number, windActive: boolean): void;
  spawnLandDust(x: number, y: number): void;
  spawnDoubleJumpFx(x: number, y: number, facing: 1 | -1): void;
  spawnDashFx(x: number, y: number, facing: 1 | -1, destreza?: boolean): void;
  spawnHitFx(x: number, y: number, absorbedByShield: boolean): void;
  spawnElysiumRescueFx(): void;
  spawnThornsFx(): void;
  spawnClosureGiftFx(): void;
  revealFakeDoctor(): void;
  revealInvisible(index: number): void;
  activateCheckpointVisual(index: number): void;
  collectPickupVisual(kind: 'sanity' | 'shield' | 'originite', index: number): void;
  spawnDecoyBreakFx(x: number, y: number): void;
  syncPersistentState(state: RoomVisualInitState): void;
};

type ThemeVisualProfile = Readonly<{
  accent: number;
  accentHex: string;
  dustA: number;
  dustB: number;
  hazeAlpha: number;
  fgBeamAlpha: number;
  vignetteAlpha: number;
  lampAlpha: number;
  lampTint: number;
  sunBeamAlpha: number;
  sunBeamTint: number;
}>;

const THEME_PROFILES: Readonly<Record<RoomTheme, ThemeVisualProfile>> = {
  interior: {
    accent: THEME.cyan,
    accentHex: '#38bdf8',
    dustA: THEME.cyanBright,
    dustB: THEME.amber,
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
    hazeAlpha: 0.65,
    fgBeamAlpha: 0.56,
    vignetteAlpha: 0.82,
    lampAlpha: 0.36,
    lampTint: THEME.closureRed,
    sunBeamAlpha: 0,
    sunBeamTint: THEME.sunBeam,
  },
  greenhouse: {
    accent: THEME.green,
    accentHex: '#4ade80',
    dustA: THEME.green,
    dustB: THEME.sunGold,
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
    hazeAlpha: 0.12,
    fgBeamAlpha: 0.06,
    vignetteAlpha: 0.32,
    lampAlpha: 0.14,
    lampTint: THEME.sunGold,
    sunBeamAlpha: 0.44,
    sunBeamTint: THEME.sunBeam,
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
  if (!tex || tex.has('0')) return;
  for (let i = 0; i < 14; i += 1) {
    tex.add(String(i), 0, i * 16, 0, 16, 16);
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
): SceneVisuals {
  ensureM3PixelTextures(scene);
  registerTileFrames(scene);
  registerAnimations(scene);

  const level = room.level;
  const profile = THEME_PROFILES[room.theme];
  const viewW = RULES.width;
  const viewH = RULES.height;

  // =========================================================================
  // L0 - L3：6 套 PRTS 官方场景主题视差背景与光照氛围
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
      cargo: BG_CARGO_KEY,
      workshop: BG_WORKSHOP_KEY,
      greenhouse: BG_GREENHOUSE_KEY,
      training: BG_TRAINING_KEY,
      sunlit: BG_SUN_FAR_KEY,
    };
    const key = bgKeyByTheme[room.theme];
    if (key && scene.textures.exists(key)) {
      // 略宽于视口并随房间卷轴缓缓平移，既呈现景深又绝不出现拼接缝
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
  bgPlate.fillStyle(THEME.steelDark, 0.64).fillRect(plateX - 8, plateY - 6, 198, 34);
  bgPlate.fillStyle(profile.accent, 0.9).fillRect(plateX - 8, plateY - 6, 3, 34);
  scene.add.text(plateX, plateY - 2, `RI // ${room.title.split('·')[0].trim()}`, {
    fontFamily: 'Bender, sans-serif',
    fontSize: '11px',
    fontStyle: 'bold',
    color: '#d9edf7',
  }).setDepth(8).setAlpha(0.84);
  scene.add.text(plateX, plateY + 13, room.shortLabel, {
    fontFamily: "SourceHan, 'Noto Sans SC', sans-serif",
    fontSize: '9px',
    color: profile.accentHex,
  }).setDepth(8).setAlpha(0.82);

  // =========================================================================
  // 门洞与岔路出口引导（明确区分通道与坑，类银河恶魔城探索指引）
  // =========================================================================
  const exitGlows: Phaser.GameObjects.Image[] = [];
  const exitGfx = scene.add.graphics().setDepth(10);
  for (const exit of room.exits) {
    const z = exit.zone;
    const cx = z.x + z.width / 2;
    const cy = z.y + z.height / 2;
    const isHorizontal = exit.side === 'left' || exit.side === 'right';
    const markerColor = exit.hint?.includes('冲刺') || exit.hint?.includes('二段跳')
      ? THEME.yellow
      : THEME.cyanBright;

    // 通道半透明光幕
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
      color: markerColor === THEME.yellow ? '#ffd802' : '#7dd3fc',
      backgroundColor: '#0b1016cc',
      padding: { x: 4, y: 2 },
    }).setOrigin(ox, oy).setDepth(19);
  }

  // =========================================================================
  // L4：玩法层瓦片（实心钢板、单向平台、脆性假板、猫里奥隐形砖、尖刺、下坠陷阱、检查点）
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
    scene.add.image(tile.x, tile.y, TEX.tiles, String(frame)).setOrigin(0, 0).setDepth(12);
  }

  const cables = scene.add.graphics().setDepth(11);
  for (const platform of level.platforms) {
    const hasLeft = platformSet.has(`${platform.x - RULES.tile},${platform.y}`);
    const hasRight = platformSet.has(`${platform.x + RULES.tile},${platform.y}`);
    const frame = (!hasLeft || !hasRight) ? TILE_FRAME.platformEnd : TILE_FRAME.platformMid;
    scene.add.image(platform.x, platform.y, TEX.tiles, String(frame)).setOrigin(0, 0).setDepth(12);
    if (!hasLeft) {
      cables.lineStyle(1, THEME.steelLit, 0.4).lineBetween(platform.x + 5, platform.y, platform.x + 5, Math.max(0, platform.y - 54));
    }
    if (!hasRight) {
      cables.lineStyle(1, THEME.steelLit, 0.4).lineBetween(platform.x + 11, platform.y, platform.x + 11, Math.max(0, platform.y - 54));
    }
  }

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
  // 明日方舟 NPC（仅绘制当前房间存在的干员与目标）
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

  // =========================================================================
  // 主角 M3（四脚着地奔跑跳跃黑猫 Mon3tr + 源石绿眼微光 + 护盾环）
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
    return { sprite, vx: -6 - (index % 4) * 3, vy: -3 - (index % 3) * 2, phase: index * 0.7 };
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

  // 轻量瞬态特效池
  type FxItem = {
    obj: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | Phaser.GameObjects.Arc;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
    grow?: number;
  };
  const fxList: FxItem[] = [];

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

  function updatePlayer(x: number, y: number, anim: CatAnimKey, facing: 1 | -1, opts?: PlayerRenderOptions) {
    const px = Math.round(x + RULES.bodyWidth / 2);
    const py = Math.round(y + RULES.bodyHeight + 3);
    playerSprite.setPosition(px, py);
    playerSprite.setFlipX(facing === -1);
    playerGlow.setPosition(px + facing * 3, py - 15);

    const invuln = Boolean(opts?.invuln);
    const t = opts?.timeMs ?? 0;
    playerSprite.setAlpha(invuln && Math.floor(t / 65) % 2 === 0 ? 0.32 : 1);

    if (opts?.dashing) playerSprite.setTint(THEME.cyanBright);
    else playerSprite.clearTint();

    const shield = opts?.shield ?? 0;
    if (shield > 0) {
      shieldRing.setVisible(true);
      shieldRing.setPosition(px, py - 14);
      shieldRing.setStrokeStyle(shield >= 2 ? 2.5 : 1.5, shield >= 2 ? THEME.yellow : THEME.shieldCyan, 0.8);
      shieldRing.setScale(reducedMotion ? 1 : 0.96 + Math.sin(t * 0.008) * 0.08);
    } else {
      shieldRing.setVisible(false);
    }

    if (anim !== currentAnim) {
      currentAnim = anim;
      playerSprite.play(`m3-${anim}`, true);
    }
  }

  const maxScrollX = Math.max(1, level.width - viewW);

  function updateCameraEffects(camera: Phaser.Cameras.Scene2D.Camera, timeMs: number, dtMs: number, windActive: boolean) {
    const scrollX = camera.scrollX;
    const t = timeMs * 0.001;

    if (!reducedMotion) {
      if (clouds) clouds.tilePositionX = Math.round(scrollX * 0.08 + t * 5);
      if (tileBgFar) tileBgFar.tilePositionX = Math.round(scrollX * 0.26);
      if (tileBgMid) tileBgMid.tilePositionX = Math.round(scrollX * 0.5);
      if (panBg) panBg.setPosition(-Math.round(clamp01(scrollX / maxScrollX) * 94), 0);
      fgBeams.tilePositionX = Math.round(scrollX * 1.24);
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

    for (const group of [sanityPickups, shieldPickups, originitePickups]) {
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
      fx.obj.x += fx.vx * dt;
      fx.obj.y += fx.vy * dt;
      fx.obj.setAlpha(1 - ratio);
      if (fx.grow) fx.obj.setScale(1 + ratio * fx.grow);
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

    // 极境断绳翻身落地后一路向右上方疾跑溜走并淡出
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
      thornsTag.setText('DESTREZA // 血量+1 · 疾速冲刺').setColor('#ffd802');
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

    // 棘刺留下一记液态金剑气残影后潇洒纵身离场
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
    if (closureTag) closureTag.setText('GEAR ISSUED // 冲刺与护盾已配发').setColor('#4ade80');
    if (reducedMotion || !level.closure) return;
    const ring = scene.add.circle(closurePos.x, closurePos.y, 12).setStrokeStyle(2.5, THEME.closureRed, 1).setDepth(20);
    fxList.push({ obj: ring, vx: 0, vy: 0, life: 0, maxLife: 440, grow: 3.8 });
    addSparkBurst(closurePos.x, closurePos.y, THEME.yellow, 14, 115);
  }

  function revealFakeDoctor() {
    if (fakeDocSprite) fakeDocSprite.play('npc-fake-doctor-fall', true);
    if (fakeDocTag) fakeDocTag.setText('PRANK // 博士纸板立牌!').setColor('#fb7185');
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
    cp.label.setText(`${cp.code} · SAVED`).setColor('#4ade80');
    addSparkBurst(cp.x, cp.y, THEME.green, 10, 85);
  }

  function collectPickupVisual(kind: 'sanity' | 'shield' | 'originite', index: number) {
    const list = kind === 'sanity' ? sanityPickups : kind === 'shield' ? shieldPickups : originitePickups;
    const item = list[index];
    if (!item) return;
    item.sprite.setVisible(false);
    item.glow.setVisible(false);
    const color = kind === 'sanity' ? THEME.orange : kind === 'shield' ? THEME.shieldCyan : THEME.yellow;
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
        .setText(state.metClosure ? 'GEAR ISSUED // 冲刺与护盾已配发' : 'WORKSHOP // 可露希尔')
        .setColor(state.metClosure ? '#4ade80' : '#fb7185');
    }
    if (fakeDocSprite && fakeDocTag && state.hitFakeGoal) {
      fakeDocSprite.setFrame(7);
      fakeDocTag.setText('PRANK // 博士纸板立牌!').setColor('#fb7185');
    }
    checkpointVisuals.forEach((cp, idx) => {
      if (state.activatedCheckpoints.has(idx)) {
        cp.sprite.setFrame(String(TILE_FRAME.checkpointOn));
        cp.glow.setTint(THEME.green).setAlpha(0.55);
        cp.label.setText(`${cp.code} · SAVED`).setColor('#4ade80');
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
  }

  return {
    playerSprite,
    decoys,
    invisibles,
    fallingTraps,
    sanityPickups,
    shieldPickups,
    originitePickups,
    updatePlayer,
    updateCameraEffects,
    spawnLandDust,
    spawnDoubleJumpFx,
    spawnDashFx,
    spawnHitFx,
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
