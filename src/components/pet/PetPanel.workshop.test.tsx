// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';

vi.mock('./PetSprite', () => ({ default: () => <div /> }));
vi.mock('./HatchPanel', () => ({ default: () => <div /> }));
vi.mock('./RaisingGuide', () => ({ default: () => <div /> }));
vi.mock('./PetSettings', () => ({ default: () => <div /> }));
vi.mock('./PetStatus', () => ({ default: () => <div /> }));
vi.mock('./CeremonyModal', () => ({ default: () => null }));
vi.mock('./ModalPortal', () => ({ default: () => null }));
vi.mock('./ShopPanel', () => ({ ShopPanel: () => <div /> }));
vi.mock('./WorkshopShop', () => ({ WorkshopShop: () => <div data-testid="workshop-content">工坊精灵列表</div> }));
vi.mock('../../lib/tauriEvents', () => ({ safeListen: () => () => {} }));

import PetPanel from './PetPanel';
import { usePetStore } from '../../stores/petStore';

it('shows workshop tab without class code and removes wish wall tab', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  localStorage.clear();
  usePetStore.setState({
    loaded: true,
    ownedPets: [{ petId: 'p1', speciesId: 'capi', petName: '卡皮', level: 3, exp: 0 } as any],
    activePetId: 'p1',
  });
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(<MemoryRouter><PetPanel /></MemoryRouter>));
  const labels = [...host.querySelectorAll('button.pet-tab')].map(b => b.textContent?.trim());
  expect(labels.some(t => t?.includes('工坊'))).toBe(true);
  expect(labels.some(t => t?.includes('许愿'))).toBe(false);
  const workshopBtn = [...host.querySelectorAll('button.pet-tab')].find(b => b.textContent?.includes('工坊'))!;
  await act(async () => (workshopBtn as HTMLButtonElement).click());
  expect(host.textContent).toContain('工坊精灵列表');
  await act(async () => root.unmount());
  host.remove();
});
