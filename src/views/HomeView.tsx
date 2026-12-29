import { PartyPopper } from 'lucide-react';
import type { Item } from '../types';
import ItemCard from '../components/ItemCard';
import { isAnomaly, itemStatus, needsRestock } from '../lib/itemLogic';

interface Props {
  items: Item[];
  onChange: (item: Item) => void;
  onEdit: (item: Item) => void;
}

const statusOrder = { expired: 0, out: 1, expiring: 2, low: 3, ok: 4 } as const;

export default function HomeView({ items, onChange, onEdit }: Props) {
  const anomalies = items
    .filter(isAnomaly)
    .sort((a, b) => statusOrder[itemStatus(a)] - statusOrder[itemStatus(b)]);
  const restockCount = items.filter(needsRestock).length;

  return (
    <section>
      <div className="summary-card">
        <div>
          <p className="summary-label">家里共记录</p>
          <p className="summary-value">{items.length} 件物品</p>
        </div>
        <div>
          <p className="summary-label">需要补货</p>
          <p className="summary-value">{restockCount} 件</p>
        </div>
        <div>
          <p className="summary-label">状态正常</p>
          <p className="summary-value">{items.length - anomalies.length} 件</p>
        </div>
      </div>

      {anomalies.length === 0 ? (
        <div className="all-good">
          <PartyPopper size={40} />
          <h2>家里什么都不缺</h2>
          <p>没有快没了的，也没有快过期的。安心。</p>
        </div>
      ) : (
        <>
          <h2 className="section-title">需要留意（{anomalies.length}）</h2>
          <div className="item-list">
            {anomalies.map((item) => (
              <ItemCard key={item.id} item={item} onChange={onChange} onEdit={onEdit} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
