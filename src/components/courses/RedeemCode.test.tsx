// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import RedeemCode from './RedeemCode';
import { usePetStore } from '../../stores/petStore';
import { createTestLockManager } from '../../testSupport/webLocks';

let root: Root;
let host: HTMLDivElement;
beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('navigator', { locks: createTestLockManager() });
  vi.useFakeTimers(); vi.setSystemTime(new Date('2026-10-16T12:00:00Z'));
  localStorage.clear();
  const saved = { ownedPets: [], activePetId: null, coins: 200, maxCoinBalance: 200, expPool: 0 };
  localStorage.setItem('csp_pet_data', JSON.stringify(saved));
  usePetStore.setState({ ...saved, loaded: true });
  host = document.createElement('div'); document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(<RedeemCode onClose={() => {}} />));
});
afterEach(async () => {
  await act(async () => root.unmount()); host.remove();
  vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks();
});
async function enter(code: string) {
  const input = document.querySelector('input')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, code);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  return input;
}
function redeemButton() { return [...document.querySelectorAll('button')].find(b => b.textContent === '兑换')!; }

it('repeated click and Enter redeem EXC once offline without overwriting success', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
  const input = await enter('  exc-1-1016-g6th-7s2x  ');
  const button = redeemButton();
  await act(async () => {
    button.click(); button.click();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
  expect(fetch).not.toHaveBeenCalled();
  expect(document.body.textContent).toContain('优秀学生奖励');
  expect(document.body.textContent).not.toContain('已被使用');
  expect(usePetStore.getState().coins).toBe(260);
});

it('never sends CMP compensation codes over the network and leaves rewards unchanged', async () => {
  const request = vi.fn(() => Promise.reject(new Error('network must not be used')));
  vi.stubGlobal('fetch', request);
  await enter('cmp-test');
  await act(async () => { redeemButton().click(); });
  expect(request).not.toHaveBeenCalled();
  expect(document.body.textContent).toContain('在线补偿码已随班级绑定取消');
  expect(usePetStore.getState().coins).toBe(200);
  expect(localStorage.getItem('csp_used_comp_codes')).toBeNull();
});

it('sends no network request for arbitrary codes either', async () => {
  const request = vi.fn();
  vi.stubGlobal('fetch', request);
  await enter('UNKNOWN-1');
  await act(async () => { redeemButton().click(); });
  expect(request).not.toHaveBeenCalled();
});
