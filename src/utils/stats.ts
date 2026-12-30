import type { CoffeeBadge, CoffeeLog } from '../types/coffee';

const MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const DAYS_SHORT_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export function getTodayInputDate(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateId(yyyyMmDd: string): string {
  const parts = yyyyMmDd.split('-').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return yyyyMmDd;
  }
  const [year, month, day] = parts;
  const monthLabel = MONTHS_ID[month - 1] ?? String(month);
  return `${day} ${monthLabel} ${year}`;
}

export function formatRupiah(amount: number): string {
  const safe = Math.max(0, Math.round(amount));
  return `Rp ${safe.toLocaleString('id-ID')}`;
}

function parseLocalDate(yyyyMmDd: string): Date | null {
  const parts = yyyyMmDd.split('-').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setHours(0, 0, 0, 0);
  return d;
}

function toDayNumber(date: Date): number {
  const utc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor(utc / 86_400_000);
}

function getMondayOfWeek(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  const day = copy.getDay(); // 0 = Min, 1 = Sen
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

export interface PeriodSummary {
  visitCount: number;
  totalSpent: number;
  averageSpent: number;
  averageRating: number;
  favoriteCafe: { name: string; count: number } | null;
  favoriteDrink: { name: string; count: number } | null;
  bars: Array<{ label: string; count: number; spent: number }>;
}

export interface CoffeeStats {
  weekly: PeriodSummary;
  monthly: PeriodSummary;
  totalLogs: number;
  uniqueCafes: number;
  currentStreak: number;
  longestStreak: number;
  badges: CoffeeBadge[];
}

function summarizeBucket(logs: CoffeeLog[]): Omit<PeriodSummary, 'bars'> {
  if (logs.length === 0) {
    return {
      visitCount: 0,
      totalSpent: 0,
      averageSpent: 0,
      averageRating: 0,
      favoriteCafe: null,
      favoriteDrink: null,
    };
  }

  let totalSpent = 0;
  let totalRating = 0;
  const cafeCounts = new Map<string, { label: string; count: number }>();
  const drinkCounts = new Map<string, { label: string; count: number }>();

  for (const log of logs) {
    totalSpent += log.price;
    totalRating += log.rating;

    const cafeKey = log.cafeName.trim().toLowerCase();
    if (cafeKey) {
      const existing = cafeCounts.get(cafeKey);
      cafeCounts.set(cafeKey, {
        label: existing ? existing.label : log.cafeName.trim(),
        count: (existing?.count ?? 0) + 1,
      });
    }

    const drinkKey = log.drink.trim().toLowerCase();
    if (drinkKey) {
      const existing = drinkCounts.get(drinkKey);
      drinkCounts.set(drinkKey, {
        label: existing ? existing.label : log.drink.trim(),
        count: (existing?.count ?? 0) + 1,
      });
    }
  }

  const topCafe = Array.from(cafeCounts.values()).sort((a, b) => b.count - a.count)[0] ?? null;
  const topDrink = Array.from(drinkCounts.values()).sort((a, b) => b.count - a.count)[0] ?? null;

  return {
    visitCount: logs.length,
    totalSpent,
    averageSpent: Math.round(totalSpent / logs.length),
    averageRating: Number((totalRating / logs.length).toFixed(1)),
    favoriteCafe: topCafe ? { name: topCafe.label, count: topCafe.count } : null,
    favoriteDrink: topDrink ? { name: topDrink.label, count: topDrink.count } : null,
  };
}

export function computeCoffeeStats(logs: CoffeeLog[], now = new Date()): CoffeeStats {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const todayDayNum = toDayNumber(today);

  // Minggu ini (Senin - Minggu)
  const monday = getMondayOfWeek(today);
  const mondayDayNum = toDayNumber(monday);
  const sundayDayNum = mondayDayNum + 6;

  // Bulan ini
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth();

  const weeklyLogs: CoffeeLog[] = [];
  const monthlyLogs: CoffeeLog[] = [];
  const uniqueDayNums = new Set<number>();
  const uniqueCafesSet = new Set<string>();
  let logsWithNotesAndPhoto = 0;

  const dailyBuckets = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return {
      label: DAYS_SHORT_ID[d.getDay()],
      count: 0,
      spent: 0,
    };
  });

  const weeklyOfMonthBuckets = [
    { label: 'Mg 1', count: 0, spent: 0 },
    { label: 'Mg 2', count: 0, spent: 0 },
    { label: 'Mg 3', count: 0, spent: 0 },
    { label: 'Mg 4+', count: 0, spent: 0 },
  ];

  for (const log of logs) {
    const cafeNorm = log.cafeName.trim().toLowerCase();
    if (cafeNorm) uniqueCafesSet.add(cafeNorm);
    if (log.notes.trim().length > 0 && Boolean(log.photoDataUrl)) {
      logsWithNotesAndPhoto += 1;
    }

    const parsed = parseLocalDate(log.date);
    if (!parsed) continue;
    const dayNum = toDayNumber(parsed);
    uniqueDayNums.add(dayNum);

    if (dayNum >= mondayDayNum && dayNum <= sundayDayNum) {
      weeklyLogs.push(log);
      const offset = dayNum - mondayDayNum;
      if (dailyBuckets[offset]) {
        dailyBuckets[offset].count += 1;
        dailyBuckets[offset].spent += log.price;
      }
    }

    if (parsed.getFullYear() === currentYear && parsed.getMonth() === currentMonth) {
      monthlyLogs.push(log);
      const weekIndex = Math.min(3, Math.floor((parsed.getDate() - 1) / 7));
      weeklyOfMonthBuckets[weekIndex].count += 1;
      weeklyOfMonthBuckets[weekIndex].spent += log.price;
    }
  }

  // Hitung streak beruntun (hari ini atau kemarin masih dihitung aktif)
  const sortedDays = Array.from(uniqueDayNums).sort((a, b) => a - b);
  let longestStreak = 0;
  let running = 0;
  let prevDay: number | null = null;

  for (const day of sortedDays) {
    if (prevDay !== null && day === prevDay + 1) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) {
      longestStreak = running;
    }
    prevDay = day;
  }

  let currentStreak = 0;
  let cursor = uniqueDayNums.has(todayDayNum)
    ? todayDayNum
    : uniqueDayNums.has(todayDayNum - 1)
      ? todayDayNum - 1
      : -1;

  while (cursor !== -1 && uniqueDayNums.has(cursor)) {
    currentStreak += 1;
    cursor -= 1;
  }

  const weeklySummary = summarizeBucket(weeklyLogs);
  const monthlySummary = summarizeBucket(monthlyLogs);

  const badges: CoffeeBadge[] = [
    {
      id: 'first-sip',
      title: 'Tegukan Pertama',
      description: 'Catat kunjungan ngopi pertamamu',
      unlocked: logs.length >= 1,
      progressCurrent: Math.min(logs.length, 1),
      progressTarget: 1,
      unit: 'log',
    },
    {
      id: 'cafe-explorer',
      title: 'Penjelajah Kafe',
      description: 'Kunjungi 3 kafe yang berbeda',
      unlocked: uniqueCafesSet.size >= 3,
      progressCurrent: Math.min(uniqueCafesSet.size, 3),
      progressTarget: 3,
      unit: 'kafe',
    },
    {
      id: 'streak-3',
      title: 'Tiga Hari Berturut',
      description: 'Jaga streak ngopi 3 hari tanpa putus',
      unlocked: longestStreak >= 3,
      progressCurrent: Math.min(longestStreak, 3),
      progressTarget: 3,
      unit: 'hari',
    },
    {
      id: 'weekly-5',
      title: 'Minggu Produktif',
      description: 'Catat 5 kunjungan dalam minggu ini',
      unlocked: weeklySummary.visitCount >= 5,
      progressCurrent: Math.min(weeklySummary.visitCount, 5),
      progressTarget: 5,
      unit: 'log',
    },
    {
      id: 'curator',
      title: 'Kurator Rasa',
      description: 'Tambahkan foto dan catatan di 3 log',
      unlocked: logsWithNotesAndPhoto >= 3,
      progressCurrent: Math.min(logsWithNotesAndPhoto, 3),
      progressTarget: 3,
      unit: 'log',
    },
    {
      id: 'collector-10',
      title: 'Kolektor Sepuluh',
      description: 'Kumpulkan total 10 catatan ngopi',
      unlocked: logs.length >= 10,
      progressCurrent: Math.min(logs.length, 10),
      progressTarget: 10,
      unit: 'log',
    },
  ];

  return {
    weekly: { ...weeklySummary, bars: dailyBuckets },
    monthly: { ...monthlySummary, bars: weeklyOfMonthBuckets },
    totalLogs: logs.length,
    uniqueCafes: uniqueCafesSet.size,
    currentStreak,
    longestStreak,
    badges,
  };
}
