import type Phaser from 'phaser';

export const TEX = {
  sky: 'm3-bg-sky',
  clouds: 'm3-bg-clouds',
  farHull: 'm3-bg-far-hull',
  midHull: 'm3-bg-mid-hull',
  fgBeams: 'm3-fg-beams',
  tiles: 'm3-tileset',
  lampCone: 'm3-lamp-cone',
  glowOrb: 'm3-glow-orb',
  dust: 'm3-dust',
  spark: 'm3-spark',
} as const;

/**
 * 瓦片纹理帧索引（16×16 网格，单行 10 格）。
 * 按邻接关系自动拼出带受光顶边、铆钉、警示纹的罗德岛工业甲板。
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
} as const;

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
  // L0：暮色阴天罗德岛高空（有序抖动分层，768×432）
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
    // 远处冷月/天灾云隙冷光
    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.fillRect(252, 22, 54, 54);
    ctx.fillStyle = 'rgba(147, 217, 250, 0.14)';
    ctx.fillRect(264, 34, 30, 30);
    ctx.fillStyle = '#a8def7';
    ctx.fillRect(272, 42, 14, 14);
    // 细微高空星点 / 源石尘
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

    // 远方荒原山脊与天灾巨构剪影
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
    // 远处地平线微弱天灾橙光带
    fillDitherBand(ctx, 0, 144, w, 4, '#0f1822', '#1d2f3f');
  });

  // L2：远景罗德岛舰桥上层建筑、巨型龙门吊与雷达阵（512×220，左右无缝平铺）
  createCanvasTexture(scene, TEX.farHull, 512, 220, (ctx, w, h) => {
    // 巨型舰桥剪影模块
    ctx.fillStyle = '#121c27';
    ctx.fillRect(0, 154, w, h - 154);

    // 左侧梯形指挥塔（典型方舟硬核工业斜面）
    ctx.beginPath();
    ctx.moveTo(28, 154);
    ctx.lineTo(54, 58);
    ctx.lineTo(156, 58);
    ctx.lineTo(176, 154);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1b2a38';
    ctx.fillRect(54, 58, 102, 4);
    // 雷达桅杆与斜拉索
    ctx.fillStyle = '#192634';
    ctx.fillRect(96, 14, 4, 44);
    ctx.fillRect(78, 28, 40, 2);
    ctx.fillRect(86, 38, 24, 2);
    // 警示红点航标
    ctx.fillStyle = '#d93848';
    ctx.fillRect(97, 12, 2, 2);
    // 远景指挥窗（低对比青蓝微光）
    ctx.fillStyle = '#256c8f';
    for (let x = 66; x < 146; x += 14) {
      ctx.fillRect(x, 76, 9, 4);
      ctx.fillRect(x, 94, 9, 3);
    }

    // 中部巨型港口龙门吊
    ctx.fillStyle = '#14202c';
    ctx.fillRect(244, 40, 8, 114);
    ctx.fillRect(324, 40, 8, 114);
    ctx.fillRect(222, 34, 154, 8);
    ctx.fillStyle = '#233648';
    ctx.fillRect(222, 34, 154, 2);
    // 桁架交叉斜撑
    ctx.fillStyle = '#1a2a38';
    for (let y = 48; y < 146; y += 22) {
      ctx.fillRect(252, y, 72, 2);
    }
    // 悬吊钢缆与货柜剪影
    ctx.fillStyle = '#203142';
    ctx.fillRect(284, 42, 2, 42);
    ctx.fillRect(298, 42, 2, 42);
    ctx.fillStyle = '#162432';
    ctx.fillRect(274, 84, 36, 22);
    ctx.fillStyle = '#6c5a22';
    ctx.fillRect(276, 86, 32, 2);

    // 右侧机库与冷却塔结构
    ctx.fillStyle = '#121d28';
    ctx.fillRect(404, 82, 88, 72);
    ctx.fillStyle = '#1d2d3d';
    ctx.fillRect(404, 82, 88, 3);
    ctx.fillStyle = '#245873';
    for (let x = 414; x < 484; x += 16) {
      ctx.fillRect(x, 102, 10, 18);
    }
    // 远景菱形罗德岛徽记暗纹
    ctx.fillStyle = '#1e3244';
    ctx.beginPath();
    ctx.moveTo(448, 130);
    ctx.lineTo(458, 140);
    ctx.lineTo(448, 150);
    ctx.lineTo(438, 140);
    ctx.closePath();
    ctx.fill();
  });

  // L3：中景船舱钢梁、巨型管道、观察窗与工业编号（512×300，左右无缝平铺）
  createCanvasTexture(scene, TEX.midHull, 512, 300, (ctx, w, h) => {
    // 舱壁底座与纵向大钢柱
    ctx.fillStyle = '#16202b';
    ctx.fillRect(0, 168, w, h - 168);

    for (const px of [0, 128, 256, 384]) {
      // 主承重柱
      ctx.fillStyle = '#1b2835';
      ctx.fillRect(px, 24, 24, h - 24);
      ctx.fillStyle = '#26384a';
      ctx.fillRect(px + 20, 24, 3, h - 24);
      ctx.fillStyle = '#0f1720';
      ctx.fillRect(px, 24, 3, h - 24);

      // 顶部工业横梁 + 铆钉
      ctx.fillStyle = '#1d2b39';
      ctx.fillRect(px, 20, 128, 14);
      ctx.fillStyle = '#2c4054';
      ctx.fillRect(px, 20, 128, 2);
      ctx.fillStyle = '#0e151d';
      ctx.fillRect(px, 34, 128, 3);

      // 舱间壁板凹槽
      ctx.fillStyle = '#141e28';
      ctx.fillRect(px + 28, 52, 96, 112);
      ctx.fillStyle = '#1f2f3f';
      ctx.fillRect(px + 28, 52, 96, 2);

      // 观察窗与冷青蓝微光
      ctx.fillStyle = '#0e1822';
      ctx.fillRect(px + 42, 72, 68, 30);
      ctx.fillStyle = '#1a4a66';
      ctx.fillRect(px + 44, 74, 64, 26);
      ctx.fillStyle = '#2d7ea6';
      ctx.fillRect(px + 44, 74, 64, 4);
      // 窗框竖格
      ctx.fillStyle = '#141e28';
      ctx.fillRect(px + 65, 74, 3, 26);
      ctx.fillRect(px + 86, 74, 3, 26);

      // 横向工业管道
      ctx.fillStyle = '#223140';
      ctx.fillRect(px + 24, 124, 104, 8);
      ctx.fillStyle = '#33485c';
      ctx.fillRect(px + 24, 124, 104, 2);
      ctx.fillStyle = '#101720';
      ctx.fillRect(px + 24, 131, 104, 2);

      // 罗德岛标志性细警戒黄工业涂装条
      ctx.fillStyle = '#826f1c';
      ctx.fillRect(px + 4, 148, 16, 4);
      ctx.fillStyle = '#006899';
      ctx.fillRect(px + 4, 154, 16, 2);
    }

    // 墙面抽象罗德岛菱形工业印记（辨识度核心，不含生硬大字）
    const drawDiamondEmblem = (cx: number, cy: number) => {
      ctx.strokeStyle = '#294257';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 18);
      ctx.lineTo(cx + 18, cy);
      ctx.lineTo(cx, cy + 18);
      ctx.lineTo(cx - 18, cy);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#1d364a';
      ctx.fillRect(cx - 5, cy - 5, 10, 10);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx - 1, cy - 1, 2, 2);
    };
    drawDiamondEmblem(204, 194);
    drawDiamondEmblem(460, 194);

    // 底部轻度工业黑黄警示斜纹线（远离角色主路径的低饱和版）
    for (let x = 0; x < w; x += 16) {
      ctx.fillStyle = '#3d3618';
      ctx.fillRect(x, 224, 8, 3);
    }
  });

  // L5：前景遮挡暗色钢梁与锁链剪影（scrollFactor > 1，营造强烈类银纵深）
  createCanvasTexture(scene, TEX.fgBeams, 640, 432, (ctx, _w, h) => {
    // 顶部近景暗钢桁架边缘
    ctx.fillStyle = '#05080c';
    ctx.fillRect(0, 0, 640, 16);
    ctx.fillStyle = '#112233';
    ctx.fillRect(0, 15, 640, 1);

    // 稀疏出现的近景竖梁剪影（极暗、不遮挡主视野）
    const drawBeam = (x: number, width: number) => {
      ctx.fillStyle = '#05080d';
      ctx.fillRect(x, 0, width, h);
      ctx.fillStyle = '#0f2030';
      ctx.fillRect(x + width - 2, 0, 2, h);
      // 梁上的镂空孔洞
      ctx.clearRect(x + 6, 44, width - 12, 34);
      ctx.clearRect(x + 6, 112, width - 12, 34);
      ctx.clearRect(x + 6, 286, width - 12, 42);
    };
    drawBeam(52, 24);
    drawBeam(476, 28);

    // 垂落的前景细铁链剪影
    const drawChain = (x: number, len: number) => {
      ctx.fillStyle = '#070c12';
      for (let y = 16; y < len; y += 8) {
        ctx.fillRect(x, y, 4, 6);
        ctx.clearRect(x + 1, y + 2, 2, 2);
      }
    };
    drawChain(264, 116);
    drawChain(278, 76);
    drawChain(610, 92);
  });

  // L4：16×16 罗德岛工业半像素瓦片集（10 帧横向条带 = 160×16）
  createCanvasTexture(scene, TEX.tiles, 160, 16, (ctx) => {
    const drawBaseBlock = (ox: number) => {
      ctx.fillStyle = '#253340';
      ctx.fillRect(ox, 0, 16, 16);
      // 暗色边线
      ctx.fillStyle = '#0c1218';
      ctx.fillRect(ox, 15, 16, 1);
      ctx.fillRect(ox + 15, 0, 1, 16);
      // 内部装甲接缝
      ctx.fillStyle = '#1a2530';
      ctx.fillRect(ox + 1, 1, 14, 13);
      ctx.fillStyle = '#2b3b4a';
      ctx.fillRect(ox + 2, 2, 12, 11);
      // 四角铆钉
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
      // 顶部明亮金属受光边（一眼可辨的可踩面！）
      ctx.fillStyle = '#97c2d9';
      ctx.fillRect(ox, 0, 16, 2);
      ctx.fillStyle = '#4e6980';
      ctx.fillRect(ox, 2, 16, 2);
      // 罗德岛警戒黄斜纹点缀在甲板边缘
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

    // Frame 6: 单向悬吊平台中段（仅上 8px 视觉高度）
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
      // 镂空金属格栅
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

    // Frame 8: 脆性假平台（看似平台，但带细微红黄裂纹与警告纹）
    {
      const ox = 8 * 16;
      ctx.fillStyle = '#1b1418';
      ctx.fillRect(ox, 0, 16, 8);
      ctx.fillStyle = '#f5b82e';
      ctx.fillRect(ox, 0, 16, 2);
      ctx.fillStyle = '#4a3536';
      ctx.fillRect(ox, 2, 16, 4);
      // 细微裂纹
      ctx.fillStyle = '#d93848';
      ctx.fillRect(ox + 4, 2, 2, 3);
      ctx.fillRect(ox + 11, 1, 2, 4);
      ctx.fillStyle = '#0b0e12';
      ctx.fillRect(ox, 6, 16, 2);
    }

    // Frame 9: 源石赤红尖刺 / 通电陷阱
    {
      const ox = 9 * 16;
      ctx.fillStyle = '#131820';
      ctx.fillRect(ox, 12, 16, 4);
      ctx.fillStyle = '#ffd802';
      ctx.fillRect(ox + 1, 13, 4, 2);
      ctx.fillRect(ox + 11, 13, 4, 2);
      // 两根锋利赤红源石尖刺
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
  });

  // 体积工业灯光锥（用于 L4/L5 现代 WebGL ADD 叠光，赋予《死亡细胞》半像素氛围）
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

  // 柔和点光源贴图（用于灯源、极境信标、棘刺至高紫光、M3 二段跳光环）
  createCanvasTexture(scene, TEX.glowOrb, 64, 64, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.35)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });

  // 漂浮尘埃颗粒（2×2 硬像素）
  createCanvasTexture(scene, TEX.dust, 3, 3, (ctx) => {
    ctx.fillStyle = '#d6f0ff';
    ctx.fillRect(0, 0, 2, 2);
  });

  // 落地扬尘 / 二段跳气浪像素星点（4×4）
  createCanvasTexture(scene, TEX.spark, 4, 4, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(1, 0, 2, 4);
    ctx.fillRect(0, 1, 4, 2);
  });
}
