import type { ThemeDefinition, IThemeRGB } from 'librechat-data-provider';

/**
 * ANKL_BOS brand theme — the ANKL-branded product surface.
 *
 * Palette: Dark Navy / Light Grey / White, with a bright navy-cyan accent for
 * primary actions and focus. This is a data-only {@link ThemeDefinition} in the
 * exact shape the engine applies ({@link clickHouseTheme} is the reference), so
 * it repaints the app from CSS custom properties alone — no component reads it by
 * name and LibreChat's bundled defaults are untouched.
 *
 * Both maps are intentionally PARTIAL. `resolveTheme` (packages/data-provider
 * src/themes/registry.ts) spreads these over LibreChat's `darkTheme` /
 * `defaultTheme`, so every token we do not name falls back to the stock value.
 * We paint only the roles that carry the ANKL identity — canvas, surfaces, text,
 * borders, the accent/submit/focus family, and the brand hue — and let the long
 * tail (status colors, syntax, file-type icons, chart series) inherit, which
 * keeps the overlay small and easy to re-merge against upstream LibreChat.
 *
 * ANKL runs dark-by-default (see the boot fallback in client/index.html and
 * `getInitialTheme` in ThemeProvider), so the dark map is the primary surface the
 * customer sees; the light map is the same identity on a light-grey canvas.
 *
 * Reference hues (R G B triples, as the engine expects):
 *   Dark Navy      #0B1221  → 11 18 33     (dark canvas / primary surface)
 *   Navy panel     #111A2E  → 17 26 46     (dark raised surface)
 *   Navy elevated  #18233B  → 24 35 59     (dark hover / secondary)
 *   Accent (cyan)  #3B82F6  → 59 130 246   (primary action, focus, links)
 *   Accent hover   #60A5FA  → 96 165 250
 *   White          #FFFFFF  → 255 255 255
 *   Light grey     #F4F6F9  → 244 246 249  (light canvas)
 */

export const anklLightTheme: IThemeRGB = {
  // Brand
  'rgb-brand-purple': '59 130 246', // ANKL accent (navy-cyan), replacing the stock purple

  // Canvas & surfaces (White on Light Grey)
  'rgb-page-canvas': '255 255 255', // #ffffff
  'rgb-surface-primary': '255 255 255', // #ffffff
  'rgb-surface-primary-alt': '255 255 255', // #ffffff
  'rgb-surface-chat': '255 255 255', // #ffffff
  'rgb-surface-canvas': '255 255 255', // #ffffff
  'rgb-surface-sidebar': '244 246 249', // #f4f6f9 (light grey)
  'rgb-surface-secondary': '244 246 249', // #f4f6f9
  'rgb-surface-tertiary': '237 240 245', // #edf0f5
  'rgb-surface-active': '229 234 242', // #e5eaf2
  'rgb-surface-hover': '237 240 245', // #edf0f5
  'rgb-header-primary': '255 255 255', // #ffffff

  // Text (dark navy ink)
  'rgb-text-primary': '11 18 33', // #0b1221
  'rgb-text-secondary': '51 65 92', // #33415c
  'rgb-text-tertiary': '100 116 139', // #64748b

  // Accent / primary action / focus (navy-cyan)
  'rgb-accent-primary': '59 130 246', // #3b82f6
  'rgb-accent-primary-hover': '37 99 235', // #2563eb
  'rgb-surface-submit': '59 130 246', // #3b82f6
  'rgb-surface-submit-hover': '37 99 235', // #2563eb
  'rgb-button-primary': '59 130 246', // #3b82f6
  'rgb-button-primary-hover': '37 99 235', // #2563eb
  'rgb-ring-primary': '59 130 246', // #3b82f6
  'rgb-focus-outline': '59 130 246', // #3b82f6
  'rgb-focus-control': '59 130 246', // #3b82f6

  // Links
  'rgb-link': '37 99 235', // #2563eb
  'rgb-link-hover': '29 78 216', // #1d4ed8
  'rgb-link-inline': '37 99 235', // #2563eb

  // Borders
  'rgb-border-light': '226 232 240', // #e2e8f0
  'rgb-border-medium': '214 222 233', // #d6dee9
  'rgb-border-heavy': '148 163 184', // #94a3b8
};

export const anklDarkTheme: IThemeRGB = {
  // Brand
  'rgb-brand-purple': '96 165 250', // ANKL accent (navy-cyan) on dark

  // Canvas & surfaces (Dark Navy)
  'rgb-page-canvas': '11 18 33', // #0b1221
  'rgb-surface-primary': '11 18 33', // #0b1221
  'rgb-surface-primary-alt': '11 18 33', // #0b1221
  'rgb-surface-chat': '11 18 33', // #0b1221
  'rgb-surface-canvas': '11 18 33', // #0b1221
  'rgb-surface-sidebar': '9 15 28', // #090f1c (a step below the canvas)
  'rgb-surface-secondary': '17 26 46', // #111a2e
  'rgb-surface-tertiary': '24 35 59', // #18233b
  'rgb-surface-active': '30 43 71', // #1e2b47
  'rgb-surface-hover': '24 35 59', // #18233b
  'rgb-surface-dialog': '17 26 46', // #111a2e
  'rgb-surface-menu': '17 26 46', // #111a2e
  'rgb-surface-popover': '17 26 46', // #111a2e
  'rgb-header-primary': '11 18 33', // #0b1221
  'rgb-surface-user-message': '24 35 59', // #18233b

  // Text (light grey / white on navy)
  'rgb-text-primary': '237 240 245', // #edf0f5
  'rgb-text-secondary': '181 191 207', // #b5bfcf
  'rgb-text-tertiary': '138 150 171', // #8a96ab

  // Accent / primary action / focus (navy-cyan)
  'rgb-accent-primary': '96 165 250', // #60a5fa
  'rgb-accent-primary-hover': '147 197 253', // #93c5fd
  'rgb-surface-submit': '59 130 246', // #3b82f6
  'rgb-surface-submit-hover': '96 165 250', // #60a5fa
  'rgb-button-primary': '59 130 246', // #3b82f6
  'rgb-button-primary-hover': '96 165 250', // #60a5fa
  'rgb-ring-primary': '96 165 250', // #60a5fa
  'rgb-focus-outline': '96 165 250', // #60a5fa
  'rgb-focus-control': '96 165 250', // #60a5fa
  'rgb-text-inverted': '11 18 33', // #0b1221 (ink on the bright accent fill)

  // Links
  'rgb-link': '96 165 250', // #60a5fa
  'rgb-link-hover': '147 197 253', // #93c5fd
  'rgb-link-inline': '96 165 250', // #60a5fa

  // Borders
  // Lifted a step off the navy canvas so panel edges and the composer outline
  // actually read in dark mode: on #0b1221 the previous values measured ~1.3-2.0:1,
  // fainter than LibreChat's own dark borders. These keep the navy hue but clear a
  // visible separator (light ~1.7:1, medium ~2.3:1), with heavy over the 3:1 UI floor.
  'rgb-border-light': '44 60 92', // #2c3c5c
  'rgb-border-medium': '58 78 116', // #3a4e74
  'rgb-border-heavy': '82 104 146', // #526892
};

/**
 * The ANKL theme definition. Registered in `../themes/index.ts`, the client boot
 * map (`client/src/Providers/bootVersion.ts`) and the shared bundled-name list
 * (`librechat-data-provider` `theme.ts`), the same three places the ClickHouse
 * reference theme is wired, so `interface.theme: ankl` in librechat.yaml selects
 * it for every user.
 */
export const anklTheme: ThemeDefinition = Object.freeze({
  version: 1,
  name: 'ankl',
  modes: {
    light: { colors: anklLightTheme },
    dark: { colors: anklDarkTheme },
  },
});
