export interface Item {
  id: string;
  name: string;
  category: string;
  location: string;
  unit: string;
  /** 正在用的数量，如卫生间里开封的那瓶洗发水 */
  inUse: number;
  /** 没开封的备用数量 */
  spare: number;
  /** 总量 <= 底线时自动进入补货清单 */
  threshold: number;
  /** 保质期，YYYY-MM-DD，可空 */
  expiryDate: string | null;
  note: string;
  updatedAt: string;
}

export type ItemDraft = Omit<Item, 'id' | 'updatedAt'>;

export interface ManualShoppingEntry {
  id: string;
  /** 关联的物品 id；纯手写条目为 null */
  itemId: string | null;
  name: string;
  quantity: number;
  unit: string;
  createdAt: string;
}

export interface Household {
  id: string;
  name: string;
  inviteCode: string;
}

export type ItemStatus = 'out' | 'low' | 'expiring' | 'expired' | 'ok';

export const LOCATIONS = ['厨房', '卫生间', '阳台', '客厅', '卧室', '其他'] as const;

export const CATEGORIES = [
  '食品',
  '日用品',
  '清洁用品',
  '个护',
  '药品',
  '其他',
] as const;
