// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/plugin-fs', () => ({ BaseDirectory: { AppData: 1 }, writeFile: vi.fn(), exists: vi.fn(), mkdir: vi.fn() }));
vi.mock('../../lib/fetchJson', () => ({
  fetchJson: vi.fn(async () => ({ items: [
    { id: 'w1', name: '星尘狐', element: 'light', tier: 'rare', price: 200 },
    { id: 'w2', name: '岩甲龟', element: 'earth', tier: 'common', price: 200 },
  ] })),
}));
vi.mock('./HatchConfirmModal', () => ({ default: () => null }));

import { WorkshopShop } from './WorkshopShop';
import { fetchJson } from '../../lib/fetchJson';

beforeEach(() => localStorage.clear());
afterEach(() => vi.clearAllMocks());

it('loads and lists workshop items without a class code or identity requests', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(<WorkshopShop />));
  expect(fetchJson).toHaveBeenCalledWith('https://cards.cspstudy.top/workshop/catalog.json', { cache: 'no-store' });
  const calls = (fetchJson as unknown as ReturnType<typeof vi.fn>).mock.calls.flat().map(String);
  expect(calls.every(u => !u.includes('/api/workshop/pets') && !u.includes('class_code'))).toBe(true);
  expect(host.textContent).toContain('星尘狐');
  expect(host.textContent).toContain('岩甲龟');
  expect(host.textContent).not.toContain('请先在设置页绑定班级码');
  await act(async () => root.unmount());
  host.remove();
});
