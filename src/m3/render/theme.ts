/**
 * 明日方舟工业战术 × 半像素类银河恶魔城（Dead Cells 质感）配色表。
 * 覆盖三段场景：舰体舱廊（冷暗工业）、工程部机库（青金科技）、露天阳光甲板（晴空暖金）。
 */
export const THEME = Object.freeze({
  // 远空与深景工业冷调（Zone 0 / Zone 1）
  skyTop: 0x070b11,
  skyMid: 0x0e1621,
  skyLow: 0x1a2736,
  horizonGlow: 0x264359,

  // 露天阳光甲板色板（Zone 2）
  sunSkyTop: 0x2d7ab8,
  sunSkyLow: 0x8fd3f4,
  sunGold: 0xffe28a,
  sunBeam: 0xfff3c4,
  windStreak: 0xe0f7ff,

  // 视差背景分层（由远及近，低对比冷灰蓝）
  cloud: 0x1b2b3a,
  cloudLit: 0x2a4054,
  distant: 0x111a24,
  hullFar: 0x16212d,
  hullMid: 0x1d2b38,
  hullTrim: 0x2a3c4d,
  windowCyan: 0x38bdf8,
  windowWarm: 0xf5b82e,

  // 玩法层（L4）高对比罗德岛工业甲板与结构
  steelDark: 0x18222c,
  steel: 0x2b3947,
  steelMid: 0x38495a,
  steelLit: 0x556c80,
  edge: 0x8fb8cf,
  shadow: 0x090e14,
  platformBody: 0x334454,
  platformEdge: 0xffd802,

  // 明日方舟品牌与交互语义色
  cyan: 0x0098dc,
  cyanBright: 0x38bdf8,
  yellow: 0xffd802,
  amber: 0xf0d878,
  orange: 0xf5b82e,
  hazard: 0xd93848,
  hazardGlow: 0xff5a6a,
  green: 0x4ade80,
  closureRed: 0xf43f5e,
  shieldCyan: 0x22d3ee,
  thornsPurple: 0xa855f7,
  thornsGlow: 0xe9d5ff,

  // 前景剪影遮挡层（L5）
  foregroundBeam: 0x060a0f,
  foregroundRim: 0x1a3044,

  // 兼容背景色字段
  background: 0x090e14,
});
