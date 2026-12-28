// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest';
import { isPrivacyRetiredKey, migratePrivacy, privacySnapshot } from './privacyMigration';

beforeEach(() => localStorage.clear());

it('removes identity, class and sync-queue keys while preserving local progress', () => {
  localStorage.setItem('csp_class_code', 'C101');
  localStorage.setItem('csp_class_info', '{"teacher_name":"t"}');
  localStorage.setItem('csp_student_name', '张三');
  localStorage.setItem('csp_student_phone', '13800000000');
  localStorage.setItem('csp_wish_device', 'device-1');
  localStorage.setItem('dungeon_sync_outbox_v1', '[{"x":1}]');
  localStorage.setItem('zhizi.usage.2026-12-28', '1');
  localStorage.setItem('csp_quiz_state', '{"totalPractice":20}');
  localStorage.setItem('dungeon_player', JSON.stringify({
    displayName: '小林', phone: '138', classCode: 'C101', deviceHash: 'dev', playerLevel: 15, gold: 88,
  }));

  migratePrivacy(localStorage);

  for (const k of ['csp_class_code', 'csp_class_info', 'csp_student_name', 'csp_student_phone', 'csp_wish_device', 'dungeon_sync_outbox_v1', 'zhizi.usage.2026-12-28']) {
    expect(localStorage.getItem(k)).toBeNull();
  }
  expect(localStorage.getItem('csp_quiz_state')).toBe('{"totalPractice":20}');
  const player = JSON.parse(localStorage.getItem('dungeon_player')!);
  expect(player).toMatchObject({ displayName: '小林', playerLevel: 15, gold: 88 });
  expect(player.phone).toBeUndefined();
  expect(player.classCode).toBeUndefined();
  expect(player.deviceHash).toBeUndefined();

  migratePrivacy(localStorage); // idempotent
  expect(JSON.parse(localStorage.getItem('dungeon_player')!).playerLevel).toBe(15);
});

it('filters restored backup snapshots and sanitizes archived players', () => {
  const snap = privacySnapshot({
    csp_class_code: 'X1',
    csp_student_phone: '139',
    dungeon_archive_1_dungeon_player: JSON.stringify({ classCode: 'X1', phone: '139', playerLevel: 7 }),
    csp_collector_card_catalog_cache_v1: '{"keep":true}',
  });
  expect(isPrivacyRetiredKey('csp_class_code')).toBe(true);
  expect(snap.csp_class_code).toBeUndefined();
  expect(snap.csp_student_phone).toBeUndefined();
  expect(snap.csp_collector_card_catalog_cache_v1).toBe('{"keep":true}');
  expect(JSON.parse(snap.dungeon_archive_1_dungeon_player)).toEqual({ playerLevel: 7, displayName: '修行者' });
});
