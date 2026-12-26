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
  | 'sunlit_deck' | 'fake_doctor' | 'originite_pickup' | 'sanity_pickup'
  | 'greenhouse_enter' | 'training_enter';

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
    line('start-1', 'kaltsit', 'M3，三秒内回医务室。', 2400),
  ],
  elysium_near: [
    line('elysium-near-1', 'elysium', '喂！别看天线了，先救帅哥！', 2400),
  ],
  elysium_rescue: [
    line('elysium-rescue-1', 'elysium', '谢了！二段跳借你，别踩天线！', 2600),
  ],
  thorns_cameo: [
    line('thorns-cameo-1', 'thorns', '极境挂那像断网的塔。至高之术借你，血厚冲快点。', 2800),
  ],
  closure_near: [
    line('closure-near-1', 'closure', '哟，凯尔希家的小猫来进货啦？', 2300),
  ],
  closure_gift: [
    line('closure-gift-1', 'closure', '冲刺器送你！按 Shift/K/X 冲，博士结账~', 2800),
  ],
  decoy_trap: [
    line('decoy-trap-1', 'prts', '警告：该地板涉嫌偷工减料。', 2000),
  ],
  invisible_trap: [
    line('invisible-trap-1', 'closure', '噗，中了本店防猫空气砖！', 2200),
  ],
  falling_trap: [
    line('falling-trap-1', 'prts', '头顶违章吊梁脱落！', 2000),
  ],
  checkpoint: [
    line('checkpoint-1', 'prts', '定位已存，凯尔希只拎回这里。', 2200),
  ],
  greenhouse_enter: [
    line('greenhouse-enter-1', 'kaltsit', '不许啃温室里的源石草。', 2400),
  ],
  training_enter: [
    line('training-enter-1', 'thorns', '想学至高之术？先跳过这排板。', 2500),
  ],
  sunlit_deck: [
    line('sunlit-deck-1', 'prts', '已出舱，阳光良好，高空逆风预警。', 2400),
  ],
  fake_doctor: [
    line('fake-doctor-1', 'closure', '哈哈，那是博士等身立牌！', 2200),
    line('fake-doctor-2', 'doctor', '……真人在前面挂着！', 2200),
  ],
  originite_pickup: [
    line('originite-pickup-1', 'closure', '喂！那是我的私房源石！', 2200),
  ],
  sanity_pickup: [
    line('sanity-pickup-1', 'prts', '应急理智顶液，一口回神。', 2000),
  ],
  goal_doctor: [
    line('goal-doctor-1', 'doctor', '……先把我放下来。', 2200),
    line('goal-doctor-2', 'kaltsit', '回收完毕。回去体检。', 2400),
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
