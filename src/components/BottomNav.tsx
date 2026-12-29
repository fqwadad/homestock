import { Home, Package, ShoppingCart, User } from 'lucide-react';

export type Tab = 'home' | 'items' | 'shopping' | 'profile';

interface Props {
  tab: Tab;
  onChange: (tab: Tab) => void;
  anomalyCount: number;
  shoppingCount: number;
}

export default function BottomNav({ tab, onChange, anomalyCount, shoppingCount }: Props) {
  const tabs: { key: Tab; label: string; icon: React.ReactNode; badge: number }[] = [
    { key: 'home', label: '首页', icon: <Home size={22} />, badge: anomalyCount },
    { key: 'items', label: '物品', icon: <Package size={22} />, badge: 0 },
    { key: 'shopping', label: '补货', icon: <ShoppingCart size={22} />, badge: shoppingCount },
    { key: 'profile', label: '我的', icon: <User size={22} />, badge: 0 },
  ];

  return (
    <nav className="bottom-nav">
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          className={`nav-btn ${tab === t.key ? 'active' : ''}`}
          onClick={() => onChange(t.key)}
        >
          <span className="nav-icon">
            {t.icon}
            {t.badge > 0 && <span className="nav-badge">{t.badge}</span>}
          </span>
          {t.label}
        </button>
      ))}
    </nav>
  );
}
