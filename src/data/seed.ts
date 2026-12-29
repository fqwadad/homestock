import type { Item, ManualShoppingEntry } from '../types';

const daysFromNow = (days: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const now = new Date().toISOString();

/** 演示模式示例数据：特意包含快没了 / 已用完 / 快过期 / 正常四种状态 */
export const seedItems = (): Item[] => [
  { id: 'seed-1', name: '抽纸', category: '日用品', location: '客厅', unit: '包', inUse: 1, spare: 1, threshold: 2, expiryDate: null, note: '', updatedAt: now },
  { id: 'seed-2', name: '卷纸', category: '日用品', location: '卫生间', unit: '卷', inUse: 1, spare: 6, threshold: 3, expiryDate: null, note: '放在马桶旁边的柜子里', updatedAt: now },
  { id: 'seed-3', name: '鸡蛋', category: '食品', location: '厨房', unit: '个', inUse: 3, spare: 0, threshold: 4, expiryDate: daysFromNow(5), note: '', updatedAt: now },
  { id: 'seed-4', name: '牛奶', category: '食品', location: '厨房', unit: '盒', inUse: 0, spare: 0, threshold: 1, expiryDate: null, note: '', updatedAt: now },
  { id: 'seed-5', name: '洗发水', category: '个护', location: '卫生间', unit: '瓶', inUse: 1, spare: 1, threshold: 1, expiryDate: daysFromNow(120), note: '', updatedAt: now },
  { id: 'seed-6', name: '洗衣液', category: '清洁用品', location: '阳台', unit: '瓶', inUse: 1, spare: 0, threshold: 1, expiryDate: null, note: '', updatedAt: now },
  { id: 'seed-7', name: '牙膏', category: '个护', location: '卫生间', unit: '支', inUse: 1, spare: 2, threshold: 1, expiryDate: daysFromNow(200), note: '', updatedAt: now },
  { id: 'seed-8', name: '垃圾袋', category: '日用品', location: '厨房', unit: '卷', inUse: 1, spare: 3, threshold: 1, expiryDate: null, note: '', updatedAt: now },
  { id: 'seed-9', name: '感冒药', category: '药品', location: '卧室', unit: '盒', inUse: 1, spare: 0, threshold: 0, expiryDate: daysFromNow(-2), note: '床头柜抽屉', updatedAt: now },
  { id: 'seed-10', name: '大米', category: '食品', location: '厨房', unit: '袋', inUse: 1, spare: 1, threshold: 1, expiryDate: daysFromNow(60), note: '', updatedAt: now },
];

export const seedShopping = (): ManualShoppingEntry[] => [
  { id: 'seed-shop-1', itemId: null, name: '生抽', quantity: 1, unit: '瓶', createdAt: now },
];
