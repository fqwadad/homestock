import type { SupabaseClient } from '@supabase/supabase-js';
import type { Household } from '../types';

interface HouseholdRow {
  id: string;
  name: string;
  invite_code: string;
}

const toHousehold = (row: HouseholdRow): Household => ({
  id: row.id,
  name: row.name,
  inviteCode: row.invite_code,
});

export interface Membership extends Household {
  role: 'owner' | 'member';
}

export async function fetchMyHouseholds(
  client: SupabaseClient,
  userId: string,
): Promise<Membership[]> {
  const { data, error } = await client
    .from('household_members')
    .select('role, households!inner ( id, name, invite_code )')
    .eq('user_id', userId)
    .order('joined_at')
    .order('household_id')
    .returns<{ role: Membership['role']; households: HouseholdRow }[]>();
  if (error) throw error;
  return data.map(({ households, role }) => ({ ...toHousehold(households), role }));
}

export async function createHousehold(
  client: SupabaseClient,
  name: string,
): Promise<Household> {
  const { data, error } = await client.rpc('create_household', {
    household_name: name,
  });
  if (error) throw error;
  return toHousehold(data as HouseholdRow);
}

export async function joinHousehold(
  client: SupabaseClient,
  inviteCode: string,
): Promise<Household> {
  const code = inviteCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) throw new Error('请输入 6 位家庭邀请码');
  const { data, error } = await client.rpc('join_household', {
    code,
  });
  if (error) throw error;
  return toHousehold(data as HouseholdRow);
}

export async function isLastMember(client: SupabaseClient, householdId: string) {
  const { count, error } = await client
    .from('household_members')
    .select('user_id', { count: 'exact', head: true })
    .eq('household_id', householdId);
  if (error) throw error;
  if (count === null) throw new Error('无法确认家庭人数，请重试');
  if (count === 0) throw new Error('not a household member');
  return count === 1;
}

export async function leaveHousehold(client: SupabaseClient, householdId: string, last: boolean) {
  const { error } = await client.rpc('leave_household', {
    household_id: householdId,
    expected_last: last,
  });
  if (error) throw error;
}

/** 把 Supabase 的英文报错翻成能看懂的中文 */
export function friendlyError(error: unknown, fallback?: string): string {
  const message =
    error && typeof error === 'object' && 'message' in error
      ? String(error.message)
      : String(error ?? '未知错误');
  if (/invalid login credentials/i.test(message)) return '邮箱或密码不对';
  if (/already registered/i.test(message)) return '这个邮箱已经注册过了，直接登录吧';
  if (/password should be at least/i.test(message)) return '密码至少要 6 位';
  if (/invalid invite code/i.test(message)) return '邀请码不对，再核对一下';
  if (/already a household member/i.test(message)) return '你已经在这个家庭里了';
  if (/not a household member/i.test(message)) return '你已不在这个家庭里了';
  if (/household members changed/i.test(message)) return '家庭成员有变化，请重新确认退出';
  if (/leave_household/i.test(message)) return '退出功能暂不可用，请联系管理员更新数据库';
  if (/not authenticated/i.test(message)) return '登录已失效，请重新登录';
  if (/invalid registration code/i.test(message)) return '注册验证码不对，请向管理员获取';
  if (/email not confirmed/i.test(message)) return '邮箱还没验证，请先去邮箱点确认链接';
  if (/failed to fetch|network/i.test(message)) return '网络连不上，检查一下网络再试';
  return fallback && !/[\u4e00-\u9fff]/.test(message) ? fallback : message;
}
