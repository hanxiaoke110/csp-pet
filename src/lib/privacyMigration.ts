// 去身份化迁移：只清理班级绑定、个人身份、设备标识和云端同步队列，
// 不触碰金币、宠物、错题、刷题进度、试炼场等级或公开内容缓存。
const retiredExact = new Set([
  'csp_student_name', 'csp_student_phone', 'csp_teacher_name', 'csp_display_name',
  'csp_device_hash', 'csp_wish_device', 'csp_admin_token', 'dungeon_sync_outbox_v1',
]);

export function isPrivacyRetiredKey(key: string): boolean {
  return retiredExact.has(key) || key.startsWith('csp_class_') || key.startsWith('zhizi.usage.');
}

const playerIdentityFields = [
  'phone', 'realName', 'real_name', 'classCode', 'class_code', 'device_hash', 'deviceHash',
  'teacher_id', 'teacherId', 'student_name', 'studentName', 'display_name', 'token', 'accessToken',
];

function cleanPlayer(value: string): string {
  const player = JSON.parse(value);
  if (!player || typeof player !== 'object' || Array.isArray(player)) throw new Error('角色存档格式异常');
  for (const field of playerIdentityFields) delete player[field];
  if (typeof player.displayName !== 'string' || !player.displayName.trim()) player.displayName = '修行者';
  return JSON.stringify(player);
}

export function privacySnapshot(source: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(source)) {
    if (isPrivacyRetiredKey(key)) continue;
    if (key.endsWith('dungeon_player')) {
      try { out[key] = cleanPlayer(value); continue; } catch { /* keep original value below */ }
    }
    out[key] = value;
  }
  return out;
}

export function migratePrivacy(storage: Storage): void {
  const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i)!).filter(Boolean);
  for (const key of keys) {
    try {
      if (isPrivacyRetiredKey(key)) { storage.removeItem(key); continue; }
      if (!key.endsWith('dungeon_player')) continue;
      const raw = storage.getItem(key);
      if (!raw) continue;
      const clean = cleanPlayer(raw);
      if (clean !== raw) storage.setItem(key, clean);
    } catch { console.warn('旧档案字段未能清理，已保留原始数据。'); }
  }
}
