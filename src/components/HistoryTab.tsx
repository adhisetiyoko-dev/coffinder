import { Coffee, Edit3, Plus, Search, Share2, Star, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CoffeeLog } from '../types/coffee';
import { formatDateId, formatRupiah } from '../utils/stats';

interface HistoryTabProps {
  logs: CoffeeLog[];
  onEditLog: (log: CoffeeLog) => void;
  onDeleteLog: (id: string) => void;
  onOpenShareCard: (log: CoffeeLog) => void;
  onGoToAdd: () => void;
  onGoToMap: () => void;
}

export function HistoryTab({
  logs,
  onEditLog,
  onDeleteLog,
  onOpenShareCard,
  onGoToAdd,
  onGoToMap,
}: HistoryTabProps) {
  const [query, setQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const sortedAndFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...logs]
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAt - a.createdAt;
      })
      .filter((log) => {
        if (!q) return true;
        return (
          log.cafeName.toLowerCase().includes(q) ||
          log.drink.toLowerCase().includes(q) ||
          log.notes.toLowerCase().includes(q)
        );
      });
  }, [logs, query]);

  const pendingDeleteLog = logs.find((l) => l.id === confirmDeleteId) ?? null;

  return (
    <div className="h-full overflow-y-auto px-4 py-5 lg:px-8 lg:py-8">
      <div className="max-w-5xl mx-auto space-y-5 pb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#1C1613]">Riwayat Ngopi</h1>
            <p className="mt-0.5 text-sm text-[#6E6259] tabular-nums">
              {logs.length} kunjungan tercatat di perambanmu
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToAdd}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1C1613] text-white text-xs font-semibold hover:bg-[#322823] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            <span>Catat Baru</span>
          </button>
        </div>

        {logs.length > 0 && (
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8A7C71]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama kafe, minuman, atau catatan..."
              aria-label="Cari riwayat ngopi"
              className="w-full min-h-[44px] rounded-xl border border-[#DED5C9] bg-white pl-10 pr-4 text-sm text-[#1C1613] placeholder:text-[#96897E] focus:border-[#C85A17] focus:outline-none"
            />
          </div>
        )}

        {logs.length === 0 ? (
          <div className="rounded-2xl border border-[#E8E0D5] bg-white p-8 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F4EDE4] text-[#C85A17]">
              <Coffee className="h-6 w-6" />
            </div>
            <div className="space-y-1 max-w-sm mx-auto">
              <h2 className="font-display text-lg font-bold text-[#1C1613]">
                Belum ada catatan ngopi
              </h2>
              <p className="text-sm text-[#6E6259]">
                Mulai catat kopi pertamamu atau cari kafe terdekat di peta Google Maps.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onGoToAdd}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#C85A17] text-white text-sm font-semibold hover:bg-[#B44B10] transition-colors"
              >
                Catat Ngopi Pertama
              </button>
              <button
                type="button"
                onClick={onGoToMap}
                className="min-h-[44px] px-5 py-2 rounded-xl border border-[#DED5C9] bg-white text-sm font-semibold text-[#1C1613] hover:bg-[#FAF8F5] transition-colors"
              >
                Cari Kafe di Peta
              </button>
            </div>
          </div>
        ) : sortedAndFiltered.length === 0 ? (
          <div className="rounded-2xl border border-[#E8E0D5] bg-white p-6 text-center space-y-2">
            <p className="text-sm font-semibold text-[#1C1613]">
              Tidak ada catatan yang cocok dengan &ldquo;{query}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="min-h-[40px] px-4 py-1.5 rounded-xl border border-[#DED5C9] text-xs font-semibold text-[#1C1613] hover:bg-[#FAF8F5]"
            >
              Reset Pencarian
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sortedAndFiltered.map((log) => (
              <article
                key={log.id}
                className="rounded-2xl border border-[#E8E0D5] bg-white overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {log.photoDataUrl ? (
                    <div className="h-44 w-full bg-[#1C1613] overflow-hidden">
                      <img
                        src={log.photoDataUrl}
                        alt={`Foto ${log.drink} di ${log.cafeName}`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="h-24 w-full bg-[#241B17] px-4 flex items-center justify-between text-[#FAF8F5]">
                      <div className="min-w-0">
                        <p className="text-xs text-[#E5B891] truncate">{log.drink}</p>
                        <p className="font-display text-base font-bold truncate">{log.cafeName}</p>
                      </div>
                      <Coffee className="h-6 w-6 text-[#E87A35] shrink-0 opacity-85" />
                    </div>
                  )}

                  <div className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-display text-base font-bold text-[#1C1613] truncate">
                          {log.cafeName}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#6E6259] tabular-nums">
                          <span>{log.drink}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{formatDateId(log.date)}</span>
                          {log.price > 0 && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="font-mono-num text-[#1C1613] font-medium">
                                {formatRupiah(log.price)}
                              </span>
                            </>
                          )}
                        </p>
                      </div>

                      <div
                        className="flex items-center gap-0.5 text-[#C85A17] shrink-0 pt-0.5"
                        aria-label={`Rating ${log.rating} dari 5`}
                      >
                        <Star className="h-3.5 w-3.5" fill="currentColor" />
                        <span className="font-mono-num text-xs font-bold text-[#1C1613] ml-0.5">
                          {log.rating}
                        </span>
                      </div>
                    </div>

                    {log.notes.trim() && (
                      <p className="text-sm text-[#4A3F38] leading-relaxed whitespace-pre-line break-words">
                        {log.notes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-4 py-2.5 border-t border-[#F0EAE1] bg-[#FCFBF9] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenShareCard(log)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#FDF4EC] border border-[#ECC8AB] text-xs font-semibold text-[#9A420D] hover:bg-[#FAE6D4] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>Kartu Ngopi</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEditLog(log)}
                      aria-label={`Edit catatan ${log.cafeName}`}
                      className="min-h-[40px] min-w-[40px] px-2.5 py-1.5 rounded-xl text-xs font-medium text-[#5C5048] hover:bg-[#EFE9E0] hover:text-[#1C1613] transition-colors inline-flex items-center gap-1"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(log.id)}
                      aria-label={`Hapus catatan ${log.cafeName}`}
                      className="min-h-[40px] min-w-[40px] px-2.5 py-1.5 rounded-xl text-xs font-medium text-[#B42318] hover:bg-[#FEF3F2] transition-colors inline-flex items-center gap-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Modal konfirmasi hapus (menggantikan window.confirm) */}
      {pendingDeleteLog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-[#E8E0D5] p-5 shadow-xl space-y-4">
            <div className="space-y-1.5">
              <h2 id="delete-dialog-title" className="font-display text-lg font-bold text-[#1C1613]">
                Hapus catatan ngopi?
              </h2>
              <p className="text-sm text-[#6E6259]">
                Catatan <span className="font-semibold text-[#1C1613]">{pendingDeleteLog.drink}</span> di{' '}
                <span className="font-semibold text-[#1C1613]">{pendingDeleteLog.cafeName}</span> akan dihapus permanen dari peramban ini.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#DED5C9] bg-white text-xs font-semibold text-[#1C1613] hover:bg-[#FAF8F5] transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteLog(pendingDeleteLog.id);
                  setConfirmDeleteId(null);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#B42318] text-white text-xs font-semibold hover:bg-[#912018] transition-colors"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
