import type { Item, ItemDraft, ManualShoppingEntry } from '../types';
import { seedItems, seedShopping } from './seed';
import { newId, type Repository } from './repository';

const ITEMS_KEY = 'homestock:demo-items';
const SHOPPING_KEY = 'homestock:demo-shopping';

function read<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    /* 损坏的数据直接重置为示例数据 */
  }
  const value = fallback();
  localStorage.setItem(key, JSON.stringify(value));
  return value;
}

function write(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export class DemoRepository implements Repository {
  private items: Item[] = read(ITEMS_KEY, seedItems);
  private shopping: ManualShoppingEntry[] = read(SHOPPING_KEY, seedShopping);

  async listItems(): Promise<Item[]> {
    return [...this.items];
  }

  async createItem(draft: ItemDraft): Promise<Item> {
    const item: Item = { ...draft, id: newId(), updatedAt: new Date().toISOString() };
    this.items = [item, ...this.items];
    write(ITEMS_KEY, this.items);
    return item;
  }

  async updateItem(item: Item): Promise<void> {
    const updated = { ...item, updatedAt: new Date().toISOString() };
    this.items = this.items.map((i) => (i.id === item.id ? updated : i));
    write(ITEMS_KEY, this.items);
  }

  async deleteItem(id: string): Promise<void> {
    this.items = this.items.filter((i) => i.id !== id);
    write(ITEMS_KEY, this.items);
  }

  async listManualShopping(): Promise<ManualShoppingEntry[]> {
    return [...this.shopping];
  }

  async addManualShopping(
    entry: Omit<ManualShoppingEntry, 'id' | 'createdAt'>,
  ): Promise<ManualShoppingEntry> {
    const created: ManualShoppingEntry = {
      ...entry,
      id: newId(),
      createdAt: new Date().toISOString(),
    };
    this.shopping = [created, ...this.shopping];
    write(SHOPPING_KEY, this.shopping);
    return created;
  }

  async removeManualShopping(id: string): Promise<void> {
    this.shopping = this.shopping.filter((s) => s.id !== id);
    write(SHOPPING_KEY, this.shopping);
  }

  subscribe(): () => void {
    return () => undefined;
  }

  /** 演示模式专用：恢复示例数据 */
  reset(): void {
    this.items = seedItems();
    this.shopping = seedShopping();
    write(ITEMS_KEY, this.items);
    write(SHOPPING_KEY, this.shopping);
  }
}
