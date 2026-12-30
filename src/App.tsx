import { APIProvider } from '@vis.gl/react-google-maps';
import { Coffee } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { HistoryTab } from './components/HistoryTab';
import { LogFormTab } from './components/LogFormTab';
import { MapTab } from './components/MapTab';
import { ShareCardModal } from './components/ShareCardModal';
import { StatsTab } from './components/StatsTab';
import type { CafeSpot, CoffeeLog, TabId } from './types/coffee';
import { getGoogleMapsApiKey } from './utils/googlePlaces';
import { loadCoffeeLogs, saveCoffeeLogs } from './utils/storage';

export default function App() {
  const mapsApiKey = getGoogleMapsApiKey();
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [activeTab, setActiveTab] = useState<TabId>('peta');
  const [logs, setLogs] = useState<CoffeeLog[]>(() => loadCoffeeLogs().logs);
  const [nearbyCafes, setNearbyCafes] = useState<CafeSpot[]>([]);
  const [prefilledCafeName, setPrefilledCafeName] = useState<string | null>(null);
  const [editingLog, setEditingLog] = useState<CoffeeLog | null>(null);
  const [shareTargetLog, setShareTargetLog] = useState<CoffeeLog | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    const initial = loadCoffeeLogs();
    if (initial.error) {
      showToast(initial.error);
    }
  }, [showToast]);

  const pastCafeNames = useMemo(() => {
    return Array.from(new Set(logs.map((l) => l.cafeName.trim()).filter(Boolean)));
  }, [logs]);

  const handleSelectCafeToLog = useCallback((cafeName: string) => {
    setEditingLog(null);
    setPrefilledCafeName(cafeName);
    setActiveTab('catat');
  }, []);

  const handleSaveLog = useCallback(
    (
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
    ): CoffeeLog | null => {
      const now = Date.now();
      let updatedLogs: CoffeeLog[];
      let savedEntry: CoffeeLog;

      if (editingId) {
        const existing = logs.find((l) => l.id === editingId);
        savedEntry = {
          id: editingId,
          cafeName: payload.cafeName,
          drink: payload.drink,
          price: payload.price,
          rating: payload.rating,
          notes: payload.notes,
          date: payload.date,
          photoDataUrl: payload.photoDataUrl,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
        };
        updatedLogs = logs.map((l) => (l.id === editingId ? savedEntry : l));
      } else {
        const newId =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `log-${now}-${Math.random().toString(36).slice(2, 8)}`;

        savedEntry = {
          id: newId,
          cafeName: payload.cafeName,
          drink: payload.drink,
          price: payload.price,
          rating: payload.rating,
          notes: payload.notes,
          date: payload.date,
          photoDataUrl: payload.photoDataUrl,
          createdAt: now,
          updatedAt: now,
        };
        updatedLogs = [savedEntry, ...logs];
      }

      const persisted = saveCoffeeLogs(updatedLogs);
      if (!persisted.ok) {
        showToast(persisted.error || 'Gagal menyimpan catatan ke penyimpanan peramban.');
        return null;
      }

      setLogs(updatedLogs);
      setPrefilledCafeName(null);
      setEditingLog(null);
      showToast(editingId ? 'Catatan ngopi diperbarui.' : 'Catatan ngopi disimpan!');
      return savedEntry;
    },
    [logs, showToast]
  );

  const handleDeleteLog = useCallback(
    (id: string) => {
      const next = logs.filter((l) => l.id !== id);
      const persisted = saveCoffeeLogs(next);
      if (!persisted.ok) {
        showToast(persisted.error || 'Gagal menghapus catatan.');
        return;
      }
      setLogs(next);
      showToast('Catatan ngopi dihapus.');
    },
    [logs, showToast]
  );

  const handleStartEdit = useCallback((log: CoffeeLog) => {
    setPrefilledCafeName(null);
    setEditingLog(log);
    setActiveTab('catat');
  }, []);

  const handleCancelEdit = useCallback(() => {
    setEditingLog(null);
    setActiveTab('riwayat');
  }, []);

  const handleSelectTab = useCallback((tab: TabId) => {
    if (tab !== 'catat') {
      setEditingLog(null);
    }
    setActiveTab(tab);
  }, []);

  const shell = (
    <div className="h-[100dvh] w-full flex flex-col overflow-hidden bg-[#FAF8F5] text-[#1C1613]">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm shrink-0">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <div className="flex-1 min-h-0 w-full flex flex-col lg:flex-row overflow-hidden">
        {/* Header Mobile ringkas */}
        <header className="lg:hidden shrink-0 h-12 px-4 border-b border-[#E8E0D5] bg-[#FAF8F5] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1C1613] text-[#FAF8F5]">
              <Coffee className="h-4 w-4" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-[#1C1613] whitespace-nowrap">
              Coffinder
            </span>
          </div>
          <span className="font-mono-num text-xs text-[#7A6C62] whitespace-nowrap">
            {logs.length} catatan
          </span>
        </header>

        {/* Desktop Rail */}
        <div className="hidden lg:flex lg:shrink-0">
          <BottomNav activeTab={activeTab} onSelectTab={handleSelectTab} totalLogs={logs.length} />
        </div>

        {/* Area Konten Utama Single-Screen */}
        <main className="flex-1 min-h-0 min-w-0 relative overflow-hidden">
          {activeTab === 'peta' && (
            <MapTab
              hasApiKey={Boolean(mapsApiKey)}
              quotaExceeded={quotaExceeded}
              cafes={nearbyCafes}
              onCafesUpdated={setNearbyCafes}
              onSelectCafeToLog={handleSelectCafeToLog}
            />
          )}

          {activeTab === 'catat' && (
            <LogFormTab
              nearbyCafes={nearbyCafes}
              pastCafeNames={pastCafeNames}
              prefilledCafeName={prefilledCafeName}
              editingLog={editingLog}
              onSaveLog={handleSaveLog}
              onCancelEdit={handleCancelEdit}
              onOpenShareCard={(log) => setShareTargetLog(log)}
              onGoToHistory={() => setActiveTab('riwayat')}
            />
          )}

          {activeTab === 'riwayat' && (
            <HistoryTab
              logs={logs}
              onEditLog={handleStartEdit}
              onDeleteLog={handleDeleteLog}
              onOpenShareCard={(log) => setShareTargetLog(log)}
              onGoToAdd={() => {
                setEditingLog(null);
                setActiveTab('catat');
              }}
              onGoToMap={() => setActiveTab('peta')}
            />
          )}

          {activeTab === 'statistik' && (
            <StatsTab
              logs={logs}
              onGoToAdd={() => {
                setEditingLog(null);
                setActiveTab('catat');
              }}
            />
          )}

          {/* Toast Notifikasi Ringan */}
          {toastMessage && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4"
            >
              <div className="rounded-xl bg-[#1C1613] text-[#FAF8F5] px-4 py-2.5 text-xs font-medium shadow-lg whitespace-nowrap max-w-[90vw] truncate">
                {toastMessage}
              </div>
            </div>
          )}
        </main>

        {/* Mobile Bottom Nav */}
        <div className="lg:hidden shrink-0">
          <BottomNav activeTab={activeTab} onSelectTab={handleSelectTab} totalLogs={logs.length} />
        </div>

        {/* Modal Generator Kartu Ngopi */}
        <ShareCardModal
          log={shareTargetLog}
          onClose={() => setShareTargetLog(null)}
          onNotify={showToast}
        />
      </div>
    </div>
  );

  if (!mapsApiKey) {
    return shell;
  }

  return (
    <APIProvider
      apiKey={mapsApiKey}
      libraries={['places', 'marker']}
      language="id"
      region="ID"
    >
      {shell}
    </APIProvider>
  );
}
