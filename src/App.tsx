import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { Household, Item, ItemDraft, ManualShoppingEntry } from './types';
import { isCloudConfigured, supabase } from './lib/supabase';
import { fetchMyHousehold, friendlyError } from './lib/auth';
import { isAnomaly, needsRestock, restock } from './lib/itemLogic';
import type { Repository } from './data/repository';
import { DemoRepository } from './data/demoRepository';
import { CloudRepository } from './data/cloudRepository';
import BottomNav, { type Tab } from './components/BottomNav';
import ItemForm from './components/ItemForm';
import AuthScreen from './components/AuthScreen';
import HouseholdSetup from './components/HouseholdSetup';
import HomeView from './views/HomeView';
import ItemsView from './views/ItemsView';
import ShoppingView from './views/ShoppingView';
import ProfileView from './views/ProfileView';

type Phase =
  | { kind: 'loading' }
  | { kind: 'demo' }
  | { kind: 'auth' }
  | { kind: 'household-setup'; session: Session }
  | { kind: 'cloud'; session: Session; household: Household };

export default function App() {
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [tab, setTab] = useState<Tab>('home');
  const [items, setItems] = useState<Item[]>([]);
  const [manual, setManual] = useState<ManualShoppingEntry[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const demoRepo = useRef<DemoRepository | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const repo: Repository | null = useMemo(() => {
    if (phase.kind === 'demo') {
      demoRepo.current ??= new DemoRepository();
      return demoRepo.current;
    }
    if (phase.kind === 'cloud' && supabase) {
      return new CloudRepository(supabase, phase.household.id);
    }
    return null;
  }, [phase]);

  const reload = useCallback(async () => {
    if (!repo) return;
    try {
      const [nextItems, nextManual] = await Promise.all([
        repo.listItems(),
        repo.listManualShopping(),
      ]);
      setItems(nextItems);
      setManual(nextManual);
    } catch (error) {
      notify(friendlyError(error));
    }
  }, [repo, notify]);

  // 启动：判断演示 / 云端模式，云端则恢复登录态与家庭
  useEffect(() => {
    if (!isCloudConfigured || !supabase) {
      setPhase({ kind: 'demo' });
      return;
    }
    const client = supabase;
    let cancelled = false;

    const applySession = async (session: Session | null) => {
      if (cancelled) return;
      if (!session) {
        setPhase({ kind: 'auth' });
        return;
      }
      try {
        const household = await fetchMyHousehold(client, session.user.id);
        if (cancelled) return;
        setPhase(
          household
            ? { kind: 'cloud', session, household }
            : { kind: 'household-setup', session },
        );
      } catch (error) {
        notify(friendlyError(error));
        setPhase({ kind: 'auth' });
      }
    };

    void client.auth.getSession().then(({ data }) => applySession(data.session));
    const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
      void applySession(session);
    });
    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, [notify]);

  // 进入可用状态后加载数据，并订阅对方的改动（Realtime）
  useEffect(() => {
    if (!repo) return;
    void reload();
    let timer: number | undefined;
    const unsubscribe = repo.subscribe(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void reload(), 300);
    });
    return () => {
      window.clearTimeout(timer);
      unsubscribe();
    };
  }, [repo, reload]);

  const run = useCallback(
    async (action: () => Promise<void>) => {
      try {
        await action();
      } catch (error) {
        notify(friendlyError(error));
        void reload();
      }
    },
    [notify, reload],
  );

  const handleItemChange = (item: Item) => {
    setItems((prev) => prev.map((i) => (i.id === item.id ? item : i)));
    if (repo) void run(() => repo.updateItem(item));
  };

  const handleSave = (draft: ItemDraft) => {
    if (!repo) return;
    setFormOpen(false);
    if (editing) {
      handleItemChange({ ...editing, ...draft });
      notify('已保存');
    } else {
      void run(async () => {
        const created = await repo.createItem(draft);
        setItems((prev) => [created, ...prev]);
        notify(`「${created.name}」加好了`);
      });
    }
    setEditing(null);
  };

  const handleDelete = (id: string) => {
    if (!repo) return;
    setFormOpen(false);
    setEditing(null);
    setItems((prev) => prev.filter((i) => i.id !== id));
    void run(() => repo.deleteItem(id));
    notify('已删除');
  };

  const handleBoughtAuto = (item: Item, quantity: number) => {
    handleItemChange(restock(item, quantity));
    notify(`「${item.name}」入库 ${quantity} ${item.unit}`);
  };

  const handleAddManual = (name: string, quantity: number) => {
    if (!repo) return;
    // 名字和已有物品一致时自动关联，买到后直接入库
    const matched = items.find((i) => i.name === name);
    void run(async () => {
      const entry = await repo.addManualShopping({
        itemId: matched?.id ?? null,
        name,
        quantity,
        unit: matched?.unit ?? '件',
      });
      setManual((prev) => [entry, ...prev]);
    });
  };

  const handleBoughtManual = (entry: ManualShoppingEntry) => {
    if (!repo) return;
    setManual((prev) => prev.filter((m) => m.id !== entry.id));
    void run(() => repo.removeManualShopping(entry.id));
    const item = entry.itemId ? items.find((i) => i.id === entry.itemId) : undefined;
    if (item) {
      handleItemChange(restock(item, entry.quantity));
      notify(`「${item.name}」入库 ${entry.quantity} ${item.unit}`);
    } else {
      notify(`「${entry.name}」买到了`);
    }
  };

  const handleRemoveManual = (entry: ManualShoppingEntry) => {
    if (!repo) return;
    setManual((prev) => prev.filter((m) => m.id !== entry.id));
    void run(() => repo.removeManualShopping(entry.id));
  };

  const signOut = () => {
    if (supabase) void supabase.auth.signOut();
  };

  const resetDemo = () => {
    demoRepo.current?.reset();
    void reload();
    notify('示例数据已恢复');
  };

  const anomalyCount = items.filter(isAnomaly).length;
  const shoppingCount = items.filter(needsRestock).length + manual.length;

  if (phase.kind === 'loading') {
    return (
      <div className="app-shell">
        <div className="loading">加载中…</div>
        {toast && <div className="toast">{toast}</div>}
      </div>
    );
  }

  if (phase.kind === 'auth' && supabase) {
    return (
      <div className="app-shell">
        <AuthScreen client={supabase} notify={notify} />
        {toast && <div className="toast">{toast}</div>}
      </div>
    );
  }

  if (phase.kind === 'household-setup' && supabase) {
    return (
      <div className="app-shell">
        <HouseholdSetup
          client={supabase}
          notify={notify}
          onSignOut={signOut}
          onReady={(household) =>
            setPhase({ kind: 'cloud', session: phase.session, household })
          }
        />
        {toast && <div className="toast">{toast}</div>}
      </div>
    );
  }

  const titles: Record<Tab, string> = {
    home: '家里还有吗',
    items: '全部物品',
    shopping: '补货清单',
    profile: '我的',
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1>{titles[tab]}</h1>
        {phase.kind === 'demo' && <span className="demo-badge">演示模式</span>}
        {phase.kind === 'cloud' && (
          <span className="household-badge">{phase.household.name}</span>
        )}
      </header>

      <main className="app-main">
        {tab === 'home' && (
          <HomeView
            items={items}
            onChange={handleItemChange}
            onEdit={(item) => {
              setEditing(item);
              setFormOpen(true);
            }}
          />
        )}
        {tab === 'items' && (
          <ItemsView
            items={items}
            onChange={handleItemChange}
            onEdit={(item) => {
              setEditing(item);
              setFormOpen(true);
            }}
            onAdd={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          />
        )}
        {tab === 'shopping' && (
          <ShoppingView
            items={items}
            manual={manual}
            onBoughtAuto={handleBoughtAuto}
            onAddManual={handleAddManual}
            onBoughtManual={handleBoughtManual}
            onRemoveManual={handleRemoveManual}
          />
        )}
        {tab === 'profile' && (
          <ProfileView
            mode={phase.kind === 'demo' ? 'demo' : 'cloud'}
            email={phase.kind === 'cloud' ? (phase.session.user.email ?? null) : null}
            household={phase.kind === 'cloud' ? phase.household : null}
            onSignOut={signOut}
            onResetDemo={resetDemo}
            notify={notify}
          />
        )}
      </main>

      <BottomNav
        tab={tab}
        onChange={setTab}
        anomalyCount={anomalyCount}
        shoppingCount={shoppingCount}
      />

      {formOpen && (
        <ItemForm
          editing={editing}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
