import type { XtreamCredentials } from "@/types/xtream";

const CREDENTIALS_KEY = "iptv_credentials";
const FAVORITES_KEY = "iptv_favorites";

export interface FavoriteItem {
  id: number;
  name: string;
  type: "live" | "movie" | "series";
  icon?: string;
}

export function saveCredentials(creds: XtreamCredentials): void {
  localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(creds));
}

export function loadCredentials(): XtreamCredentials | null {
  const raw = localStorage.getItem(CREDENTIALS_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as XtreamCredentials;
  } catch {
    return null;
  }
}

export function clearCredentials(): void {
  localStorage.removeItem(CREDENTIALS_KEY);
}

export function loadFavorites(): FavoriteItem[] {
  const raw = localStorage.getItem(FAVORITES_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as FavoriteItem[];
  } catch {
    return [];
  }
}

export function saveFavorites(favorites: FavoriteItem[]): void {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
}

export function addFavorite(item: FavoriteItem): FavoriteItem[] {
  const favorites = loadFavorites();
  if (!favorites.some((f) => f.id === item.id && f.type === item.type)) {
    favorites.push(item);
    saveFavorites(favorites);
  }
  return favorites;
}

export function removeFavorite(id: number, type: FavoriteItem["type"]): FavoriteItem[] {
  const favorites = loadFavorites().filter((f) => !(f.id === id && f.type === type));
  saveFavorites(favorites);
  return favorites;
}

export function isFavorite(id: number, type: FavoriteItem["type"]): boolean {
  return loadFavorites().some((f) => f.id === id && f.type === type);
}
