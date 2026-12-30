import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import type { Household, Item, ItemDraft, ManualShoppingEntry } from './types';
import { supabase } from './lib/supabase';
import { fetchMyHouseholds, friendlyError } from './lib/auth';
import { isAnomaly, needsRestock, restock } from './lib/itemLogic';
import type { Repository } from './data/repository';
import { DemoRepository } from './data/demoRepository';
import { CloudRepository } from './data/cloudRepository';
import BottomNav, { type Tab } from './components/BottomNav';
import ItemForm from './components/ItemForm';
import AuthScreen from './components/AuthScreen';
import HouseholdSetup from './components/HouseholdSetup';
import type { HouseholdControls } from './components/HouseholdManager';
import HomeView from './views/HomeView';
import ItemsView from './views/ItemsView';
import ShoppingView from './views/ShoppingView';
import ProfileView from './views/ProfileView';

type Notify = (message: string) => void;

export default function App() {
  const [session, setSession] = useState<Session | null>();
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    // INITIAL_SESSION 恢复登录态，刷新令牌时保留同一账号的页面。
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      if (!next) setToast(null);
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <div className="app-shell">
      {!supabase ? (
        <Inventory notify={notify} />
      ) : session === undefined ? (
        <div className="loading">加载中…</div>
      ) : !session ? (
        <AuthScreen client={supabase} notify={notify} />
      ) : (
        <Account key={session.user.id} client={supabase} session={session} notify={notify} />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function Account({ client, session, notify }: {
  client: SupabaseClient;
  session: Session;
  notify: Notify;
}) {
  const userId = session.user.id;
  const storageKey = `homestock:household:${userId}`;
  const [household, setHousehold] = useState<Household | null>();
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const signOut = () => void client.auth.signOut();
  const refresh = useCallback(() => {
    // 退出成功即卸载旧库存，即使重新读取列表时断网也不再显示。
    setHousehold(undefined);
    setFailed(false);
    setRevision((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchMyHouseholds(client, userId).then((list) => {
      if (cancelled) return;
      let saved: string | null = null;
      try {
        saved = localStorage.getItem(storageKey);
      } catch {
        // 本地存储不可用时仍可进入第一个家庭。
      }
      setHousehold(list.find((h) => h.id === saved) ?? list[0] ?? null);
      if (saved && !list.length) notify('你还没有家庭，请创建或加入一个家庭');
    }).catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => { cancelled = true; };
  }, [client, userId, storageKey, revision, notify]);

  useEffect(() => {
    if (household === undefined) return;
    try {
      if (household) localStorage.setItem(storageKey, household.id);
      else localStorage.removeItem(storageKey);
    } catch {
      notify('本机无法保存家庭选择');
    }
  }, [household, storageKey, notify]);

  if (failed) {
    return (
      <div className="auth-screen">
        <p>暂时无法加载家庭，请检查网络后重试。</p>
        <button className="primary-btn" onClick={refresh}>重新加载</button>
        <button className="link-btn" onClick={signOut}>退出登录</button>
      </div>
    );
  }
  if (household === undefined) return <div className="loading">正在加载家庭…</div>;
  if (!household) {
    return <HouseholdSetup client={client} notify={notify} onSignOut={signOut} onReady={setHousehold} />;
  }
  return (
    <Inventory
      key={household.id}
      cloud={{ client, userId, household, onSelect: setHousehold, onRefresh: refresh }}
      email={session.user.email}
      notify={notify}
    />
  );
}

// 由账号和家庭两层 key 隔离库存、表单、异步回调与订阅。
function Inventory({ cloud, email, notify: showToast }: {
  cloud?: HouseholdControls;
  email?: string;
  notify: Notify;
}) {
  const [tab, setTab] = useState<Tab>('home');
  const [items, setItems] = useState<Item[]>([]);
  const [manual, setManual] = useState<ManualShoppingEntry[]>([]);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [repo] = useState<Repository>(() =>
    cloud ? new CloudRepository(cloud.client, cloud.household.id) : new DemoRepository(),
  );
  const active = useRef(true);
  const latestLoad = useRef(0);
  const notify = useCallback((message: string) => {
    if (active.current) showToast(message);
  }, [showToast]);

  const reload = useCallback(async () => {
    if (!active.current) return;
    const request = ++latestLoad.current;
    try {
      const [nextItems, nextManual] = await Promise.all([
        repo.listItems(),
        repo.listManualShopping(),
      ]);
      if (!active.current || request !== latestLoad.current) return;
      setItems(nextItems);
      setManual(nextManual);
      setLoadState('ready');
    } catch (error) {
      if (!active.current || request !== latestLoad.current) return;
      setLoadState((state) => state === 'ready' ? state : 'failed');
      notify(friendlyError(error, '加载库存失败，请稍后重试'));
    }
  }, [repo, notify]);

  // 进入可用状态后加载数据，并订阅对方的改动（Realtime）
  useEffect(() => {
    active.current = true;
    void reload();
    let timer: number | undefined;
    const unsubscribe = repo.subscribe(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void reload(), 300);
    });
    return () => {
      active.current = false;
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
    void run(() => repo.updateItem(item));
  };

  const handleSave = (draft: ItemDraft) => {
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
    setManual((prev) => prev.filter((m) => m.id !== entry.id));
    void run(() => repo.removeManualShopping(entry.id));
  };

  const resetDemo = () => {
    if (repo instanceof DemoRepository) repo.reset();
    void reload();
    notify('示例数据已恢复');
  };

  const anomalyCount = items.filter(isAnomaly).length;
  const shoppingCount = items.filter(needsRestock).length + manual.length;

  const titles: Record<Tab, string> = {
    home: '家里还有吗',
    items: '全部物品',
    shopping: '补货清单',
    profile: '我的',
  };

  return (
    <>
      <header className="app-header">
        <h1>{titles[tab]}</h1>
        {!cloud && <span className="demo-badge">演示模式</span>}
        {cloud && (
          <span className="household-badge">{cloud.household.name}</span>
        )}
      </header>

      <main className="app-main">
        {tab !== 'profile' && loadState === 'loading' && <div className="empty-state">正在加载库存…</div>}
        {tab !== 'profile' && loadState === 'failed' && (
          <div className="empty-state">
            暂时无法加载这个家庭的库存
            <button className="link-btn" onClick={() => {
              setLoadState('loading');
              void reload();
            }}>重新加载</button>
          </div>
        )}
        {tab === 'home' && loadState === 'ready' && (
          <HomeView
            items={items}
            onChange={handleItemChange}
            onEdit={(item) => {
              setEditing(item);
              setFormOpen(true);
            }}
          />
        )}
        {tab === 'items' && loadState === 'ready' && (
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
        {tab === 'shopping' && loadState === 'ready' && (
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
            cloud={cloud}
            email={email}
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
    </>
  );
}
