import type { Run } from './progress';

export type ShopItemId =
  | 'emergency_potion'
  | 'armor_plate'
  | 'shield_capacitor'
  | 'prts_radar'
  | 'wind_boots';

export type ShopItemIcon = 'sanity' | 'device' | 'orundum' | 'originite' | 'lmd';

export type ShopItemDef = Readonly<{
  id: ShopItemId;
  name: string;
  code: string;
  desc: string;
  price: number;
  repeatable: boolean;
  icon: ShopItemIcon;
}>;

export const SHOP_CATALOG: readonly ShopItemDef[] = [
  {
    id: 'emergency_potion', name: '应急理智顶液', code: 'SANITY-MAX',
    desc: '立即回满生命；满血时额外补充 1 层护盾', price: 120, repeatable: true, icon: 'sanity',
  },
  {
    id: 'armor_plate', name: '罗德岛防弹甲板', code: 'ARMOR-MK2',
    desc: '最大生命永久 +1，并立刻回复 1 点生命', price: 250, repeatable: false, icon: 'device',
  },
  {
    id: 'shield_capacitor', name: '护盾扩容电容', code: 'SHIELD-CAP',
    desc: '护盾上限提升至 3，并立刻充能 +2 层护盾', price: 300, repeatable: false, icon: 'device',
  },
  {
    id: 'prts_radar', name: 'PRTS 全舰探矿芯片', code: 'PRTS-SCAN',
    desc: '战术地图永久标出全舰普通区域、源石与干员', price: 220, repeatable: false, icon: 'orundum',
  },
  {
    id: 'wind_boots', name: '磁力防滑猫爪靴', code: 'MAG-PAWS',
    desc: '跑速 +15%，高空逆风与输送带阻力减半', price: 280, repeatable: false, icon: 'originite',
  },
];

export function getShopItem(id: ShopItemId): ShopItemDef {
  const item = SHOP_CATALOG.find((entry) => entry.id === id);
  if (!item) throw new Error(`未知商店商品：${id}`);
  return item;
}

export type ShopCheck = Readonly<{ ok: boolean; reason?: 'already_owned' | 'insufficient_lmd' | 'full_vitals' }>;

export function canBuyShopItem(run: Run, itemId: ShopItemId): ShopCheck {
  const item = getShopItem(itemId);
  if (!item.repeatable && run.purchasedShopItems.includes(itemId)) {
    return { ok: false, reason: 'already_owned' };
  }
  if (itemId === 'emergency_potion' && run.hp >= run.maxHp && run.shield >= run.maxShield) {
    return { ok: false, reason: 'full_vitals' };
  }
  if (run.lmd < item.price) return { ok: false, reason: 'insufficient_lmd' };
  return { ok: true };
}

export type ShopPurchaseResult = Readonly<{
  run: Run;
  bought: boolean;
  reason?: 'already_owned' | 'insufficient_lmd' | 'full_vitals';
}>;

export function buyShopItem(run: Run, itemId: ShopItemId): ShopPurchaseResult {
  const check = canBuyShopItem(run, itemId);
  if (!check.ok) return { run, bought: false, reason: check.reason };
  const item = getShopItem(itemId);
  const purchasedShopItems = item.repeatable
    ? run.purchasedShopItems
    : [...run.purchasedShopItems, itemId];
  const base: Run = { ...run, lmd: run.lmd - item.price, purchasedShopItems };
  switch (itemId) {
    case 'emergency_potion':
      return {
        run: run.hp < run.maxHp
          ? { ...base, hp: run.maxHp }
          : { ...base, shield: Math.min(run.maxShield, run.shield + 1) },
        bought: true,
      };
    case 'armor_plate':
      return {
        run: { ...base, maxHp: run.maxHp + 1, hp: Math.min(run.maxHp + 1, run.hp + 1) },
        bought: true,
      };
    case 'shield_capacitor': {
      const maxShield = Math.max(run.maxShield, 3);
      return {
        run: { ...base, maxShield, shield: Math.min(maxShield, run.shield + 2) },
        bought: true,
      };
    }
    case 'prts_radar':
      return { run: { ...base, hasRadar: true }, bought: true };
    case 'wind_boots':
      return { run: { ...base, hasWindBoots: true }, bought: true };
  }
}
