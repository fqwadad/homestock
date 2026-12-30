import type { SupabaseClient } from '@supabase/supabase-js';
import type { Item, ItemDraft, ManualShoppingEntry } from '../types';
import { newId, type Repository } from './repository';

interface ItemRow {
  id: string;
  household_id: string;
  name: string;
  category: string;
  location: string;
  unit: string;
  in_use: number;
  spare: number;
  threshold: number;
  expiry_date: string | null;
  note: string;
  updated_at: string;
}

interface ShoppingRow {
  id: string;
  household_id: string;
  item_id: string | null;
  name: string;
  quantity: number;
  unit: string;
  created_at: string;
}

const toItem = (row: ItemRow): Item => ({
  id: row.id,
  name: row.name,
  category: row.category,
  location: row.location,
  unit: row.unit,
  inUse: row.in_use,
  spare: row.spare,
  threshold: row.threshold,
  expiryDate: row.expiry_date,
  note: row.note ?? '',
  updatedAt: row.updated_at,
});

const toRow = (draft: ItemDraft, householdId: string) => ({
  household_id: householdId,
  name: draft.name,
  category: draft.category,
  location: draft.location,
  unit: draft.unit,
  in_use: draft.inUse,
  spare: draft.spare,
  threshold: draft.threshold,
  expiry_date: draft.expiryDate,
  note: draft.note,
});

const toShopping = (row: ShoppingRow): ManualShoppingEntry => ({
  id: row.id,
  itemId: row.item_id,
  name: row.name,
  quantity: row.quantity,
  unit: row.unit,
  createdAt: row.created_at,
});

export class CloudRepository implements Repository {
  constructor(
    private client: SupabaseClient,
    private householdId: string,
  ) {}

  async listItems(): Promise<Item[]> {
    const { data, error } = await this.client
      .from('items')
      .select('*')
      .eq('household_id', this.householdId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data as ItemRow[]).map(toItem);
  }

  async createItem(draft: ItemDraft): Promise<Item> {
    const { data, error } = await this.client
      .from('items')
      .insert(toRow(draft, this.householdId))
      .select()
      .single();
    if (error) throw error;
    return toItem(data as ItemRow);
  }

  async updateItem(item: Item): Promise<void> {
    const { error } = await this.client
      .from('items')
      .update(toRow(item, this.householdId))
      .eq('household_id', this.householdId)
      .eq('id', item.id);
    if (error) throw error;
  }

  async deleteItem(id: string): Promise<void> {
    const { error } = await this.client
      .from('items')
      .delete()
      .eq('household_id', this.householdId)
      .eq('id', id);
    if (error) throw error;
  }

  async listManualShopping(): Promise<ManualShoppingEntry[]> {
    const { data, error } = await this.client
      .from('shopping_items')
      .select('*')
      .eq('household_id', this.householdId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data as ShoppingRow[]).map(toShopping);
  }

  async addManualShopping(
    entry: Omit<ManualShoppingEntry, 'id' | 'createdAt'>,
  ): Promise<ManualShoppingEntry> {
    const { data, error } = await this.client
      .from('shopping_items')
      .insert({
        household_id: this.householdId,
        item_id: entry.itemId,
        name: entry.name,
        quantity: entry.quantity,
        unit: entry.unit,
      })
      .select()
      .single();
    if (error) throw error;
    return toShopping(data as ShoppingRow);
  }

  async removeManualShopping(id: string): Promise<void> {
    const { error } = await this.client
      .from('shopping_items')
      .delete()
      .eq('household_id', this.householdId)
      .eq('id', id);
    if (error) throw error;
  }

  subscribe(onChange: () => void): () => void {
    const channel = this.client
      // 快速切回同一家庭时，旧频道可能仍在异步退订。
      .channel(`household-${this.householdId}-${newId()}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'items',
          filter: `household_id=eq.${this.householdId}`,
        },
        onChange,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'shopping_items',
          filter: `household_id=eq.${this.householdId}`,
        },
        onChange,
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') onChange();
      });
    return () => {
      void this.client.removeChannel(channel);
    };
  }
}
