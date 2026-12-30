import { useState } from 'react';
import { ChevronRight, Copy, FlaskConical, LogOut, RotateCcw, Users } from 'lucide-react';
import HouseholdManager, { type HouseholdControls } from '../components/HouseholdManager';

interface Props {
  cloud?: HouseholdControls;
  email?: string;
  onResetDemo: () => void;
  notify: (message: string) => void;
}

export default function ProfileView({
  cloud,
  email,
  onResetDemo,
  notify,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [managing, setManaging] = useState(false);
  const household = cloud?.household;

  const copyInviteCode = async () => {
    if (!household) return;
    try {
      await navigator.clipboard.writeText(household.inviteCode);
      setCopied(true);
      notify('邀请码已复制，发给对方吧');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      notify(`邀请码是 ${household.inviteCode}`);
    }
  };

  return (
    <section>
      {!cloud ? (
        <div className="profile-card demo-card">
          <h3>
            <FlaskConical size={18} /> 演示模式
          </h3>
          <p>
            现在的数据只存在这台手机上，是示例数据。配置好 Supabase
            后重新打包，就会变成两人云端同步的正式模式（见 README）。
          </p>
          <button type="button" className="ghost-btn" onClick={onResetDemo}>
            <RotateCcw size={15} /> 恢复示例数据
          </button>
        </div>
      ) : (
        <>
          <div className="profile-card">
            <h3>
              <Users size={18} /> {household?.name ?? '我的家庭'}
            </h3>
            <p>把邀请码发给对方，对方注册后输入邀请码，就能和你共享同一份库存。</p>
            <button type="button" className="invite-code" onClick={copyInviteCode}>
              <span>{household?.inviteCode}</span>
              <Copy size={16} />
              {copied ? '已复制' : '复制'}
            </button>
            <button type="button" className="manage-households" onClick={() => setManaging(true)}>
              家庭管理 <ChevronRight size={18} />
            </button>
          </div>
          {managing && (
            <HouseholdManager {...cloud} notify={notify} onClose={() => setManaging(false)} />
          )}
          <div className="profile-card">
            <h3>账号</h3>
            <p>{email}</p>
            <button type="button" className="ghost-btn" onClick={() => void cloud.client.auth.signOut()}>
              <LogOut size={15} /> 退出登录
            </button>
          </div>
        </>
      )}

      <div className="profile-card">
        <h3>使用小提示</h3>
        <ul className="tips">
          <li><strong>+1</strong> 是买回来入库，<strong>-1</strong> 是消耗掉一个。</li>
          <li><strong>用完一瓶</strong>：正在用的用完了，有备用会自动开一瓶新的。</li>
          <li>总量 ≤ 提醒底线，自动进补货清单；买回来点「买到了」就入库。</li>
          <li>保质期 7 天内到期会在首页提醒。</li>
        </ul>
      </div>
    </section>
  );
}
