export const CATEGORY_ICON_REGISTRY: Record<string, string[]> = {
  bed: ['M3 7h18v10H3z', 'M7 7V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v2', 'M5 17v2M19 17v2'],
  sofa: ['M4 11v4h16v-4', 'M6 11V8a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3', 'M4 15v2M20 15v2'],
  chair: ['M7 4h10v8H7z', 'M7 12v8M17 12v8M7 16h10'],
  door: ['M6 3h12v18H6z', 'M15 12h.01'],
  curtain: ['M4 3h16', 'M6 3v16a2 2 0 0 0 2 2', 'M18 3v16a2 2 0 0 1-2 2', 'M12 3v18'],
  floor: ['M3 5h18v14H3z', 'M3 12h18M12 5v14'],
  wallpaper: ['M5 3h14v18H5z', 'M8 7h8M8 11h8M8 15h5'],
  gypsum: ['M4 4h16v16H4z', 'M4 10h16M10 4v16'],
  'tv-unit': ['M4 6h16v10H4z', 'M8 16v2M16 16v2M7 20h10'],
  table: ['M3 8h18M6 8v10M18 8v10M9 18h6'],
  tent: ['M12 4l8 16H4z', 'M12 4v16'],
  marble: ['M4 4h16v16H4z', 'M7 17c2-3 4-4 7-5s4-3 3-5'],
  video: ['M4 6h11v12H4z', 'M15 10l5-2v8l-5-2z'],
  design: ['M12 3l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z'],
  'default-category': ['M4 6h16v12H4z', 'M4 10h16M9 10v8'],
};

export const DEFAULT_CATEGORY_ICON_KEY = 'default-category';

export function resolveCategoryIconPaths(iconKey: string | null | undefined): string[] {
  if (!iconKey) {
    return CATEGORY_ICON_REGISTRY[DEFAULT_CATEGORY_ICON_KEY];
  }

  return CATEGORY_ICON_REGISTRY[iconKey] ?? CATEGORY_ICON_REGISTRY[DEFAULT_CATEGORY_ICON_KEY];
}
