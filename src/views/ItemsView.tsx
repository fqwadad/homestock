import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import type { Item } from '../types';
import { LOCATIONS } from '../types';
import ItemCard from '../components/ItemCard';

interface Props {
  items: Item[];
  onChange: (item: Item) => void;
  onEdit: (item: Item) => void;
  onAdd: () => void;
}

export default function ItemsView({ items, onChange, onEdit, onAdd }: Props) {
  const [query, setQuery] = useState('');

  const groups = useMemo(() => {
    const q = query.trim();
    const filtered = q
      ? items.filter(
          (i) =>
            i.name.includes(q) ||
            i.location.includes(q) ||
            i.category.includes(q) ||
            i.note.includes(q),
        )
      : items;

    const byLocation = new Map<string, Item[]>();
    for (const item of filtered) {
      const list = byLocation.get(item.location) ?? [];
      list.push(item);
      byLocation.set(item.location, list);
    }
    const ordered = [...LOCATIONS].filter((loc) => byLocation.has(loc));
    const custom = [...byLocation.keys()].filter(
      (loc) => !(LOCATIONS as readonly string[]).includes(loc),
    );
    return [...ordered, ...custom].map((loc) => ({
      location: loc,
      items: byLocation.get(loc) as Item[],
    }));
  }, [items, query]);

  return (
    <section>
      <div className="search-bar">
        <Search size={18} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜物品、位置、备注…"
        />
      </div>

      {groups.length === 0 ? (
        <div className="empty-state">
          <p>{query ? `没找到和「${query}」相关的物品` : '还没有记录任何物品'}</p>
          {!query && <p className="empty-hint">点右下角 + 添加第一件吧</p>}
        </div>
      ) : (
        groups.map((group) => (
          <div key={group.location}>
            <h2 className="section-title">
              {group.location}
              <span className="section-count">{group.items.length}</span>
            </h2>
            <div className="item-list">
              {group.items.map((item) => (
                <ItemCard key={item.id} item={item} onChange={onChange} onEdit={onEdit} />
              ))}
            </div>
          </div>
        ))
      )}

      <button type="button" className="fab" onClick={onAdd} aria-label="添加物品">
        <Plus size={26} />
      </button>
    </section>
  );
}
