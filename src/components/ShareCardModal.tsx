import { Download, Eye, EyeOff, Share2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { CoffeeLog, ShareRatio, ShareTemplate } from '../types/coffee';
import { renderShareCardCanvas, shareOrDownloadCard } from '../utils/shareCard';

interface ShareCardModalProps {
  log: CoffeeLog | null;
  onClose: () => void;
  onNotify: (message: string) => void;
}

const TEMPLATES: Array<{ id: ShareTemplate; label: string }> = [
  { id: 'minimal', label: 'Minimal' },
  { id: 'struk', label: 'Struk' },
  { id: 'stiker', label: 'Stiker' },
];

const RATIOS: Array<{ id: ShareRatio; label: string }> = [
  { id: '9:16', label: '9:16 Story' },
  { id: '1:1', label: '1:1 Persegi' },
];

export function ShareCardModal({ log, onClose, onNotify }: ShareCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [template, setTemplate] = useState<ShareTemplate>('minimal');
  const [ratio, setRatio] = useState<ShareRatio>('9:16');
  const [showPrice, setShowPrice] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!log || !canvasRef.current) return;
    let cancelled = false;

    setRendering(true);
    void renderShareCardCanvas(canvasRef.current, {
      log,
      template,
      ratio,
      showPrice,
    }).finally(() => {
      if (!cancelled) setRendering(false);
    });

    return () => {
      cancelled = true;
    };
  }, [log, template, ratio, showPrice]);

  if (!log) return null;

  const handleAction = async (mode: 'share' | 'download') => {
    if (!canvasRef.current || exporting) return;
    setExporting(true);
    try {
      const outcome = await shareOrDownloadCard(canvasRef.current, log.cafeName, ratio, mode);
      if (outcome === 'shared') {
        onNotify('Kartu Ngopi berhasil dibagikan!');
      } else if (outcome === 'downloaded') {
        onNotify(
          mode === 'share'
            ? 'Peramban tidak mendukung berbagi langsung — Kartu Ngopi otomatis diunduh.'
            : 'Kartu Ngopi berhasil diunduh!'
        );
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal mengekspor Kartu Ngopi.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-card-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs sm:p-4"
    >
      <div className="w-full max-w-3xl max-h-[94dvh] rounded-t-3xl sm:rounded-3xl bg-[#FAF8F5] border border-[#E8E0D5] shadow-2xl flex flex-col overflow-hidden">
        {/* Header Modal */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E8E0D5] bg-white shrink-0">
          <div>
            <h2 id="share-card-title" className="font-display text-lg font-bold text-[#1C1613]">
              Kartu Ngopi
            </h2>
            <p className="text-xs text-[#7A6C62] truncate max-w-[240px] sm:max-w-md">
              {log.cafeName} · {log.drink}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Kartu Ngopi"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#5C5048] hover:bg-[#FAF8F5] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body: Pratinjau Canvas + Kontrol */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 md:grid-cols-[1fr_280px] gap-5 items-start">
          {/* Pratinjau Canvas */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E8E0D5] bg-[#EAE3DA] p-4 min-h-[280px]">
            <canvas
              ref={canvasRef}
              className={`rounded-xl shadow-lg max-w-full transition-opacity duration-150 ${
                rendering ? 'opacity-60' : 'opacity-100'
              } ${ratio === '9:16' ? 'max-h-[46vh] w-auto aspect-[9/16]' : 'max-h-[46vh] w-auto aspect-square'}`}
            />
          </div>

          {/* Panel Kontrol */}
          <div className="space-y-4">
            {/* Pilih Templat */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[#5C5048]">Templat</span>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#EFE9E0]">
                {TEMPLATES.map((t) => {
                  const active = template === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTemplate(t.id)}
                      className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white text-[#1C1613] shadow-xs'
                          : 'text-[#6E6259] hover:text-[#1C1613]'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pilih Rasio */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[#5C5048]">Rasio Gambar</span>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#EFE9E0]">
                {RATIOS.map((r) => {
                  const active = ratio === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRatio(r.id)}
                      className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white text-[#1C1613] shadow-xs'
                          : 'text-[#6E6259] hover:text-[#1C1613]'
                      }`}
                    >
                      {r.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sembunyikan / Tampilkan Harga */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[#5C5048]">Privasi Harga</span>
              <button
                type="button"
                onClick={() => setShowPrice((prev) => !prev)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DED5C9] bg-white flex items-center justify-between text-xs font-semibold text-[#1C1613] hover:bg-[#FAF8F5] transition-colors"
              >
                <span className="flex items-center gap-2">
                  {showPrice ? (
                    <Eye className="h-4 w-4 text-[#C85A17]" />
                  ) : (
                    <EyeOff className="h-4 w-4 text-[#8A7C71]" />
                  )}
                  <span>{showPrice ? 'Harga ditampilkan' : 'Harga disembunyikan'}</span>
                </span>
                <span className="text-[#7A6C62]">{showPrice ? 'Sembunyikan' : 'Tampilkan'}</span>
              </button>
            </div>

            <p className="text-[11px] text-[#7A6C62] leading-relaxed">
              Demi privasi, Kartu Ngopi tidak pernah menyertakan koordinat GPS atau lokasi tepatmu.
            </p>

            {/* Tombol Bagikan & Unduh */}
            <div className="grid grid-cols-2 md:grid-cols-1 gap-2.5 pt-1">
              <button
                type="button"
                disabled={rendering || exporting}
                onClick={() => void handleAction('share')}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#C85A17] text-white text-sm font-semibold hover:bg-[#B44B10] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Share2 className="h-4 w-4" />
                <span>Bagikan</span>
              </button>

              <button
                type="button"
                disabled={rendering || exporting}
                onClick={() => void handleAction('download')}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#1C1613] text-white text-sm font-semibold hover:bg-[#322823] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                <span>Unduh</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
