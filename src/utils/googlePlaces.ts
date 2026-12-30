import type { CafeSpot } from '../types/coffee';

const SESSION_CACHE_TTL_MS = 10 * 60 * 1000;

interface CachedSearchEntry {
  timestamp: number;
  cafes: CafeSpot[];
}

const sessionSearchCache: Record<string, CachedSearchEntry> = {};

export function getGoogleMapsApiKey(): string {
  const viteKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const runtimeKey = import.meta.env.VITE_RUNTIME_GOOGLE_MAPS_API_KEY as string | undefined;
  return (viteKey || runtimeKey || '').trim();
}

export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function formatDistanceId(meters?: number): string {
  if (typeof meters !== 'number' || !Number.isFinite(meters)) return '';
  if (meters < 1000) {
    return `${meters} m`;
  }
  const km = (meters / 1000).toFixed(1).replace('.', ',');
  return `${km} km`;
}

export function isGoogleMapsQuotaError(err: unknown): boolean {
  if (!err) return false;
  const msg = err instanceof Error ? err.message : String(err);
  const upper = msg.toUpperCase();
  return (
    upper.includes('OVER_QUERY_LIMIT') ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('OVERQUOTAMAPERROR') ||
    upper.includes('QUOTA') ||
    upper.includes('429')
  );
}

export function notifyQuotaIfNeeded(err: unknown): boolean {
  if (isGoogleMapsQuotaError(err)) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return true;
  }
  return false;
}

export function getPlacesSessionCache(key: string): CafeSpot[] | null {
  const entry = sessionSearchCache[key];
  if (!entry) return null;
  if (Date.now() - entry.timestamp > SESSION_CACHE_TTL_MS) {
    delete sessionSearchCache[key];
    return null;
  }
  return entry.cafes;
}

export function setPlacesSessionCache(key: string, cafes: CafeSpot[]): void {
  const keys = Object.keys(sessionSearchCache);
  if (keys.length >= 12) {
    delete sessionSearchCache[keys[0]];
  }
  sessionSearchCache[key] = {
    timestamp: Date.now(),
    cafes,
  };
}
