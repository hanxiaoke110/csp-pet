import { useState, useEffect, useRef } from 'react';
import { getVersion } from '@tauri-apps/api/app';
import { appDataDir, join } from '@tauri-apps/api/path';
import { openPath } from '@tauri-apps/plugin-opener';
import ConfirmModal from '../pet/ConfirmModal';
import {
  AUTO_BACKUP_DIR, createAutomaticBackup, ensureAutomaticBackupDirectory,
  listAutomaticBackups, readAutomaticBackup, applyBackup, parseBackup,
  validateBackupState, summarizeBackup, compareVersions, MAX_BACKUP_FILE_BYTES,
  type AutomaticBackupInfo, type ApplyResult, type BackupFile, type BackupSummary,
} from '../../lib/backup';
import UpdateChecker from './UpdateChecker';
import ResourceSettings from './ResourceSettings';

export default function SettingsPage() {
  let quizTotal = 0;
  let quizCorrect = 0;
  try {
    const saved = localStorage.getItem('csp_quiz_state');
    if (saved) {
      const data = JSON.parse(saved);
      quizTotal = data.totalPractice || 0;
      quizCorrect = data.totalCorrect || 0;
    }
  } catch {}

  return (
    <div className="settings-page">
      <h2>⚙️ 设置</h2>

      <div className="settings-section">
        <h3>🔒 使用与隐私说明</h3>
        <p className="settings-desc">本版本下载安装后直接使用，无需班级码，不收集姓名、手机号或学习记录。云端工坊、典藏卡与公开素材下载仍可正常使用。</p>
      </div>

      <div className="settings-section">
        <h3>📊 学习数据</h3>
        <div className="settings-stats">
          <div className="settings-stat">
            <span className="sstat-value">{quizTotal}</span>
            <span className="sstat-label">选择题练习</span>
          </div>
          <div className="settings-stat">
            <span className="sstat-value">{quizCorrect}</span>
            <span className="sstat-label">选择题答对</span>
          </div>
          <div className="settings-stat">
            <span className="sstat-value">{quizTotal > 0 ? Math.round((quizCorrect / quizTotal) * 100) : 0}%</span>
            <span className="sstat-label">正确率</span>
          </div>
        </div>
      </div>

      <div className="settings-section">
        <h3>💾 数据备份</h3>
        <p className="settings-desc">自动保护智子、金币和学习进度，不再弹出 Windows 文件选择窗口</p>
        <BackupSection />
      </div>

      <ResourceSettings />
      <UpdateChecker />
    </div>
  );
}

function BackupSection() {
  const [busy, setBusy] = useState<'backup' | 'restore' | 'folder' | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [backups, setBackups] = useState<AutomaticBackupInfo[]>([]);
  const [pendingRestore, setPendingRestore] = useState<{
    info: AutomaticBackupInfo;
    data?: BackupFile;
    summary: BackupSummary;
    warning?: string;
  } | null>(null);
  const [doneInfo, setDoneInfo] = useState<ApplyResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshBackups = async () => {
    try { setBackups(await listAutomaticBackups()); } catch { setBackups([]); }
  };

  useEffect(() => { void refreshBackups(); }, []);

  const handleBackup = async () => {
    setBusy('backup');
    setMsg(null);
    try {
      const info = await createAutomaticBackup('manual');
      // 摘要随刚写入的快照返回，避免自动轮换与二次读取之间出现竞态。
      const summary = info.summary;
      if (!summary) throw new Error('备份已写入，但未能生成内容摘要');
      await refreshBackups();
      setMsg({ text: `✅ 安全备份已完成：${summary.petCount} 只智子、${summary.coins} 金币、${summary.completedCourses} 条历史学习记录`, ok: true });
    } catch (e: any) {
      setMsg({ text: `❌ 备份失败：${e}，当前数据未受影响`, ok: false });
    } finally {
      setBusy(null);
    }
  };

  const handleOpenFolder = async () => {
    setBusy('folder');
    setMsg(null);
    try {
      await ensureAutomaticBackupDirectory();
      const dir = await join(await appDataDir(), AUTO_BACKUP_DIR);
      await openPath(dir);
    } catch (e: any) {
      setMsg({ text: `❌ 无法打开备份目录：${e}`, ok: false });
    } finally {
      setBusy(null);
    }
  };

  const prepareAutomaticRestore = async () => {
    setBusy('restore');
    setMsg(null);
    try {
      // 恢复前重新扫描目录，避免使用被自动轮换淘汰的过期列表。
      const latestBackups = await listAutomaticBackups();
      setBackups(latestBackups);
      const info = latestBackups[0];
      if (!info) {
        setMsg({ text: '⚠️ 当前没有可用的自动备份，请先点击“立即安全备份”', ok: false });
        return;
      }
      const data = await readAutomaticBackup(info.name);
      setPendingRestore({ info, data, summary: summarizeBackup(data) });
    } catch (e: any) {
      setMsg({ text: `❌ 备份无法读取：${e}`, ok: false });
      await refreshBackups();
    } finally {
      setBusy(null);
    }
  };

  const handleMigrationFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy('restore');
    setMsg(null);
    try {
      if (file.size > MAX_BACKUP_FILE_BYTES) {
        throw new Error(`备份超过 ${Math.floor(MAX_BACKUP_FILE_BYTES / 1024 / 1024)}MB，为避免低配电脑卡死已拒绝读取`);
      }
      const parsed = parseBackup(await file.text());
      if (!parsed.ok) throw new Error(parsed.error);
      const validationError = validateBackupState(parsed.data);
      if (validationError) throw new Error(validationError);
      const currentVersion = await getVersion().catch(() => '0.0.0');
      const warning = compareVersions(parsed.data.appVersion, currentVersion) > 0
        ? `备份来自更新版本 v${parsed.data.appVersion}，建议先更新应用`
        : undefined;
      setPendingRestore({
        info: { name: file.name, exportedAt: parsed.data.exportedAt, appVersion: parsed.data.appVersion },
        data: parsed.data,
        summary: summarizeBackup(parsed.data),
        warning,
      });
    } catch (e: any) {
      setMsg({ text: `❌ 迁移备份无法使用：${e}，当前数据未受影响`, ok: false });
    } finally {
      setBusy(null);
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    const target = pendingRestore;
    setPendingRestore(null);
    setBusy('restore');
    setMsg(null);
    try {
      // 先把目标读入内存，再保存当前快照，避免轮换时删到目标。
      const data = target.data || await readAutomaticBackup(target.info.name);
      await createAutomaticBackup('before-restore');
      const result = await applyBackup(data, { preserveMissing: true });
      setDoneInfo(result);
    } catch (e: any) {
      setMsg({ text: `❌ 恢复失败：${e instanceof Error ? e.message : String(e)}。请保留原备份和当前数据，不要清空数据或卸载应用。`, ok: false });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button className="settings-btn" onClick={handleBackup} disabled={busy !== null}>
          {busy === 'backup' ? '正在同步最新进度并备份…' : '💾 立即安全备份'}
        </button>
        <button className="settings-btn settings-btn-secondary" onClick={prepareAutomaticRestore} disabled={busy !== null || backups.length === 0}>
          {busy === 'restore' ? '正在恢复…' : '↩ 恢复最近备份'}
        </button>
        <button className="settings-btn settings-btn-secondary" onClick={() => fileInputRef.current?.click()} disabled={busy !== null}>
          📥 从文件恢复
        </button>
        <input ref={fileInputRef} type="file" accept=".json,application/json" onChange={handleMigrationFile} style={{ display: 'none' }} />
        <button className="settings-btn settings-btn-secondary" onClick={handleOpenFolder} disabled={busy !== null}>
          {busy === 'folder' ? '正在打开…' : '📂 打开备份目录'}
        </button>
      </div>
      <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 8, lineHeight: 1.7 }}>
        💡 做完题可直接点击，无需等待；系统会先同步最新学习进度再备份。每天首次启动时也会自动备份一次，仅保留最近 3 份。
        {backups[0] && <><br />最近备份：{new Date(backups[0].exportedAt).toLocaleString('zh-CN')}（v{backups[0].appVersion}）</>}
      </div>
      {msg && (
        <div style={{ marginTop: 8, fontSize: 12, fontWeight: 600, color: msg.ok ? '#16a34a' : '#dc2626', wordBreak: 'break-all' }}>
          {msg.text}
        </div>
      )}

      {pendingRestore && (
        <ConfirmModal
          icon="↩" title="确认恢复备份"
          desc={`文件：${pendingRestore.info.name}\n备份时间：${new Date(pendingRestore.info.exportedAt).toLocaleString('zh-CN')}\n内容：${pendingRestore.summary.petCount} 只智子、${pendingRestore.summary.coins} 金币、${pendingRestore.summary.completedCourses} 条历史学习记录。\n备份内的数据将恢复到该时间点；备份未包含的本机个人档案、日记、专注记录和典藏卡将保留，不会自动删除。请勿将他人的备份导入自己的账号。恢复前会再自动保存一份。${pendingRestore.warning ? `\n⚠️ ${pendingRestore.warning}` : ''}`}
          confirmText="确认恢复"
          onCancel={() => setPendingRestore(null)}
          onConfirm={handleConfirmRestore}
        />
      )}

      {doneInfo && (
        <ConfirmModal
          icon="✅" title="恢复完成"
          desc={`已恢复 ${doneInfo.lsCount} 项设置与进度。\n重启应用后全部生效。${doneInfo.sqliteFailures ? `\n注意：${doneInfo.sqliteFailures} 项数据库镜像写入失败，本地恢复已完成。请保留原备份并检查应用目录权限。` : ''}`}
          confirmText="立即重启"
          onCancel={() => window.location.reload()}
          onConfirm={() => window.location.reload()}
        />
      )}
    </div>
  );
}
