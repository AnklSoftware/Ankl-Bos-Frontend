import { useCallback } from 'react';
import type {
  PaletteSources,
  PaletteSourcesInput,
  PaletteCatalogSection,
} from '@librechat/chat/react';
import type { ChangeEvent, Ref, RefObject } from 'react';
import type { TToolFavoriteType, TFile } from 'librechat-data-provider';
import type { PaletteEntry } from '~/hooks/Input/usePaletteEntries';
import useToolFavorites from '~/hooks/Input/useToolFavorites';
import { useMCPRefresh } from '~/hooks/MCP/useMCPRefresh';
import { useBadgeRowContext } from '~/Providers';
import Catalog from './Catalog';

// [ANKL] Native file-upload is removed from the `+` palette. In ANKL the only
// attach control is the dataset-ingest paperclip (see `AnklIngestButton`), which
// routes uploads through the ANKL ingest BFF; the LibreChat-native upload
// destinations (local machine, image, file-search, code env, SharePoint) and the
// recent-files list went nowhere in our product, so they are neutralized here
// rather than offered as dead ends. The palette keeps its real product surfaces:
// tools, skills and MCP servers. We no longer build `useAttachItems` /
// `useRecentFiles` at all, and we drop the `'files'` catalog section.
/** The sections `Catalog` lists in full behind their "Show all" button. */
const CATALOGS: readonly PaletteCatalogSection[] = ['skill', 'mcp'];

/** [ANKL] A stable no-op file input ref: native upload is disabled, so nothing mounts it. */
const ANKL_NO_FILE_INPUT: RefObject<HTMLInputElement> = { current: null };
/** [ANKL] Stable empty collections so the palette's row list is not rebuilt each render. */
const ANKL_NO_ATTACH: readonly never[] = [];
const ANKL_NO_FILES: readonly TFile[] = [];

/**
 * Favorites, upload destinations, recent files and the dialogs the palette hands off to.
 * The package draws the list; these reads stay here because they are the app's queries,
 * permissions and file pickers.
 */
export function usePaletteSources(input: PaletteSourcesInput): PaletteSources {
  const context = useBadgeRowContext();
  const mcpManager = context?.mcpServerManager;
  const configDialogOpen = mcpManager?.getConfigDialogProps()?.isOpen === true;
  /* The MCP catalog shows the same live statuses as the palette rows, so it keeps the refresh
     running after the palette hands over to it. */
  useMCPRefresh({
    enabled:
      (input.open || configDialogOpen || input.catalog === 'mcp') &&
      (mcpManager?.availableMCPServers.length ?? 0) > 0,
  });
  const favorites = useToolFavorites();
  const toggle = useCallback(
    (itemType: string, itemId: string) =>
      favorites.toggleFavorite(itemType as TToolFavoriteType, itemId),
    [favorites],
  );

  // [ANKL] Native upload removed: no attach entries, no recent files, a no-op
  // file input, and a no-op `attachFile`. The palette now only lists tools,
  // skills and MCP. Dataset attach lives on the ANKL ingest paperclip instead.
  return {
    favorites: true,
    favoriteKeys: favorites.keys,
    toggleFavorite: toggle,
    attachEntries: ANKL_NO_ATTACH,
    fileInputRef: ANKL_NO_FILE_INPUT as Ref<HTMLInputElement>,
    onFileChange: (_event: ChangeEvent<HTMLInputElement>) => undefined,
    recentFiles: ANKL_NO_FILES,
    attachFile: (_file: TFile) => undefined,
    catalogs: CATALOGS,
    overlays: (
      <Catalog
        section={input.catalog}
        onClose={input.closeCatalog}
        entries={input.entries as PaletteEntry[]}
        returnFocusRef={input.catalogReturnRef}
        // [ANKL] Native attach removed; the files catalog is no longer offered,
        // so this handoff only ever closes the (skill/mcp) catalog.
        onAttach={() => input.closeCatalog()}
      />
    ),
  };
}
