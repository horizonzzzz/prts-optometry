export type StorySpeaker = 'elysium' | 'thorns' | 'kaltsit' | 'doctor' | 'prts' | 'closure';

export type StoryLine = Readonly<{
  id: string;
  speaker: StorySpeaker;
  speakerName: string;
  speakerCode: string;
  text: string;
  durationMs: number;
}>;

export type StoryTriggerKey =
  | 'start' | 'elysium_near' | 'elysium_rescue' | 'thorns_cameo' | 'decoy_trap' | 'goal_doctor'
  | 'invisible_trap' | 'checkpoint' | 'closure_near' | 'closure_gift' | 'falling_trap'
  | 'sunlit_deck' | 'fake_doctor' | 'originite_pickup' | 'sanity_pickup';

const SPEAKERS: Readonly<Record<StorySpeaker, Readonly<{ name: string; code: string }>>> = {
  elysium: { name: '极境', code: 'ELYSIUM' },
  thorns: { name: '棘刺', code: 'THORNS' },
  kaltsit: { name: '凯尔希', code: "KAL'TSIT" },
  doctor: { name: '博士', code: 'DOCTOR' },
  prts: { name: 'PRTS', code: 'PRTS' },
  closure: { name: '可露希尔', code: 'CLOSURE' },
};

const line = (id: string, speaker: StorySpeaker, text: string, durationMs: number): StoryLine => ({
  id,
  speaker,
  speakerName: SPEAKERS[speaker].name,
  speakerCode: SPEAKERS[speaker].code,
  text,
  durationMs,
});

export const STORY_TRIGGERS: Readonly<Record<StoryTriggerKey, readonly StoryLine[]>> = {
  start: [
    line('start-1', 'prts', '检测到代管生物 M3 脱离医务室，各甲板通道进入回收戒备。', 3600),
    line('start-2', 'kaltsit', '博士，解释一下，为什么它会在外廊甲板上狂奔？', 3200),
  ],
  elysium_near: [
    line('elysium-near-1', 'elysium', '喂——下面那个圆滚滚的！信号满格，能听见吗？', 3000),
    line('elysium-near-2', 'elysium', '我是极境，不是倒挂的装饰灯！快想办法把我弄下来！', 3200),
  ],
  elysium_rescue: [
    line('elysium-rescue-1', 'elysium', '抓稳了！【讯使信标】已上线，借你一点讯号——二段跳，拿去用！', 3600),
    line('elysium-rescue-2', 'elysium', '跳的时候看准落点，还有——别踩我天线！', 3000),
  ],
  thorns_cameo: [
    line('thorns-cameo-1', 'thorns', '极境挂在那里，像一座信号全断的塔。', 2800),
    line('thorns-cameo-2', 'thorns', '能跳上来，说明你还有点「至高之术」的天分。别碰海胆。', 3400),
  ],
  decoy_trap: [
    line('decoy-trap-1', 'elysium', '等等，那块钢板纹路不对——', 2400),
    line('decoy-trap-2', 'prts', '警告：检测到非承重结构，建议立刻离开。', 2800),
  ],
  goal_doctor: [
    line('goal-doctor-1', 'doctor', '……上面这位，能先把钩子解开吗？', 2800),
    line('goal-doctor-2', 'kaltsit', '博士，回收完成。M3 的体检，回去补上。', 3200),
  ],
  invisible_trap: [
    line('invisible-trap-1', 'closure', '噗——看见那块空气砖了吗？那是本店的【防猫测试砖】，专治不看路的小黑猫！', 3400),
    line('invisible-trap-2', 'prts', '提示：空中非承重异常结构已标记，建议提前起跳或绕行。', 3000),
  ],
  checkpoint: [
    line('checkpoint-1', 'prts', '信标同步完成，代管定位已存档，下次凯尔希拎猫只拎回这里。', 3200),
  ],
  closure_near: [
    line('closure-near-1', 'closure', '哟，凯尔希家的黑猫跑来进货了？工程部可不是猫窝哦。', 3000),
    line('closure-near-2', 'closure', '看你这小短腿，后面的甲板可不好跑，要不要来点装备？', 3000),
  ],
  closure_gift: [
    line('closure-gift-1', 'closure', '试用版【冲刺推进器】和【全新护盾装置】免费送你，记得让博士结账！按 Shift/K/冲刺键触发！', 4200),
    line('closure-gift-2', 'prts', '装备已登记：空中冲刺可用一次，护盾可抵消一次伤害。', 3200),
  ],
  falling_trap: [
    line('falling-trap-1', 'prts', '警告：头顶货梁固定扣松动，检测到冲撞后坠落风险，请快速通过或冲刺脱离。', 3600),
  ],
  sunlit_deck: [
    line('sunlit-deck-1', 'prts', '已穿过气闸舱——外面阳光真好！注意高空阵风！', 3200),
    line('sunlit-deck-2', 'kaltsit', '别光顾着晒太阳，M3。', 2600),
  ],
  fake_doctor: [
    line('fake-doctor-1', 'closure', '哈哈哈上当了吧！那是博士等身纸板立牌，真博士在前面主吊臂上挂着呢！', 3800),
    line('fake-doctor-2', 'doctor', '……我在这里！别再看那块纸板了！', 3000),
  ],
  originite_pickup: [
    line('originite-pickup-1', 'closure', '喂！那颗至纯源石是我藏的私房钱——算了看你可爱！', 3200),
    line('originite-pickup-2', 'prts', '至纯源石已计入回收清单。', 2400),
  ],
  sanity_pickup: [
    line('sanity-pickup-1', 'prts', '已饮用应急理智顶液，生命或护盾恢复完毕。', 2800),
  ],
};

export type StoryEntry = Readonly<{ line: StoryLine; startsAt: number; endsAt: number }>;

export type StoryFeed = Readonly<{
  triggered: readonly StoryTriggerKey[];
  entries: readonly StoryEntry[];
}>;

export function createStoryFeed(): StoryFeed {
  return { triggered: [], entries: [] };
}

/** 同一 triggerKey 本轮只触发一次；多段台词按队列顺延，避免互相覆盖。 */
export function triggerStory(feed: StoryFeed, triggerKey: StoryTriggerKey, nowMs: number): StoryFeed {
  if (feed.triggered.includes(triggerKey)) return feed;
  let cursor = feed.entries.reduce((latest, entry) => Math.max(latest, entry.endsAt), nowMs);
  const added = STORY_TRIGGERS[triggerKey].map((storyLine) => {
    const startsAt = cursor;
    cursor += storyLine.durationMs;
    return { line: storyLine, startsAt, endsAt: cursor };
  });
  return {
    triggered: [...feed.triggered, triggerKey],
    entries: [...feed.entries, ...added],
  };
}

export function getActiveStoryLine(feed: StoryFeed, nowMs: number): StoryLine | undefined {
  for (let index = feed.entries.length - 1; index >= 0; index -= 1) {
    const entry = feed.entries[index];
    if (nowMs >= entry.startsAt && nowMs < entry.endsAt) return entry.line;
  }
  return undefined;
}
