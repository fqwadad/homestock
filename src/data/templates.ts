import type { ItemDraft } from '../types';

export interface ItemTemplate extends ItemDraft {
  label: string;
}

const base: ItemDraft = {
  name: '',
  category: '日用品',
  location: '其他',
  unit: '个',
  inUse: 1,
  spare: 0,
  threshold: 1,
  expiryDate: null,
  note: '',
};

export const TEMPLATES: ItemTemplate[] = [
  { ...base, label: '抽纸', name: '抽纸', location: '客厅', unit: '包', inUse: 1, spare: 3, threshold: 2 },
  { ...base, label: '卷纸', name: '卷纸', location: '卫生间', unit: '卷', inUse: 1, spare: 5, threshold: 3 },
  { ...base, label: '鸡蛋', name: '鸡蛋', category: '食品', location: '厨房', unit: '个', inUse: 10, spare: 0, threshold: 4 },
  { ...base, label: '牛奶', name: '牛奶', category: '食品', location: '厨房', unit: '盒', inUse: 1, spare: 2, threshold: 1 },
  { ...base, label: '洗发水', name: '洗发水', category: '个护', location: '卫生间', unit: '瓶', inUse: 1, spare: 1, threshold: 1 },
  { ...base, label: '洗衣液', name: '洗衣液', category: '清洁用品', location: '阳台', unit: '瓶', inUse: 1, spare: 0, threshold: 1 },
  { ...base, label: '牙膏', name: '牙膏', category: '个护', location: '卫生间', unit: '支', inUse: 1, spare: 1, threshold: 1 },
  { ...base, label: '垃圾袋', name: '垃圾袋', location: '厨房', unit: '卷', inUse: 1, spare: 2, threshold: 1 },
  { ...base, label: '大米', name: '大米', category: '食品', location: '厨房', unit: '袋', inUse: 1, spare: 0, threshold: 1 },
  { ...base, label: '洗洁精', name: '洗洁精', category: '清洁用品', location: '厨房', unit: '瓶', inUse: 1, spare: 1, threshold: 1 },
];

export const blankDraft = (): ItemDraft => ({ ...base, name: '' });
