import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  Database,
  FileSpreadsheet,
  Plus,
  Truck,
  Wallet,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AlertRecord,
  AppSettings,
  AutoAlertItem,
  CostRecord,
  Equipment,
  ExternalRepairRecord,
  MaintenanceTask,
  NavSection,
} from '../types';
import { CATEGORY_LABELS, CATEGORY_OPTIONS } from '../types';
import {
  currentMonthISO,
  formatDateVN,
  formatVND,
  formatVNDShort,
  getTaskEndDate,
  isTaskOverdue,
} from '../utils/format';
import { SeverityText, TaskStatusText } from './StatusText';

interface DashboardViewProps {
  equipment: Equipment[];
  tasks: MaintenanceTask[];
  alerts: AlertRecord[];
  autoAlerts: AutoAlertItem[];
  costs: CostRecord[];
  externalRepairs?: ExternalRepairRecord[];
  settings: AppSettings | null;
  seeding: boolean;
  onSeedDemo: () => void;
  onNavigate: (section: NavSection) => void;
  onQuickAddEquipment: () => void;
  onQuickAddTask: () => void;
  onQuickAddAlert: () => void;
  onQuickAddRepair?: () => void;
}

export function DashboardView({
  equipment,
  tasks,
  alerts,
  autoAlerts,
  costs,
  externalRepairs = [],
  settings,
  seeding,
  onSeedDemo,
  onNavigate,
  onQuickAddEquipment,
  onQuickAddTask,
  onQuickAddAlert,
  onQuickAddRepair,
}: DashboardViewProps) {
  const monthKey = currentMonthISO();

  const stats = useMemo(() => {
    const operational = equipment.filter((e) => e.status === 'operational').length;
    const faulted = equipment.filter((e) => e.status === 'broken' || e.status === 'warning').length;
    const openTasks = tasks.filter((t) => t.status !== 'completed');
    const overdueTasks = openTasks.filter((t) => isTaskOverdue(t)).length;
    const openAlerts =
      alerts.filter((a) => a.status !== 'resolved').length +
      autoAlerts.filter((a) => a.severity === 'critical' || a.severity === 'warning').length;

    const monthCosts = costs.filter((c) => c.date.startsWith(monthKey));
    const totalMonthCost = monthCosts.reduce((sum, c) => sum + c.amount, 0);
    const totalAllCost = costs.reduce((sum, c) => sum + c.amount, 0);
    const monthlyBudget = settings?.monthlyBudget || 80000000;
    const budgetPct = monthlyBudget > 0 ? Math.round((totalMonthCost / monthlyBudget) * 100) : 0;

    return {
      totalEquipment: equipment.length,
      operational,
      faulted,
      openTasksCount: openTasks.length,
      overdueTasks,
      openAlerts,
      totalMonthCost,
      totalAllCost,
      monthlyBudget,
      budgetPct,
      activeRepairs: externalRepairs.filter(
        (r) => r.status === 'sent' || r.status === 'partial_received'
      ).length,
    };
  }, [equipment, tasks, alerts, autoAlerts, costs, externalRepairs, settings, monthKey]);

  const categoryChartData = useMemo(() => {
    const byCat = new Map<string, { name: string; budget: number; actual: number }>();
    for (const cat of CATEGORY_OPTIONS) {
      byCat.set(cat, {
        name: CATEGORY_LABELS[cat].split(' & ')[0].replace('Điều hòa / ', ''),
        budget: 0,
        actual: 0,
      });
    }
    for (const c of costs) {
      const item = byCat.get(c.category);
      if (item) {
        item.budget += c.budgetAmount;
        item.actual += c.amount;
      }
    }
    return Array.from(byCat.values()).filter((d) => d.budget > 0 || d.actual > 0);
  }, [costs]);

  const upcomingTasks = useMemo(() => {
    return tasks
      .filter((t) => t.status !== 'completed')
      .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
      .slice(0, 6);
  }, [tasks]);

  const priorityAlerts = useMemo(() => {
    return autoAlerts.slice(0, 5);
  }, [autoAlerts]);

  const isEmptyWorkspace = equipment.length === 0 && tasks.length === 0 && costs.length === 0;

  return (
    <div className="space-y-5 sm:space-y-6">
      {isEmptyWorkspace && (
        <div className="ios-card p-5 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
          <div className="grid sm:grid-cols-12 gap-5 sm:gap-6 items-center flex-1">
            <div className="sm:col-span-4 rounded-[18px] overflow-hidden bg-slate-100 aspect-[4/3]">
              <img
                src="/src/assets/images/resort_plant_room_1798601415739.jpg"
                alt="Phòng máy kỹ thuật resort hiện đại"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="sm:col-span-8 max-w-xl">
              <h2 className="text-lg font-bold font-display text-slate-900">
                Bắt đầu thiết lập danh mục kỹ thuật cho resort
              </h2>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Hệ thống hiện chưa có thiết bị nào trên Firestore. Bạn có thể nạp nhanh bộ dữ liệu mẫu (Chiller, Máy phát điện, Bơm hồ bơi, Tủ ATS, Bơm tăng áp Villa...) hoặc nhập danh sách thật từ file Excel.
              </p>
              <div className="mt-5 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={onSeedDemo}
                  disabled={seeding}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#007AFF] hover:bg-[#0062CC] disabled:opacity-60 rounded-full shadow-[0_6px_16px_-4px_rgba(0,122,255,0.45)] transition-all whitespace-nowrap cursor-pointer active:scale-[0.98]"
                >
                  <Database className="w-4 h-4" />
                  {seeding ? 'Đang nạp dữ liệu mẫu...' : 'Nạp dữ liệu mẫu Resort'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('excel')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-slate-800 bg-black/[0.045] hover:bg-black/[0.08] rounded-full transition-all whitespace-nowrap cursor-pointer active:scale-[0.98]"
                >
                  <FileSpreadsheet className="w-4 h-4 text-[#16A34A]" />
                  Nhập từ file Excel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4-Column Color-Coded Floating iOS KPI Blocks */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigate('equipment')}
          className="text-left rounded-[22px] p-4 sm:p-5 bg-gradient-to-br from-[#E6FFFA] via-[#F4FFFD] to-white border border-teal-200/60 shadow-[0_2px_4px_rgba(13,148,136,0.04),0_10px_24px_-10px_rgba(13,148,136,0.22)] hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-10px_rgba(13,148,136,0.3)] active:scale-[0.98] transition-all cursor-pointer"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="w-10 h-10 rounded-[14px] bg-gradient-to-br from-[#0D9488] to-[#2DD4BF] text-white shadow-[0_6px_14px_-4px_rgba(13,148,136,0.45)] flex items-center justify-center shrink-0">
              <Wrench className="w-5 h-5" strokeWidth={2.2} />
            </span>
            <ArrowRight className="w-4 h-4 text-teal-600/60 mt-1 shrink-0" />
          </div>
          <p className="text-[11px] sm:text-xs font-semibold text-teal-900/75 mt-3 leading-snug">
            Tổng thiết bị kỹ thuật
          </p>
          <p className="text-2xl sm:text-[28px] font-bold font-display tracking-tight text-slate-900 tabular-nums mt-0.5">
            {stats.totalEquipment}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-600 mt-1 tabular-nums leading-snug">
            {stats.operational} tốt ·{' '}
            <span className={stats.faulted > 0 ? 'text-[#C81E1E] font-semibold' : ''}>
              {stats.faulted} cần KT
            </span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('schedule')}
          className="text-left rounded-[22px] p-4 sm:p-5 bg-gradient-to-br from-[#EFF6FF] via-[#F7FBFF] to-white border border-blue-200/65 shadow-[0_2px_4px_rgba(0,122,255,0.04),0_10px_24px_-10px_rgba(0,122,255,0.22)] hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-10px_rgba(0,122,255,0.3)] active:scale-[0.98] transition-all cursor-pointer"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="w-10 h-10 rounded-[14px] bg-gradient-to-br from-[#007AFF] to-[#38BDF8] text-white shadow-[0_6px_14px_-4px_rgba(0,122,255,0.45)] flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5" strokeWidth={2.2} />
            </span>
            <ArrowRight className="w-4 h-4 text-blue-600/60 mt-1 shrink-0" />
          </div>
          <p className="text-[11px] sm:text-xs font-semibold text-blue-900/75 mt-3 leading-snug">
            Kế hoạch bảo dưỡng mở
          </p>
          <p className="text-2xl sm:text-[28px] font-bold font-display tracking-tight text-slate-900 tabular-nums mt-0.5">
            {stats.openTasksCount}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-600 mt-1 tabular-nums leading-snug">
            <span className={stats.overdueTasks > 0 ? 'text-[#C81E1E] font-semibold' : ''}>
              {stats.overdueTasks} quá hạn
            </span>
            <span className="hidden sm:inline"> · Lịch định kỳ</span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('alerts')}
          className={`text-left rounded-[22px] p-4 sm:p-5 bg-gradient-to-br border hover:-translate-y-0.5 active:scale-[0.98] transition-all cursor-pointer ${
            stats.openAlerts > 0
              ? 'from-[#FFF1F0] via-[#FFF8F7] to-white border-red-200/70 shadow-[0_2px_4px_rgba(255,59,48,0.04),0_10px_24px_-10px_rgba(255,59,48,0.24)] hover:shadow-[0_14px_30px_-10px_rgba(255,59,48,0.32)]'
              : 'from-[#FFFBEB] via-[#FFFDF5] to-white border-amber-200/65 shadow-[0_2px_4px_rgba(255,149,0,0.04),0_10px_24px_-10px_rgba(255,149,0,0.18)] hover:shadow-[0_14px_30px_-10px_rgba(255,149,0,0.26)]'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <span
              className={`w-10 h-10 rounded-[14px] text-white flex items-center justify-center shrink-0 ${
                stats.openAlerts > 0
                  ? 'bg-gradient-to-br from-[#FF3B30] to-[#FB7185] shadow-[0_6px_14px_-4px_rgba(255,59,48,0.45)]'
                  : 'bg-gradient-to-br from-[#FF9500] to-[#FBBF24] shadow-[0_6px_14px_-4px_rgba(255,149,0,0.4)]'
              }`}
            >
              <AlertTriangle className="w-5 h-5" strokeWidth={2.2} />
            </span>
            <ArrowRight
              className={`w-4 h-4 mt-1 shrink-0 ${
                stats.openAlerts > 0 ? 'text-red-500/60' : 'text-amber-600/60'
              }`}
            />
          </div>
          <p
            className={`text-[11px] sm:text-xs font-semibold mt-3 leading-snug ${
              stats.openAlerts > 0 ? 'text-red-900/75' : 'text-amber-900/75'
            }`}
          >
            Cảnh báo lỗi & đến hạn
          </p>
          <p
            className={`text-2xl sm:text-[28px] font-bold font-display tracking-tight tabular-nums mt-0.5 ${
              stats.openAlerts > 0 ? 'text-[#C81E1E]' : 'text-slate-900'
            }`}
          >
            {stats.openAlerts}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-600 mt-1 tabular-nums leading-snug">
            {alerts.filter((a) => a.status !== 'resolved').length} sự cố ·{' '}
            {autoAlerts.filter((a) => a.severity !== 'info').length} tự động
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('costs')}
          className="text-left rounded-[22px] p-4 sm:p-5 bg-gradient-to-br from-[#ECFDF5] via-[#F6FEFA] to-white border border-emerald-200/65 shadow-[0_2px_4px_rgba(22,163,74,0.04),0_10px_24px_-10px_rgba(22,163,74,0.2)] hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-10px_rgba(22,163,74,0.28)] active:scale-[0.98] transition-all cursor-pointer"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="w-10 h-10 rounded-[14px] bg-gradient-to-br from-[#22C55E] to-[#34D399] text-white shadow-[0_6px_14px_-4px_rgba(22,163,74,0.45)] flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" strokeWidth={2.2} />
            </span>
            <ArrowRight className="w-4 h-4 text-emerald-600/60 mt-1 shrink-0" />
          </div>
          <p className="text-[11px] sm:text-xs font-semibold text-emerald-900/75 mt-3 leading-snug">
            Chi phí tháng hiện tại
          </p>
          <p className="text-2xl sm:text-[28px] font-bold font-display tracking-tight text-slate-900 tabular-nums mt-0.5 truncate">
            {formatVNDShort(stats.totalMonthCost)}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-600 mt-1 tabular-nums leading-snug">
            <span className={stats.budgetPct > 100 ? 'text-[#C81E1E] font-semibold' : 'text-[#15803D] font-semibold'}>
              {stats.budgetPct}% NS
            </span>
            <span className="hidden sm:inline"> · Mục tiêu {formatVNDShort(stats.monthlyBudget)}</span>
          </p>
        </button>
      </div>

      {/* Quick Action Bar */}
      <div className="flex overflow-x-auto pb-1 sm:pb-0 sm:flex-wrap items-center gap-2 sm:gap-2.5">
        <button
          type="button"
          onClick={onQuickAddEquipment}
          className="inline-flex items-center gap-2 px-4 min-h-[42px] text-xs font-semibold text-white bg-[#007AFF] hover:bg-[#0062CC] rounded-full shadow-[0_6px_16px_-4px_rgba(0,122,255,0.45)] transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97]"
        >
          <Plus className="w-4 h-4" />
          Thêm thiết bị
        </button>
        <button
          type="button"
          onClick={onQuickAddTask}
          className="inline-flex items-center gap-2 px-4 min-h-[42px] text-xs font-semibold text-[#0369A1] bg-white/95 hover:bg-white border border-sky-200/70 rounded-full shadow-[0_4px_12px_-4px_rgba(15,23,42,0.08)] transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97]"
        >
          <CalendarPlus className="w-4 h-4 text-[#0284C7]" />
          Lập lịch bảo dưỡng
        </button>
        <button
          type="button"
          onClick={onQuickAddAlert}
          className="inline-flex items-center gap-2 px-4 min-h-[42px] text-xs font-semibold text-[#C81E1E] bg-white/95 hover:bg-white border border-red-200/70 rounded-full shadow-[0_4px_12px_-4px_rgba(15,23,42,0.08)] transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97]"
        >
          <AlertTriangle className="w-4 h-4 text-[#FF3B30]" />
          Báo sự cố thiết bị
        </button>
        <button
          type="button"
          onClick={() => (onQuickAddRepair ? onQuickAddRepair() : onNavigate('repairs'))}
          className="inline-flex items-center gap-2 px-4 min-h-[42px] text-xs font-semibold text-[#BE185D] bg-white/95 hover:bg-white border border-pink-200/75 rounded-full shadow-[0_4px_12px_-4px_rgba(236,72,153,0.12)] transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97]"
        >
          <Truck className="w-4 h-4 text-[#EC4899]" />
          Gửi sửa ngoài
          {stats.activeRepairs > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[#EC4899] text-white rounded-full tabular-nums">
              {stats.activeRepairs}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => onNavigate('excel')}
          className="inline-flex items-center gap-2 px-4 min-h-[42px] text-xs font-semibold text-[#15803D] bg-white/95 hover:bg-white border border-emerald-200/70 rounded-full shadow-[0_4px_12px_-4px_rgba(15,23,42,0.08)] transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97]"
        >
          <FileSpreadsheet className="w-4 h-4 text-[#16A34A]" />
          Nhập từ Excel
        </button>
      </div>

      {/* Main Split Analytics & Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5 items-stretch">
        <section className="xl:col-span-7 ios-card p-5 sm:p-6 flex flex-col">
          <div className="flex items-start justify-between gap-3 sm:gap-4 mb-4 sm:mb-5">
            <div>
              <h2 className="text-base font-bold font-display text-slate-900">
                Chi phí bảo trì theo hạng mục
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                So sánh dự toán và thực tế · Lũy kế {formatVND(stats.totalAllCost)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('costs')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#007AFF] hover:text-[#0062CC] whitespace-nowrap cursor-pointer"
            >
              Xem chi tiết
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {categoryChartData.length === 0 ? (
            <div className="flex-1 min-h-[200px] sm:min-h-[240px] flex items-center justify-center text-sm text-slate-400">
              Chưa có dữ liệu chi phí để hiển thị biểu đồ.
            </div>
          ) : (
            <div className="h-56 sm:h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChartData} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={{ stroke: '#E5E7EB' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => formatVNDShort(Number(v))}
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  <Tooltip
                    formatter={(value) => formatVND(Number(value))}
                    contentStyle={{
                      borderRadius: '14px',
                      border: '1px solid rgba(15,23,42,0.08)',
                      boxShadow: '0 8px 24px -8px rgba(15,23,42,0.16)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="budget" name="Dự toán" fill="#CBD5E1" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="actual" name="Thực tế" fill="#007AFF" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="xl:col-span-5 ios-card p-5 sm:p-6 flex flex-col">
          <div className="flex items-start justify-between gap-3 sm:gap-4 mb-4">
            <div>
              <h2 className="text-base font-bold font-display text-slate-900">
                Cảnh báo tự động ưu tiên
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Phát hiện từ chu kỳ bảo dưỡng và trạng thái thiết bị
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF3B30] hover:text-[#C81E1E] whitespace-nowrap cursor-pointer"
            >
              Mở tất cả
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {priorityAlerts.length === 0 ? (
            <div className="flex-1 min-h-[220px] flex items-center justify-center text-sm text-slate-400 text-center px-4">
              Không có cảnh báo quá hạn hoặc thiết bị gặp sự cố.
            </div>
          ) : (
            <div className="space-y-2.5">
              {priorityAlerts.map((item) => {
                const tint =
                  item.severity === 'critical'
                    ? 'bg-[#FFF1F0]/80 border-red-200/60'
                    : item.severity === 'warning'
                      ? 'bg-[#FFF8EB]/85 border-amber-200/65'
                      : 'bg-[#EFF6FF]/85 border-blue-200/60';
                return (
                  <div
                    key={item.id}
                    className={`p-3 rounded-[16px] border ${tint}`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <SeverityText severity={item.severity} />
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                        {formatDateVN(item.dateRef)}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 leading-snug">{item.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5 truncate">
                      {item.equipmentCode || item.equipmentName} · {item.location || CATEGORY_LABELS[item.category]}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Upcoming Schedule Floating Block */}
      <section className="ios-card overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-black/[0.06] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold font-display text-slate-900">
              Lịch bảo dưỡng sắp tới & đang mở
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Các công việc ưu tiên cần thực hiện trong kỳ
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('schedule')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#007AFF] hover:text-[#0062CC] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="hidden sm:inline">Xem toàn bộ lịch</span>
            <span className="sm:hidden">Tất cả</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {upcomingTasks.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-400">
            Chưa có lịch bảo dưỡng nào đang chờ xử lý.
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {upcomingTasks.map((t) => {
                const overdue = isTaskOverdue(t);
                const end = getTaskEndDate(t);
                const isMulti = end > t.scheduledDate;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onNavigate('schedule')}
                    className="w-full text-left p-4 active:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          overdue ? 'text-red-700 font-semibold' : 'text-slate-600'
                        }`}
                      >
                        {formatDateVN(t.scheduledDate)}
                        {isMulti ? ` → ${formatDateVN(end)}` : ''}
                      </span>
                      <TaskStatusText status={t.status} overdue={overdue} />
                    </div>
                    <p className="text-sm font-semibold text-slate-900 leading-snug">
                      {t.equipmentName}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{t.title}</p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="truncate">
                        {t.equipmentCode || '—'} · {t.assignee || 'Chưa phân công'}
                      </span>
                      <span className="font-mono tabular-nums text-slate-700 shrink-0">
                        {formatVNDShort(t.estimatedCost)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-6 whitespace-nowrap">Ngày dự kiến</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Thiết bị</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Công việc bảo trì</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Phụ trách</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Dự toán</th>
                    <th className="py-2.5 px-6 whitespace-nowrap">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {upcomingTasks.map((t) => {
                    const overdue = isTaskOverdue(t);
                    const end = getTaskEndDate(t);
                    const isMulti = end > t.scheduledDate;
                    return (
                      <tr key={t.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-6 font-mono text-xs tabular-nums whitespace-nowrap text-slate-700">
                          <div>{formatDateVN(t.scheduledDate)}</div>
                          {isMulti && (
                            <div className="text-[11px] text-slate-500">→ {formatDateVN(end)}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 min-w-[180px]">
                          <div className="font-medium text-slate-900 truncate max-w-[240px]">
                            {t.equipmentName}
                          </div>
                          <div className="text-xs text-slate-500 font-mono">
                            {t.equipmentCode || '—'} · {t.location || CATEGORY_LABELS[t.category]}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-700 min-w-[200px]">{t.title}</td>
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {t.assignee || 'Chưa phân công'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap text-slate-700">
                          {formatVND(t.estimatedCost)}
                        </td>
                        <td className="py-3 px-6 whitespace-nowrap">
                          <TaskStatusText status={t.status} overdue={overdue} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
