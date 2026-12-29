import type { Item, ItemStatus } from '../types';

export const total = (item: Item): number => item.inUse + item.spare;

/** 距保质期还有几天（负数 = 已过期）；无保质期返回 null */
export function daysUntilExpiry(item: Item, today = new Date()): number | null {
  if (!item.expiryDate) return null;
  const [y, m, d] = item.expiryDate.split('-').map(Number);
  const expiry = new Date(y, m - 1, d);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((expiry.getTime() - start.getTime()) / 86_400_000);
}

export function itemStatus(item: Item): ItemStatus {
  const days = daysUntilExpiry(item);
  if (days !== null && days < 0) return 'expired';
  if (total(item) === 0) return 'out';
  if (days !== null && days <= 7) return 'expiring';
  if (total(item) <= item.threshold) return 'low';
  return 'ok';
}

export const isAnomaly = (item: Item): boolean => itemStatus(item) !== 'ok';

export const needsRestock = (item: Item): boolean => total(item) <= item.threshold;

/** +1 入库：正在用的为 0 时先进在用，否则进备用 */
export function addOne(item: Item): Item {
  return item.inUse === 0
    ? { ...item, inUse: 1 }
    : { ...item, spare: item.spare + 1 };
}

/** -1 消耗：先扣备用，备用为 0 再扣在用；不低于 0 */
export function removeOne(item: Item): Item {
  if (item.spare > 0) return { ...item, spare: item.spare - 1 };
  if (item.inUse > 0) return { ...item, inUse: item.inUse - 1 };
  return item;
}

/**
 * 「用完一瓶」：在用减 1；若有备用，自动开一瓶新的补到在用。
 * 例：在用 1 / 备用 2 -> 在用 1 / 备用 1（总量 -1）
 */
export function useUpOne(item: Item): Item {
  if (item.inUse <= 0) return item;
  const inUse = item.inUse - 1;
  if (item.spare > 0) {
    return { ...item, inUse: inUse + 1, spare: item.spare - 1 };
  }
  return { ...item, inUse };
}

/** 买回来入库：数量进备用（在用为 0 时先补 1 到在用） */
export function restock(item: Item, quantity: number): Item {
  if (quantity <= 0) return item;
  if (item.inUse === 0) {
    return { ...item, inUse: 1, spare: item.spare + quantity - 1 };
  }
  return { ...item, spare: item.spare + quantity };
}

export function expiryLabel(item: Item): string | null {
  const days = daysUntilExpiry(item);
  if (days === null) return null;
  if (days < 0) return `已过期 ${-days} 天`;
  if (days === 0) return '今天到期';
  if (days <= 7) return `${days} 天后到期`;
  return `${item.expiryDate} 到期`;
}
