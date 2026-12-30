import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarPlus,
  Database,
  FileSpreadsheet,
  Plus,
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
  settings: AppSettings | null;
  seeding: boolean;
  onSeedDemo: () => void;
  onNavigate: (section: NavSection) => void;
  onQuickAddEquipment: () => void;
  onQuickAddTask: () => void;
  onQuickAddAlert: () => void;
}

export function DashboardView({
  equipment,
  tasks,
  alerts,
  autoAlerts,
  costs,
  settings,
  seeding,
  onSeedDemo,
  onNavigate,
  onQuickAddEquipment,
  onQuickAddTask,
  onQuickAddAlert,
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
    };
  }, [equipment, tasks, alerts, autoAlerts, costs, settings, monthKey]);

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
    <div className="space-y-6">
      {isEmptyWorkspace && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
          <div className="grid sm:grid-cols-12 gap-5 sm:gap-6 items-center flex-1">
            <div className="sm:col-span-4 rounded-lg overflow-hidden bg-slate-100 aspect-[4/3]">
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
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Database className="w-4 h-4" />
                  {seeding ? 'Đang nạp dữ liệu mẫu...' : 'Nạp dữ liệu mẫu Resort'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('excel')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Nhập từ file Excel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4-Column Full-Width KPI Strip */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigate('equipment')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-3.5 sm:p-5 transition-colors cursor-pointer"
        >
          <p className="text-[11px] sm:text-xs font-medium text-slate-500 leading-snug">
            Tổng thiết bị kỹ thuật
          </p>
          <p className="text-xl sm:text-2xl font-bold font-mono text-slate-900 tabular-nums mt-1.5 sm:mt-2">
            {stats.totalEquipment}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-1 sm:mt-1.5 tabular-nums leading-snug">
            {stats.operational} hoạt động tốt ·{' '}
            <span className={stats.faulted > 0 ? 'text-red-700 font-medium' : ''}>
              {stats.faulted} cần KT
            </span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('schedule')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-3.5 sm:p-5 transition-colors cursor-pointer"
        >
          <p className="text-[11px] sm:text-xs font-medium text-slate-500 leading-snug">
            Kế hoạch bảo dưỡng mở
          </p>
          <p className="text-xl sm:text-2xl font-bold font-mono text-slate-900 tabular-nums mt-1.5 sm:mt-2">
            {stats.openTasksCount}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-1 sm:mt-1.5 tabular-nums leading-snug">
            <span className={stats.overdueTasks > 0 ? 'text-red-700 font-medium' : ''}>
              {stats.overdueTasks} quá hạn
            </span>
            <span className="hidden sm:inline"> · Đồng bộ lịch định kỳ</span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('alerts')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-3.5 sm:p-5 transition-colors cursor-pointer"
        >
          <p className="text-[11px] sm:text-xs font-medium text-slate-500 leading-snug">
            Cảnh báo lỗi & đến hạn
          </p>
          <p
            className={`text-xl sm:text-2xl font-bold font-mono tabular-nums mt-1.5 sm:mt-2 ${
              stats.openAlerts > 0 ? 'text-red-700' : 'text-slate-900'
            }`}
          >
            {stats.openAlerts}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-1 sm:mt-1.5 tabular-nums leading-snug">
            {alerts.filter((a) => a.status !== 'resolved').length} sự cố ·{' '}
            {autoAlerts.filter((a) => a.severity !== 'info').length} tự động
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('costs')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-3.5 sm:p-5 transition-colors cursor-pointer"
        >
          <p className="text-[11px] sm:text-xs font-medium text-slate-500 leading-snug">
            Chi phí tháng hiện tại
          </p>
          <p className="text-xl sm:text-2xl font-bold font-mono text-slate-900 tabular-nums mt-1.5 sm:mt-2 truncate">
            {formatVNDShort(stats.totalMonthCost)}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-1 sm:mt-1.5 tabular-nums leading-snug">
            <span className={stats.budgetPct > 100 ? 'text-red-700 font-medium' : 'text-emerald-700 font-medium'}>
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
          className="inline-flex items-center gap-2 px-3.5 sm:px-4 min-h-[40px] text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Thêm thiết bị
        </button>
        <button
          type="button"
          onClick={onQuickAddTask}
          className="inline-flex items-center gap-2 px-3.5 sm:px-4 min-h-[40px] text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <CalendarPlus className="w-3.5 h-3.5" />
          Lập lịch bảo dưỡng
        </button>
        <button
          type="button"
          onClick={onQuickAddAlert}
          className="inline-flex items-center gap-2 px-3.5 sm:px-4 min-h-[40px] text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          Báo sự cố thiết bị
        </button>
        <button
          type="button"
          onClick={() => onNavigate('excel')}
          className="inline-flex items-center gap-2 px-3.5 sm:px-4 min-h-[40px] text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          Nhập từ Excel
        </button>
      </div>

      {/* Main Split Analytics & Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-6 items-stretch">
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-4 sm:p-6 flex flex-col">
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
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#115E59] whitespace-nowrap cursor-pointer"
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
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={{ stroke: '#E2E8F0' }}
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
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="budget" name="Dự toán" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="actual" name="Thực tế" fill="#0F766E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-4 sm:p-6 flex flex-col">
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
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#115E59] whitespace-nowrap cursor-pointer"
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
            <div className="divide-y divide-slate-100">
              {priorityAlerts.map((item) => (
                <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <SeverityText severity={item.severity} />
                    <span className="text-xs font-mono text-slate-400 tabular-nums">
                      {formatDateVN(item.dateRef)}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-slate-900 leading-snug">{item.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {item.equipmentCode || item.equipmentName} · {item.location || CATEGORY_LABELS[item.category]}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Upcoming Schedule Table / Mobile Card List */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 flex items-center justify-between gap-3">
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
            className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#115E59] whitespace-nowrap shrink-0 cursor-pointer"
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
