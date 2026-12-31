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

const TABS: {
  id: NavSection;
  label: string;
  Icon: typeof LayoutDashboard;
  activeColor: string;
  activeBg: string;
}[] = [
  {
    id: 'dashboard',
    label: 'Tổng quan',
    Icon: LayoutDashboard,
    activeColor: 'text-[#007AFF]',
    activeBg: 'bg-blue-500/12',
  },
  {
    id: 'equipment',
    label: 'Thiết bị',
    Icon: Wrench,
    activeColor: 'text-[#0D9488]',
    activeBg: 'bg-teal-500/12',
  },
  {
    id: 'schedule',
    label: 'Lịch BT',
    Icon: CalendarDays,
    activeColor: 'text-[#0284C7]',
    activeBg: 'bg-sky-500/12',
  },
  {
    id: 'alerts',
    label: 'Cảnh báo',
    Icon: AlertTriangle,
    activeColor: 'text-[#FF3B30]',
    activeBg: 'bg-red-500/12',
  },
  {
    id: 'costs',
    label: 'Chi phí',
    Icon: Wallet,
    activeColor: 'text-[#16A34A]',
    activeBg: 'bg-emerald-500/12',
  },
];

export function MobileBottomNav({ active, onSelect, alertCount }: MobileBottomNavProps) {
  return (
    <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 px-3 pb-[max(10px,env(safe-area-inset-bottom,0px))] pointer-events-none">
      <nav
        aria-label="Điều hướng điện thoại"
        className="ios-glass-dock rounded-[28px] p-1.5 pointer-events-auto"
      >
        <div className="grid grid-cols-5 gap-0.5">
          {TABS.map(({ id, label, Icon, activeColor, activeBg }) => {
            const isActive = active === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelect(id)}
                className={`relative flex flex-col items-center justify-center min-h-[48px] px-1 rounded-[22px] transition-all duration-150 cursor-pointer active:scale-95 ${
                  isActive
                    ? `${activeBg} ${activeColor}`
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <div className="relative flex items-center justify-center">
                  <Icon
                    className="w-[21px] h-[21px]"
                    strokeWidth={isActive ? 2.4 : 1.85}
                    aria-hidden="true"
                  />
                  {id === 'alerts' && alertCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 flex items-center justify-center text-[10px] font-mono font-bold text-white bg-[#FF3B30] rounded-full tabular-nums leading-none shadow-[0_2px_6px_rgba(255,59,48,0.4)]">
                      {alertCount > 99 ? '99+' : alertCount}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[10px] leading-tight mt-0.5 whitespace-nowrap ${
                    isActive ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
