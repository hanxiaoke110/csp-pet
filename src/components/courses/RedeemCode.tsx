import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { redeemExcellenceCode } from '../../lib/excellenceRedemption';

interface Props { onClose: () => void; }

export default function RedeemCode({ onClose }: Props) {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<{ type: 'success' | 'error' | 'already'; message: string } | null>(null);
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);


  const redeem = async () => {
    const code = input.trim();
    if (!code) return;

    // 补偿码原依赖设备标识和班级绑定，本版本不再联网提交。
    if (code.toUpperCase().startsWith('CMP-')) {
      setResult({ type: 'error', message: '在线补偿码已随班级绑定取消；本地优秀码（EXC-）仍可离线使用。' });
      return;
    }

    // 优秀码完全在本机校验与发放，不联网。
    if (code.toUpperCase().startsWith('EXC-')) {
      setResult(await redeemExcellenceCode(code));
      return;
    }

    // 3. No match
    setResult({ type: 'error', message: '兑换码无效，请检查输入' });
  };

  const handleRedeem = async () => {
    if (submitting.current || !input.trim()) return;
    submitting.current = true;
    setBusy(true);
    try { await redeem(); }
    catch { setResult({ type: 'error', message: '兑换失败，请稍后重试' }); }
    finally { setBusy(false); }
    // Keep the guard until the result is dismissed, including synchronous clicks.
  };

  // portal 到 body：避免祖先卡片的 backdrop-filter 让 fixed 定位失效
  return createPortal(
    <div className="ai-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ai-modal" style={{ width: 400 }}>
        <div className="ai-modal-header">
          <span>🎁 神秘代码</span>
          <button className="ai-modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="ai-modal-body" style={{ padding: 20 }}>
          {!result ? (
            <>
              <p style={{ fontSize: 13, color: '#64748b', marginBottom: 16, textAlign: 'center' }}>
                输入老师给的优秀代码，解锁隐藏奖励 ٩(ˊᗜˋ*)و
                <br />优秀码完全在本机离线兑换（仅北京时间当天有效），不收集任何个人信息。
              </p>
              <div className="pw-row">
                <input
                  type="text" className="pw-input" style={{ flex: 1 }}
                  placeholder="输入兑换码..."
                  value={input} onChange={e => setInput(e.target.value)}
                  disabled={busy}
                  onKeyDown={e => { if (e.key === 'Enter') handleRedeem(); }}
                  autoFocus
                />
              </div>
              <div style={{ textAlign: 'center', marginTop: 16 }}>
                <button className="pw-btn" disabled={busy} onClick={handleRedeem}>{busy ? '兑换中…' : '兑换'}</button>
              </div>
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: 20 }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>
                {result.type === 'success' ? '🎉' : result.type === 'already' ? '📋' : '❌'}
              </div>
              <div style={{
                fontSize: 14, fontWeight: 600, whiteSpace: 'pre-line',
                color: result.type === 'error' ? '#ef4444' : '#1e293b',
                lineHeight: 1.8, marginBottom: 16,
              }}>
                {result.message}
              </div>
              <button className="pw-btn" onClick={() => { submitting.current = false; setResult(null); setInput(''); }}>
                {result.type === 'success' ? '好的！' : '重新输入'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
