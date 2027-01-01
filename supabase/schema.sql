-- ============================================================
-- 「家里还有吗」Supabase 建表脚本
-- 用法：Supabase 控制台 -> SQL Editor -> New query -> 整段粘贴 -> Run
-- 可重复执行（幂等）：表/策略已存在时不会报错中断
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- 表 ----------

create table if not exists public.households (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default '我们家',
  invite_code text not null unique,
  created_by  uuid references auth.users (id),
  created_at  timestamptz not null default now()
);

create table if not exists public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  role         text not null default 'member' check (role in ('owner', 'member')),
  joined_at    timestamptz not null default now(),
  primary key (household_id, user_id)
);

-- 账号共用一份资料。没有资料行或名字为空值时，由客户端显示「家庭成员」。
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text check (
    char_length(display_name) between 1 and 12
    and display_name !~ '^[[:space:]]|[[:space:]]$'
  ),
  updated_at   timestamptz not null default now()
);

create table if not exists public.items (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name         text not null,
  category     text not null default '日用品',
  location     text not null default '其他',
  unit         text not null default '个',
  in_use       integer not null default 1 check (in_use >= 0),
  spare        integer not null default 0 check (spare >= 0),
  threshold    integer not null default 1 check (threshold >= 0),
  expiry_date  date,
  note         text not null default '',
  created_by   uuid references auth.users (id) default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.shopping_items (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  item_id      uuid references public.items (id) on delete set null,
  name         text not null,
  quantity     integer not null default 1 check (quantity > 0),
  unit         text not null default '件',
  created_by   uuid references auth.users (id) default auth.uid(),
  created_at   timestamptz not null default now()
);

create index if not exists items_household_idx on public.items (household_id);
create index if not exists shopping_items_household_idx on public.shopping_items (household_id);
create index if not exists household_members_user_idx on public.household_members (user_id);

-- ---------- updated_at 自动更新 ----------

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists items_touch_updated_at on public.items;
create trigger items_touch_updated_at
  before update on public.items
  for each row execute function public.touch_updated_at();

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------- 权限辅助函数 ----------
-- security definer：以函数所有者权限查成员表，避免 RLS 策略自引用死循环

create or replace function public.is_household_member(hid uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.household_members
    where household_id = hid and user_id = auth.uid()
  );
$$;

-- ---------- RLS：只有家庭成员能读写本家庭数据 ----------

alter table public.households        enable row level security;
alter table public.household_members enable row level security;
alter table public.profiles          enable row level security;
alter table public.items             enable row level security;
alter table public.shopping_items    enable row level security;

-- Data API 访问授权（新版 Supabase 默认不自动授权，必须显式 grant；具体行级权限由下面的 RLS 策略控制）
grant select, update on public.households to authenticated;
grant select on public.household_members to authenticated;
revoke all on public.profiles from public, anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.items to authenticated;
grant select, insert, update, delete on public.shopping_items to authenticated;

drop policy if exists households_select on public.households;
create policy households_select on public.households
  for select to authenticated
  using (public.is_household_member(id));

drop policy if exists households_update on public.households;
create policy households_update on public.households
  for update to authenticated
  using (public.is_household_member(id))
  with check (public.is_household_member(id));

-- 成员表：只能看自己所在家庭的成员；加入/创建走下面的 RPC（security definer），不开放直接写入
drop policy if exists household_members_select on public.household_members;
create policy household_members_select on public.household_members
  for select to authenticated
  using (public.is_household_member(household_id));

-- 只能读本人及至少共享一个家庭的账号，写入前后都必须是本人。
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = auth.uid() or exists (
      select 1 from public.household_members m
      where m.user_id = profiles.id and public.is_household_member(m.household_id)
    )
  );

drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles
  for insert to authenticated
  with check (id = auth.uid());

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists items_all on public.items;
create policy items_all on public.items
  for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

drop policy if exists shopping_items_all on public.shopping_items;
create policy shopping_items_all on public.shopping_items
  for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

-- ---------- RPC：创建家庭（生成邀请码） ----------

create or replace function public.create_household(household_name text)
returns public.households
language plpgsql
security definer
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; -- 去掉易混淆的 I L O 0 1
  code text;
  result public.households;
  i integer;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.households where invite_code = code);
  end loop;

  insert into public.households (name, invite_code, created_by)
  values (coalesce(nullif(trim(household_name), ''), '我们家'), code, auth.uid())
  returning * into result;

  insert into public.household_members (household_id, user_id, role)
  values (result.id, auth.uid(), 'owner');

  return result;
end;
$$;

-- ---------- RPC：用邀请码加入家庭 ----------

create or replace function public.join_household(code text)
returns public.households
language plpgsql
security definer
set search_path = public
as $$
declare
  result public.households;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select * into result
  from public.households
  where invite_code = upper(trim(code))
  for update;

  if not found then
    raise exception 'invalid invite code';
  end if;

  insert into public.household_members (household_id, user_id, role)
  values (result.id, auth.uid(), 'member')
  on conflict (household_id, user_id) do nothing;

  if not found then
    raise exception 'already a household member';
  end if;

  return result;
end;
$$;

-- ---------- RPC：退出当前家庭 ----------
-- 客户端传入确认时是否为最后一人，防止两人同时退出时意外删家。
create or replace function public.leave_household(household_id uuid, expected_last boolean default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  my_role text;
  successor_id uuid;
begin
  if caller_id is null then
    raise exception 'not authenticated';
  end if;

  -- 与加入操作锁定同一家庭行，等前一次操作提交后再读取成员。
  perform 1 from public.households h
  where h.id = $1 and public.is_household_member(h.id)
  for update;
  if not found then
    raise exception 'not a household member';
  end if;

  select m.role into my_role
  from public.household_members m
  where m.household_id = $1 and m.user_id = caller_id;
  if not found then
    raise exception 'not a household member';
  end if;

  select m.user_id into successor_id
  from public.household_members m
  where m.household_id = $1 and m.user_id <> caller_id
  order by m.joined_at, m.user_id
  limit 1;

  if expected_last is not null and expected_last <> (successor_id is null) then
    raise exception 'household members changed';
  end if;

  if successor_id is null then
    -- 外键同时清理成员、物品和补货清单。
    delete from public.households h where h.id = $1;
    return;
  end if;

  if my_role = 'owner' then
    update public.household_members m set role = 'owner'
    where m.household_id = $1 and m.user_id = successor_id;
  end if;
  delete from public.household_members m
  where m.household_id = $1 and m.user_id = caller_id;
end;
$$;

revoke all on function public.create_household(text) from public, anon;
revoke all on function public.join_household(text) from public, anon;
revoke all on function public.leave_household(uuid, boolean) from public, anon;
grant execute on function public.create_household(text) to authenticated;
grant execute on function public.join_household(text) to authenticated;
grant execute on function public.leave_household(uuid, boolean) to authenticated;

-- ---------- Realtime：物品/补货变化实时推送给家庭成员 ----------
-- 前端订阅 postgres_changes；RLS 会保证只有成员收到本家庭的变更

alter table public.items replica identity full;
alter table public.shopping_items replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'items'
  ) then
    alter publication supabase_realtime add table public.items;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'shopping_items'
  ) then
    alter publication supabase_realtime add table public.shopping_items;
  end if;
end;
$$;


-- ---------- 注册门禁：固定注册验证码 ----------
-- 配合 Supabase Auth 的 Before User Created hook 使用：
-- 在后台 Authentication -> Hooks -> Before User Created 中选择
-- hook_require_registration_code 函数并启用后生效。
-- 验证码本身不写进仓库（仓库是公开的），由管理员手动写入 registration_gate 表：
--   insert into public.registration_gate (id, code) values (1, '你的验证码')
--   on conflict (id) do update set code = excluded.code;
-- 表里没有验证码时拒绝所有注册。改验证码只需更新这行数据，不用改代码。
-- 这是服务端校验，绕过 app 直接调 Auth API 也会被拦。

create table if not exists public.registration_gate (
  id   integer primary key check (id = 1),
  code text not null
);

alter table public.registration_gate enable row level security;
revoke all on public.registration_gate from anon, authenticated;

create or replace function public.hook_require_registration_code(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  submitted text := trim(coalesce(event -> 'user' -> 'user_metadata' ->> 'registration_code', ''));
  expected  text;
begin
  select code into expected from public.registration_gate where id = 1;

  if expected is not null and submitted = expected then
    return '{}'::jsonb;
  end if;

  return jsonb_build_object(
    'error', jsonb_build_object(
      'http_code', 403,
      'message', 'invalid registration code'
    )
  );
end;
$$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.hook_require_registration_code(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_require_registration_code(jsonb) from authenticated, anon, public;
