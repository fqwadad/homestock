import { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Household } from '../types';
import { createHousehold, friendlyError, joinHousehold } from '../lib/auth';

interface Props {
  client: SupabaseClient;
  onReady: (household: Household) => void;
  onSignOut: () => void;
  notify: (message: string) => void;
}

export default function HouseholdSetup({ client, onReady, onSignOut, notify }: Props) {
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [name, setName] = useState('我们家');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      const household =
        mode === 'create'
          ? await createHousehold(client, name.trim() || '我们家')
          : await joinHousehold(client, code);
      notify(mode === 'create' ? '家庭创建好了，去「我的」复制邀请码发给对方' : '加入成功！');
      onReady(household);
    } catch (error) {
      notify(friendlyError(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-screen">
      <div className="auth-logo">👨‍👩‍👧</div>
      <h1>{mode === 'create' ? '创建我们的家' : '加入家庭'}</h1>
      <p className="auth-subtitle">
        {mode === 'create'
          ? '创建后会生成邀请码，对方输入邀请码就能和你共享库存'
          : '输入对方给你的 6 位邀请码'}
      </p>

      {mode === 'create' ? (
        <label className="field">
          <span>家庭名字</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="我们家" />
        </label>
      ) : (
        <label className="field">
          <span>邀请码</span>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="比如 A3K9QX"
            maxLength={6}
            autoCapitalize="characters"
          />
        </label>
      )}

      <button
        type="button"
        className="primary-btn"
        disabled={busy || (mode === 'join' && code.trim().length < 6)}
        onClick={() => void submit()}
      >
        {busy ? '请稍等…' : mode === 'create' ? '创建家庭' : '加入'}
      </button>
      <button
        type="button"
        className="link-btn"
        onClick={() => setMode(mode === 'create' ? 'join' : 'create')}
      >
        {mode === 'create' ? '对方已经创建了？输入邀请码加入' : '还没有家庭？自己创建一个'}
      </button>
      <button type="button" className="link-btn subtle" onClick={onSignOut}>
        退出登录
      </button>
    </div>
  );
}
