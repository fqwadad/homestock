import { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { friendlyError } from '../lib/auth';

interface Props {
  client: SupabaseClient;
  notify: (message: string) => void;
}

export default function AuthScreen({ client, notify }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [regCode, setRegCode] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) {
      notify('邮箱和密码都要填');
      return;
    }
    if (mode === 'register' && !regCode.trim()) {
      notify('请填写注册验证码，没有的话向管理员获取');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'register') {
        const { data, error } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { registration_code: regCode.trim() },
          },
        });
        if (error) throw error;
        if (!data.session) {
          notify('注册成功，请去邮箱点确认链接后再登录');
          setMode('login');
        }
      } else {
        const { error } = await client.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
      }
    } catch (error) {
      notify(friendlyError(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-screen">
      <div className="auth-logo">🏠</div>
      <h1>家里还有吗</h1>
      <p className="auth-subtitle">两个人的家庭库存，实时同步</p>

      <label className="field">
        <span>邮箱</span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
        />
      </label>
      <label className="field">
        <span>密码</span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void submit()}
          placeholder="至少 6 位"
          autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
        />
      </label>

      {mode === 'register' && (
        <label className="field">
          <span>注册验证码</span>
          <input
            type="text"
            value={regCode}
            onChange={(e) => setRegCode(e.target.value)}
            placeholder="请向管理员获取"
            autoComplete="off"
          />
        </label>
      )}

      <button type="button" className="primary-btn" disabled={busy} onClick={() => void submit()}>
        {busy ? '请稍等…' : mode === 'login' ? '登录' : '注册'}
      </button>
      <button
        type="button"
        className="link-btn"
        onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
      >
        {mode === 'login' ? '还没有账号？去注册' : '已有账号？去登录'}
      </button>
    </div>
  );
}
