# 家里还有吗

两个人用的家庭用品存量记录 app。核心问题只有一个：**家里还有吗？**

- 首页只显示异常：快没了、已用完、快过期/已过期；一切正常时告诉你安心
- 物品按位置分组（厨房/卫生间/阳台/客厅/卧室/自定义），可搜索
- 每件物品区分**在用**和**备用**：+1 入库、-1 消耗、「用完一瓶」自动开备用
- 总量 ≤ 提醒底线自动进补货清单，买回来点「买到了」自动入库
- 两个人用邀请码加入同一家庭，数据经 Supabase 云端实时同步
- 云端模式下，打开「我的 → 家庭管理」可加入、切换或退出家庭。每个账号在本机单独记住上次选择的家庭。
- 在「家庭管理 → 我的名字」保存 1–12 个字符的昵称，所有家庭共用。其他成员重新打开家庭管理就能看到新名字，未设置时显示「家庭成员」。

项目名（GitHub 仓库名）：`homestock`；app 显示名为「家里还有吗」。

技术栈：React + Vite + TypeScript + Capacitor（安卓 APK）+ Supabase（数据库/登录/Realtime）。

## 两种模式

| 模式 | 条件 | 数据存哪 |
| --- | --- | --- |
| 演示模式 | 没配置 Supabase 环境变量 | 手机本地（localStorage），带示例数据，界面有「演示模式」标注 |
| 云端模式 | 配置了 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_ANON_KEY` | 你自己 Supabase 项目的云端数据库，两人实时同步 |

演示模式和云端模式共用同一套界面和功能，区别只是数据层。

## 本地运行（电脑上预览）

```bash
npm install
npm run dev
```

浏览器打开终端里显示的地址（默认 http://localhost:5173 ）。不配 `.env` 就是演示模式，直接能点。

想在电脑上连云端模式：复制 `.env.example` 为 `.env`，填上 Supabase 的 URL 和 anon key，再 `npm run dev`。

## 开通云端同步（Supabase，免费）

**已有项目升级家庭管理和昵称功能**：请在 Supabase SQL Editor 重新运行最新版 [supabase/schema.sql](supabase/schema.sql)，创建 `profiles` 表和昵称访问策略，并更新 `leave_household`、`join_household`。脚本可重复执行，不会覆盖已设置的注册验证码。

1. 打开 https://supabase.com ，用邮箱或 GitHub 注册账号。
2. 点 **New project** 新建项目：起个名字（如 `homestock`），设一个数据库密码（自己记好，app 用不到），区域选离你近的（如 Singapore），创建后等一两分钟初始化完成。
3. 左侧菜单进 **SQL Editor** → **New query**，把本仓库 `supabase/schema.sql` 的**整段内容**粘贴进去，点 **Run**。看到 Success 就建好了（表、邀请码逻辑、权限策略、实时同步都在这一段里）。
4. 左侧菜单进 **Project Settings → API**，记下两个值：
   - **Project URL**（形如 `https://xxxx.supabase.co`）
   - **anon public** key（一长串字符）
5. （可选，建议）左侧 **Authentication → Providers → Email**：如果想注册后不用点邮件确认就能直接登录，把 **Confirm email** 关掉。两个人自己用，关掉更方便；开着也行，注册后去邮箱点确认链接再登录。
6. （建议）给注册加一道固定验证码门禁：先在 SQL Editor 执行 `insert into public.registration_gate (id, code) values (1, '改成你的验证码') on conflict (id) do update set code = excluded.code;`（验证码自己定，不要提交到仓库），再到左侧 **Authentication → Hooks** → **Before User Created**，选择 Postgres function `hook_require_registration_code` 并启用。启用后注册必须填写验证码（向管理员获取），陌生人无法注册，绕过 app 直接调接口也会被拦。改验证码只需更新那行数据。

> anon key（新版叫 publishable key，`sb_publishable_` 开头）不是密码：它只是标识你的项目，真正的数据权限由数据库的 RLS 策略控制——只有家庭成员能读写本家庭数据。可以放进 app 里，但不要把 **service_role / secret key** 放进任何前端代码，也不要提交 `.env` 文件（已在 `.gitignore` 中）。

## 把配置填到哪里

- **本地开发**：项目根目录建 `.env` 文件（参考 `.env.example`）：
  ```
  VITE_SUPABASE_URL=https://xxxx.supabase.co
  VITE_SUPABASE_ANON_KEY=你的anon-key
  ```
- **GitHub Actions 打包 APK 时**：仓库 **Settings → Secrets and variables → Actions → New repository secret**，添加同名的两个 secret：`VITE_SUPABASE_URL` 和 `VITE_SUPABASE_ANON_KEY`。构建时会自动注入。不添加的话，打出来的 APK 是演示模式。

## 打包安卓 APK 并安装到手机

不需要在自己电脑装 Android 开发环境，用 GitHub Actions 云端构建：

1. 把项目推到 GitHub 仓库 `homestock`（`main` 分支）。推送会自动触发构建；也可以在仓库 **Actions** 页手动点 **Build Android APK → Run workflow**。
2. 构建完成后（几分钟），进这次运行记录，页面底部 **Artifacts** 里下载 `homestock-debug-apk`，解压得到 `app-debug.apk`。
3. 把 APK 传到安卓手机上（微信文件传输、数据线、网盘都行），点击安装。系统提示「未知来源」时允许安装即可——这是自己构建的 debug 包，没有上架应用商店，所以会有这个提示，属正常现象。
4. 两台手机都装好后：一人注册账号 → 创建家庭 → 在「我的」页复制邀请码；另一人注册账号 → 输入邀请码加入。之后任何一方的增减、新增、补货，另一方实时可见。

后续更新 app：改代码推到 `main`，重新下载 APK 覆盖安装即可，登录状态和云端数据都在。

## 项目结构

```
src/
  App.tsx               # 应用状态机：演示/登录/建家庭/主界面
  types.ts              # 物品、家庭等类型
  lib/
    itemLogic.ts        # 库存规则：状态判定、+1/-1、用完一瓶、补货入库
    supabase.ts         # Supabase 客户端（未配置时为空 -> 演示模式）
    auth.ts             # 查询家庭与角色、创建/加入/退出家庭、报错翻译
  data/
    repository.ts       # 数据层统一接口
    demoRepository.ts   # 演示模式：localStorage + 示例数据
    cloudRepository.ts  # 云端模式：Supabase 表 + Realtime 订阅
    templates.ts        # 常用物品快捷模板
    seed.ts             # 演示示例数据
  components/           # 物品卡片、编辑表单、底部导航、登录/家庭界面
  views/                # 首页 / 物品 / 补货 / 我的
supabase/schema.sql     # 建表 + RLS + 邀请码 RPC + Realtime（整段执行）
.github/workflows/build-apk.yml   # GitHub Actions 自动构建 APK
docs/TESTING.md         # 测试范围、用例表、缺陷报告模板
```

## 测试

这个项目同时用来练 app 测试：测试分层、首版用例表（重点覆盖双人同步、断网恢复、邀请码等场景）和缺陷报告模板见 [docs/TESTING.md](docs/TESTING.md)；发现 bug 用仓库的 Issue 模板记录。

## 说明与限制（第一版）

- 家主退出时，最早加入的其他成员自动成为家主。最后一名成员退出会永久删除该家庭及其全部物品和补货清单。暂不支持移除其他成员。
- 断网时云端模式的操作会报错提示，恢复网络后重新操作即可（离线队列是后续优化项，正好可以当测试课题）。
- debug APK 可长期自用；若将来要上架应用商店，需要 release 签名。

## License

[MIT](LICENSE)
