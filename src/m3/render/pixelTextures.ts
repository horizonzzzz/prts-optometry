import type Phaser from 'phaser';

export const TEX = {
  sky: 'm3-bg-sky',
  clouds: 'm3-bg-clouds',
  farHull: 'm3-bg-far-hull',
  midHull: 'm3-bg-mid-hull',
  fgBeams: 'm3-fg-beams',
  tiles: 'm3-tileset',
  lampCone: 'm3-lamp-cone',
  sunBeam: 'm3-sun-beam',
  windStreak: 'm3-wind-streak',
  updraftStream: 'm3-updraft-stream',
  prtsCoreOrb: 'm3-prts-core-orb',
  glowOrb: 'm3-glow-orb',
  dust: 'm3-dust',
  spark: 'm3-spark',
} as const;

/**
 * 瓦片纹理帧索引（16×16 网格，单行 25 格）。
 * 按邻接关系自动拼出带受光顶边、铆钉、警示纹、猫里奥隐形砖、坠落陷阱、检查点、
 * 以及藤蔓/舰桥缆网、蒸汽气流口、气压跳板、工业输送带、移动吊台与隐藏墙体。
 */
export const TILE_FRAME = {
  deckTopMid: 0,
  deckTopLeft: 1,
  deckTopRight: 2,
  deckTopSolo: 3,
  bulkheadA: 4,
  bulkheadB: 5,
  platformMid: 6,
  platformEnd: 7,
  decoyPlate: 8,
  hazardSpike: 9,
  invisibleBlock: 10,
  fallingTrap: 11,
  checkpointOff: 12,
  checkpointOn: 13,
  vineGreen: 14,
  vineRigging: 15,
  updraftVent: 16,
  springIdle: 17,
  springBoost: 18,
  conveyorRightA: 19,
  conveyorRightB: 20,
  conveyorLeftA: 21,
  conveyorLeftB: 22,
  movingPlatform: 23,
  secretWall: 24,
} as const;

export const TILE_FRAME_COUNT = 25;

function createCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
) {
  if (scene.textures.exists(key)) return;
  const canvasTex = scene.textures.createCanvas(key, width, height);
  if (!canvasTex) return;
  const ctx = canvasTex.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx, width, height);
  canvasTex.refresh();
}

/** 2×2 Bayer 有序抖动，避免生硬色带同时保留纯正半像素颗粒。 */
function fillDitherBand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  colorA: string,
  colorB: string,
) {
  ctx.fillStyle = colorA;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = colorB;
  for (let py = 0; py < h; py += 1) {
    for (let px = (py % 2); px < w; px += 2) {
      ctx.fillRect(x + px, y + py, 1, 1);
    }
  }
}

/**
 * 在运行时程序化烘焙高精半像素视差层、工业瓦片与光效贴图。
 * 全部像素对齐整数网格，保证与 Blender 导出的 M3 / 干员精灵表密度统一。
 */
export function ensureM3PixelTextures(scene: Phaser.Scene) {
  // L0：暮色阴天罗德岛高空（有序抖动分层）
  createCanvasTexture(scene, TEX.sky, 384, 216, (ctx, w) => {
    const bands = [
      { y: 0, h: 48, col: '#070c12', next: '#0b121b' },
      { y: 48, h: 44, col: '#0b121b', next: '#101b27' },
      { y: 92, h: 42, col: '#101b27', next: '#172738' },
      { y: 134, h: 40, col: '#172738', next: '#20374c' },
      { y: 174, h: 42, col: '#20374c', next: '#28455d' },
    ];
    for (const band of bands) {
      ctx.fillStyle = band.col;
      ctx.fillRect(0, band.y, w, band.h);
      fillDitherBand(ctx, 0, band.y + band.h - 6, w, 6, band.col, band.next);
    }
    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.fillRect(252, 22, 54, 54);
    ctx.fillStyle = 'rgba(147, 217, 250, 0.14)';
    ctx.fillRect(264, 34, 30, 30);
    ctx.fillStyle = '#a8def7';
    ctx.fillRect(272, 42, 14, 14);
    ctx.fillStyle = '#4e738f';
    for (const [sx, sy] of [[24, 18], [68, 34], [116, 14], [164, 40], [218, 20], [336, 26], [358, 52], [92, 62]]) {
      ctx.fillRect(sx, sy, 1, 1);
    }
  });

  // L1：远景阴云与天灾地平线（512×180，左右无缝平铺）
  createCanvasTexture(scene, TEX.clouds, 512, 180, (ctx, w, h) => {
    const drawCloud = (cx: number, cy: number, cw: number, ch: number) => {
      for (const offset of [0, -w, w]) {
        const x = cx + offset;
        ctx.fillStyle = '#14212e';
        ctx.fillRect(x, cy, cw, ch);
        ctx.fillRect(x + 12, cy - 8, cw - 24, 8);
        ctx.fillRect(x + 28, cy - 14, cw - 58, 6);
        ctx.fillStyle = '#243a4f';
        ctx.fillRect(x + 12, cy - 8, cw - 24, 2);
        ctx.fillRect(x + 28, cy - 14, cw - 58, 2);
      }
    };
    drawCloud(22, 42, 118, 16);
    drawCloud(190, 26, 146, 18);
    drawCloud(382, 50, 124, 16);
    drawCloud(468, 22, 92, 12);

    ctx.fillStyle = '#0f1822';
    const peaks = [
      [0, 148, 86, 112, 168, 148],
      [120, 152, 232, 98, 344, 152],
      [296, 148, 412, 108, 512, 148],
    ];
    for (const [x1, y1, x2, y2, x3, y3] of peaks) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillRect(0, 146, w, h - 146);
    fillDitherBand(ctx, 0, 144, w, 4, '#0f1822', '#1d2f3f');
  });

  // L2：程序化后备远景舰桥
  createCanvasTexture(scene, TEX.farHull, 512, 220, (ctx, w, h) => {
    ctx.fillStyle = '#121c27';
    ctx.fillRect(0, 154, w, h - 154);
    ctx.beginPath();
    ctx.moveTo(28, 154);
    ctx.lineTo(54, 58);
    ctx.lineTo(156, 58);
    ctx.lineTo(176, 154);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#256c8f';
    for (let x = 66; x < 146; x += 14) {
      ctx.fillRect(x, 76, 9, 4);
      ctx.fillRect(x, 94, 9, 3);
    }
  });

  // L3：程序化后备中景船舱钢梁
  createCanvasTexture(scene, TEX.midHull, 512, 300, (ctx, w, h) => {
    ctx.fillStyle = '#16202b';
    ctx.fillRect(0, 168, w, h - 168);
    for (const px of [0, 128, 256, 384]) {
      ctx.fillStyle = '#1b2835';
      ctx.fillRect(px, 24, 24, h - 24);
      ctx.fillStyle = '#1d2b39';
      ctx.fillRect(px, 20, 128, 14);
      ctx.fillStyle = '#826f1c';
      ctx.fillRect(px + 4, 148, 16, 4);
    }
  });

  // L5：前景遮挡暗色钢梁与锁链剪影（scrollFactor > 1）
  createCanvasTexture(scene, TEX.fgBeams, 640, 432, (ctx, _w, h) => {
    ctx.fillStyle = '#05080c';
    ctx.fillRect(0, 0, 640, 14);
    ctx.fillStyle = '#112233';
    ctx.fillRect(0, 13, 640, 1);

    const drawBeam = (x: number, width: number) => {
      ctx.fillStyle = '#05080d';
      ctx.fillRect(x, 0, width, h);
      ctx.fillStyle = '#0f2030';
      ctx.fillRect(x + width - 2, 0, 2, h);
      ctx.clearRect(x + 6, 44, width - 12, 34);
      ctx.clearRect(x + 6, 112, width - 12, 34);
      ctx.clearRect(x + 6, 286, width - 12, 42);
    };
    drawBeam(52, 22);
    drawBeam(476, 26);

    const drawChain = (x: number, len: number) => {
      ctx.fillStyle = '#070c12';
      for (let y = 14; y < len; y += 8) {
        ctx.fillRect(x, y, 4, 6);
        ctx.clearRect(x + 1, y + 2, 2, 2);
      }
    };
    drawChain(264, 108);
    drawChain(278, 72);
    drawChain(610, 88);
  });

  // L4：16×16 罗德岛工业半像素瓦片集（25 帧横向条带 = 400×16）
  createCanvasTexture(scene, TEX.tiles, TILE_FRAME_COUNT * 16, 16, (ctx) => {
    const drawBaseBlock = (ox: number) => {
      ctx.fillStyle = '#253340';
      ctx.fillRect(ox, 0, 16, 16);
      ctx.fillStyle = '#0c1218';
      ctx.fillRect(ox, 15, 16, 1);
      ctx.fillRect(ox + 15, 0, 1, 16);
      ctx.fillStyle = '#1a2530';
      ctx.fillRect(ox + 1, 1, 14, 13);
      ctx.fillStyle = '#2b3b4a';
      ctx.fillRect(ox + 2, 2, 12, 11);
      ctx.fillStyle = '#121a22';
      ctx.fillRect(ox + 3, 4, 1, 1);
      ctx.fillRect(ox + 12, 4, 1, 1);
      ctx.fillRect(ox + 3, 11, 1, 1);
      ctx.fillRect(ox + 12, 11, 1, 1);
    };

    // Frame 0..3: 甲板顶砖（中、左角、右角、孤立）
    for (let f = 0; f < 4; f += 1) {
      const ox = f * 16;
      drawBaseBlock(ox);
      ctx.fillStyle = '#a4d0e6';
      ctx.fillRect(ox, 0, 16, 2);
      ctx.fillStyle = '#4e6980';
      ctx.fillRect(ox, 2, 16, 2);
      if (f === 1 || f === 2 || f === 3) {
        ctx.fillStyle = '#ffd802';
        ctx.fillRect(ox + 2, 4, 4, 2);
        ctx.fillRect(ox + 10, 4, 4, 2);
        ctx.fillStyle = '#10161d';
        ctx.fillRect(ox + 6, 4, 4, 2);
      } else {
        ctx.fillStyle = '#3c5163';
        ctx.fillRect(ox + 4, 5, 8, 1);
      }
      if (f === 1 || f === 3) {
        ctx.fillStyle = '#89b7cf';
        ctx.fillRect(ox, 0, 1, 16);
      }
      if (f === 2 || f === 3) {
        ctx.fillStyle = '#0a0f15';
        ctx.fillRect(ox + 15, 0, 1, 16);
      }
    }

    // Frame 4: 舱体钢砖 A
    drawBaseBlock(4 * 16);
    ctx.fillStyle = '#1c2833';
    ctx.fillRect(4 * 16 + 4, 7, 8, 2);

    // Frame 5: 舱体钢砖 B（带青蓝灯槽变体）
    drawBaseBlock(5 * 16);
    ctx.fillStyle = '#101820';
    ctx.fillRect(5 * 16 + 3, 6, 10, 4);
    ctx.fillStyle = '#0098dc';
    ctx.fillRect(5 * 16 + 4, 7, 8, 2);

    // Frame 6: 单向悬吊平台中段
    {
      const ox = 6 * 16;
      ctx.fillStyle = '#0b1016';
      ctx.fillRect(ox, 0, 16, 8);
      ctx.fillStyle = '#ffd802';
      ctx.fillRect(ox, 0, 16, 2);
      ctx.fillStyle = '#fff1a8';
      ctx.fillRect(ox, 0, 16, 1);
      ctx.fillStyle = '#304252';
      ctx.fillRect(ox, 2, 16, 4);
      ctx.fillStyle = '#131d26';
      ctx.fillRect(ox + 2, 3, 4, 2);
      ctx.fillRect(ox + 10, 3, 4, 2);
      ctx.fillStyle = '#090e14';
      ctx.fillRect(ox, 6, 16, 2);
    }

    // Frame 7: 单向悬吊平台端点
    {
      const ox = 7 * 16;
      ctx.fillStyle = '#0b1016';
      ctx.fillRect(ox, 0, 16, 8);
      ctx.fillStyle = '#ffd802';
      ctx.fillRect(ox, 0, 16, 2);
      ctx.fillStyle = '#3f566b';
      ctx.fillRect(ox, 2, 16, 4);
      ctx.fillStyle = '#0098dc';
      ctx.fillRect(ox + 6, 3, 4, 2);
      ctx.fillStyle = '#090e14';
      ctx.fillRect(ox, 6, 16, 2);
    }

    // Frame 8: 脆性假平台（细微红黄裂纹）
    {
      const ox = 8 * 16;
      ctx.fillStyle = '#1b1418';
      ctx.fillRect(ox, 0, 16, 8);
      ctx.fillStyle = '#f5b82e';
      ctx.fillRect(ox, 0, 16, 2);
      ctx.fillStyle = '#4a3536';
      ctx.fillRect(ox, 2, 16, 4);
      ctx.fillStyle = '#d93848';
      ctx.fillRect(ox + 4, 2, 2, 3);
      ctx.fillRect(ox + 11, 1, 2, 4);
      ctx.fillStyle = '#0b0e12';
      ctx.fillRect(ox, 6, 16, 2);
    }

    // Frame 9: 源石赤红尖刺
    {
      const ox = 9 * 16;
      ctx.fillStyle = '#131820';
      ctx.fillRect(ox, 12, 16, 4);
      ctx.fillStyle = '#ffd802';
      ctx.fillRect(ox + 1, 13, 4, 2);
      ctx.fillRect(ox + 11, 13, 4, 2);
      for (const sx of [ox + 1, ox + 9]) {
        ctx.fillStyle = '#8c1d2a';
        ctx.fillRect(sx, 10, 6, 3);
        ctx.fillRect(sx + 1, 7, 4, 3);
        ctx.fillStyle = '#d93848';
        ctx.fillRect(sx + 1, 8, 4, 4);
        ctx.fillRect(sx + 2, 4, 2, 4);
        ctx.fillStyle = '#ff8a95';
        ctx.fillRect(sx + 2, 2, 2, 3);
      }
    }

    // Frame 10: 猫里奥显形「防猫测试砖」（黑黄警戒框 + 问号）
    {
      const ox = 10 * 16;
      ctx.fillStyle = '#0c1016';
      ctx.fillRect(ox, 0, 16, 16);
      ctx.fillStyle = '#ffd802';
      ctx.fillRect(ox + 1, 1, 14, 14);
      ctx.fillStyle = '#1a222b';
      ctx.fillRect(ox + 2, 2, 12, 12);
      // 醒目问号（经典猫里奥/可露希尔整蛊风）
      ctx.fillStyle = '#ffd802';
      ctx.fillRect(ox + 5, 4, 6, 2);
      ctx.fillRect(ox + 9, 6, 2, 2);
      ctx.fillRect(ox + 7, 7, 2, 2);
      ctx.fillRect(ox + 7, 11, 2, 2);
      // 四角铆钉
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(ox + 3, 3, 1, 1);
      ctx.fillRect(ox + 12, 3, 1, 1);
      ctx.fillRect(ox + 3, 12, 1, 1);
      ctx.fillRect(ox + 12, 12, 1, 1);
    }

    // Frame 11: 悬吊下坠警示钢块（顶部吊环 + 红黑警戒块 + 底部尖刺）
    {
      const ox = 11 * 16;
      ctx.fillStyle = '#0c1016';
      ctx.fillRect(ox + 1, 0, 14, 13);
      ctx.fillStyle = '#334150';
      ctx.fillRect(ox + 2, 1, 12, 10);
      ctx.fillStyle = '#d93848';
      ctx.fillRect(ox + 2, 3, 12, 3);
      ctx.fillStyle = '#ffd802';
      ctx.fillRect(ox + 4, 3, 3, 3);
      ctx.fillRect(ox + 10, 3, 3, 3);
      ctx.fillStyle = '#ff8a95';
      ctx.fillRect(ox + 3, 12, 2, 4);
      ctx.fillRect(ox + 7, 12, 2, 4);
      ctx.fillRect(ox + 11, 12, 2, 4);
    }

    // Frame 12: PRTS 检查点（未激活：暗金属底座 + 暖橙待机灯）
    {
      const ox = 12 * 16;
      ctx.fillStyle = '#0c1218';
      ctx.fillRect(ox + 3, 12, 10, 4);
      ctx.fillStyle = '#2d3d4d';
      ctx.fillRect(ox + 6, 3, 4, 10);
      ctx.fillStyle = '#536b80';
      ctx.fillRect(ox + 4, 12, 8, 2);
      ctx.fillStyle = '#f5b82e';
      ctx.fillRect(ox + 7, 4, 2, 4);
    }

    // Frame 13: PRTS 检查点（已激活：高亮青蓝信标灯）
    {
      const ox = 13 * 16;
      ctx.fillStyle = '#0c1218';
      ctx.fillRect(ox + 3, 12, 10, 4);
      ctx.fillStyle = '#3a556c';
      ctx.fillRect(ox + 6, 2, 4, 11);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 4, 12, 8, 2);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(ox + 5, 2, 6, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 7, 3, 2, 3);
    }

    // Frame 14: 温室可攀爬生态藤蔓（翡翠藤条 + 发光小叶与花苞）
    {
      const ox = 14 * 16;
      ctx.fillStyle = '#0d2e1f';
      ctx.fillRect(ox + 6, 0, 4, 16);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(ox + 7, 0, 2, 16);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(ox + 3, 2, 4, 3);
      ctx.fillRect(ox + 9, 7, 4, 3);
      ctx.fillRect(ox + 4, 12, 3, 3);
      ctx.fillStyle = '#86efac';
      ctx.fillRect(ox + 4, 2, 2, 2);
      ctx.fillRect(ox + 10, 7, 2, 2);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(ox + 11, 8, 1, 1);
      ctx.fillRect(ox + 4, 13, 1, 1);
    }

    // Frame 15: 露天甲板可攀爬缆绳网（钢索编织）
    {
      const ox = 15 * 16;
      ctx.fillStyle = '#182430';
      ctx.fillRect(ox + 4, 0, 2, 16);
      ctx.fillRect(ox + 10, 0, 2, 16);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(ox + 4, 0, 1, 16);
      ctx.fillRect(ox + 10, 0, 1, 16);
      ctx.fillStyle = '#f5b82e';
      for (const ry of [3, 8, 13]) {
        ctx.fillRect(ox + 4, ry, 8, 2);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(ox + 5, ry, 6, 1);
        ctx.fillStyle = '#f5b82e';
      }
    }

    // Frame 16: 蒸汽增压管道喷口（重工业黄黑管道 + 发光栅格）
    {
      const ox = 16 * 16;
      ctx.fillStyle = '#0d151d';
      ctx.fillRect(ox + 1, 3, 14, 13);
      ctx.fillStyle = '#334657';
      ctx.fillRect(ox + 2, 5, 12, 10);
      ctx.fillStyle = '#ffd802';
      ctx.fillRect(ox + 2, 12, 4, 2);
      ctx.fillRect(ox + 10, 12, 4, 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 2, 3, 12, 2);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(ox + 4, 2, 3, 2);
      ctx.fillRect(ox + 9, 2, 3, 2);
    }

    // Frame 17: 气压弹力跳板（待机态）
    {
      const ox = 17 * 16;
      ctx.fillStyle = '#0c1218';
      ctx.fillRect(ox + 1, 11, 14, 5);
      ctx.fillStyle = '#3b4e60';
      ctx.fillRect(ox + 3, 12, 10, 3);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(ox + 4, 8, 2, 4);
      ctx.fillRect(ox + 10, 8, 2, 4);
      ctx.fillStyle = '#0098dc';
      ctx.fillRect(ox + 1, 6, 14, 3);
      ctx.fillStyle = '#ffd802';
      ctx.fillRect(ox + 3, 5, 10, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 5, 5, 6, 1);
    }

    // Frame 18: 气压弹力跳板（弹出态）
    {
      const ox = 18 * 16;
      ctx.fillStyle = '#0c1218';
      ctx.fillRect(ox + 1, 11, 14, 5);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 4, 4, 2, 8);
      ctx.fillRect(ox + 10, 4, 2, 8);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(ox + 1, 1, 14, 4);
      ctx.fillStyle = '#ffd802';
      ctx.fillRect(ox + 2, 0, 12, 2);
    }

    // Frame 19..22: 工业物流输送带（右行 A/B 帧 & 左行 A/B 帧）
    const drawConveyor = (ox: number, dir: 1 | -1, phase: number) => {
      drawBaseBlock(ox);
      ctx.fillStyle = '#111922';
      ctx.fillRect(ox, 0, 16, 6);
      ctx.fillStyle = '#263848';
      ctx.fillRect(ox, 1, 16, 4);
      ctx.fillStyle = '#ffd802';
      const shift = dir === 1 ? phase * 4 : (1 - phase) * 4;
      for (let bx = -4; bx < 20; bx += 8) {
        const px = bx + shift;
        if (dir === 1) {
          ctx.fillRect(ox + Math.max(0, px), 1, 3, 1);
          ctx.fillRect(ox + Math.max(0, px + 1), 2, 3, 2);
          ctx.fillRect(ox + Math.max(0, px), 4, 3, 1);
        } else {
          ctx.fillRect(ox + Math.max(0, px + 1), 1, 3, 1);
          ctx.fillRect(ox + Math.max(0, px), 2, 3, 2);
          ctx.fillRect(ox + Math.max(0, px + 1), 4, 3, 1);
        }
      }
      ctx.fillStyle = '#0098dc';
      ctx.fillRect(ox, 5, 16, 1);
    };
    drawConveyor(19 * 16, 1, 0);
    drawConveyor(20 * 16, 1, 1);
    drawConveyor(21 * 16, -1, 0);
    drawConveyor(22 * 16, -1, 1);

    // Frame 23: 轨道移动工业吊台
    {
      const ox = 23 * 16;
      ctx.fillStyle = '#0a1017';
      ctx.fillRect(ox, 0, 16, 10);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox, 0, 16, 2);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(ox + 2, 0, 12, 1);
      ctx.fillStyle = '#2b3d4f';
      ctx.fillRect(ox, 2, 16, 6);
      ctx.fillStyle = '#ffd802';
      ctx.fillRect(ox + 2, 4, 4, 2);
      ctx.fillRect(ox + 10, 4, 4, 2);
      ctx.fillStyle = '#0f1720';
      ctx.fillRect(ox, 8, 16, 2);
    }

    // Frame 24: 隐藏通道伪装裂缝墙（微妙红/青信号噪点）
    {
      const ox = 24 * 16;
      drawBaseBlock(ox);
      ctx.fillStyle = '#0a0f15';
      ctx.fillRect(ox + 6, 1, 2, 6);
      ctx.fillRect(ox + 8, 6, 2, 5);
      ctx.fillRect(ox + 5, 10, 3, 5);
      ctx.fillStyle = '#d93848';
      ctx.fillRect(ox + 7, 3, 1, 2);
      ctx.fillRect(ox + 8, 9, 1, 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox + 6, 12, 1, 2);
    }
  });

  // 上升蒸汽/花粉气流柱贴图（16×144 柔和竖条纹）
  createCanvasTexture(scene, TEX.updraftStream, 16, 144, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, 'rgba(224, 247, 255, 0.55)');
    grad.addColorStop(0.5, 'rgba(125, 211, 252, 0.28)');
    grad.addColorStop(1, 'rgba(125, 211, 252, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(1, 0, w - 2, h);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    for (let y = 6; y < h; y += 18) {
      ctx.fillRect(4, y, 2, 8);
      ctx.fillRect(10, (y + 9) % h, 2, 7);
    }
  });

  // PRTS 核心悬浮棱晶贴图（48×64）
  createCanvasTexture(scene, TEX.prtsCoreOrb, 48, 64, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    ctx.fillStyle = '#0b0912';
    ctx.beginPath();
    ctx.moveTo(cx, 4);
    ctx.lineTo(w - 6, cy);
    ctx.lineTo(cx, h - 4);
    ctx.lineTo(6, cy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d93848';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#1b1020';
    ctx.beginPath();
    ctx.moveTo(cx, 13);
    ctx.lineTo(w - 13, cy);
    ctx.lineTo(cx, h - 13);
    ctx.lineTo(13, cy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f8d7e6';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx + 8, cy);
    ctx.lineTo(cx, cy + 8);
    ctx.lineTo(cx - 8, cy);
    ctx.closePath();
    ctx.fill();
  });

  // 体积工业灯光锥（Zone 0 / Zone 1）
  createCanvasTexture(scene, TEX.lampCone, 128, 192, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(240, 216, 120, 0.36)');
    grad.addColorStop(0.35, 'rgba(56, 189, 248, 0.16)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(w * 0.43, 0);
    ctx.lineTo(w * 0.57, 0);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
  });

  // 露天甲板斜射金色阳光柱（Zone 2）
  createCanvasTexture(scene, TEX.sunBeam, 180, 432, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, 'rgba(255, 243, 196, 0.34)');
    grad.addColorStop(0.55, 'rgba(255, 224, 130, 0.14)');
    grad.addColorStop(1, 'rgba(255, 224, 130, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.48, 0);
    ctx.lineTo(w, h);
    ctx.lineTo(w * 0.42, h);
    ctx.closePath();
    ctx.fill();
  });

  // 高空阵风风丝（Zone 2 侧风视觉反馈）
  createCanvasTexture(scene, TEX.windStreak, 36, 3, (ctx) => {
    ctx.fillStyle = 'rgba(224, 247, 255, 0.85)';
    ctx.fillRect(0, 1, 24, 1);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fillRect(10, 0, 18, 1);
    ctx.fillRect(18, 2, 16, 1);
  });

  // 柔和点光源贴图
  createCanvasTexture(scene, TEX.glowOrb, 64, 64, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.35)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });

  // 漂浮尘埃 / 阳光微尘颗粒（2×2 硬像素）
  createCanvasTexture(scene, TEX.dust, 3, 3, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 2, 2);
  });

  // 像素星点火花（4×4）
  createCanvasTexture(scene, TEX.spark, 4, 4, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(1, 0, 2, 4);
    ctx.fillRect(0, 1, 4, 2);
  });
}
