import Phaser from 'phaser';
import type { CatAnimKey } from '../core/animation';
import { RULES } from '../core/rules';
import type { Level, Rect } from '../world/level';
import { ensureM3PixelTextures, TEX, TILE_FRAME } from './pixelTextures';
import { THEME } from './theme';

export const CAT_SHEET_KEY = 'm3-cat-sheet';
export const NPC_SHEET_KEY = 'm3-npcs-sheet';
export const BG_FAR_KEY = 'm3-art-bg-far';
export const BG_MID_KEY = 'm3-art-bg-mid';

export type DecoyVisual = {
  rect: Rect;
  sprite: Phaser.GameObjects.Image;
  baseX: number;
  baseY: number;
};

export type SceneVisuals = {
  playerSprite: Phaser.GameObjects.Sprite;
  decoys: DecoyVisual[];
  updatePlayer(x: number, y: number, anim: CatAnimKey, facing: 1 | -1): void;
  updateCameraEffects(camera: Phaser.Cameras.Scene2D.Camera, timeMs: number, dtMs: number): void;
  spawnLandDust(x: number, y: number): void;
  spawnDoubleJumpFx(x: number, y: number, facing: 1 | -1): void;
  spawnElysiumRescueFx(): void;
  spawnThornsFx(): void;
  spawnDecoyBreakFx(x: number, y: number): void;
  resetVisuals(hasDoubleJump: boolean): void;
};

function registerTileFrames(scene: Phaser.Scene) {
  const tex = scene.textures.get(TEX.tiles);
  if (!tex || tex.has('0')) return;
  for (let i = 0; i < 10; i += 1) {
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
    { key: 'npc-elysium', start: 0, end: 3, frameRate: 5 },
    { key: 'npc-thorns', start: 4, end: 7, frameRate: 5 },
    { key: 'npc-doctor', start: 8, end: 11, frameRate: 4 },
  ] as const;

  for (const def of npcAnims) {
    if (scene.anims.exists(def.key)) continue;
    scene.anims.create({
      key: def.key,
      frames: scene.anims.generateFrameNumbers(NPC_SHEET_KEY, { start: def.start, end: def.end }),
      frameRate: def.frameRate,
      repeat: -1,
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
  // L0 - L3：多层半像素视差背景（优先使用高精半像素无缝卷轴图，保留云雾层次）
  // =========================================================================
  const hasArtFar = scene.textures.exists(BG_FAR_KEY);
  const hasArtMid = scene.textures.exists(BG_MID_KEY);

  const sky = scene.add.image(0, 0, TEX.sky).setOrigin(0, 0).setDisplaySize(viewW, viewH).setScrollFactor(0).setDepth(0);
  void sky;

  const clouds = scene.add.tileSprite(0, 12, viewW, 180, TEX.clouds).setOrigin(0, 0).setScrollFactor(0).setDepth(2).setAlpha(hasArtFar ? 0.35 : 0.92);
  const farHull = hasArtFar
    ? scene.add.tileSprite(0, 0, viewW, viewH, BG_FAR_KEY).setOrigin(0, 0).setScrollFactor(0).setDepth(3).setAlpha(0.96)
    : scene.add.tileSprite(0, 134, viewW, 220, TEX.farHull).setOrigin(0, 0).setScrollFactor(0).setDepth(4).setAlpha(0.95);
  const midHull = hasArtMid
    ? scene.add.tileSprite(0, viewH - 272, viewW, 272, BG_MID_KEY).setOrigin(0, 0).setScrollFactor(0).setDepth(6).setAlpha(0.88)
    : scene.add.tileSprite(0, 128, viewW, 300, TEX.midHull).setOrigin(0, 0).setScrollFactor(0).setDepth(6).setAlpha(0.94);

  // 环境薄雾带（让背景与 L4 玩法层进一步拉开纵深）
  const haze = scene.add.graphics().setScrollFactor(0).setDepth(7);
  haze.fillGradientStyle(THEME.skyLow, THEME.skyLow, THEME.horizonGlow, THEME.horizonGlow, 0.04, 0.04, 0.22, 0.22);
  haze.fillRect(0, viewH * 0.45, viewW, viewH * 0.55);

  // 世界坐标内的罗德岛舱室背景标识（区域编号牌，随镜头正常移动）
  const zoneMarks = [
    { x: 96, y: 184, code: 'RI // DECK-01', sub: 'EXTERIOR CATWALK' },
    { x: 860, y: 176, code: 'RI // BAY-02', sub: 'CARGO GANTRY' },
    { x: 1620, y: 160, code: 'RI // BRIDGE-03', sub: 'CRANE ACCESS' },
  ];
  for (const mark of zoneMarks) {
    const bgPlate = scene.add.graphics().setDepth(8);
    bgPlate.fillStyle(THEME.steelDark, 0.55).fillRect(mark.x - 8, mark.y - 6, 152, 34);
    bgPlate.fillStyle(THEME.cyan, 0.72).fillRect(mark.x - 8, mark.y - 6, 3, 34);
    scene.add.text(mark.x, mark.y - 2, mark.code, {
      fontFamily: 'Bender, sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#6ca9c9',
    }).setDepth(8).setAlpha(0.72);
    scene.add.text(mark.x, mark.y + 13, mark.sub, {
      fontFamily: 'Bender, sans-serif',
      fontSize: '8px',
      color: '#4f6e82',
      letterSpacing: 1.4,
    }).setDepth(8).setAlpha(0.66);
  }

  // =========================================================================
  // L4：玩法层自动拼接瓦片（实心钢板、悬吊平台、尖刺陷阱、脆性假板）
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

  // 单向悬吊平台 + 向上延伸的工业吊索
  const cables = scene.add.graphics().setDepth(11);
  for (const platform of level.platforms) {
    const hasLeft = platformSet.has(`${platform.x - RULES.tile},${platform.y}`);
    const hasRight = platformSet.has(`${platform.x + RULES.tile},${platform.y}`);
    const frame = (!hasLeft || !hasRight) ? TILE_FRAME.platformEnd : TILE_FRAME.platformMid;
    scene.add.image(platform.x, platform.y, TEX.tiles, String(frame)).setOrigin(0, 0).setDepth(12);
    if (!hasLeft) {
      cables.lineStyle(1, THEME.steelLit, 0.55).lineBetween(platform.x + 5, platform.y, platform.x + 5, Math.max(0, platform.y - 72));
    }
    if (!hasRight) {
      cables.lineStyle(1, THEME.steelLit, 0.55).lineBetween(platform.x + 11, platform.y, platform.x + 11, Math.max(0, platform.y - 72));
    }
  }

  // 脆性假平台（可逐块晃动与碎裂）
  const decoys: DecoyVisual[] = level.decoys.map((rect) => {
    const sprite = scene.add.image(rect.x, rect.y, TEX.tiles, String(TILE_FRAME.decoyPlate)).setOrigin(0, 0).setDepth(12);
    return { rect, sprite, baseX: rect.x, baseY: rect.y };
  });

  // 危险尖刺 + 微微发光的赤红警示雾
  for (const hazard of level.hazards) {
    scene.add.image(hazard.x, hazard.y, TEX.tiles, String(TILE_FRAME.hazardSpike)).setOrigin(0, 0).setDepth(13);
  }
  const hazardGlow = scene.add.graphics().setDepth(11);
  for (const hazard of level.hazards) {
    hazardGlow.fillStyle(THEME.hazard, 0.16).fillRect(hazard.x, hazard.y - 4, hazard.width, 10);
  }

  // =========================================================================
  // 动态工业光柱与灯源（《死亡细胞》半像素氛围灵魂）
  // =========================================================================
  const lampCones: Phaser.GameObjects.Image[] = [];
  const lampOrbs: Phaser.GameObjects.Image[] = [];
  const lampFixtures = scene.add.graphics().setDepth(11);
  for (const lamp of level.lamps) {
    const cx = lamp.x + lamp.width / 2;
    const cy = lamp.y + lamp.height / 2;
    // 顶部灯座支架
    lampFixtures.lineStyle(2, THEME.steelLit, 0.7).lineBetween(cx, 0, cx, cy);
    lampFixtures.fillStyle(THEME.steelDark, 1).fillRect(cx - 8, cy - 3, 16, 6);
    lampFixtures.fillStyle(THEME.amber, 1).fillRect(cx - 5, cy + 2, 10, 2);

    const cone = scene.add.image(cx, cy + 2, TEX.lampCone)
      .setOrigin(0.5, 0)
      .setDisplaySize(132, 230)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.42)
      .setDepth(18);
    lampCones.push(cone);

    const orb = scene.add.image(cx, cy + 4, TEX.glowOrb)
      .setTint(THEME.amber)
      .setDisplaySize(54, 54)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.55)
      .setDepth(18);
    lampOrbs.push(orb);
  }

  // =========================================================================
  // 明日方舟 NPC（Blender 渲染的半像素极境、棘刺、博士 + 专属信号光效）
  // =========================================================================
  let elysiumGlow: Phaser.GameObjects.Image | undefined;
  let elysiumTag: Phaser.GameObjects.Text | undefined;
  let elysiumPos = { x: 0, y: 0 };
  if (level.elysium) {
    const ex = level.elysium.x + level.elysium.width / 2;
    const ey = level.elysium.y + level.elysium.height / 2 - 14;
    elysiumPos = { x: ex, y: ey };
    // 顶部吊绳连到货舱顶棚
    cables.lineStyle(2, THEME.yellow, 0.75).lineBetween(ex, 0, ex, ey - 22);
    const elySprite = scene.add.sprite(ex, ey, NPC_SHEET_KEY, 0).setOrigin(0.5, 0.5).setDepth(14);
    elySprite.play('npc-elysium');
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
    const thSprite = scene.add.sprite(tx, ty, NPC_SHEET_KEY, 4).setOrigin(0.5, 1).setDepth(14);
    thSprite.play('npc-thorns');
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

  // 终点：倒挂的博士 + 罗德岛信标光柱
  const gx = level.goal.x + level.goal.width / 2;
  const gy = level.goal.y + level.goal.height / 2 - 14;
  cables.lineStyle(2, THEME.yellow, 0.85).lineBetween(gx, 0, gx, gy - 20);
  const docSprite = scene.add.sprite(gx, gy, NPC_SHEET_KEY, 8).setOrigin(0.5, 0.5).setDepth(14);
  docSprite.play('npc-doctor');
  const goalGlow = scene.add.image(gx, gy + 8, TEX.glowOrb)
    .setTint(THEME.amber)
    .setDisplaySize(96, 96)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setAlpha(0.55)
    .setDepth(13);
  scene.add.text(gx, gy - 40, 'TARGET // 博士', {
    fontFamily: "Bender, SourceHan, 'Noto Sans SC', sans-serif",
    fontSize: '9px',
    fontStyle: 'bold',
    color: '#ffd802',
    backgroundColor: '#14120acc',
    padding: { x: 6, y: 2 },
  }).setOrigin(0.5).setDepth(19);

  // =========================================================================
  // 主角 M3（Blender 3D-to-Semi-Pixel 48×48 精灵 + 微弱源石绿眼环光）
  // =========================================================================
  const playerGlow = scene.add.image(level.spawn.x, level.spawn.y, TEX.glowOrb)
    .setTint(THEME.green)
    .setDisplaySize(46, 46)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setAlpha(0.24)
    .setDepth(14);

  const playerSprite = scene.add.sprite(level.spawn.x, level.spawn.y, CAT_SHEET_KEY, 0)
    .setOrigin(0.5, 1)
    .setDepth(15);
  playerSprite.play('m3-idle');

  // =========================================================================
  // L5：前景暗色钢梁遮挡层（scrollFactor > 1）+ 空气飘尘粒子 + 边缘工业暗角
  // =========================================================================
  const fgBeams = scene.add.tileSprite(0, 0, viewW, viewH, TEX.fgBeams)
    .setOrigin(0, 0)
    .setScrollFactor(0)
    .setDepth(24)
    .setAlpha(0.76);

  // 漂浮工业尘埃（36 颗轻量像素颗粒）
  const dustParticles = Array.from({ length: reducedMotion ? 0 : 36 }, (_, index) => {
    const px = (index * 71) % viewW;
    const py = (index * 47) % viewH;
    const sprite = scene.add.image(px, py, TEX.dust)
      .setScrollFactor(0)
      .setDepth(22)
      .setTint(index % 4 === 0 ? THEME.amber : THEME.cyanBright)
      .setAlpha(0.18 + (index % 5) * 0.08);
    return { sprite, vx: -6 - (index % 4) * 3, vy: -3 - (index % 3) * 2, phase: index * 0.7 };
  });

  // 轻度边缘工业暗角（聚焦中央视野，不遮挡平台边缘）
  const vignette = scene.add.graphics().setScrollFactor(0).setDepth(25);
  vignette.fillGradientStyle(THEME.shadow, THEME.shadow, THEME.shadow, THEME.shadow, 0.45, 0.45, 0, 0).fillRect(0, 0, viewW, 38);
  vignette.fillGradientStyle(THEME.shadow, THEME.shadow, THEME.shadow, THEME.shadow, 0, 0, 0.48, 0.48).fillRect(0, viewH - 42, viewW, 42);

  // 轻量临时特效列表（落地扬尘、二段跳残影、救下极境信号环）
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

  function updatePlayer(x: number, y: number, anim: CatAnimKey, facing: 1 | -1) {
    const px = Math.round(x + RULES.bodyWidth / 2);
    // Blender 48×48 帧脚底距底部留白约 3px，加 3px 使猫爪严丝合缝踏在甲板上
    const py = Math.round(y + RULES.bodyHeight + 3);
    playerSprite.setPosition(px, py);
    playerSprite.setFlipX(facing === -1);
    playerGlow.setPosition(px + facing * 3, py - 18);
    if (anim !== currentAnim) {
      currentAnim = anim;
      playerSprite.play(`m3-${anim}`, true);
    }
  }

  function updateCameraEffects(camera: Phaser.Cameras.Scene2D.Camera, timeMs: number, dtMs: number) {
    const scrollX = camera.scrollX;
    const t = timeMs * 0.001;
    if (!reducedMotion) {
      clouds.tilePositionX = Math.round(scrollX * 0.08 + t * 5);
      farHull.tilePositionX = Math.round(scrollX * 0.22);
      midHull.tilePositionX = Math.round(scrollX * 0.50);
      fgBeams.tilePositionX = Math.round(scrollX * 1.24);
    } else {
      clouds.tilePositionX = 0;
      farHull.tilePositionX = 0;
      midHull.tilePositionX = 0;
      fgBeams.tilePositionX = 0;
    }

    // 柔和灯光呼吸与信标脉冲
    for (let i = 0; i < lampCones.length; i += 1) {
      const pulse = reducedMotion ? 1 : 0.9 + Math.sin(t * 2.1 + i * 1.3) * 0.1;
      lampCones[i].setAlpha(0.38 * pulse);
      lampOrbs[i].setAlpha(0.52 * pulse);
    }
    if (elysiumGlow) {
      elysiumGlow.setAlpha(reducedMotion ? 0.5 : 0.36 + Math.abs(Math.sin(t * 3.4)) * 0.32);
    }
    if (thornsGlow) {
      thornsGlow.setAlpha(reducedMotion ? 0.45 : 0.34 + Math.abs(Math.sin(t * 2.5 + 1)) * 0.28);
    }
    goalGlow.setAlpha(reducedMotion ? 0.5 : 0.42 + Math.abs(Math.sin(t * 2.8)) * 0.26);

    // 更新漂浮尘埃
    const dt = Math.min(dtMs, 50) * 0.001;
    for (const dust of dustParticles) {
      let nx = dust.sprite.x + dust.vx * dt;
      let ny = dust.sprite.y + (dust.vy + Math.sin(t * 1.4 + dust.phase) * 4) * dt;
      if (nx < -4) nx += viewW + 8;
      if (ny < -4) ny += viewH + 8;
      dust.sprite.setPosition(nx, ny);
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
      if (fx.grow) {
        fx.obj.setScale(1 + ratio * fx.grow);
      }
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
    // 极境讯使青蓝脉冲环 + Mon3tr 黑绿结晶残影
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

  function spawnDecoyBreakFx(x: number, y: number) {
    addSparkBurst(x + 8, y + 4, THEME.hazardGlow, 6, 75);
  }

  function resetVisuals(hasDoubleJump: boolean) {
    for (const d of decoys) {
      d.sprite.setVisible(true).setAlpha(1).setPosition(d.baseX, d.baseY);
    }
    if (elysiumTag) {
      if (hasDoubleJump) elysiumTag.setText('SIGNAL ONLINE // 二段跳已借出').setColor('#4ade80');
      else elysiumTag.setText('SIGNAL // 极境').setColor('#38bdf8');
    }
  }

  return {
    playerSprite,
    decoys,
    updatePlayer,
    updateCameraEffects,
    spawnLandDust,
    spawnDoubleJumpFx,
    spawnElysiumRescueFx,
    spawnThornsFx,
    spawnDecoyBreakFx,
    resetVisuals,
  };
}
