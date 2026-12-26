import Phaser from 'phaser';
import type { CatAnimKey } from '../core/animation';
import { RULES } from '../core/rules';
import type { Level, Rect } from '../world/level';
import { ensureM3PixelTextures, TEX, TILE_FRAME } from './pixelTextures';
import { THEME } from './theme';

export const CAT_SHEET_KEY = 'm3-cat-sheet';
export const NPC_SHEET_KEY = 'm3-npcs-sheet';
export const NPC_EXTRA_SHEET_KEY = 'm3-npcs-extra-sheet';
export const BG_INTERIOR_KEY = 'm3-art-bg-interior';
export const BG_FAR_KEY = 'm3-art-bg-far';
export const BG_MID_KEY = 'm3-art-bg-mid';
export const BG_SUN_FAR_KEY = 'm3-art-bg-sun-far';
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
  spawnDashFx(x: number, y: number, facing: 1 | -1): void;
  spawnHitFx(x: number, y: number, absorbedByShield: boolean): void;
  spawnElysiumRescueFx(): void;
  spawnThornsFx(): void;
  spawnClosureGiftFx(): void;
  revealFakeDoctor(): void;
  revealInvisible(index: number): void;
  activateCheckpointVisual(index: number): void;
  collectPickupVisual(kind: 'sanity' | 'shield' | 'originite', index: number): void;
  spawnDecoyBreakFx(x: number, y: number): void;
  resetVisuals(state: Readonly<{
    hasDoubleJump: boolean;
    metClosure: boolean;
    hitFakeGoal: boolean;
    checkpointIndex: number;
    collectedOriginite: ReadonlySet<number>;
  }>): void;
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

export function drawScene(scene: Phaser.Scene, level: Level, reducedMotion: boolean): SceneVisuals {
  ensureM3PixelTextures(scene);
  registerTileFrames(scene);
  registerAnimations(scene);

  const viewW = RULES.width;
  const viewH = RULES.height;

  // =========================================================================
  // L0 - L3：三场景平滑切换视差背景（舰体舱廊 → 工程部机库 → 露天阳光甲板）
  // =========================================================================
  const hasInterior = scene.textures.exists(BG_INTERIOR_KEY);
  const hasArtFar = scene.textures.exists(BG_FAR_KEY);
  const hasArtMid = scene.textures.exists(BG_MID_KEY);
  const hasSunFar = scene.textures.exists(BG_SUN_FAR_KEY);

  scene.add.image(0, 0, TEX.sky).setOrigin(0, 0).setDisplaySize(viewW, viewH).setScrollFactor(0).setDepth(0);

  // Zone 1（工程部机库）远景 + 云层 + 中景
  const clouds = scene.add.tileSprite(0, 12, viewW, 180, TEX.clouds).setOrigin(0, 0).setScrollFactor(0).setDepth(1).setAlpha(0.32);
  const engFar = hasArtFar
    ? scene.add.tileSprite(0, 0, viewW, viewH, BG_FAR_KEY).setOrigin(0, 0).setScrollFactor(0).setDepth(2).setAlpha(0)
    : scene.add.tileSprite(0, 134, viewW, 220, TEX.farHull).setOrigin(0, 0).setScrollFactor(0).setDepth(2).setAlpha(0);
  const engMid = hasArtMid
    ? scene.add.tileSprite(0, viewH - 272, viewW, 272, BG_MID_KEY).setOrigin(0, 0).setScrollFactor(0).setDepth(3).setAlpha(0)
    : scene.add.tileSprite(0, 128, viewW, 300, TEX.midHull).setOrigin(0, 0).setScrollFactor(0).setDepth(3).setAlpha(0);

  // Zone 0（舰体舱廊内景）：深冷工业走廊无缝横卷
  const interiorBg = hasInterior
    ? scene.add.tileSprite(0, 0, viewW, viewH, BG_INTERIOR_KEY).setOrigin(0, 0).setScrollFactor(0).setDepth(4).setAlpha(0.96)
    : undefined;

  // Zone 2（露天阳光甲板）：晴空暖金远景（微微缓移不露接缝）+ 斜射体积阳光柱
  const sunFar = hasSunFar
    ? scene.add.image(0, 0, BG_SUN_FAR_KEY).setOrigin(0, 0).setDisplaySize(864, viewH).setScrollFactor(0).setDepth(5).setAlpha(0)
    : undefined;

  const sunTint = scene.add.graphics().setScrollFactor(0).setDepth(6).setAlpha(0);
  sunTint.fillGradientStyle(THEME.sunGold, THEME.sunSkyLow, THEME.sunGold, THEME.sunSkyTop, 0.20, 0.06, 0.04, 0.08);
  sunTint.fillRect(0, 0, viewW, viewH);

  const sunBeams = [60, 290, 520].map((bx) =>
    scene.add.image(bx, -10, TEX.sunBeam)
      .setOrigin(0.25, 0)
      .setDisplaySize(220, viewH + 24)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScrollFactor(0)
      .setDepth(17)
      .setAlpha(0),
  );

  // 室内环境薄雾带（让 L4 玩法层在室内背景前更突出；露天阳光甲板时自动淡出）
  const haze = scene.add.graphics().setScrollFactor(0).setDepth(7);
  haze.fillGradientStyle(THEME.skyLow, THEME.skyLow, THEME.horizonGlow, THEME.horizonGlow, 0.08, 0.08, 0.24, 0.24);
  haze.fillRect(0, viewH * 0.45, viewW, viewH * 0.55);

  // 世界坐标内的罗德岛三区编号牌
  const zoneMarks = [
    { x: 96, y: 184, code: 'RI // INTERIOR-01', sub: 'LOWER CORRIDOR', accent: THEME.cyan },
    { x: 1960, y: 172, code: 'RI // ENGINEERING-02', sub: "CLOSURE'S HANGAR", accent: THEME.closureRed },
    { x: 3880, y: 130, code: 'RI // UPPERDECK-03', sub: 'SUNLIT HELIPAD DECK', accent: THEME.yellow },
  ];
  for (const mark of zoneMarks) {
    const bgPlate = scene.add.graphics().setDepth(8);
    bgPlate.fillStyle(THEME.steelDark, 0.62).fillRect(mark.x - 8, mark.y - 6, 178, 34);
    bgPlate.fillStyle(mark.accent, 0.85).fillRect(mark.x - 8, mark.y - 6, 3, 34);
    scene.add.text(mark.x, mark.y - 2, mark.code, {
      fontFamily: 'Bender, sans-serif',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#d9edf7',
    }).setDepth(8).setAlpha(0.82);
    scene.add.text(mark.x, mark.y + 13, mark.sub, {
      fontFamily: 'Bender, sans-serif',
      fontSize: '8px',
      color: '#8fb8cf',
      letterSpacing: 1.4,
    }).setDepth(8).setAlpha(0.75);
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
      cables.lineStyle(1, THEME.steelLit, 0.45).lineBetween(platform.x + 5, platform.y, platform.x + 5, Math.max(0, platform.y - 64));
    }
    if (!hasRight) {
      cables.lineStyle(1, THEME.steelLit, 0.45).lineBetween(platform.x + 11, platform.y, platform.x + 11, Math.max(0, platform.y - 64));
    }
  }

  const decoys: DecoyVisual[] = level.decoys.map((rect) => {
    const sprite = scene.add.image(rect.x, rect.y, TEX.tiles, String(TILE_FRAME.decoyPlate)).setOrigin(0, 0).setDepth(12);
    return { rect, sprite, baseX: rect.x, baseY: rect.y };
  });

  // 猫里奥隐形砖：初始隐藏，从下方顶撞后弹出显形！
  const invisibles: InvisibleVisual[] = level.invisibles.map((rect) => {
    const sprite = scene.add.image(rect.x, rect.y, TEX.tiles, String(TILE_FRAME.invisibleBlock))
      .setOrigin(0, 0)
      .setDepth(13)
      .setVisible(false);
    return { rect, sprite, baseX: rect.x, baseY: rect.y };
  });

  // 悬吊下坠陷阱：顶部连着细警示钢缆，触发后摇晃坠落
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

  // 尖刺 + 警示赤光
  for (const hazard of level.hazards) {
    scene.add.image(hazard.x, hazard.y, TEX.tiles, String(TILE_FRAME.hazardSpike)).setOrigin(0, 0).setDepth(13);
  }
  const hazardGlow = scene.add.graphics().setDepth(11);
  for (const hazard of level.hazards) {
    hazardGlow.fillStyle(THEME.hazard, 0.15).fillRect(hazard.x, hazard.y - 4, hazard.width, 10);
  }

  // PRTS 检查点信标
  const checkpointVisuals = level.checkpoints.map((rect, idx) => {
    const sprite = scene.add.image(rect.x, rect.y, TEX.tiles, String(TILE_FRAME.checkpointOff)).setOrigin(0, 0).setDepth(13);
    const glow = scene.add.image(rect.x + 8, rect.y + 5, TEX.glowOrb)
      .setTint(THEME.orange)
      .setDisplaySize(38, 38)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.32)
      .setDepth(12);
    const label = scene.add.text(rect.x + 8, rect.y - 12, `CP-0${idx + 1}`, {
      fontFamily: 'Bender, sans-serif',
      fontSize: '8px',
      fontStyle: 'bold',
      color: '#f5b82e',
      backgroundColor: '#0b1016b8',
      padding: { x: 3, y: 1 },
    }).setOrigin(0.5).setDepth(18);
    return { sprite, glow, label, x: rect.x + 8, y: rect.y + 6 };
  });

  // PRTS 官方道具拾取物（应急理智顶液 / 全新装置 / 至纯源石）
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
  // 体积工业灯光柱（Zone 0/1 暖琥珀吊灯；Zone 2 阳光甲板改用柔和航标灯）
  // =========================================================================
  const lampCones: Phaser.GameObjects.Image[] = [];
  const lampOrbs: Phaser.GameObjects.Image[] = [];
  const lampFixtures = scene.add.graphics().setDepth(11);
  for (const lamp of level.lamps) {
    const cx = lamp.x + lamp.width / 2;
    const cy = lamp.y + lamp.height / 2;
    const isSunZone = lamp.x >= 240 * RULES.tile;
    lampFixtures.lineStyle(2, THEME.steelLit, isSunZone ? 0.45 : 0.7).lineBetween(cx, 0, cx, cy);
    lampFixtures.fillStyle(THEME.steelDark, 1).fillRect(cx - 8, cy - 3, 16, 6);
    lampFixtures.fillStyle(isSunZone ? THEME.cyanBright : THEME.amber, 1).fillRect(cx - 5, cy + 2, 10, 2);

    const cone = scene.add.image(cx, cy + 2, TEX.lampCone)
      .setOrigin(0.5, 0)
      .setDisplaySize(132, 220)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(isSunZone ? 0.14 : 0.36)
      .setDepth(18);
    lampCones.push(cone);

    const orb = scene.add.image(cx, cy + 4, TEX.glowOrb)
      .setTint(isSunZone ? THEME.sunGold : THEME.amber)
      .setDisplaySize(48, 48)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(isSunZone ? 0.36 : 0.5)
      .setDepth(18);
    lampOrbs.push(orb);
  }

  // =========================================================================
  // 明日方舟 NPC（极境、棘刺、可露希尔、假博士纸板立牌、真博士）
  // =========================================================================
  let elysiumGlow: Phaser.GameObjects.Image | undefined;
  let elysiumTag: Phaser.GameObjects.Text | undefined;
  let elysiumPos = { x: 0, y: 0 };
  if (level.elysium) {
    const ex = level.elysium.x + level.elysium.width / 2;
    const ey = level.elysium.y + level.elysium.height / 2 - 14;
    elysiumPos = { x: ex, y: ey };
    cables.lineStyle(2, THEME.yellow, 0.75).lineBetween(ex, 0, ex, ey - 22);
    scene.add.sprite(ex, ey, NPC_SHEET_KEY, 0).setOrigin(0.5, 0.5).setDepth(14).play('npc-elysium');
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

  let thornsGlow: Phaser.GameObjects.Image | undefined;
  let thornsPos = { x: 0, y: 0 };
  if (level.thorns) {
    const tx = level.thorns.x + level.thorns.width / 2;
    const ty = level.thorns.y + level.thorns.height + 2;
    thornsPos = { x: tx, y: ty - 28 };
    scene.add.sprite(tx, ty, NPC_SHEET_KEY, 4).setOrigin(0.5, 1).setDepth(14).play('npc-thorns');
    thornsGlow = scene.add.image(tx + 8, ty - 34, TEX.glowOrb)
      .setTint(THEME.amber)
      .setDisplaySize(72, 72)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.45)
      .setDepth(13);
    scene.add.text(tx, ty - 66, 'DESTREZA // 棘刺', {
      fontFamily: "Bender, SourceHan, 'Noto Sans SC', sans-serif",
      fontSize: '9px',
      fontStyle: 'bold',
      color: '#f0d878',
      backgroundColor: '#19140acc',
      padding: { x: 5, y: 2 },
    }).setOrigin(0.5).setDepth(19);
  }

  // 可露希尔（工程部补给站）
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

  // 猫里奥假博士纸板立牌！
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

  // 真终点：主吊臂上倒挂的真博士
  const gx = level.goal.x + level.goal.width / 2;
  const gy = level.goal.y + level.goal.height / 2 - 14;
  cables.lineStyle(2, THEME.yellow, 0.9).lineBetween(gx, 0, gx, gy - 20);
  scene.add.sprite(gx, gy, NPC_SHEET_KEY, 8).setOrigin(0.5, 0.5).setDepth(14).play('npc-doctor');
  const goalGlow = scene.add.image(gx, gy + 8, TEX.glowOrb)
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

  // =========================================================================
  // 主角 M3（四脚着地奔跑跳跃黑猫 Mon3tr + 源石绿眼微光 + 可露希尔护盾环）
  // =========================================================================
  const playerGlow = scene.add.image(level.spawn.x, level.spawn.y, TEX.glowOrb)
    .setTint(THEME.green)
    .setDisplaySize(44, 44)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setAlpha(0.24)
    .setDepth(14);

  const shieldRing = scene.add.circle(level.spawn.x, level.spawn.y, 18)
    .setStrokeStyle(2, THEME.shieldCyan, 0.85)
    .setFillStyle(THEME.shieldCyan, 0.08)
    .setDepth(16)
    .setVisible(false);

  const playerSprite = scene.add.sprite(level.spawn.x, level.spawn.y, CAT_SHEET_KEY, 0)
    .setOrigin(0.5, 1)
    .setDepth(15);
  playerSprite.play('m3-idle');

  // =========================================================================
  // L5：前景暗色钢梁遮挡层（室内强、露天阳光甲板淡出）+ 飘尘/阳光微尘 + 阵风风丝
  // =========================================================================
  const fgBeams = scene.add.tileSprite(0, 0, viewW, viewH, TEX.fgBeams)
    .setOrigin(0, 0)
    .setScrollFactor(0)
    .setDepth(24)
    .setAlpha(0.76);

  const dustParticles = Array.from({ length: reducedMotion ? 0 : 34 }, (_, index) => {
    const px = (index * 71) % viewW;
    const py = (index * 47) % viewH;
    const sprite = scene.add.image(px, py, TEX.dust)
      .setScrollFactor(0)
      .setDepth(22)
      .setTint(index % 4 === 0 ? THEME.amber : THEME.cyanBright)
      .setAlpha(0.2 + (index % 5) * 0.08);
    return { sprite, vx: -6 - (index % 4) * 3, vy: -3 - (index % 3) * 2, phase: index * 0.7, warm: index % 4 === 0 };
  });

  const windStreaks = Array.from({ length: reducedMotion ? 0 : 12 }, (_, index) => {
    const sprite = scene.add.image((index * 83) % viewW, 36 + (index * 31) % (viewH - 72), TEX.windStreak)
      .setScrollFactor(0)
      .setDepth(23)
      .setAlpha(0);
    return { sprite, speed: 320 + (index % 4) * 75 };
  });

  const vignette = scene.add.graphics().setScrollFactor(0).setDepth(25);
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
    // 四脚小猫 48×48 帧底留白约 3px，加 3px 使四只猫爪严丝合缝踏在甲板上
    const py = Math.round(y + RULES.bodyHeight + 3);
    playerSprite.setPosition(px, py);
    playerSprite.setFlipX(facing === -1);
    playerGlow.setPosition(px + facing * 3, py - 15);

    const invuln = Boolean(opts?.invuln);
    const t = opts?.timeMs ?? 0;
    if (invuln) {
      playerSprite.setAlpha(Math.floor(t / 65) % 2 === 0 ? 0.32 : 1);
    } else {
      playerSprite.setAlpha(1);
    }

    if (opts?.dashing) {
      playerSprite.setTint(THEME.cyanBright);
    } else {
      playerSprite.clearTint();
    }

    const shield = opts?.shield ?? 0;
    if (shield > 0) {
      shieldRing.setVisible(true);
      shieldRing.setPosition(px, py - 14);
      shieldRing.setStrokeStyle(shield >= 2 ? 2.5 : 1.5, shield >= 2 ? THEME.yellow : THEME.shieldCyan, 0.8);
      const pulse = reducedMotion ? 1 : 0.96 + Math.sin(t * 0.008) * 0.08;
      shieldRing.setScale(pulse);
    } else {
      shieldRing.setVisible(false);
    }

    if (anim !== currentAnim) {
      currentAnim = anim;
      playerSprite.play(`m3-${anim}`, true);
    }
  }

  const ZONE1_X = 120 * RULES.tile;
  const ZONE2_X = 240 * RULES.tile;
  const FADE_SPAN = 280;

  function updateCameraEffects(camera: Phaser.Cameras.Scene2D.Camera, timeMs: number, dtMs: number, windActive: boolean) {
    const scrollX = camera.scrollX;
    const centerX = scrollX + viewW * 0.5;
    const t = timeMs * 0.001;

    // 计算三场景权重：interiorW（舱廊）→ engW（工程部）→ sunW（露天阳光甲板）
    const toEng = clamp01((centerX - (ZONE1_X - FADE_SPAN * 0.5)) / FADE_SPAN);
    const toSun = clamp01((centerX - (ZONE2_X - FADE_SPAN * 0.5)) / FADE_SPAN);
    const interiorW = 1 - toEng;
    const engW = toEng * (1 - toSun);
    const sunW = toSun;

    if (interiorBg) {
      interiorBg.setAlpha(interiorW * 0.95);
      if (!reducedMotion) interiorBg.tilePositionX = Math.round(scrollX * 0.34);
    }
    engFar.setAlpha(engW * 0.95);
    engMid.setAlpha(engW * 0.86);
    clouds.setAlpha(engW * 0.36);

    if (sunFar) {
      sunFar.setAlpha(sunW);
      const sunShift = reducedMotion ? 0 : Math.round(clamp01((scrollX - (ZONE2_X - 240)) / 1800) * 90);
      sunFar.setPosition(-sunShift, 0);
    }
    sunTint.setAlpha(sunW);
    for (let i = 0; i < sunBeams.length; i += 1) {
      const shimmer = reducedMotion ? 1 : 0.84 + Math.sin(t * 1.4 + i * 1.7) * 0.16;
      sunBeams[i].setAlpha(sunW * 0.42 * shimmer);
    }
    haze.setAlpha(1 - sunW * 0.88);
    fgBeams.setAlpha(Math.max(0.06, 0.78 - sunW * 0.72));
    vignette.setAlpha(1 - sunW * 0.65);

    if (!reducedMotion) {
      clouds.tilePositionX = Math.round(scrollX * 0.08 + t * 5);
      engFar.tilePositionX = Math.round(scrollX * 0.22);
      engMid.tilePositionX = Math.round(scrollX * 0.48);
      fgBeams.tilePositionX = Math.round(scrollX * 1.24);
    }

    // 灯光、NPC 与拾取物呼吸动效
    for (let i = 0; i < lampCones.length; i += 1) {
      const pulse = reducedMotion ? 1 : 0.9 + Math.sin(t * 2.1 + i * 1.3) * 0.1;
      const baseAlpha = i >= 11 ? 0.14 : 0.36;
      lampCones[i].setAlpha(baseAlpha * pulse);
      lampOrbs[i].setAlpha(0.46 * pulse);
    }
    if (elysiumGlow) elysiumGlow.setAlpha(reducedMotion ? 0.5 : 0.36 + Math.abs(Math.sin(t * 3.4)) * 0.32);
    if (thornsGlow) thornsGlow.setAlpha(reducedMotion ? 0.45 : 0.34 + Math.abs(Math.sin(t * 2.5 + 1)) * 0.28);
    if (closureGlow) closureGlow.setAlpha(reducedMotion ? 0.48 : 0.36 + Math.abs(Math.sin(t * 2.9 + 0.5)) * 0.28);
    goalGlow.setAlpha(reducedMotion ? 0.55 : 0.45 + Math.abs(Math.sin(t * 2.8)) * 0.28);

    const bob = reducedMotion ? 0 : Math.sin(t * 3.6) * 3;
    for (const group of [sanityPickups, shieldPickups, originitePickups]) {
      for (let i = 0; i < group.length; i += 1) {
        const item = group[i];
        if (!item.sprite.visible) continue;
        const y = Math.round(item.baseY + (reducedMotion ? 0 : Math.sin(t * 3.6 + i * 1.1) * 3));
        item.sprite.setY(y);
        item.glow.setY(y);
      }
    }
    void bob;

    // 漂浮尘埃：露天阳光甲板自动切换为暖金色阳光微尘
    const dt = Math.min(dtMs, 50) * 0.001;
    const dustWindBoost = windActive ? -110 : 0;
    for (const dust of dustParticles) {
      let nx = dust.sprite.x + (dust.vx + dustWindBoost) * dt;
      let ny = dust.sprite.y + (dust.vy + Math.sin(t * 1.4 + dust.phase) * 4) * dt;
      if (nx < -4) nx += viewW + 8;
      if (ny < -4) ny += viewH + 8;
      dust.sprite.setPosition(nx, ny);
      if (sunW > 0.5) {
        dust.sprite.setTint(dust.warm ? THEME.sunBeam : THEME.sunGold);
      } else {
        dust.sprite.setTint(dust.warm ? THEME.amber : THEME.cyanBright);
      }
    }

    // 高空阵风风丝（Zone 2 阵风激活时向左急掠）
    for (const streak of windStreaks) {
      if (windActive && sunW > 0.25) {
        let nx = streak.sprite.x - streak.speed * dt;
        if (nx < -40) nx = viewW + 40;
        streak.sprite.setX(nx);
        streak.sprite.setAlpha(0.52 * sunW);
      } else {
        streak.sprite.setAlpha(Math.max(0, streak.sprite.alpha - dt * 2.5));
      }
    }

    // 更新瞬态粒子与残影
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

  function spawnDashFx(x: number, y: number, facing: 1 | -1) {
    if (reducedMotion) return;
    const ghost = scene.add.sprite(x, y + 3, CAT_SHEET_KEY, 6)
      .setOrigin(0.5, 1)
      .setFlipX(facing === -1)
      .setTint(THEME.shieldCyan)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.75)
      .setDepth(14);
    fxList.push({ obj: ghost, vx: -facing * 45, vy: 0, life: 0, maxLife: 190 });
    addSparkBurst(x - facing * 8, y - 12, THEME.orange, 5, 70);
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

  function spawnElysiumRescueFx() {
    if (elysiumTag) elysiumTag.setText('SIGNAL ONLINE // 二段跳已借出').setColor('#4ade80');
    if (reducedMotion || !level.elysium) return;
    const ring = scene.add.circle(elysiumPos.x, elysiumPos.y, 12).setStrokeStyle(2, THEME.cyanBright, 1).setDepth(20);
    fxList.push({ obj: ring, vx: 0, vy: 0, life: 0, maxLife: 420, grow: 3.6 });
    addSparkBurst(elysiumPos.x, elysiumPos.y, THEME.cyanBright, 12, 110);
  }

  function spawnThornsFx() {
    if (reducedMotion || !level.thorns) return;
    const ring = scene.add.circle(thornsPos.x, thornsPos.y, 12).setStrokeStyle(2, THEME.amber, 1).setDepth(20);
    fxList.push({ obj: ring, vx: 0, vy: 0, life: 0, maxLife: 420, grow: 3.2 });
    addSparkBurst(thornsPos.x, thornsPos.y, THEME.yellow, 10, 95);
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
    inv.sprite.setVisible(true).setPosition(inv.baseX, inv.baseY - 4);
    if (!reducedMotion) {
      scene.tweens.add({
        targets: inv.sprite,
        y: inv.baseY,
        duration: 140,
        ease: 'Bounce.easeOut',
      });
    } else {
      inv.sprite.setY(inv.baseY);
    }
    addSparkBurst(inv.baseX + 8, inv.baseY + 8, THEME.yellow, 8, 80);
  }

  function activateCheckpointVisual(index: number) {
    const cp = checkpointVisuals[index];
    if (!cp) return;
    cp.sprite.setFrame(String(TILE_FRAME.checkpointOn));
    cp.glow.setTint(THEME.cyanBright).setAlpha(0.62);
    cp.label.setText(`CP-0${index + 1} SYNC`).setColor('#38bdf8');
    if (reducedMotion) return;
    const ring = scene.add.circle(cp.x, cp.y, 10).setStrokeStyle(2, THEME.cyanBright, 1).setDepth(20);
    fxList.push({ obj: ring, vx: 0, vy: 0, life: 0, maxLife: 380, grow: 3.4 });
    addSparkBurst(cp.x, cp.y, THEME.cyanBright, 10, 90);
  }

  function collectPickupVisual(kind: 'sanity' | 'shield' | 'originite', index: number) {
    const list = kind === 'sanity' ? sanityPickups : kind === 'shield' ? shieldPickups : originitePickups;
    const color = kind === 'sanity' ? THEME.orange : kind === 'shield' ? THEME.shieldCyan : THEME.yellow;
    const item = list[index];
    if (!item) return;
    item.sprite.setVisible(false);
    item.glow.setVisible(false);
    addSparkBurst(item.sprite.x, item.sprite.y, color, 10, 95);
  }

  function spawnDecoyBreakFx(x: number, y: number) {
    addSparkBurst(x + 8, y + 4, THEME.hazardGlow, 6, 75);
  }

  function resetVisuals(state: Readonly<{
    hasDoubleJump: boolean;
    metClosure: boolean;
    hitFakeGoal: boolean;
    checkpointIndex: number;
    collectedOriginite: ReadonlySet<number>;
  }>) {
    for (const d of decoys) {
      d.sprite.setVisible(true).setAlpha(1).setPosition(d.baseX, d.baseY);
    }
    for (const inv of invisibles) {
      inv.sprite.setVisible(false).setPosition(inv.baseX, inv.baseY);
    }
    for (const trap of fallingTraps) {
      trap.sprite.setVisible(true).setPosition(trap.baseX, trap.baseY);
      trap.cable.setVisible(true).setSize(2, trap.baseY);
      trap.glow.setVisible(true).setPosition(trap.baseX + 8, trap.baseY + 8).setAlpha(0.24);
    }
    for (const item of sanityPickups) {
      item.sprite.setVisible(true);
      item.glow.setVisible(true);
    }
    for (const item of shieldPickups) {
      item.sprite.setVisible(true);
      item.glow.setVisible(true);
    }
    originitePickups.forEach((item, idx) => {
      const taken = state.collectedOriginite.has(idx);
      item.sprite.setVisible(!taken);
      item.glow.setVisible(!taken);
    });
    checkpointVisuals.forEach((cp, idx) => {
      const on = idx <= state.checkpointIndex;
      cp.sprite.setFrame(String(on ? TILE_FRAME.checkpointOn : TILE_FRAME.checkpointOff));
      cp.glow.setTint(on ? THEME.cyanBright : THEME.orange).setAlpha(on ? 0.62 : 0.32);
      cp.label.setText(on ? `CP-0${idx + 1} SYNC` : `CP-0${idx + 1}`).setColor(on ? '#38bdf8' : '#f5b82e');
    });
    if (elysiumTag) {
      if (state.hasDoubleJump) elysiumTag.setText('SIGNAL ONLINE // 二段跳已借出').setColor('#4ade80');
      else elysiumTag.setText('SIGNAL // 极境').setColor('#38bdf8');
    }
    if (closureTag) {
      if (state.metClosure) closureTag.setText('GEAR ISSUED // 冲刺与护盾已配发').setColor('#4ade80');
      else closureTag.setText('WORKSHOP // 可露希尔').setColor('#fb7185');
    }
    if (fakeDocSprite && fakeDocTag) {
      if (state.hitFakeGoal) {
        fakeDocSprite.play('npc-fake-doctor-fall', true);
        fakeDocTag.setText('PRANK // 博士纸板立牌!').setColor('#fb7185');
      } else {
        fakeDocSprite.play('npc-fake-doctor-idle', true);
        fakeDocTag.setText('TARGET // 博士？').setColor('#ffd802');
      }
    }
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
    resetVisuals,
  };
}
