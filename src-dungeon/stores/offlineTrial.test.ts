// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { migratePrivacy } from '../../src/lib/privacyMigration';
import { useDungeonStore } from './dungeonStore';

afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });
it('keeps legacy season progress after reconnecting without replaying queued reports', async () => {
  vi.stubGlobal('fetch', vi.fn());
  localStorage.setItem('dungeon_sync_outbox_v1', '{"patch":{"total_answered":5}}');
  localStorage.setItem('dungeon_player', JSON.stringify({
    display_name:'test', device_hash:'old', class_code:'test', phone:'test',
    season:'2026-autumn',player_level:12,school:'star',total_answered:91
  }));
  localStorage.setItem('dungeon_progress','[{"dungeonId":"dungeon-01","completedStages":4}]');
  migratePrivacy(localStorage);
  const store=useDungeonStore.getState();
  expect(store.loadFromLocalStorage()).toBe(true);
  store.recordDailyLogin();
  store.saveToLocalStorage();
  window.dispatchEvent(new Event('online'));
  expect(JSON.parse(localStorage.dungeon_player)).toMatchObject({
    playerLevel:12,totalAnswered:91,displayName:'修行者',school:'star',phone:'',deviceHash:'',classCode:''
  });
  expect(JSON.parse(localStorage.dungeon_progress)[0].completedStages).toBe(4);
  expect(localStorage.getItem('dungeon_sync_outbox_v1')).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});
