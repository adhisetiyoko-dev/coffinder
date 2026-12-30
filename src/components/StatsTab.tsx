import { Award, Check, Coffee, Flame, Lock, Store, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CoffeeLog } from '../types/coffee';
import { computeCoffeeStats, formatRupiah } from '../utils/stats';

interface StatsTabProps {
  logs: CoffeeLog[];
  onGoToAdd: () => void;
}

export function StatsTab({ logs, onGoToAdd }: StatsTabProps) {
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly');
  const stats = useMemo(() => computeCoffeeStats(logs), [logs]);

  const activeSummary = period === 'weekly' ? stats.weekly : stats.monthly;
  const maxBarCount = Math.max(1, ...activeSummary.bars.map((b) => b.count));

  const unlockedCount = stats.badges.filter((b) => b.unlocked).length;

  return (
    <div className="h-full overflow-y-auto px-4 py-5 lg:px-8 lg:py-8">
      <div className="max-w-5xl mx-auto space-y-6 pb-6">
        {/* Header & Segmented Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#1C1613]">Statistik Ngopi</h1>
            <p className="mt-0.5 text-sm text-[#6E6259]">
              Ringkasan kebiasaan ngopi, pengeluaran, streak, dan lencana pencapaian.
            </p>
          </div>

          <div className="inline-grid grid-cols-2 p-1 rounded-xl bg-[#EFE9E0] self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setPeriod('weekly')}
              className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                period === 'weekly'
                  ? 'bg-white text-[#1C1613] shadow-xs'
                  : 'text-[#6E6259] hover:text-[#1C1613]'
              }`}
            >
              Minggu Ini
            </button>
            <button
              type="button"
              onClick={() => setPeriod('monthly')}
              className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                period === 'monthly'
                  ? 'bg-white text-[#1C1613] shadow-xs'
                  : 'text-[#6E6259] hover:text-[#1C1613]'
              }`}
            >
              Bulan Ini
            </button>
          </div>
        </div>

        {logs.length === 0 ? (
          <div className="rounded-2xl border border-[#E8E0D5] bg-white p-8 text-center space-y-3">
            <p className="font-display text-lg font-bold text-[#1C1613]">
              Statistik masih kosong
            </p>
            <p className="text-sm text-[#6E6259] max-w-md mx-auto">
              Catat kunjungan ngopi pertamamu untuk melihat pengeluaran mingguan, kafe favorit, dan streak harian.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={onGoToAdd}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#C85A17] text-white text-sm font-semibold hover:bg-[#B44B10] transition-colors"
              >
                Catat Ngopi Sekarang
              </button>
            </div>
          </div>
        ) : null}

        {/* Kartu Ringkasan Utama */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-2xl border border-[#E8E0D5] bg-white p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#7A6C62]">
              <span>Kunjungan</span>
              <Coffee className="h-4 w-4 text-[#C85A17]" />
            </div>
            <p className="font-mono-num text-2xl font-bold text-[#1C1613]">
              {activeSummary.visitCount}
            </p>
            <p className="text-xs text-[#6E6259] tabular-nums">
              {period === 'weekly' ? 'Minggu ini' : 'Bulan ini'} · {stats.totalLogs} total
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D5] bg-white p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#7A6C62]">
              <span>Pengeluaran</span>
              <Wallet className="h-4 w-4 text-[#C85A17]" />
            </div>
            <p className="font-mono-num text-xl sm:text-2xl font-bold text-[#1C1613] truncate">
              {formatRupiah(activeSummary.totalSpent)}
            </p>
            <p className="text-xs text-[#6E6259] font-mono-num truncate">
              Rata-rata {formatRupiah(activeSummary.averageSpent)}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D5] bg-white p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#7A6C62]">
              <span>Streak Aktif</span>
              <Flame className="h-4 w-4 text-[#C85A17]" />
            </div>
            <p className="font-mono-num text-2xl font-bold text-[#1C1613]">
              {stats.currentStreak} <span className="text-sm font-normal text-[#6E6259]">hari</span>
            </p>
            <p className="text-xs text-[#6E6259] tabular-nums">
              Rekor terpanjang: {stats.longestStreak} hari
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D5] bg-white p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#7A6C62]">
              <span>Kafe Favorit</span>
              <Store className="h-4 w-4 text-[#C85A17]" />
            </div>
            <p className="font-display text-base sm:text-lg font-bold text-[#1C1613] truncate">
              {activeSummary.favoriteCafe ? activeSummary.favoriteCafe.name : '—'}
            </p>
            <p className="text-xs text-[#6E6259] tabular-nums truncate">
              {activeSummary.favoriteCafe
                ? `${activeSummary.favoriteCafe.count}x kunjungan`
                : 'Belum ada kunjungan'}
            </p>
          </div>
        </div>

        {/* Grafik Batang Aktivitas + Sorotan Minuman */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-4">
          <div className="rounded-2xl border border-[#E8E0D5] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-[#1C1613]">
                  {period === 'weekly' ? 'Ritme Ngopi Minggu Ini' : 'Ritme Ngopi Bulan Ini'}
                </h2>
                <p className="text-xs text-[#6E6259]">
                  Jumlah gelas tercatat per {period === 'weekly' ? 'hari' : 'pekan'}
                </p>
              </div>
              <span className="font-mono-num text-xs text-[#7A6C62]">
                {activeSummary.visitCount} gelas
              </span>
            </div>

            <div className="h-40 flex items-end justify-between gap-2 pt-4">
              {activeSummary.bars.map((bar) => {
                const heightPct = bar.count > 0 ? Math.max(14, Math.round((bar.count / maxBarCount) * 100)) : 4;
                return (
                  <div key={bar.label} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                    <span className="font-mono-num text-[11px] font-semibold text-[#5C5048]">
                      {bar.count > 0 ? bar.count : ''}
                    </span>
                    <div className="w-full max-w-[44px] flex-1 flex items-end justify-center">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full rounded-t-lg transition-all duration-200 ${
                          bar.count > 0 ? 'bg-[#C85A17]' : 'bg-[#EFE9E0]'
                        }`}
                        title={`${bar.label}: ${bar.count} kunjungan (${formatRupiah(bar.spent)})`}
                      />
                    </div>
                    <span className="text-[11px] text-[#6E6259] whitespace-nowrap">{bar.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Perbandingan Mingguan vs Bulanan & Minuman Favorit */}
          <div className="rounded-2xl border border-[#E8E0D5] bg-white p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <h2 className="font-display text-base font-bold text-[#1C1613]">Sorotan Periode</h2>
              <div className="divide-y divide-[#F0EAE1] text-sm">
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-[#6E6259]">Minuman terfavorit</span>
                  <span className="font-semibold text-[#1C1613] truncate max-w-[170px]">
                    {activeSummary.favoriteDrink ? activeSummary.favoriteDrink.name : '—'}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-[#6E6259]">Total minggu ini</span>
                  <span className="font-mono-num font-semibold text-[#1C1613]">
                    {formatRupiah(stats.weekly.totalSpent)}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-[#6E6259]">Total bulan ini</span>
                  <span className="font-mono-num font-semibold text-[#1C1613]">
                    {formatRupiah(stats.monthly.totalSpent)}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-[#6E6259]">Kafe unik dikunjungi</span>
                  <span className="font-mono-num font-semibold text-[#1C1613]">
                    {stats.uniqueCafes} tempat
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Lencana / Badge Ngopi */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-[#C85A17]" />
              <h2 className="font-display text-lg font-bold text-[#1C1613]">Lencana Ngopi</h2>
            </div>
            <span className="font-mono-num text-xs text-[#6E6259]">
              {unlockedCount}/{stats.badges.length} terbuka
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {stats.badges.map((badge) => {
              const pct = Math.min(
                100,
                Math.round((badge.progressCurrent / badge.progressTarget) * 100)
              );
              return (
                <div
                  key={badge.id}
                  className={`rounded-2xl border p-4 space-y-2.5 ${
                    badge.unlocked
                      ? 'border-[#E2B593] bg-white'
                      : 'border-[#E8E0D5] bg-[#FCFBF9] opacity-85'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[#1C1613]">{badge.title}</h3>
                      <p className="text-xs text-[#6E6259] mt-0.5">{badge.description}</p>
                    </div>
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-xl shrink-0 ${
                        badge.unlocked
                          ? 'bg-[#FDF4EC] text-[#C85A17]'
                          : 'bg-[#EFE9E0] text-[#8A7C71]'
                      }`}
                    >
                      {badge.unlocked ? <Check className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="h-1.5 w-full rounded-full bg-[#EFE9E0] overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full ${
                          badge.unlocked ? 'bg-[#C85A17]' : 'bg-[#B6A99C]'
                        }`}
                      />
                    </div>
                    <p className="font-mono-num text-[11px] text-[#7A6C62]">
                      {badge.progressCurrent}/{badge.progressTarget} {badge.unit}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
