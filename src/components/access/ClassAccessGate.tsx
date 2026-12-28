import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';

// 去身份化版本不再使用班级码：保留原有导出签名，让刷题、模考、卡牌等页面直接放行，
// 但绝不发起班级校验请求。
type AccessStatus = 'idle' | 'checking' | 'allowed' | 'missing' | 'denied' | 'offline';

export function clearClassAccessCache() {
  try {
    for (const key of [
      'csp_class_code', 'csp_class_info', 'csp_class_label', 'csp_teacher_name',
      'csp_class_last_checked_at', 'csp_student_name', 'csp_student_phone', 'csp_display_name',
    ]) localStorage.removeItem(key);
  } catch {}
}

export function markClassAccessChecked(_data?: { label?: string; teacher_name?: string; class_code?: string }) {
  // 不再缓存班级身份信息。
}

export function hasFreshClassAccess(): boolean {
  return true;
}

export function useClassAccess(_autoCheck = false) {
  const [state] = useState<{ status: AccessStatus; message: string }>({ status: 'allowed', message: '' });
  const ensure = useCallback(async (): Promise<{ ok: boolean; message: string }> => ({ ok: true, message: '' }), []);
  return { ...state, hasClassCode: false, isAllowed: true, ensure };
}

export function ClassAccessRequired({
  title = '功能可直接使用',
  description = '本版本无需绑定班级码。',
  message,
  onBack,
}: {
  title?: string;
  description?: string;
  message?: string;
  onBind?: () => void;
  onBack?: () => void;
}) {
  const navigate = useNavigate();
  return (
    <div className="quiz-practice" style={{ textAlign: 'center', paddingTop: 60 }}>
      <h2>{title}</h2>
      <p style={{ color: '#64748b', marginBottom: 12 }}>{description}</p>
      {message && <p style={{ color: '#ef4444', marginBottom: 20 }}>{message}</p>}
      <button className="mode-btn" onClick={onBack || (() => navigate('/quiz'))}>返回学习</button>
    </div>
  );
}
