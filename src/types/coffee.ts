export type TabId = 'peta' | 'catat' | 'riwayat' | 'statistik';

export interface CafeSpot {
  id: string;
  name: string;
  lat: number;
  lng: number;
  address?: string;
  businessStatus?: string;
  distanceMeters?: number;
}

export interface CoffeeLog {
  id: string;
  cafeName: string;
  drink: string;
  price: number;
  rating: number;
  notes: string;
  date: string; // YYYY-MM-DD (tanpa koordinat lokasi)
  photoDataUrl?: string;
  createdAt: number;
  updatedAt: number;
}

export type ShareTemplate = 'minimal' | 'struk' | 'stiker';
export type ShareRatio = '9:16' | '1:1';

export interface CoffeeBadge {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  progressCurrent: number;
  progressTarget: number;
  unit: string;
}
