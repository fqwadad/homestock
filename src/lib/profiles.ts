import type { SupabaseClient } from '@supabase/supabase-js';
import type { Membership } from './auth';

export interface HouseholdMember {
  userId: string;
  role: Membership['role'];
  displayName: string | null;
}

export async function fetchHouseholdMembers(
  client: SupabaseClient,
  householdId: string,
): Promise<HouseholdMember[]> {
  const { data: members, error } = await client
    .from('household_members')
    .select('user_id, role')
    .eq('household_id', householdId)
    .order('joined_at')
    .order('user_id')
    .returns<{ user_id: string; role: Membership['role'] }[]>();
  if (error) throw error;
  if (!members.length) return [];

  // 老账号可能还没有 profiles 记录，以成员表为准，批量补齐名字。
  const { data: profiles, error: profileError } = await client
    .from('profiles')
    .select('id, display_name')
    .in('id', members.map((m) => m.user_id))
    .returns<{ id: string; display_name: string | null }[]>();
  if (profileError) throw profileError;
  const names = new Map(profiles.map((p) => [p.id, p.display_name]));
  return members.map((m) => ({
    userId: m.user_id,
    role: m.role,
    displayName: names.get(m.user_id)?.trim() || null,
  }));
}

export async function saveDisplayName(client: SupabaseClient, userId: string, input: string) {
  const name = input.trim();
  if (!name) throw new Error('名字不能为空');
  // 按 Unicode 码点计数，与数据库的 char_length 一致。
  if (Array.from(name).length > 12) throw new Error('名字不能超过 12 个字符');
  const { error } = await client
    .from('profiles')
    .upsert({ id: userId, display_name: name }, { onConflict: 'id' });
  if (error) throw error;
  return name;
}
