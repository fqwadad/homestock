import { AlertTriangle, CalendarClock, CheckCircle2, Minus, PackageOpen, Plus } from 'lucide-react';
import type { Item } from '../types';
import {
  addOne,
  expiryLabel,
  itemStatus,
  removeOne,
  total,
  useUpOne,
} from '../lib/itemLogic';

interface Props {
  item: Item;
  onChange: (item: Item) => void;
  onEdit: (item: Item) => void;
}

const statusMeta = {
  out: { label: '已用完', className: 'chip chip-danger' },
  low: { label: '快没了', className: 'chip chip-warn' },
  expiring: { label: '快过期', className: 'chip chip-warn' },
  expired: { label: '已过期', className: 'chip chip-danger' },
  ok: { label: '充足', className: 'chip chip-ok' },
} as const;

export default function ItemCard({ item, onChange, onEdit }: Props) {
  const status = itemStatus(item);
  const expiry = expiryLabel(item);
  const showExpiry = expiry && status !== 'ok' ? expiry : expiry && item.expiryDate ? expiry : null;

  return (
    <article className={`item-card status-${status}`}>
      <button type="button" className="item-main" onClick={() => onEdit(item)}>
        <div className="item-title-row">
          <h3>{item.name}</h3>
          <span className={statusMeta[status].className}>
            {status === 'ok' ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
            {statusMeta[status].label}
          </span>
        </div>
        <p className="item-meta">
          {item.location} · {item.category}
          {item.note ? ` · ${item.note}` : ''}
        </p>
        <p className="item-stock">
          共 <strong>{total(item)}</strong> {item.unit}
          <span className="stock-detail">
            在用 {item.inUse} · 备用 {item.spare}
          </span>
        </p>
        {showExpiry && (
          <p className={`item-expiry ${status === 'expired' || status === 'expiring' ? 'expiry-alert' : ''}`}>
            <CalendarClock size={13} /> {showExpiry}
          </p>
        )}
      </button>

      <div className="item-actions">
        <button
          type="button"
          className="step-btn"
          aria-label={`${item.name} 减一`}
          disabled={total(item) === 0}
          onClick={() => onChange(removeOne(item))}
        >
          <Minus size={18} />
        </button>
        <button
          type="button"
          className="step-btn"
          aria-label={`${item.name} 加一`}
          onClick={() => onChange(addOne(item))}
        >
          <Plus size={18} />
        </button>
        {item.inUse > 0 && (
          <button
            type="button"
            className="useup-btn"
            onClick={() => onChange(useUpOne(item))}
          >
            <PackageOpen size={15} />
            用完一{item.unit}
          </button>
        )}
      </div>
    </article>
  );
}
