import type { Item, ItemDraft, ManualShoppingEntry } from '../types';

/**
 * 数据层统一接口：演示模式（localStorage）与云端模式（Supabase）
 * 共用同一套 UI，App 只依赖这个接口。
 */
export interface Repository {
  listItems(): Promise<Item[]>;
  createItem(draft: ItemDraft): Promise<Item>;
  updateItem(item: Item): Promise<void>;
  deleteItem(id: string): Promise<void>;

  listManualShopping(): Promise<ManualShoppingEntry[]>;
  addManualShopping(entry: Omit<ManualShoppingEntry, 'id' | 'createdAt'>): Promise<ManualShoppingEntry>;
  removeManualShopping(id: string): Promise<void>;

  /** 数据被（对方）改动时回调；返回取消订阅函数。演示模式为空操作。 */
  subscribe(onChange: () => void): () => void;
}

export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
