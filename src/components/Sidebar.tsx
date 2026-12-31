import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  FileSpreadsheet,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Truck,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { NavSection } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  alertCount: number;
  activeRepairCount?: number;
  resortName: string;
  user: User;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  Icon: typeof LayoutDashboard;
  iconBg: string;
  activeText: string;
  activeBg: string;
}[] = [
  {
    id: 'dashboard',
    label: 'Tổng quan',
    Icon: LayoutDashboard,
    iconBg: 'bg-gradient-to-br from-[#007AFF] to-[#38BDF8]',
    activeText: 'text-[#0062CC]',
    activeBg: 'bg-blue-50/90',
  },
  {
    id: 'equipment',
    label: 'Thiết bị kỹ thuật',
    Icon: Wrench,
    iconBg: 'bg-gradient-to-br from-[#0D9488] to-[#2DD4BF]',
    activeText: 'text-[#0F766E]',
    activeBg: 'bg-teal-50/90',
  },
  {
    id: 'library',
    label: 'Hồ sơ & Ảnh TB',
    Icon: FolderOpen,
    iconBg: 'bg-gradient-to-br from-[#5856D6] to-[#818CF8]',
    activeText: 'text-[#4338CA]',
    activeBg: 'bg-indigo-50/90',
  },
  {
    id: 'schedule',
    label: 'Lịch bảo dưỡng',
    Icon: CalendarDays,
    iconBg: 'bg-gradient-to-br from-[#0284C7] to-[#60A5FA]',
    activeText: 'text-[#0369A1]',
    activeBg: 'bg-sky-50/90',
  },
  {
    id: 'repairs',
    label: 'Sửa chữa ngoài',
    Icon: Truck,
    iconBg: 'bg-gradient-to-br from-[#EC4899] to-[#FB7185]',
    activeText: 'text-[#BE185D]',
    activeBg: 'bg-pink-50/90',
  },
  {
    id: 'alerts',
    label: 'Cảnh báo lỗi',
    Icon: AlertTriangle,
    iconBg: 'bg-gradient-to-br from-[#FF3B30] to-[#FB7185]',
    activeText: 'text-[#C81E1E]',
    activeBg: 'bg-red-50/90',
  },
  {
    id: 'costs',
    label: 'Chi phí bảo trì',
    Icon: Wallet,
    iconBg: 'bg-gradient-to-br from-[#22C55E] to-[#34D399]',
    activeText: 'text-[#15803D]',
    activeBg: 'bg-emerald-50/90',
  },
  {
    id: 'excel',
    label: 'Nhập / Xuất Excel',
    Icon: FileSpreadsheet,
    iconBg: 'bg-gradient-to-br from-[#FF9500] to-[#FBBF24]',
    activeText: 'text-[#B45309]',
    activeBg: 'bg-amber-50/90',
  },
  {
    id: 'guide',
    label: 'GitHub & Cấu hình',
    Icon: BookOpen,
    iconBg: 'bg-gradient-to-br from-[#475569] to-[#64748B]',
    activeText: 'text-slate-800',
    activeBg: 'bg-slate-100/95',
  },
];

export function Sidebar({
  active,
  onSelect,
  alertCount,
  activeRepairCount = 0,
  resortName,
  user,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const content = (
    <div className="flex flex-col h-full ios-glass lg:rounded-[26px] border border-white/85 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.12)] overflow-hidden">
      <div className="px-5 pt-5 pb-4 flex items-center justify-between border-b border-black/[0.05] shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelect('dashboard');
            onCloseMobile();
          }}
          className="text-left min-w-0 cursor-pointer flex items-center gap-2.5"
        >
          <span className="w-9 h-9 rounded-[12px] bg-gradient-to-br from-[#007AFF] via-[#0EA5E9] to-[#0D9488] shadow-[0_4px_12px_rgba(0,122,255,0.28)] flex items-center justify-center shrink-0">
            <Wrench className="w-4.5 h-4.5 text-white" strokeWidth={2.2} />
          </span>
          <span className="min-w-0">
            <span className="block text-[15px] font-bold font-display tracking-tight text-slate-900 whitespace-nowrap truncate">
              ResortCare
            </span>
            <span className="block text-[11px] font-medium text-slate-500 truncate -mt-0.5">
              {resortName || 'Khu nghỉ dưỡng'}
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-500 hover:text-slate-900 bg-black/[0.05] rounded-full cursor-pointer"
          aria-label="Đóng menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-3.5 space-y-1 overflow-y-auto" aria-label="Điều hướng chính">
        {NAV_ITEMS.map(({ id, label, Icon, iconBg, activeText, activeBg }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onSelect(id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 text-[13.5px] rounded-[14px] transition-all duration-150 whitespace-nowrap cursor-pointer active:scale-[0.98] ${
                isActive
                  ? `${activeBg} ${activeText} font-semibold shadow-[0_1px_3px_rgba(15,23,42,0.06),inset_0_0_0_1px_rgba(255,255,255,0.85)]`
                  : 'text-slate-700 hover:text-slate-950 hover:bg-black/[0.035] font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-7 h-7 rounded-[9px] flex items-center justify-center text-white shadow-[0_2px_6px_rgba(15,23,42,0.16)] shrink-0 ${iconBg}`}
                >
                  <Icon className="w-3.5 h-3.5" strokeWidth={2.2} aria-hidden="true" />
                </span>
                <span className="truncate">{label}</span>
              </span>
              {id === 'alerts' && alertCount > 0 && (
                <span className="min-w-[20px] h-5 px-1.5 inline-flex items-center justify-center text-[11px] font-mono font-bold text-white bg-[#FF3B30] rounded-full tabular-nums shrink-0 shadow-[0_2px_6px_rgba(255,59,48,0.35)]">
                  {alertCount > 99 ? '99+' : alertCount}
                </span>
              )}
              {id === 'repairs' && activeRepairCount > 0 && (
                <span className="min-w-[20px] h-5 px-1.5 inline-flex items-center justify-center text-[11px] font-mono font-bold text-white bg-[#EC4899] rounded-full tabular-nums shrink-0 shadow-[0_2px_6px_rgba(236,72,153,0.35)]">
                  {activeRepairCount > 99 ? '99+' : activeRepairCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3.5 border-t border-black/[0.05] shrink-0 space-y-2.5 pb-safe">
        <PWAInstallButton variant="sidebar" />
        <div className="flex items-center justify-between gap-2.5 p-2 rounded-[14px] bg-black/[0.03]">
          <div className="min-w-0 flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#007AFF] to-[#5856D6] text-white text-xs font-bold flex items-center justify-center shrink-0">
              {(user.displayName || user.email || 'K').charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {user.displayName || 'Kỹ sư phụ trách'}
              </p>
              <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            title="Đăng xuất"
            aria-label="Đăng xuất"
            className="min-h-[34px] min-w-[34px] flex items-center justify-center text-slate-500 hover:text-[#FF3B30] hover:bg-red-50 rounded-full transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[272px] shrink-0 h-screen sticky top-0 p-3 pr-0">
        {content}
      </aside>
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[290px] max-w-[85vw] h-full z-50">{content}</aside>
        </div>
      )}
    </>
  );
}
