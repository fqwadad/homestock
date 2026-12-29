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

/** 查当前用户所在的家庭（第一版每人只进一个家庭，取第一个） */
export async function fetchMyHousehold(
  client: SupabaseClient,
  userId: string,
): Promise<Household | null> {
  const { data, error } = await client
    .from('household_members')
    .select('households ( id, name, invite_code )')
    .eq('user_id', userId)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  const household = (data as { households: HouseholdRow } | null)?.households;
  return household ? toHousehold(household) : null;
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
  const { data, error } = await client.rpc('join_household', {
    code: inviteCode.trim().toUpperCase(),
  });
  if (error) throw error;
  return toHousehold(data as HouseholdRow);
}

/** 把 Supabase 的英文报错翻成能看懂的中文 */
export function friendlyError(error: unknown): string {
  const message =
    error instanceof Error ? error.message : String(error ?? '未知错误');
  if (/invalid login credentials/i.test(message)) return '邮箱或密码不对';
  if (/already registered/i.test(message)) return '这个邮箱已经注册过了，直接登录吧';
  if (/password should be at least/i.test(message)) return '密码至少要 6 位';
  if (/invalid invite code/i.test(message)) return '邀请码不对，再核对一下';
  if (/invalid registration code/i.test(message)) return '注册验证码不对，请向管理员获取';
  if (/email not confirmed/i.test(message)) return '邮箱还没验证，请先去邮箱点确认链接';
  if (/failed to fetch|network/i.test(message)) return '网络连不上，检查一下网络再试';
  return message;
}
