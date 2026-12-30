import type { CoffeeLog } from '../types/coffee';

const LOGS_STORAGE_KEY = 'coffinder_logs_v1';

export function loadCoffeeLogs(): { logs: CoffeeLog[]; error?: string } {
  try {
    const raw = window.localStorage.getItem(LOGS_STORAGE_KEY);
    if (!raw) {
      return { logs: [] };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return { logs: [] };
    }
    const validLogs: CoffeeLog[] = parsed
      .filter((item): item is CoffeeLog => {
        if (!item || typeof item !== 'object') return false;
        const candidate = item as Record<string, unknown>;
        return (
          typeof candidate.id === 'string' &&
          typeof candidate.cafeName === 'string' &&
          typeof candidate.drink === 'string' &&
          typeof candidate.date === 'string'
        );
      })
      .map((item) => ({
        id: String(item.id),
        cafeName: String(item.cafeName),
        drink: String(item.drink),
        price:
          typeof item.price === 'number' && Number.isFinite(item.price) && item.price >= 0
            ? item.price
            : 0,
        rating:
          typeof item.rating === 'number' && Number.isFinite(item.rating)
            ? Math.min(5, Math.max(1, Math.round(item.rating)))
            : 5,
        notes: typeof item.notes === 'string' ? item.notes : '',
        date: String(item.date),
        photoDataUrl: typeof item.photoDataUrl === 'string' ? item.photoDataUrl : undefined,
        createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
        updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
      }));

    return { logs: validLogs };
  } catch {
    return {
      logs: [],
      error: 'Gagal membaca riwayat dari penyimpanan peramban.',
    };
  }
}

export function saveCoffeeLogs(logs: CoffeeLog[]): { ok: boolean; error?: string } {
  try {
    window.localStorage.setItem(LOGS_STORAGE_KEY, JSON.stringify(logs));
    return { ok: true };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    if (isQuota) {
      return {
        ok: false,
        error:
          'Penyimpanan peramban penuh. Coba hapus foto pada catatan lama atau kurangi jumlah foto tersimpan.',
      };
    }
    return {
      ok: false,
      error: 'Tidak dapat menyimpan catatan ke penyimpanan peramban saat ini.',
    };
  }
}
