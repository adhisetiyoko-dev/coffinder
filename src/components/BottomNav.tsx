import { BarChart3, Coffee, History, MapPin, PlusCircle } from 'lucide-react';
import type { TabId } from '../types/coffee';

interface NavItem {
  id: TabId;
  label: string;
  icon: typeof MapPin;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'peta', label: 'Peta', icon: MapPin },
  { id: 'catat', label: 'Catat', icon: PlusCircle },
  { id: 'riwayat', label: 'Riwayat', icon: History },
  { id: 'statistik', label: 'Statistik', icon: BarChart3 },
];

interface BottomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  totalLogs: number;
}

export function BottomNav({ activeTab, onSelectTab, totalLogs }: BottomNavProps) {
  return (
    <>
      {/* Desktop Sidebar Rail */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between border-r border-[#E8E0D5] bg-[#FAF8F5] px-5 py-6">
        <div>
          <div className="flex items-center gap-2.5 px-2 pb-6 border-b border-[#E8E0D5]">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1C1613] text-[#FAF8F5]">
              <Coffee className="h-5 w-5" />
            </span>
            <span className="font-display text-xl font-bold tracking-tight text-[#1C1613]">
              Coffinder
            </span>
          </div>

          <nav className="mt-6 space-y-1.5" aria-label="Navigasi utama">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#1C1613] text-[#FAF8F5]'
                      : 'text-[#5C5048] hover:bg-[#EFE9E0] hover:text-[#1C1613]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className={`h-4 w-4 ${isActive ? 'text-[#E87A35]' : 'text-[#7A6C62]'}`} />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'riwayat' && totalLogs > 0 && (
                    <span
                      className={`font-mono-num text-xs ${
                        isActive ? 'text-[#E5DCD2]' : 'text-[#8A7C71]'
                      }`}
                    >
                      {totalLogs}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[#E8E0D5] pt-4 px-2 text-xs leading-relaxed text-[#7A6C62]">
          <p className="font-medium text-[#4A3F38]">Privasi terjaga</p>
          <p className="mt-1">
            Catatan tersimpan di perambanmu. Lokasi hanya dipakai untuk mencari kafe di peta.
          </p>
        </div>
      </aside>

      {/* Mobile Fixed Bottom Navigation */}
      <nav
        aria-label="Navigasi bawah"
        className="lg:hidden shrink-0 border-t border-[#E8E0D5] bg-[#FAF8F5]/95 backdrop-blur-md pb-safe z-30"
      >
        <div className="grid grid-cols-4 items-center h-15">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`min-h-[44px] h-full flex flex-col items-center justify-center gap-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C85A17] ${
                  isActive ? 'text-[#C85A17]' : 'text-[#6E6259] hover:text-[#1C1613]'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.4 : 1.9} />
                <span className={`text-[11px] leading-tight whitespace-nowrap ${isActive ? 'font-semibold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
