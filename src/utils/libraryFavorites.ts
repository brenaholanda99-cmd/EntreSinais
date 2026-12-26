function getFavoritesStorageKey(uid?: string): string {
  return `entresinais_bib_favorites_v1_${uid || 'local'}`;
}

export function readLibraryFavorites(uid?: string): string[] {
  try {
    const raw = localStorage.getItem(getFavoritesStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function writeLibraryFavorites(uid: string | undefined, ids: string[]): void {
  try {
    localStorage.setItem(getFavoritesStorageKey(uid), JSON.stringify(ids));
  } catch {
    // Ignora erro de armazenamento em modo privado restrito
  }
}
