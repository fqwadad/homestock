import { useState } from 'react';
import { Check, Minus, Plus, ShoppingBasket } from 'lucide-react';
import type { Item, ManualShoppingEntry } from '../types';
import { needsRestock, total } from '../lib/itemLogic';

interface Props {
  items: Item[];
  manual: ManualShoppingEntry[];
  /** 买到了自动补货项：库存加 quantity */
  onBoughtAuto: (item: Item, quantity: number) => void;
  onAddManual: (name: string, quantity: number) => void;
  /** 买到了手动项（若关联物品则同时入库） */
  onBoughtManual: (entry: ManualShoppingEntry) => void;
  onRemoveManual: (entry: ManualShoppingEntry) => void;
}

export default function ShoppingView({
  items,
  manual,
  onBoughtAuto,
  onAddManual,
  onBoughtManual,
  onRemoveManual,
}: Props) {
  const auto = items.filter(needsRestock);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [newName, setNewName] = useState('');

  const qtyOf = (id: string) => quantities[id] ?? 1;
  const setQty = (id: string, qty: number) =>
    setQuantities((q) => ({ ...q, [id]: Math.max(1, qty) }));

  const submitManual = () => {
    const name = newName.trim();
    if (!name) return;
    onAddManual(name, 1);
    setNewName('');
  };

  return (
    <section>
      <h2 className="section-title">自动补货（{auto.length}）</h2>
      {auto.length === 0 ? (
        <div className="empty-state">
          <ShoppingBasket size={36} />
          <p>库存都够，不用买什么</p>
        </div>
      ) : (
        <div className="item-list">
          {auto.map((item) => (
            <article key={item.id} className="shopping-card">
              <div className="shopping-info">
                <h3>{item.name}</h3>
                <p>
                  还剩 {total(item)} {item.unit} · {item.location}
                </p>
              </div>
              <div className="qty-stepper">
                <button type="button" aria-label="少买一件" onClick={() => setQty(item.id, qtyOf(item.id) - 1)}>
                  <Minus size={16} />
                </button>
                <span>
                  买 {qtyOf(item.id)} {item.unit}
                </span>
                <button type="button" aria-label="多买一件" onClick={() => setQty(item.id, qtyOf(item.id) + 1)}>
                  <Plus size={16} />
                </button>
              </div>
              <button
                type="button"
                className="bought-btn"
                onClick={() => onBoughtAuto(item, qtyOf(item.id))}
              >
                <Check size={16} /> 买到了
              </button>
            </article>
          ))}
        </div>
      )}

      <h2 className="section-title">手动添加（{manual.length}）</h2>
      <div className="manual-add">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submitManual()}
          placeholder="想买点什么？比如：生抽"
        />
        <button type="button" className="primary-btn small" onClick={submitManual} disabled={!newName.trim()}>
          添加
        </button>
      </div>
      {manual.length > 0 && (
        <div className="item-list">
          {manual.map((entry) => (
            <article key={entry.id} className="shopping-card">
              <div className="shopping-info">
                <h3>{entry.name}</h3>
                <p>
                  {entry.quantity} {entry.unit}
                  {entry.itemId ? ' · 买到后自动入库' : ''}
                </p>
              </div>
              <button type="button" className="ghost-btn" onClick={() => onRemoveManual(entry)}>
                不要了
              </button>
              <button type="button" className="bought-btn" onClick={() => onBoughtManual(entry)}>
                <Check size={16} /> 买到了
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
