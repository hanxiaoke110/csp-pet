// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clearClassAccessCache, useClassAccess } from './ClassAccessGate';

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  localStorage.clear();
});
afterEach(() => { vi.unstubAllGlobals(); });

it('allows protected pages immediately without calling the class validation API', async () => {
  localStorage.setItem('csp_class_code', 'OLD-CLASS');
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  let result: ReturnType<typeof useClassAccess> | null = null;
  function Probe() {
    result = useClassAccess(true);
    return <div>{result.isAllowed ? 'ok' : 'locked'}</div>;
  }
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(<Probe />));
  expect(host.textContent).toBe('ok');
  await act(async () => { expect(await result!.ensure()).toEqual({ ok: true, message: '' }); });
  expect(fetchMock).not.toHaveBeenCalled();
  await act(async () => root.unmount());
  host.remove();
});

it('clears legacy class and student info cache keys', () => {
  localStorage.setItem('csp_class_code', 'A');
  localStorage.setItem('csp_student_name', '张三');
  localStorage.setItem('csp_student_phone', '138');
  clearClassAccessCache();
  expect(localStorage.getItem('csp_class_code')).toBeNull();
  expect(localStorage.getItem('csp_student_name')).toBeNull();
  expect(localStorage.getItem('csp_student_phone')).toBeNull();
});
