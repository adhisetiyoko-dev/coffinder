import { Camera, CheckCircle2, ImagePlus, Share2, Star, Trash2 } from 'lucide-react';
import { type ChangeEvent, type FormEvent, useEffect, useState } from 'react';
import type { CafeSpot, CoffeeLog } from '../types/coffee';
import { compressCoffeePhoto } from '../utils/image';
import { getTodayInputDate } from '../utils/stats';

interface LogFormTabProps {
  nearbyCafes: CafeSpot[];
  pastCafeNames: string[];
  prefilledCafeName: string | null;
  editingLog: CoffeeLog | null;
  onSaveLog: (
    payload: {
      cafeName: string;
      drink: string;
      price: number;
      rating: number;
      notes: string;
      date: string;
      photoDataUrl?: string;
    },
    editingId?: string
  ) => CoffeeLog | null;
  onCancelEdit: () => void;
  onOpenShareCard: (log: CoffeeLog) => void;
  onGoToHistory: () => void;
}

const DRINK_SUGGESTIONS = [
  'Es Kopi Susu Gula Aren',
  'V60 Manual Brew',
  'Iced Americano',
  'Caffe Latte',
  'Matcha Latte',
];

const RATING_LABELS: Record<number, string> = {
  1: 'Kurang cocok',
  2: 'Biasa saja',
  3: 'Lumayan enak',
  4: 'Enak banget',
  5: 'Juara favorit!',
};

export function LogFormTab({
  nearbyCafes,
  pastCafeNames,
  prefilledCafeName,
  editingLog,
  onSaveLog,
  onCancelEdit,
  onOpenShareCard,
  onGoToHistory,
}: LogFormTabProps) {
  const [cafeName, setCafeName] = useState('');
  const [drink, setDrink] = useState('');
  const [priceText, setPriceText] = useState('');
  const [rating, setRating] = useState(5);
  const [date, setDate] = useState(getTodayInputDate());
  const [notes, setNotes] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);

  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ cafeName?: string; drink?: string; date?: string }>({});
  const [lastSavedLog, setLastSavedLog] = useState<CoffeeLog | null>(null);

  // Sinkronkan form saat mode edit berubah
  useEffect(() => {
    if (editingLog) {
      setCafeName(editingLog.cafeName);
      setDrink(editingLog.drink);
      setPriceText(editingLog.price > 0 ? String(editingLog.price) : '');
      setRating(editingLog.rating);
      setDate(editingLog.date);
      setNotes(editingLog.notes);
      setPhotoDataUrl(editingLog.photoDataUrl);
      setFieldErrors({});
      setPhotoError(null);
      setLastSavedLog(null);
    }
  }, [editingLog]);

  // Sinkronkan nama kafe terpilih dari Peta
  useEffect(() => {
    if (prefilledCafeName && !editingLog) {
      setCafeName(prefilledCafeName);
      setFieldErrors((prev) => ({ ...prev, cafeName: undefined }));
      setLastSavedLog(null);
    }
  }, [prefilledCafeName, editingLog]);

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCompressingPhoto(true);
    setPhotoError(null);

    try {
      const compressed = await compressCoffeePhoto(file);
      setPhotoDataUrl(compressed);
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Gagal memproses foto. Coba gambar lain.'
      );
    } finally {
      setCompressingPhoto(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const errors: { cafeName?: string; drink?: string; date?: string } = {};

    if (!cafeName.trim()) {
      errors.cafeName = 'Nama kafe belum diisi. Tulis nama kafe atau pilih dari daftar di Peta.';
    }
    if (!drink.trim()) {
      errors.drink = 'Nama minuman belum diisi. Contoh: Es Kopi Susu atau Americano.';
    }
    if (!date) {
      errors.date = 'Pilih tanggal kunjungan ngopimu.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    const numericPrice = Number.parseInt(priceText.replace(/\D/g, ''), 10);
    const cleanPrice = Number.isFinite(numericPrice) && numericPrice >= 0 ? numericPrice : 0;

    const saved = onSaveLog(
      {
        cafeName: cafeName.trim(),
        drink: drink.trim(),
        price: cleanPrice,
        rating,
        notes: notes.trim(),
        date,
        photoDataUrl,
      },
      editingLog?.id
    );

    if (!saved) return;

    if (editingLog) {
      onGoToHistory();
      return;
    }

    setLastSavedLog(saved);
    setCafeName('');
    setDrink('');
    setPriceText('');
    setRating(5);
    setDate(getTodayInputDate());
    setNotes('');
    setPhotoDataUrl(undefined);
    setFieldErrors({});
  };

  // Gabungkan saran nama kafe unik dari hasil peta & riwayat
  const cafeSuggestions = Array.from(
    new Set([
      ...nearbyCafes.map((c) => c.name).filter(Boolean),
      ...pastCafeNames,
    ])
  ).slice(0, 6);

  return (
    <div className="h-full overflow-y-auto px-4 py-5 lg:px-8 lg:py-8">
      <div className="max-w-2xl mx-auto space-y-5 pb-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#1C1613]">
              {editingLog ? 'Edit Catatan Ngopi' : 'Catat Kunjungan Ngopi'}
            </h1>
            <p className="mt-1 text-sm text-[#6E6259]">
              {editingLog
                ? 'Perbarui detail minuman, rating, atau foto kunjunganmu.'
                : 'Simpan momen ngopi harianmu. Semua data tersimpan pribadi di peramban.'}
            </p>
          </div>
          {editingLog && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#DED5C9] bg-white text-xs font-semibold text-[#1C1613] hover:bg-[#F2ECE4] transition-colors shrink-0"
            >
              Batal
            </button>
          )}
        </div>

        {/* Konfirmasi setelah berhasil menyimpan catatan baru */}
        {lastSavedLog && !editingLog && (
          <div className="rounded-2xl border border-[#D4DFCD] bg-[#F2F7EE] p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-[#2F6B35] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#1C1613]">
                  Tersimpan: {lastSavedLog.drink} di {lastSavedLog.cafeName}
                </p>
                <p className="text-xs text-[#4D5D4E] mt-0.5">
                  Mau langsung bikin Kartu Ngopi ala Strava untuk dibagikan?
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onOpenShareCard(lastSavedLog)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#C85A17] text-white text-xs font-semibold hover:bg-[#B44B10] transition-colors flex items-center gap-1.5"
              >
                <Share2 className="h-4 w-4" />
                <span>Buat Kartu Ngopi</span>
              </button>
              <button
                type="button"
                onClick={onGoToHistory}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#C9D6C1] bg-white text-xs font-semibold text-[#1C1613] hover:bg-[#FAF8F5] transition-colors"
              >
                Lihat Riwayat
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="rounded-2xl border border-[#E8E0D5] bg-white p-4 sm:p-6 space-y-5">
          {/* Nama Kafe */}
          <div className="space-y-2">
            <label htmlFor="cafeName" className="block text-sm font-semibold text-[#1C1613]">
              Nama Kafe
            </label>
            <input
              id="cafeName"
              type="text"
              value={cafeName}
              onChange={(e) => {
                setCafeName(e.target.value);
                if (fieldErrors.cafeName) setFieldErrors((p) => ({ ...p, cafeName: undefined }));
              }}
              placeholder="Contoh: Toko Kopi Tuku Cipete"
              maxLength={80}
              className="w-full min-h-[44px] rounded-xl border border-[#DED5C9] bg-[#FAF8F5] px-3.5 text-sm text-[#1C1613] placeholder:text-[#96897E] focus:border-[#C85A17] focus:bg-white focus:outline-none"
            />
            {fieldErrors.cafeName && (
              <p className="text-xs text-[#B42318]">{fieldErrors.cafeName}</p>
            )}
            {cafeSuggestions.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {cafeSuggestions.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      setCafeName(name);
                      setFieldErrors((p) => ({ ...p, cafeName: undefined }));
                    }}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#E8E0D5] bg-[#FAF8F5] text-xs text-[#4A3F38] hover:border-[#C85A17] hover:text-[#1C1613] transition-colors truncate max-w-[200px]"
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Minuman */}
          <div className="space-y-2">
            <label htmlFor="drink" className="block text-sm font-semibold text-[#1C1613]">
              Minuman
            </label>
            <input
              id="drink"
              type="text"
              value={drink}
              onChange={(e) => {
                setDrink(e.target.value);
                if (fieldErrors.drink) setFieldErrors((p) => ({ ...p, drink: undefined }));
              }}
              placeholder="Contoh: Es Kopi Susu Gula Aren"
              maxLength={80}
              className="w-full min-h-[44px] rounded-xl border border-[#DED5C9] bg-[#FAF8F5] px-3.5 text-sm text-[#1C1613] placeholder:text-[#96897E] focus:border-[#C85A17] focus:bg-white focus:outline-none"
            />
            {fieldErrors.drink && (
              <p className="text-xs text-[#B42318]">{fieldErrors.drink}</p>
            )}
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {DRINK_SUGGESTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    setDrink(item);
                    setFieldErrors((p) => ({ ...p, drink: undefined }));
                  }}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#E8E0D5] bg-[#FAF8F5] text-xs text-[#4A3F38] hover:border-[#C85A17] hover:text-[#1C1613] transition-colors"
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {/* Harga & Tanggal */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label htmlFor="price" className="block text-sm font-semibold text-[#1C1613]">
                Harga (Rp)
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono-num text-sm text-[#7A6C62]">
                  Rp
                </span>
                <input
                  id="price"
                  type="text"
                  inputMode="numeric"
                  value={priceText}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '');
                    setPriceText(digits);
                  }}
                  placeholder="28000"
                  className="w-full min-h-[44px] rounded-xl border border-[#DED5C9] bg-[#FAF8F5] pl-11 pr-3.5 font-mono-num text-sm text-[#1C1613] placeholder:text-[#96897E] focus:border-[#C85A17] focus:bg-white focus:outline-none"
                />
              </div>
              {priceText && (
                <p className="text-xs text-[#7A6C62] font-mono-num">
                  Rp {Number.parseInt(priceText, 10).toLocaleString('id-ID')}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="visitDate" className="block text-sm font-semibold text-[#1C1613]">
                Tanggal
              </label>
              <input
                id="visitDate"
                type="date"
                value={date}
                max={getTodayInputDate()}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (fieldErrors.date) setFieldErrors((p) => ({ ...p, date: undefined }));
                }}
                className="w-full min-h-[44px] rounded-xl border border-[#DED5C9] bg-[#FAF8F5] px-3.5 text-sm text-[#1C1613] focus:border-[#C85A17] focus:bg-white focus:outline-none"
              />
              {fieldErrors.date && (
                <p className="text-xs text-[#B42318]">{fieldErrors.date}</p>
              )}
            </div>
          </div>

          {/* Rating */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#1C1613]">Rating</span>
              <span className="text-xs text-[#6E6259]">
                {rating}/5 · {RATING_LABELS[rating]}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((value) => {
                const active = value <= rating;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setRating(value)}
                    aria-label={`Beri rating ${value} dari 5`}
                    className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border transition-colors ${
                      active
                        ? 'border-[#E2B593] bg-[#FDF4EC] text-[#C85A17]'
                        : 'border-[#E8E0D5] bg-[#FAF8F5] text-[#BEB2A5] hover:text-[#8A7C71]'
                    }`}
                  >
                    <Star className="h-5 w-5" fill={active ? 'currentColor' : 'none'} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Foto Ngopi */}
          <div className="space-y-2">
            <span className="block text-sm font-semibold text-[#1C1613]">
              Foto (untuk Kartu Ngopi)
            </span>

            {photoDataUrl ? (
              <div className="relative rounded-2xl overflow-hidden border border-[#E8E0D5] bg-[#1C1613]">
                <img
                  src={photoDataUrl}
                  alt="Pratinjau foto ngopi"
                  className="w-full max-h-64 object-cover"
                />
                <div className="flex items-center justify-between gap-2 bg-white px-3.5 py-2.5 border-t border-[#E8E0D5]">
                  <label className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#DED5C9] text-xs font-semibold text-[#1C1613] hover:bg-[#FAF8F5] transition-colors inline-flex items-center gap-1.5 cursor-pointer">
                    <Camera className="h-3.5 w-3.5" />
                    <span>Ganti Foto</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoChange}
                      className="sr-only"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setPhotoDataUrl(undefined)}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[#B42318] hover:bg-[#FEF3F2] transition-colors inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Hapus Foto</span>
                  </button>
                </div>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#CFC4B6] bg-[#FAF8F5] px-4 py-6 text-center cursor-pointer hover:border-[#C85A17] hover:bg-[#F7F1E9] transition-colors">
                <ImagePlus className="h-6 w-6 text-[#C85A17]" />
                <div>
                  <p className="text-sm font-medium text-[#1C1613]">
                    {compressingPhoto ? 'Memperkecil ukuran foto...' : 'Pilih atau ambil foto kopimu'}
                  </p>
                  <p className="text-xs text-[#7A6C62] mt-0.5">
                    Foto otomatis diperkecil agar hemat penyimpanan peramban
                  </p>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  disabled={compressingPhoto}
                  className="sr-only"
                />
              </label>
            )}
            {photoError && <p className="text-xs text-[#B42318]">{photoError}</p>}
          </div>

          {/* Catatan */}
          <div className="space-y-2">
            <label htmlFor="notes" className="block text-sm font-semibold text-[#1C1613]">
              Catatan (opsional)
            </label>
            <textarea
              id="notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Rasa kopinya, suasana untuk nugas/kerja, atau detail favorit lainnya..."
              maxLength={280}
              className="w-full rounded-xl border border-[#DED5C9] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#1C1613] placeholder:text-[#96897E] focus:border-[#C85A17] focus:bg-white focus:outline-none resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={compressingPhoto}
            className="w-full min-h-[48px] rounded-xl bg-[#1C1613] text-white text-sm font-semibold hover:bg-[#322823] disabled:opacity-60 transition-colors"
          >
            {editingLog ? 'Simpan Perubahan' : 'Simpan Catatan Ngopi'}
          </button>
        </form>
      </div>
    </div>
  );
}
