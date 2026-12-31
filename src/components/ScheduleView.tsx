import { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  List,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Equipment,
  EquipmentCategory,
  MaintenanceTask,
  TaskStatus,
  TaskType,
} from '../types';
import {
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
  TASK_STATUS_LABELS,
  TASK_TYPE_LABELS,
} from '../types';
import {
  durationDaysInclusive,
  formatDateVN,
  formatShortDayMonth,
  formatVND,
  getMondayOfWeek,
  getTaskEndDate,
  isTaskOverdue,
  matchesSearch,
  taskCoversDate,
  toISODate,
  todayISO,
} from '../utils/format';
import { Modal } from './Modal';
import { getTaskStatusVisual, TaskStatusText } from './StatusText';

interface ScheduleViewProps {
  equipment: Equipment[];
  tasks: MaintenanceTask[];
  onSaveTask: (
    data: Omit<MaintenanceTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onCompleteTask: (
    task: MaintenanceTask,
    payload: {
      completedDate: string;
      actualCost: number;
      notes: string;
      logCost: boolean;
      vendor: string;
    }
  ) => Promise<void>;
  onDeleteTask: (task: MaintenanceTask) => Promise<void>;
  preselectedEquipment: Equipment | null;
  onClearPreselected: () => void;
  externalCreateTrigger: number;
}

const EMPTY_TASK = {
  equipmentId: '',
  equipmentCode: '',
  equipmentName: '',
  title: '',
  type: 'preventive' as TaskType,
  category: 'HVAC' as EquipmentCategory,
  location: '',
  scheduledDate: todayISO(),
  endDate: todayISO(),
  completedDate: '',
  assignee: '',
  status: 'pending' as TaskStatus,
  estimatedCost: 0,
  actualCost: 0,
  notes: '',
};

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const WEEKDAY_FULL = [
  'Thứ 2',
  'Thứ 3',
  'Thứ 4',
  'Thứ 5',
  'Thứ 6',
  'Thứ 7',
  'Chủ nhật',
];

const ROW_TINT: Record<'overdue' | 'pending' | 'in_progress' | 'completed', string> = {
  overdue: 'bg-[#FFF1F0]/55 hover:bg-[#FFF1F0]/85',
  pending: 'bg-[#FFF8EB]/55 hover:bg-[#FFF8EB]/85',
  in_progress: 'bg-[#EFF6FF]/55 hover:bg-[#EFF6FF]/85',
  completed: 'bg-[#ECFDF5]/45 hover:bg-[#ECFDF5]/75',
};

export function ScheduleView({
  equipment,
  tasks,
  onSaveTask,
  onCompleteTask,
  onDeleteTask,
  preselectedEquipment,
  onClearPreselected,
  externalCreateTrigger,
}: ScheduleViewProps) {
  const [viewMode, setViewMode] = useState<'list' | 'week' | 'calendar'>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [weekCursor, setWeekCursor] = useState(() => getMondayOfWeek(new Date()));
  const [selectedDay, setSelectedDay] = useState<string>(todayISO());

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MaintenanceTask | null>(null);
  const [form, setForm] = useState(EMPTY_TASK);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [completingTask, setCompletingTask] = useState<MaintenanceTask | null>(null);
  const [completeDate, setCompleteDate] = useState(todayISO());
  const [completeCost, setCompleteCost] = useState(0);
  const [completeVendor, setCompleteVendor] = useState('');
  const [completeNotes, setCompleteNotes] = useState('');
  const [logCostRecord, setLogCostRecord] = useState(true);

  const [lastTrigger, setLastTrigger] = useState(externalCreateTrigger);

  if (preselectedEquipment) {
    const targetDate = preselectedEquipment.nextMaintenanceDate || todayISO();
    setEditing(null);
    setForm({
      ...EMPTY_TASK,
      equipmentId: preselectedEquipment.id,
      equipmentCode: preselectedEquipment.code,
      equipmentName: preselectedEquipment.name,
      category: preselectedEquipment.category,
      location: preselectedEquipment.location,
      scheduledDate: targetDate,
      endDate: targetDate,
      title: `Bảo dưỡng định kỳ ${preselectedEquipment.name}`,
    });
    setFormError('');
    setModalOpen(true);
    onClearPreselected();
  } else if (externalCreateTrigger !== lastTrigger) {
    const today = todayISO();
    setLastTrigger(externalCreateTrigger);
    setEditing(null);
    setForm({ ...EMPTY_TASK, scheduledDate: today, endDate: today });
    setFormError('');
    setModalOpen(true);
  }

  const filtered = useMemo(() => {
    return tasks
      .filter((t) => {
        if (filterStatus === 'overdue') {
          if (!isTaskOverdue(t)) return false;
        } else if (filterStatus !== 'all' && t.status !== filterStatus) {
          return false;
        }
        if (filterType !== 'all' && t.type !== filterType) return false;
        if (
          searchQuery.trim() &&
          !matchesSearch(
            searchQuery,
            t.equipmentCode,
            t.equipmentName,
            t.title,
            t.location,
            t.assignee,
            t.notes,
            CATEGORY_LABELS[t.category],
            TASK_TYPE_LABELS[t.type],
            isTaskOverdue(t) ? 'quá hạn' : TASK_STATUS_LABELS[t.status]
          )
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
  }, [tasks, filterStatus, filterType, searchQuery]);

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(
        weekCursor.getFullYear(),
        weekCursor.getMonth(),
        weekCursor.getDate() + i
      );
      return {
        dateStr: toISODate(d),
        day: d.getDate(),
        month: d.getMonth() + 1,
        weekdayShort: WEEKDAYS[i],
        weekdayFull: WEEKDAY_FULL[i],
      };
    });
  }, [weekCursor]);

  const calendarDays = useMemo(() => {
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: { dateStr: string; day: number; inMonth: boolean }[] = [];
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(year, month, -i);
      cells.push({ dateStr: toISODate(d), day: d.getDate(), inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({
        dateStr: toISODate(new Date(year, month, day)),
        day,
        inMonth: true,
      });
    }
    while (cells.length % 7 !== 0) {
      const nextIdx = cells.length - startOffset - daysInMonth + 1;
      const d = new Date(year, month + 1, nextIdx);
      cells.push({ dateStr: toISODate(d), day: d.getDate(), inMonth: false });
    }
    return cells;
  }, [monthCursor]);

  // Map every date covered by a task ([scheduledDate, endDate])
  const tasksForDate = useMemo(() => {
    return (dateStr: string) =>
      filtered.filter((t) => taskCoversDate(t, dateStr));
  }, [filtered]);

  // Upcoming preventive due dates from equipment registry that don't already have an open task covering that date
  const previewEquipmentByDate = useMemo(() => {
    const map = new Map<string, Equipment[]>();
    if (filterStatus !== 'all' || (filterType !== 'all' && filterType !== 'preventive')) {
      return map;
    }
    for (const eq of equipment) {
      const due = (eq.nextMaintenanceDate || '').slice(0, 10);
      if (!due || !/^\d{4}-\d{2}-\d{2}$/.test(due)) continue;
      if (
        searchQuery.trim() &&
        !matchesSearch(searchQuery, eq.code, eq.name, eq.location, CATEGORY_LABELS[eq.category])
      ) {
        continue;
      }
      const alreadyScheduled = tasks.some(
        (t) =>
          t.status !== 'completed' &&
          taskCoversDate(t, due) &&
          ((t.equipmentId && t.equipmentId === eq.id) ||
            (t.equipmentCode && t.equipmentCode.toUpperCase() === eq.code.toUpperCase()))
      );
      if (!alreadyScheduled) {
        const list = map.get(due) || [];
        list.push(eq);
        map.set(due, list);
      }
    }
    return map;
  }, [equipment, tasks, filterStatus, filterType, searchQuery]);

  const weekSummary = useMemo(() => {
    const taskIds = new Set<string>();
    let previewCount = 0;
    let overdueCount = 0;
    for (const wd of weekDays) {
      for (const t of tasksForDate(wd.dateStr)) {
        if (!taskIds.has(t.id)) {
          taskIds.add(t.id);
          if (isTaskOverdue(t)) overdueCount += 1;
        }
      }
      previewCount += (previewEquipmentByDate.get(wd.dateStr) || []).length;
    }
    return { taskCount: taskIds.size, previewCount, overdueCount };
  }, [weekDays, tasksForDate, previewEquipmentByDate]);

  const monthSummary = useMemo(() => {
    const taskIds = new Set<string>();
    let previewCount = 0;
    let overdueCount = 0;
    for (const cell of calendarDays) {
      if (!cell.inMonth) continue;
      for (const t of tasksForDate(cell.dateStr)) {
        if (!taskIds.has(t.id)) {
          taskIds.add(t.id);
          if (isTaskOverdue(t)) overdueCount += 1;
        }
      }
      previewCount += (previewEquipmentByDate.get(cell.dateStr) || []).length;
    }
    return { taskCount: taskIds.size, previewCount, overdueCount };
  }, [calendarDays, tasksForDate, previewEquipmentByDate]);

  const openCreate = (dateOverride?: string) => {
    const d = dateOverride || todayISO();
    setEditing(null);
    setForm({ ...EMPTY_TASK, scheduledDate: d, endDate: d });
    setFormError('');
    setModalOpen(true);
  };

  const openCreateFromPreview = (eq: Equipment, dateStr: string) => {
    setEditing(null);
    setForm({
      ...EMPTY_TASK,
      equipmentId: eq.id,
      equipmentCode: eq.code,
      equipmentName: eq.name,
      category: eq.category,
      location: eq.location,
      type: 'preventive',
      scheduledDate: dateStr,
      endDate: dateStr,
      title: `Bảo dưỡng định kỳ ${eq.name}`,
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (t: MaintenanceTask) => {
    setEditing(t);
    setForm({
      equipmentId: t.equipmentId,
      equipmentCode: t.equipmentCode,
      equipmentName: t.equipmentName,
      title: t.title,
      type: t.type,
      category: t.category,
      location: t.location,
      scheduledDate: t.scheduledDate,
      endDate: getTaskEndDate(t),
      completedDate: t.completedDate,
      assignee: t.assignee,
      status: t.status,
      estimatedCost: t.estimatedCost,
      actualCost: t.actualCost,
      notes: t.notes,
    });
    setFormError('');
    setModalOpen(true);
  };

  const openComplete = (t: MaintenanceTask) => {
    setCompletingTask(t);
    setCompleteDate(todayISO());
    setCompleteCost(t.actualCost > 0 ? t.actualCost : t.estimatedCost);
    setCompleteVendor('');
    setCompleteNotes(t.notes || '');
    setLogCostRecord(true);
  };

  const handleSelectEquipment = (eqId: string) => {
    const eq = equipment.find((e) => e.id === eqId);
    if (!eq) {
      setForm({ ...form, equipmentId: '', equipmentCode: '' });
      return;
    }
    setForm({
      ...form,
      equipmentId: eq.id,
      equipmentCode: eq.code,
      equipmentName: eq.name,
      category: eq.category,
      location: eq.location,
    });
  };

  const handleStartDateChange = (nextStart: string) => {
    setForm((prev) => ({
      ...prev,
      scheduledDate: nextStart,
      endDate: !prev.endDate || prev.endDate < nextStart ? nextStart : prev.endDate,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.equipmentName.trim()) {
      setFormError('Vui lòng nhập nội dung bảo trì và tên thiết bị.');
      return;
    }
    if (!form.scheduledDate) {
      setFormError('Vui lòng chọn ngày bắt đầu.');
      return;
    }
    const safeEnd = form.endDate || form.scheduledDate;
    if (safeEnd < form.scheduledDate) {
      setFormError('Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await onSaveTask(
        {
          ...form,
          title: form.title.trim(),
          equipmentName: form.equipmentName.trim(),
          scheduledDate: form.scheduledDate,
          endDate: safeEnd,
          estimatedCost: Math.max(0, Number(form.estimatedCost) || 0),
          actualCost: Math.max(0, Number(form.actualCost) || 0),
        },
        editing?.id
      );
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể lưu lịch bảo dưỡng.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingTask) return;
    setSaving(true);
    try {
      await onCompleteTask(completingTask, {
        completedDate: completeDate,
        actualCost: Math.max(0, Number(completeCost) || 0),
        notes: completeNotes,
        logCost: logCostRecord,
        vendor: completeVendor,
      });
      setCompletingTask(null);
    } finally {
      setSaving(false);
    }
  };

  const today = todayISO();
  const monthLabel = `Tháng ${monthCursor.getMonth() + 1} / ${monthCursor.getFullYear()}`;
  const weekStart = weekDays[0];
  const weekEnd = weekDays[6];
  const weekLabel = `Tuần ${formatShortDayMonth(weekStart.dateStr)} – ${formatDateVN(
    weekEnd.dateStr
  )}`;
  const formDuration = durationDaysInclusive(form.scheduledDate, form.endDate);

  const selectedDayTasks = tasksForDate(selectedDay);
  const selectedDayPreviews = previewEquipmentByDate.get(selectedDay) || [];

  const renderLegend = () => (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 bg-slate-50/70 border-t border-slate-200 text-[11px] font-medium text-slate-600">
      <span className="inline-flex items-center gap-1.5">
        <span className="w-2.5 h-2.5 rounded-full bg-red-500" aria-hidden="true" />
        Quá hạn
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="w-2.5 h-2.5 rounded-full bg-amber-500" aria-hidden="true" />
        Chờ thực hiện
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="w-2.5 h-2.5 rounded-full bg-sky-500" aria-hidden="true" />
        Đang thực hiện
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
        Đã hoàn thành
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span
          className="w-2.5 h-2.5 rounded-full border border-dashed border-teal-600 bg-teal-50"
          aria-hidden="true"
        />
        Dự kiến định kỳ
      </span>
    </div>
  );

  const renderDateRangeText = (t: MaintenanceTask, compact = false) => {
    const end = getTaskEndDate(t);
    const days = durationDaysInclusive(t.scheduledDate, end);
    if (days === 1) {
      return compact ? formatShortDayMonth(t.scheduledDate) : formatDateVN(t.scheduledDate);
    }
    return compact
      ? `${formatShortDayMonth(t.scheduledDate)} → ${formatShortDayMonth(end)}`
      : `${formatDateVN(t.scheduledDate)} → ${formatDateVN(end)}`;
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="ios-card p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
          <div className="grid grid-cols-3 sm:flex items-center gap-1 ios-segmented">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-h-[38px] text-xs font-semibold rounded-[9px] transition-all whitespace-nowrap cursor-pointer ${
                viewMode === 'list'
                  ? 'ios-segmented-active'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Danh sách
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-h-[38px] text-xs font-semibold rounded-[9px] transition-all whitespace-nowrap cursor-pointer ${
                viewMode === 'week'
                  ? 'ios-segmented-active'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarRange className="w-3.5 h-3.5" />
              Xem tuần
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-h-[38px] text-xs font-semibold rounded-[9px] transition-all whitespace-nowrap cursor-pointer ${
                viewMode === 'calendar'
                  ? 'ios-segmented-active'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              Xem tháng
            </button>
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm mã TB, công việc, KTV..."
              aria-label="Tìm nhanh lịch bảo dưỡng"
              className="w-full pl-9 pr-8 py-2 min-h-[42px] text-sm border border-slate-200 rounded-lg bg-white text-slate-700 placeholder:text-slate-400 focus:border-[#0F766E] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Xóa tìm kiếm"
                className="p-1 text-slate-400 hover:text-slate-700 absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:flex gap-2.5 sm:gap-3">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              aria-label="Lọc theo trạng thái"
              className="w-full sm:w-auto px-3 py-2 min-h-[42px] text-sm border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="overdue">Quá hạn</option>
              <option value="pending">Chờ thực hiện</option>
              <option value="in_progress">Đang thực hiện</option>
              <option value="completed">Đã hoàn thành</option>
            </select>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              aria-label="Lọc theo loại công việc"
              className="w-full sm:w-auto px-3 py-2 min-h-[42px] text-sm border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="all">Tất cả loại hình</option>
              {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map((t) => (
                <option key={t} value={t}>
                  {TASK_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openCreate()}
          className="inline-flex items-center justify-center gap-2 px-5 py-2 min-h-[44px] w-full sm:w-auto text-sm font-semibold text-white bg-[#007AFF] hover:bg-[#0062CC] rounded-full shadow-[0_6px_16px_-4px_rgba(0,122,255,0.45)] transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98]"
        >
          <Plus className="w-4 h-4" />
          Tạo lịch bảo dưỡng
        </button>
      </div>

      {/* Week Preview Mode */}
      {viewMode === 'week' && (
        <div className="ios-card overflow-hidden">
          <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <h2 className="text-sm sm:text-base font-bold font-display text-slate-900">
                {weekLabel}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {weekSummary.taskCount} lịch bảo trì
                {weekSummary.overdueCount > 0 && (
                  <span className="text-red-700 font-semibold">
                    {' '}
                    · {weekSummary.overdueCount} quá hạn
                  </span>
                )}
                {weekSummary.previewCount > 0 && (
                  <span className="text-teal-700 font-medium">
                    {' '}
                    · {weekSummary.previewCount} dự kiến định kỳ
                  </span>
                )}
              </p>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() =>
                  setWeekCursor(
                    new Date(
                      weekCursor.getFullYear(),
                      weekCursor.getMonth(),
                      weekCursor.getDate() - 7
                    )
                  )
                }
                aria-label="Tuần trước"
                className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setWeekCursor(getMondayOfWeek(new Date()))}
                className="px-2.5 sm:px-3 min-h-[38px] text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                Tuần này
              </button>
              <button
                type="button"
                onClick={() =>
                  setWeekCursor(
                    new Date(
                      weekCursor.getFullYear(),
                      weekCursor.getMonth(),
                      weekCursor.getDate() + 7
                    )
                  )
                }
                aria-label="Tuần sau"
                className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Desktop 7-column Week Board */}
          <div className="hidden md:grid grid-cols-7 divide-x divide-slate-100 min-h-[320px]">
            {weekDays.map((wd) => {
              const items = tasksForDate(wd.dateStr);
              const previews = previewEquipmentByDate.get(wd.dateStr) || [];
              const isToday = wd.dateStr === today;
              return (
                <div
                  key={wd.dateStr}
                  className={`flex flex-col min-w-0 ${
                    isToday ? 'bg-teal-50/25' : 'bg-white'
                  }`}
                >
                  <div
                    className={`px-2.5 py-2.5 border-b border-slate-200/70 flex items-center justify-between gap-1 ${
                      isToday ? 'bg-[#007AFF]/[0.09]' : 'bg-[#F2F2F7]/65'
                    }`}
                  >
                    <div className="min-w-0">
                      <p
                        className={`text-[11px] font-semibold ${
                          isToday ? 'text-[#007AFF]' : 'text-slate-500'
                        }`}
                      >
                        {wd.weekdayShort}
                      </p>
                      <p
                        className={`text-sm font-bold font-mono tabular-nums ${
                          isToday ? 'text-[#007AFF]' : 'text-slate-800'
                        }`}
                      >
                        {String(wd.day).padStart(2, '0')}/{String(wd.month).padStart(2, '0')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openCreate(wd.dateStr)}
                      title={`Thêm lịch ngày ${formatDateVN(wd.dateStr)}`}
                      className="w-6 h-6 flex items-center justify-center rounded-full text-slate-400 hover:text-[#007AFF] hover:bg-white cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex-1 p-2 space-y-2">
                    {items.length === 0 && previews.length === 0 && (
                      <p className="text-[11px] text-slate-300 text-center py-6">Trống</p>
                    )}
                    {items.map((t) => {
                      const overdue = isTaskOverdue(t);
                      const visual = getTaskStatusVisual(t.status, overdue);
                      const days = durationDaysInclusive(t.scheduledDate, getTaskEndDate(t));
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() =>
                            t.status === 'completed' ? openEdit(t) : openComplete(t)
                          }
                          className={`w-full text-left px-2.5 py-2 rounded-[14px] border transition-all cursor-pointer active:scale-[0.98] ${visual.card}`}
                          title={`${t.title} — ${t.equipmentName}`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold opacity-90 truncate">
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${visual.dot}`} aria-hidden="true" />
                              {t.equipmentCode || 'TB'}
                            </span>
                            {days > 1 && (
                              <span className="text-[9px] font-mono font-semibold px-1 rounded bg-white/70 shrink-0">
                                {days}n
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-semibold leading-snug mt-0.5 line-clamp-2">
                            {t.equipmentName}
                          </p>
                          <p className="text-[10px] opacity-80 mt-0.5 line-clamp-1">{t.title}</p>
                          {days > 1 && (
                            <p className="text-[9px] font-mono opacity-75 mt-1 tabular-nums">
                              {renderDateRangeText(t, true)}
                            </p>
                          )}
                        </button>
                      );
                    })}

                    {previews.map((eq) => (
                      <button
                        key={`prev-${eq.id}`}
                        type="button"
                        onClick={() => openCreateFromPreview(eq, wd.dateStr)}
                        className="w-full text-left px-2 py-1.5 rounded-lg border border-dashed border-teal-400 bg-teal-50/60 hover:bg-teal-100/70 text-teal-900 transition-colors cursor-pointer"
                        title={`Tạo lịch bảo dưỡng định kỳ cho ${eq.name}`}
                      >
                        <div className="flex items-center gap-1 text-[10px] font-semibold text-teal-700">
                          <Sparkles className="w-3 h-3 shrink-0" />
                          <span>Dự kiến</span>
                        </div>
                        <p className="text-[11px] font-semibold leading-snug mt-0.5 line-clamp-1">
                          {eq.code || eq.name}
                        </p>
                        <p className="text-[10px] text-teal-800/80 line-clamp-1">
                          + Chạm để tạo lịch
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Mobile Vertical Day-by-Day Week List */}
          <div className="md:hidden divide-y divide-slate-200">
            {weekDays.map((wd) => {
              const items = tasksForDate(wd.dateStr);
              const previews = previewEquipmentByDate.get(wd.dateStr) || [];
              const isToday = wd.dateStr === today;
              return (
                <div key={wd.dateStr} className={isToday ? 'bg-[#007AFF]/[0.03]' : 'bg-white'}>
                  <div className="px-4 py-2.5 flex items-center justify-between gap-2 bg-[#F2F2F7]/75 border-b border-slate-200/60">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`text-xs font-bold ${
                          isToday ? 'text-[#007AFF]' : 'text-slate-800'
                        }`}
                      >
                        {wd.weekdayFull}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-slate-500">
                        {formatDateVN(wd.dateStr)}
                      </span>
                      {isToday && (
                        <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-[#007AFF] text-white">
                          Hôm nay
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => openCreate(wd.dateStr)}
                      className="inline-flex items-center gap-1 px-2.5 min-h-[32px] text-[11px] font-semibold text-[#007AFF] bg-white hover:bg-[#007AFF]/10 rounded-full shadow-xs cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Thêm
                    </button>
                  </div>

                  {items.length === 0 && previews.length === 0 ? (
                    <p className="px-4 py-3 text-xs text-slate-400">Không có lịch bảo dưỡng.</p>
                  ) : (
                    <div className="p-3 space-y-2.5">
                      {items.map((t) => {
                        const overdue = isTaskOverdue(t);
                        const visual = getTaskStatusVisual(t.status, overdue);
                        const days = durationDaysInclusive(t.scheduledDate, getTaskEndDate(t));
                        return (
                          <div
                            key={t.id}
                            className={`rounded-[18px] border p-3.5 space-y-2.5 ${visual.card}`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900 leading-snug">
                                  {t.equipmentName}
                                </p>
                                <p className="text-xs text-slate-700 mt-0.5">{t.title}</p>
                                {days > 1 && (
                                  <p className="text-[11px] font-mono text-slate-600 mt-1 tabular-nums">
                                    {renderDateRangeText(t)} ({days} ngày)
                                  </p>
                                )}
                              </div>
                              <TaskStatusText status={t.status} overdue={overdue} />
                            </div>
                            <div className="flex items-center gap-2">
                              {t.status !== 'completed' && (
                                <button
                                  type="button"
                                  onClick={() => openComplete(t)}
                                  className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Hoàn thành
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEdit(t)}
                                className="inline-flex items-center justify-center gap-1 min-h-[38px] px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                Sửa
                              </button>
                            </div>
                          </div>
                        );
                      })}

                      {previews.map((eq) => (
                        <div
                          key={`mprev-${eq.id}`}
                          className="rounded-lg border border-dashed border-teal-400 bg-teal-50/70 p-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 text-[11px] font-semibold text-teal-700">
                              <Sparkles className="w-3 h-3 shrink-0" />
                              <span>Dự kiến đến hạn</span>
                            </div>
                            <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                              {eq.name}
                            </p>
                            <p className="text-[11px] text-slate-600 font-mono truncate">
                              {eq.code} · {eq.location}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => openCreateFromPreview(eq, wd.dateStr)}
                            className="shrink-0 inline-flex items-center gap-1 px-3 min-h-[38px] text-xs font-semibold text-white bg-[#0F766E] rounded-lg cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Tạo lịch
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {renderLegend()}
        </div>
      )}

      {/* Month Preview Mode */}
      {viewMode === 'calendar' && (
        <div className="space-y-4">
          <div className="ios-card overflow-hidden">
            <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm sm:text-base font-bold font-display text-slate-900">
                  {monthLabel}
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 tabular-nums">
                  {monthSummary.taskCount} lịch bảo trì
                  {monthSummary.overdueCount > 0 && (
                    <span className="text-red-700 font-semibold">
                      {' '}
                      · {monthSummary.overdueCount} quá hạn
                    </span>
                  )}
                  {monthSummary.previewCount > 0 && (
                    <span className="text-teal-700 font-medium">
                      {' '}
                      · {monthSummary.previewCount} dự kiến
                    </span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setMonthCursor(
                      new Date(monthCursor.getFullYear(), monthCursor.getMonth() - 1, 1)
                    )
                  }
                  aria-label="Tháng trước"
                  className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const n = new Date();
                    setMonthCursor(new Date(n.getFullYear(), n.getMonth(), 1));
                    setSelectedDay(todayISO());
                  }}
                  className="px-2.5 sm:px-3 min-h-[38px] text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  Hôm nay
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setMonthCursor(
                      new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 1)
                    )
                  }
                  aria-label="Tháng sau"
                  className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/70">
              {WEEKDAYS.map((w) => (
                <div
                  key={w}
                  className="py-2 text-center text-[11px] sm:text-xs font-semibold text-slate-500"
                >
                  {w}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
              {calendarDays.map((cell) => {
                const items = tasksForDate(cell.dateStr);
                const previews = previewEquipmentByDate.get(cell.dateStr) || [];
                const isToday = cell.dateStr === today;
                const isSelected = cell.dateStr === selectedDay;
                const combinedCount = items.length + previews.length;

                return (
                  <div
                    key={cell.dateStr}
                    onClick={() => setSelectedDay(cell.dateStr)}
                    className={`min-h-[60px] sm:min-h-[116px] p-1 sm:p-2 transition-colors cursor-pointer ${
                      cell.inMonth ? 'bg-white' : 'bg-slate-50/50 text-slate-400'
                    } ${isSelected ? 'ring-2 ring-inset ring-[#007AFF]/60 bg-[#007AFF]/[0.03]' : ''}`}
                  >
                    <div className="flex items-center justify-between mb-1 sm:mb-1.5">
                      <span
                        className={`text-[11px] sm:text-xs font-mono tabular-nums ${
                          isToday
                            ? 'text-white bg-[#007AFF] px-1.5 py-0.5 rounded-full font-semibold'
                            : 'font-medium pl-0.5'
                        }`}
                      >
                        {cell.day}
                      </span>
                      {cell.inMonth && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openCreate(cell.dateStr);
                          }}
                          title="Thêm lịch vào ngày này"
                          className="hidden sm:inline-block text-slate-300 hover:text-[#007AFF] text-xs leading-none p-0.5 cursor-pointer"
                        >
                          +
                        </button>
                      )}
                    </div>

                    {/* Mobile compact color-coded dots */}
                    {combinedCount > 0 && (
                      <div className="flex sm:hidden flex-wrap gap-1 px-0.5 pt-0.5">
                        {items.slice(0, 4).map((t) => {
                          const visual = getTaskStatusVisual(t.status, isTaskOverdue(t));
                          return (
                            <span
                              key={t.id}
                              className={`w-2 h-2 rounded-full ${visual.dot}`}
                            />
                          );
                        })}
                        {previews.slice(0, Math.max(0, 4 - items.length)).map((eq) => (
                          <span
                            key={`mdot-${eq.id}`}
                            className="w-2 h-2 rounded-full border border-dashed border-teal-600 bg-teal-50"
                          />
                        ))}
                        {combinedCount > 4 && (
                          <span className="text-[9px] text-slate-500 leading-none">+</span>
                        )}
                      </div>
                    )}

                    {/* Desktop/Tablet task & preview chips */}
                    <div className="hidden sm:block space-y-1">
                      {items.slice(0, 3).map((t) => {
                        const overdue = isTaskOverdue(t);
                        const visual = getTaskStatusVisual(t.status, overdue);
                        const end = getTaskEndDate(t);
                        const isMulti = end > t.scheduledDate;
                        const isStart = t.scheduledDate === cell.dateStr;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (t.status === 'completed') {
                                openEdit(t);
                              } else {
                                openComplete(t);
                              }
                            }}
                            className={`w-full text-left text-[11px] leading-tight px-1.5 py-1 rounded border truncate cursor-pointer flex items-center gap-1 ${visual.card}`}
                            title={`${t.title} — ${t.equipmentName} (${renderDateRangeText(t)})`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${visual.dot}`}
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {isMulti ? (isStart ? '▸ ' : '→ ') : ''}
                              {t.equipmentCode || t.equipmentName}
                            </span>
                          </button>
                        );
                      })}
                      {items.length < 3 &&
                        previews.slice(0, 3 - items.length).map((eq) => (
                          <button
                            key={`pchip-${eq.id}`}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openCreateFromPreview(eq, cell.dateStr);
                            }}
                            className="w-full text-left text-[10px] leading-tight px-1.5 py-1 rounded border border-dashed border-teal-400 bg-teal-50/70 hover:bg-teal-100/80 text-teal-900 truncate cursor-pointer"
                            title={`Dự kiến bảo dưỡng ${eq.name} — nhấn để tạo lịch`}
                          >
                            {eq.code || eq.name}
                          </button>
                        ))}
                      {combinedCount > 3 && (
                        <p className="text-[10px] text-slate-500 pl-1 font-medium">
                          +{combinedCount - 3} mục khác
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {renderLegend()}
          </div>

          {/* Selected Day Preview Panel (mobile + desktop when selected) */}
          <div className="ios-card overflow-hidden">
            <div className="px-4 sm:px-6 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold font-display text-slate-900 tabular-nums">
                  Chi tiết ngày {formatDateVN(selectedDay)}
                </p>
                <p className="text-xs text-slate-500 tabular-nums">
                  {selectedDayTasks.length} lịch bảo trì
                  {selectedDayPreviews.length > 0 &&
                    ` · ${selectedDayPreviews.length} thiết bị dự kiến đến hạn`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openCreate(selectedDay)}
                className="inline-flex items-center gap-1 px-3.5 min-h-[36px] text-xs font-semibold text-[#007AFF] bg-[#007AFF]/[0.1] hover:bg-[#007AFF]/[0.16] rounded-full cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm lịch
              </button>
            </div>

            {selectedDayTasks.length === 0 && selectedDayPreviews.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-slate-400">
                Không có lịch bảo dưỡng hoặc dự kiến nào trong ngày này.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {selectedDayTasks.map((t) => {
                  const overdue = isTaskOverdue(t);
                  const visual = getTaskStatusVisual(t.status, overdue);
                  const days = durationDaysInclusive(t.scheduledDate, getTaskEndDate(t));
                  return (
                    <div
                      key={t.id}
                      className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${ROW_TINT[visual.key]}`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-slate-900 leading-snug">
                            {t.equipmentName}
                          </p>
                          <TaskStatusText status={t.status} overdue={overdue} />
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">{t.title}</p>
                        <p className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                          {renderDateRangeText(t)}
                          {days > 1 ? ` (${days} ngày)` : ''} · {t.assignee || 'Chưa phân công'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {t.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => openComplete(t)}
                            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            Hoàn thành
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(t)}
                          className="inline-flex items-center justify-center gap-1 min-h-[38px] px-3 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Sửa
                        </button>
                      </div>
                    </div>
                  );
                })}

                {selectedDayPreviews.map((eq) => (
                  <div
                    key={`sel-prev-${eq.id}`}
                    className="p-4 bg-gradient-to-r from-[#E6FFFA]/80 to-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-700">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Dự kiến bảo dưỡng định kỳ</span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900 mt-0.5">{eq.name}</p>
                      <p className="text-xs text-slate-600 font-mono mt-0.5">
                        {eq.code} · {eq.location}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openCreateFromPreview(eq, selectedDay)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[38px] text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-full shadow-[0_4px_12px_-4px_rgba(13,148,136,0.45)] cursor-pointer shrink-0 active:scale-95 transition-all"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tạo lịch ngay
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* List Mode */}
      {viewMode === 'list' && (
        <div className="ios-card overflow-hidden">
          {filtered.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">
              Chưa có lịch bảo dưỡng nào phù hợp với bộ lọc.
            </div>
          ) : (
            <>
              {/* Mobile Card List */}
              <div className="md:hidden p-3 space-y-3">
                {filtered.map((t) => {
                  const overdue = isTaskOverdue(t);
                  const visual = getTaskStatusVisual(t.status, overdue);
                  const days = durationDaysInclusive(t.scheduledDate, getTaskEndDate(t));
                  return (
                    <div
                      key={t.id}
                      className={`p-4 space-y-2.5 rounded-[18px] border ${visual.card}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                            <span
                              className={`font-mono tabular-nums ${
                                overdue ? 'text-red-700 font-semibold' : 'text-slate-700 font-medium'
                              }`}
                            >
                              {renderDateRangeText(t)}
                            </span>
                            {days > 1 && (
                              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 tabular-nums">
                                {days} ngày
                              </span>
                            )}
                            {t.equipmentCode && (
                              <span className="font-mono text-slate-400">· {t.equipmentCode}</span>
                            )}
                          </div>
                          <p className="text-sm font-semibold text-slate-900 mt-1 leading-snug">
                            {t.equipmentName}
                          </p>
                          <p className="text-xs text-slate-600 mt-0.5">{t.title}</p>
                        </div>
                        <TaskStatusText status={t.status} overdue={overdue} />
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="truncate">
                          {TASK_TYPE_LABELS[t.type]} · {t.assignee || 'Chưa phân công'}
                        </span>
                        <span className="font-mono tabular-nums text-slate-700 shrink-0">
                          {formatVND(t.actualCost > 0 ? t.actualCost : t.estimatedCost)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 pt-0.5">
                        {t.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => openComplete(t)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            Hoàn thành
                          </button>
                        )}
                        {t.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => openEdit(t)}
                            className="inline-flex items-center justify-center gap-1 min-h-[40px] px-3 text-xs font-medium text-sky-700 border border-slate-200 hover:bg-sky-50 rounded-lg cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Sửa
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteTask(t)}
                          aria-label="Xóa lịch"
                          className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] px-2.5 text-xs font-medium text-red-700 border border-slate-200 hover:bg-red-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-6 whitespace-nowrap">Thời gian thực hiện</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Thiết bị</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Nội dung & Loại</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Phụ trách</th>
                      <th className="py-2.5 px-4 text-right whitespace-nowrap">Dự toán / Thực tế</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Trạng thái</th>
                      <th className="py-2.5 px-6 text-right whitespace-nowrap">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filtered.map((t) => {
                      const overdue = isTaskOverdue(t);
                      const visual = getTaskStatusVisual(t.status, overdue);
                      const end = getTaskEndDate(t);
                      const days = durationDaysInclusive(t.scheduledDate, end);
                      return (
                        <tr
                          key={t.id}
                          className={`transition-colors ${ROW_TINT[visual.key]}`}
                        >
                          <td className="py-3 px-6 whitespace-nowrap">
                            <div className="font-mono text-xs tabular-nums text-slate-900">
                              {formatDateVN(t.scheduledDate)}
                            </div>
                            {days > 1 && (
                              <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                                → {formatDateVN(end)}{' '}
                                <span className="text-slate-400">({days}n)</span>
                              </div>
                            )}
                            {t.completedDate && (
                              <div className="text-[11px] text-emerald-700 font-mono tabular-nums">
                                Xong: {formatDateVN(t.completedDate)}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 min-w-[180px]">
                            <div className="font-medium text-slate-900">{t.equipmentName}</div>
                            <div className="text-xs text-slate-500 font-mono">
                              {t.equipmentCode || '—'} · {CATEGORY_LABELS[t.category]}
                            </div>
                          </td>
                          <td className="py-3 px-4 min-w-[200px]">
                            <div className="text-slate-800">{t.title}</div>
                            <div className="text-xs text-slate-500">{TASK_TYPE_LABELS[t.type]}</div>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                            {t.assignee || 'Chưa phân công'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                            <div className="text-slate-500">{formatVND(t.estimatedCost)}</div>
                            {t.actualCost > 0 && (
                              <div
                                className={
                                  t.estimatedCost > 0 && t.actualCost > t.estimatedCost
                                    ? 'text-red-700 font-semibold'
                                    : 'text-emerald-700 font-semibold'
                                }
                              >
                                {formatVND(t.actualCost)}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <TaskStatusText status={t.status} overdue={overdue} />
                          </td>
                          <td className="py-3 px-6 whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1">
                              {t.status !== 'completed' && (
                                <button
                                  type="button"
                                  onClick={() => openComplete(t)}
                                  title="Hoàn thành bảo dưỡng"
                                  aria-label="Hoàn thành bảo dưỡng"
                                  className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-lg cursor-pointer"
                                >
                                  <CheckCircle2 className="w-4 h-4" />
                                </button>
                              )}
                              {t.status !== 'completed' && (
                                <button
                                  type="button"
                                  onClick={() => openEdit(t)}
                                  title="Chỉnh sửa"
                                  aria-label="Chỉnh sửa"
                                  className="p-1.5 text-slate-500 hover:text-sky-700 hover:bg-sky-50 rounded-lg cursor-pointer"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onDeleteTask(t)}
                                title="Xóa lịch"
                                aria-label="Xóa lịch"
                                className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Add / Edit Task Modal */}
      <Modal
        open={modalOpen}
        title={editing ? 'Chỉnh sửa kế hoạch bảo dưỡng' : 'Tạo lịch bảo dưỡng mới'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {equipment.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Chọn nhanh thiết bị trong danh mục
              </label>
              <select
                value={form.equipmentId}
                onChange={(e) => handleSelectEquipment(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#0F766E] focus:outline-none"
              >
                <option value="">-- Nhập thủ công hoặc chọn thiết bị --</option>
                {equipment.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.code} — {eq.name} ({eq.location})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mã thiết bị</label>
              <input
                type="text"
                value={form.equipmentCode}
                onChange={(e) => setForm({ ...form, equipmentCode: e.target.value })}
                placeholder="VD: HVAC-001"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tên thiết bị <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                value={form.equipmentName}
                onChange={(e) => setForm({ ...form, equipmentName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nội dung công việc bảo trì <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="VD: Vệ sinh dàn ngưng, kiểm tra gas và dòng làm việc"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Loại công việc</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as TaskType })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map((t) => (
                  <option key={t} value={t}>
                    {TASK_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Hạng mục</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as EquipmentCategory })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Ngày bắt đầu <span className="text-red-600">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={form.scheduledDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Ngày kết thúc <span className="text-red-600">*</span>
                </label>
                <input
                  type="date"
                  required
                  min={form.scheduledDate}
                  value={form.endDate}
                  onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-[#0F766E]" />
              {formDuration > 1
                ? `Thời lượng dự kiến: ${formDuration} ngày (${formatDateVN(form.scheduledDate)} → ${formatDateVN(form.endDate)})`
                : 'Thực hiện trong ngày'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phụ trách</label>
              <input
                type="text"
                value={form.assignee}
                onChange={(e) => setForm({ ...form, assignee: e.target.value })}
                placeholder="Tên kỹ thuật viên"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Trạng thái</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as TaskStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="pending">{TASK_STATUS_LABELS.pending}</option>
                <option value="in_progress">{TASK_STATUS_LABELS.in_progress}</option>
                {editing && (
                  <option value="completed">{TASK_STATUS_LABELS.completed}</option>
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Khu vực</label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Dự toán (VND)</label>
              <input
                type="number"
                min={0}
                step={50000}
                value={form.estimatedCost}
                onChange={(e) => setForm({ ...form, estimatedCost: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Ghi chú</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          {formError && <p className="text-xs font-medium text-red-700">{formError}</p>}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200/70">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="flex-1 sm:flex-none px-4 min-h-[44px] text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-full cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 sm:flex-none px-5 min-h-[44px] text-sm font-semibold text-white bg-gradient-to-b from-[#0A84FF] to-[#007AFF] hover:from-[#007AFF] hover:to-[#0066D6] disabled:opacity-60 rounded-full shadow-[0_6px_16px_-6px_rgba(0,122,255,0.5)] cursor-pointer"
            >
              {saving ? 'Đang lưu...' : 'Lưu lịch bảo dưỡng'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Complete Task Modal */}
      <Modal
        open={Boolean(completingTask)}
        title="Xác nhận hoàn thành bảo dưỡng"
        subtitle={
          completingTask
            ? `${completingTask.equipmentName} — ${completingTask.title}`
            : undefined
        }
        onClose={() => setCompletingTask(null)}
        size="md"
      >
        <form onSubmit={handleConfirmComplete} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Ngày hoàn thành
              </label>
              <input
                type="date"
                required
                value={completeDate}
                onChange={(e) => setCompleteDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Chi phí thực tế (VND)
              </label>
              <input
                type="number"
                min={0}
                value={completeCost}
                onChange={(e) => setCompleteCost(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nhà cung cấp / Đơn vị thực hiện (nếu có)
            </label>
            <input
              type="text"
              value={completeVendor}
              onChange={(e) => setCompleteVendor(e.target.value)}
              placeholder="Để trống nếu đội kỹ thuật nội bộ tự làm"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Kết quả nghiệm thu</label>
            <textarea
              rows={2}
              value={completeNotes}
              onChange={(e) => setCompleteNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={logCostRecord}
              onChange={(e) => setLogCostRecord(e.target.checked)}
              className="rounded border-slate-300 text-[#0F766E]"
            />
            <span>
              Tự động ghi khoản chi này vào mục <strong>Chi phí bảo trì</strong> và cập nhật chu kỳ thiết bị
            </span>
          </label>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setCompletingTask(null)}
              className="flex-1 sm:flex-none px-4 min-h-[44px] text-sm font-medium text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 sm:flex-none px-4 min-h-[44px] text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {saving ? 'Đang cập nhật...' : 'Hoàn thành & đồng bộ'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
