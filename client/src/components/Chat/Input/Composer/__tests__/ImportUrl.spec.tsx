import React from 'react';
import { renderHook, act, render, screen } from '@testing-library/react';
import type { PaletteSourcesInput } from '@librechat/chat/react';
import { usePaletteSources } from '../sources';

const mockLive = { value: true };
jest.mock('~/components/Ankl/api/anklClient', () => ({
  get ANKL_LIVE() {
    return mockLive.value;
  },
}));
jest.mock('~/components/Ankl/ImportDialog', () => ({
  __esModule: true,
  default: ({ open }: { open: boolean }) =>
    open ? <div role="dialog" aria-label="import" /> : null,
}));
jest.mock('@librechat/client', () => ({ useToastContext: () => ({ showToast: jest.fn() }) }));
jest.mock('~/components/SharePoint', () => ({ SharePointPickerDialog: () => null }));
jest.mock('../Catalog', () => ({ __esModule: true, default: () => null }));
jest.mock('~/hooks/Input/useToolFavorites', () => ({
  __esModule: true,
  default: () => ({ keys: new Set(), toggleFavorite: jest.fn() }),
}));
jest.mock('~/hooks/Input/useRecentFiles', () => ({
  __esModule: true,
  default: () => ({ files: [], attach: jest.fn() }),
}));
jest.mock('~/hooks/Input/useAttachItems', () => {
  const entries: unknown[] = [];
  return {
    __esModule: true,
    default: () => ({ entries, inputRef: { current: null }, onFileChange: jest.fn() }),
  };
});
jest.mock('~/hooks/MCP/useMCPRefresh', () => ({ useMCPRefresh: jest.fn() }));
jest.mock('~/Providers', () => ({
  useBadgeRowContext: () => undefined,
  useChatFormContext: () => ({ getValues: () => '', setValue: jest.fn() }),
}));
jest.mock('~/hooks', () => ({ useLocalize: () => (key: string) => key }));

const input = {
  index: 0,
  mounted: true,
  open: true,
  search: '',
  canAttach: true,
  catalog: null,
  files: new Map(),
  entries: [],
} as unknown as PaletteSourcesInput;

describe('composer import from URL', () => {
  it('is hidden outside live mode', () => {
    mockLive.value = false;
    const { result } = renderHook(() => usePaletteSources(input));
    expect(result.current.attachEntries).toHaveLength(0);
  });

  it('opens the import dialog when live', () => {
    mockLive.value = true;
    const { result } = renderHook(() => usePaletteSources(input));
    expect(result.current.attachEntries.map((e) => e.label)).toEqual(['com_ankl_import_open']);
    const view = render(<>{result.current.overlays}</>);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => result.current.attachEntries[0].onSelect());
    view.rerender(<>{result.current.overlays}</>);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
