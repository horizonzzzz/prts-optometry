export type GymZoneDef = Readonly<{
  id: string;
  label: string;
  desc: string;
  x: number;
  y: number;
}>;

export const GYM_ZONES: readonly GymZoneDef[] = Object.freeze([
  { id: 'A1', label: 'A1 单跳标尺', desc: '五格柱体与 LMD 奖励，校准单跳高度。', x: 62, y: 358 },
  { id: 'A2', label: 'A2 二段跳墙', desc: '八格高墙，右侧有阶梯回落。', x: 350, y: 358 },
  { id: 'A3', label: 'A3 低空冲刺门', desc: '四格低净空与十一格无刺深渊。', x: 542, y: 358 },
  { id: 'A4', label: 'A4 长风冲刺坑', desc: '十四格无刺深渊，练习长距离冲刺。', x: 862, y: 358 },
  { id: 'B1', label: 'B1 弹簧高台', desc: '弹簧单弹直上八格高台（130.2px）与源石。', x: 1198, y: 358 },
  { id: 'B2', label: 'B2 碎桥冲刺', desc: '七格可破坏桥面，跨越缺口。', x: 1390, y: 358 },
  { id: 'B3', label: 'B3 传送带节奏', desc: '双向传送带与两格箱体组合。', x: 1598, y: 358 },
  { id: 'B4', label: 'B4 藤蔓上升气流', desc: '藤蔓、上升气流与水平移动平台。', x: 1870, y: 358 },
  { id: 'C1', label: 'C1 源石虫下劈', desc: '两只巡逻源石虫与高台，练习下劈弹跳。', x: 2142, y: 358 },
  { id: 'T1', label: 'T1 整活坑三连', desc: '隐形砖阴人坑 + 违章吊梁 + 纸板假博士。', x: 2478, y: 358 },
  { id: 'C2', label: 'C2 无人机+自爆虫', desc: '高能自爆源石虫 + 可露希尔失控无人机弹反/下劈。', x: 2846, y: 358 },
  { id: 'T2', label: 'T2 猫里奥四连坑', desc: '塌陷地板 + 翻脸安全牌 + 诱饵突刺 + 横飞/冲天刺。', x: 3310, y: 358 },
  { id: 'C3', label: 'C3 伪装整活怪', desc: '长腿源石箱 + 逃跑假理智液 + 火箭假检查点。', x: 3790, y: 358 },
]);
