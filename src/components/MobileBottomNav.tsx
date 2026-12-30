import {
  AlertTriangle,
  CalendarDays,
  LayoutDashboard,
  Wallet,
  Wrench,
} from 'lucide-react';
import type { NavSection } from '../types';

interface MobileBottomNavProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  alertCount: number;
}

const TABS: { id: NavSection; label: string; Icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Tổng quan', Icon: LayoutDashboard },
  { id: 'equipment', label: 'Thiết bị', Icon: Wrench },
  { id: 'schedule', label: 'Lịch BT', Icon: CalendarDays },
  { id: 'alerts', label: 'Cảnh báo', Icon: AlertTriangle },
  { id: 'costs', label: 'Chi phí', Icon: Wallet },
];

export function MobileBottomNav({ active, onSelect, alertCount }: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Điều hướng điện thoại"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
    >
      <div className="grid grid-cols-5 h-14">
        {TABS.map(({ id, label, Icon }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              className={`relative flex flex-col items-center justify-center min-h-[44px] px-1 transition-colors cursor-pointer ${
                isActive ? 'text-[#0F766E]' : 'text-slate-500 active:text-slate-900'
              }`}
            >
              <div className="relative flex items-center justify-center">
                <Icon className="w-5 h-5" strokeWidth={isActive ? 2.3 : 1.8} aria-hidden="true" />
                {id === 'alerts' && alertCount > 0 && (
                  <span className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 flex items-center justify-center text-[10px] font-mono font-bold text-white bg-red-600 rounded-full tabular-nums leading-none">
                    {alertCount > 99 ? '99+' : alertCount}
                  </span>
                )}
              </div>
              <span
                className={`text-[10px] leading-tight mt-1 whitespace-nowrap ${
                  isActive ? 'font-semibold' : 'font-medium'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
