import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { Check, ChevronRight, LogOut, X } from 'lucide-react';
import type { Household } from '../types';
import { fetchHouseholdMembers, saveDisplayName, type HouseholdMember } from '../lib/profiles';
import {
  fetchMyHouseholds, friendlyError, isLastMember, joinHousehold, leaveHousehold,
  type Membership,
} from '../lib/auth';

export interface HouseholdControls {
  client: SupabaseClient;
  userId: string;
  household: Household;
  onSelect: (household: Household) => void;
  onRefresh: () => void;
}

interface Props extends HouseholdControls {
  notify: (message: string) => void;
  onClose: () => void;
}

export default function HouseholdManager({
  client, userId, household, onSelect, onRefresh, notify, onClose,
}: Props) {
  const [list, setList] = useState<Membership[]>([]);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'join' | 'leave' | 'save' | null>(null);
  const [error, setError] = useState('');
  const [members, setMembers] = useState<HouseholdMember[]>([]);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState('');
  const [saved, setSaved] = useState(false);

  // 每次打开都重新读取角色，其他成员可能刚刚退出或转让了家主。
  useEffect(() => {
    let cancelled = false;
    void fetchMyHouseholds(client, userId).then((memberships) => {
      if (cancelled) return;
      if (!memberships.some((h) => h.id === household.id)) {
        notify('你已不在这个家庭里了');
        onRefresh();
        return;
      }
      setList(memberships);
    }).catch(() => {
      if (!cancelled) setError('家庭列表加载失败，请检查网络后重新打开');
    });
    return () => { cancelled = true; };
  }, [client, userId, household.id, notify, onRefresh]);

  // 名字加载失败不影响家庭切换和退出。
  useEffect(() => {
    let cancelled = false;
    void fetchHouseholdMembers(client, household.id).then((rows) => {
      if (cancelled) return;
      const self = rows.find((m) => m.userId === userId);
      if (!self) {
        onRefresh();
        return;
      }
      setMembers(rows);
      setName(self.displayName ?? '');
    }).catch((err) => {
      if (!cancelled) setNameError(friendlyError(err, '成员列表加载失败，请重新打开家庭管理'));
    });
    return () => { cancelled = true; };
  }, [client, household.id, userId, onRefresh]);

  const saveName = async () => {
    setBusy('save');
    setNameError('');
    setSaved(false);
    try {
      const displayName = await saveDisplayName(client, userId, name);
      setName(displayName);
      setMembers((prev) => prev.map((m) => m.userId === userId ? { ...m, displayName } : m));
      setSaved(true);
    } catch (err) {
      setNameError(friendlyError(err, '名字保存失败，请稍后重试'));
    } finally {
      setBusy(null);
    }
  };

  const join = async () => {
    if (list.some((h) => h.inviteCode === code.trim().toUpperCase())) {
      setError('你已经在这个家庭里了');
      return;
    }
    setBusy('join');
    setError('');
    try {
      const joined = await joinHousehold(client, code);
      notify(`已加入并切换到「${joined.name}」`);
      onSelect(joined);
    } catch (err) {
      setError(friendlyError(err, '暂时无法加入家庭，请稍后重试'));
    } finally {
      setBusy(null);
    }
  };

  const leave = async () => {
    setBusy('leave');
    setError('');
    try {
      const last = await isLastMember(client, household.id);
      const owner = list.find((h) => h.id === household.id)?.role === 'owner';
      const warning = last
        ? '你是最后一名成员，退出将删除该家庭的全部数据，不可恢复。'
        : '退出后将看不到该家庭的库存。' + (owner ? '家主将转让给最早加入的其他成员。' : '');
      if (!window.confirm(`确定退出「${household.name}」吗？\n\n${warning}`)) return;
      await leaveHousehold(client, household.id, last);
      notify(`已退出「${household.name}」`);
      onRefresh();
    } catch (err) {
      setError(friendlyError(err, '暂时无法退出家庭，请检查网络后重试'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="sheet-backdrop" onClick={busy ? undefined : onClose}>
      <div className="sheet household-manager" role="dialog" aria-modal="true"
        aria-labelledby="manage-title" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <h2 id="manage-title">家庭管理</h2>
          <button className="icon-btn" disabled={!!busy} onClick={onClose} aria-label="关闭">
            <X size={20} />
          </button>
        </div>
        {!list.length && !error && <p>正在加载家庭…</p>}
        {list.map((h) => {
          const current = h.id === household.id;
          return (
            <button
              key={h.id}
              className="household-option"
              aria-current={current}
              disabled={current || !!busy}
              onClick={() => {
                notify(`已切换到「${h.name}」`);
                onSelect(h);
              }}
            >
              <span>
                <strong>{h.name}</strong>
                <small>{h.role === 'owner' ? '家主' : '成员'}</small>
              </span>
              {current ? <><Check size={16} /> 当前家庭</> : <>切换 <ChevronRight size={16} /></>}
            </button>
          );
        })}
        {list.length > 0 && (
          <section className="household-members">
            <h3>当前家庭成员</h3>
            {!members.length && !nameError && <p>正在加载成员…</p>}
            {members.length > 0 && (
              <>
                <ul>
                  {members.map((m) => (
                    <li key={m.userId}>
                      <span>{m.displayName ?? '家庭成员'}</span>
                      {m.userId === userId && <span className="chip chip-ok">我</span>}
                      <small>{m.role === 'owner' ? '家主' : '成员'}</small>
                    </li>
                  ))}
                </ul>
                <form onSubmit={(e) => { e.preventDefault(); if (!busy) void saveName(); }}>
                  <label htmlFor="display-name">我的名字</label>
                  <div className="manual-add">
                    <input
                      id="display-name"
                      placeholder="输入 1–12 个字符"
                      autoComplete="nickname"
                      value={name}
                      disabled={!!busy}
                      onChange={(e) => {
                        setName(e.target.value);
                        setNameError('');
                        setSaved(false);
                      }}
                    />
                    <button className="primary-btn small" disabled={!!busy}>
                      {busy === 'save' ? '保存中…' : '保存'}
                    </button>
                  </div>
                  <p className="field-hint" role="status">
                    {saved ? '已保存，所有家庭都已更新' : '你加入的所有家庭都会显示这个名字'}
                  </p>
                </form>
              </>
            )}
            {nameError && <p role="alert" className="household-error">{nameError}</p>}
          </section>
        )}
        {list.length > 0 && (
          <form onSubmit={(e) => { e.preventDefault(); if (!busy) void join(); }}>
            <label htmlFor="join-code">加入其他家庭</label>
            <div className="manual-add">
              <input
                id="join-code"
                placeholder="输入 6 位邀请码"
                autoCapitalize="characters"
                autoComplete="off"
                value={code}
                disabled={!!busy}
                onChange={(e) => { setCode(e.target.value.toUpperCase()); setError(''); }}
              />
              <button className="primary-btn small" disabled={!!busy || !code.trim()}>
                {busy === 'join' ? '加入中…' : '加入'}
              </button>
            </div>
          </form>
        )}
        {error && <p className="household-error" role="alert">{error}</p>}
        {list.length > 0 && (
          <button className="danger-btn" disabled={!!busy} onClick={() => void leave()}>
            <LogOut size={16} /> {busy === 'leave' ? '处理中…' : '退出当前家庭'}
          </button>
        )}
      </div>
    </div>
  );
}
