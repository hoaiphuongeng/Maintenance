import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  FileSpreadsheet,
  FolderOpen,
  LayoutDashboard,
  LogOut,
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
  resortName: string;
  user: User;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string; Icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Tổng quan', Icon: LayoutDashboard },
  { id: 'equipment', label: 'Thiết bị kỹ thuật', Icon: Wrench },
  { id: 'library', label: 'Hồ sơ & Ảnh TB', Icon: FolderOpen },
  { id: 'schedule', label: 'Lịch bảo dưỡng', Icon: CalendarDays },
  { id: 'alerts', label: 'Cảnh báo lỗi', Icon: AlertTriangle },
  { id: 'costs', label: 'Chi phí bảo trì', Icon: Wallet },
  { id: 'excel', label: 'Nhập / Xuất Excel', Icon: FileSpreadsheet },
  { id: 'guide', label: 'GitHub & Cấu hình', Icon: BookOpen },
];

export function Sidebar({
  active,
  onSelect,
  alertCount,
  resortName,
  user,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const content = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="h-16 px-6 flex items-center justify-between border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelect('dashboard');
            onCloseMobile();
          }}
          className="text-left min-w-0 cursor-pointer"
        >
          <span className="block text-base font-bold font-display tracking-tight text-slate-900 whitespace-nowrap truncate">
            ResortCare CMMS
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
          aria-label="Đóng menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-6 py-3.5 border-b border-slate-100">
        <p className="text-xs text-slate-500 truncate">{resortName || 'Khu nghỉ dưỡng'}</p>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Điều hướng chính">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onSelect(id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-[#0F766E]/10 text-[#0F766E] font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </span>
              {id === 'alerts' && alertCount > 0 && (
                <span className="text-xs font-mono font-semibold text-red-700 tabular-nums shrink-0">
                  {alertCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 shrink-0 space-y-3 pb-safe">
        <PWAInstallButton variant="sidebar" />
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {user.displayName || 'Kỹ sư phụ trách'}
            </p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            title="Đăng xuất"
            aria-label="Đăng xuất"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">{content}</aside>
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-50">{content}</aside>
        </div>
      )}
    </>
  );
}
