import type {
  AlertRecord,
  AutoAlertItem,
  Equipment,
  MaintenanceTask,
} from '../types';
import { CATEGORY_LABELS } from '../types';

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeSearchText(raw: string): string {
  return (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim();
}

export function matchesSearch(query: string, ...fields: (string | number | undefined | null)[]): boolean {
  const normQ = normalizeSearchText(query);
  if (!normQ) return true;
  const tokens = normQ.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = normalizeSearchText(
    fields.filter((f) => f !== undefined && f !== null && f !== '').join(' ')
  );
  return tokens.every((t) => haystack.includes(t));
}

export function currentMonthISO(): string {
  return todayISO().slice(0, 7);
}

export function addDaysISO(baseDate: string, days: number): string {
  if (!baseDate || !/^\d{4}-\d{2}-\d{2}/.test(baseDate)) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  }
  const [y, m, day] = baseDate.slice(0, 10).split('-').map(Number);
  const d = new Date(y, m - 1, day);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export type IntervalUnit = 'day' | 'month' | 'year';

export function intervalToDays(value: number, unit: IntervalUnit): number {
  const safeVal = Math.max(1, Math.round(value || 1));
  if (unit === 'year') return Math.min(3650, safeVal * 365);
  if (unit === 'month') return Math.min(3650, safeVal * 30);
  return Math.min(3650, safeVal);
}

export function decomposeIntervalDays(days: number): { value: number; unit: IntervalUnit } {
  const safe = Math.max(1, Math.round(days || 30));
  if (safe % 365 === 0) return { value: safe / 365, unit: 'year' };
  if (safe % 30 === 0) return { value: safe / 30, unit: 'month' };
  return { value: safe, unit: 'day' };
}

export function formatIntervalVN(days: number): string {
  const { value, unit } = decomposeIntervalDays(days);
  if (unit === 'year') return `${value} năm`;
  if (unit === 'month') return `${value} tháng`;
  return `${value} ngày`;
}

export function addIntervalISO(
  baseDate: string,
  value: number,
  unit: IntervalUnit
): string {
  const safeVal = Math.max(1, Math.round(value || 1));
  if (unit === 'day') return addDaysISO(baseDate, safeVal);
  const d =
    baseDate && /^\d{4}-\d{2}-\d{2}/.test(baseDate)
      ? (() => {
          const [y, m, day] = baseDate.slice(0, 10).split('-').map(Number);
          return new Date(y, m - 1, day);
        })()
      : new Date();
  if (unit === 'month') {
    d.setMonth(d.getMonth() + safeVal);
  } else {
    d.setFullYear(d.getFullYear() + safeVal);
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function daysUntil(targetDate: string): number | null {
  if (!targetDate || !/^\d{4}-\d{2}-\d{2}/.test(targetDate)) return null;
  const nowStr = todayISO();
  const [ny, nm, nd] = nowStr.split('-').map(Number);
  const [ty, tm, td] = targetDate.slice(0, 10).split('-').map(Number);
  const nowUtc = Date.UTC(ny, nm - 1, nd);
  const targetUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((targetUtc - nowUtc) / (1000 * 60 * 60 * 24));
}

export function formatDateVN(dateStr: string): string {
  if (!dateStr) return '—';
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return dateStr;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function formatMonthLabel(monthIso: string): string {
  const match = monthIso.match(/^(\d{4})-(\d{2})$/);
  if (!match) return monthIso;
  return `T${Number(match[2])}/${match[1]}`;
}

export function formatShortDayMonth(dateStr: string): string {
  if (!dateStr) return '—';
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return dateStr;
  return `${match[3]}/${match[2]}`;
}

export function getTaskEndDate(task: Pick<MaintenanceTask, 'scheduledDate' | 'endDate'>): string {
  if (task.endDate && task.endDate >= task.scheduledDate) {
    return task.endDate.slice(0, 10);
  }
  return (task.scheduledDate || '').slice(0, 10);
}

export function taskCoversDate(
  task: Pick<MaintenanceTask, 'scheduledDate' | 'endDate'>,
  targetDate: string
): boolean {
  if (!task.scheduledDate || !targetDate) return false;
  const start = task.scheduledDate.slice(0, 10);
  const end = getTaskEndDate(task);
  return targetDate >= start && targetDate <= end;
}

export function isTaskOverdue(task: Pick<MaintenanceTask, 'scheduledDate' | 'endDate' | 'status'>): boolean {
  if (task.status === 'completed') return false;
  const end = getTaskEndDate(task);
  const diff = daysUntil(end);
  return diff !== null && diff < 0;
}

export function durationDaysInclusive(startDate: string, endDate?: string): number {
  if (!startDate || !/^\d{4}-\d{2}-\d{2}/.test(startDate)) return 1;
  const safeEnd = endDate && /^\d{4}-\d{2}-\d{2}/.test(endDate) && endDate >= startDate ? endDate : startDate;
  const [sy, sm, sd] = startDate.slice(0, 10).split('-').map(Number);
  const [ey, em, ed] = safeEnd.slice(0, 10).split('-').map(Number);
  const diff = Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / 86400000);
  return Math.max(1, diff + 1);
}

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function getMondayOfWeek(ref: Date): Date {
  const d = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  const dayOffset = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - dayOffset);
  return d;
}

export function formatVND(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount || 0))} đ`;
}

export function formatVNDShort(amount: number): string {
  const abs = Math.abs(amount || 0);
  if (abs >= 1_000_000_000) {
    return `${(amount / 1_000_000_000).toFixed(1).replace(/\.0$/, '')} tỷ`;
  }
  if (abs >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')} tr`;
  }
  if (abs >= 1_000) {
    return `${Math.round(amount / 1_000)}k`;
  }
  return `${Math.round(amount)}`;
}

export function normalizeDateInput(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '';
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const y = raw.getFullYear();
    const m = String(raw.getMonth() + 1).padStart(2, '0');
    const d = String(raw.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof raw === 'number' && raw > 25000 && raw < 80000) {
    // Excel serial date
    const utcDays = Math.floor(raw - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
      d.getUTCDate()
    ).padStart(2, '0')}`;
  }
  const str = String(raw).trim();
  const iso = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  }
  const dmy = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return '';
}

export function computeAutoAlerts(
  equipment: Equipment[],
  tasks: MaintenanceTask[],
  leadDays: number
): AutoAlertItem[] {
  const items: AutoAlertItem[] = [];

  for (const eq of equipment) {
    if (eq.status === 'broken') {
      items.push({
        id: `auto_eq_broken_${eq.id}`,
        source: 'equipment_fault',
        severity: 'critical',
        title: `Thiết bị gặp sự cố: ${eq.name}`,
        detail: `${eq.code} tại ${eq.location} đang ở trạng thái Hỏng / Dừng hoạt động.`,
        equipmentId: eq.id,
        equipmentCode: eq.code,
        equipmentName: eq.name,
        category: eq.category,
        location: eq.location,
        dateRef: todayISO(),
      });
    } else if (eq.status === 'warning') {
      items.push({
        id: `auto_eq_warn_${eq.id}`,
        source: 'equipment_fault',
        severity: 'warning',
        title: `Theo dõi kỹ thuật: ${eq.name}`,
        detail: `${eq.code} tại ${eq.location} có dấu hiệu bất thường cần kiểm tra sớm.`,
        equipmentId: eq.id,
        equipmentCode: eq.code,
        equipmentName: eq.name,
        category: eq.category,
        location: eq.location,
        dateRef: todayISO(),
      });
    }

    if (eq.nextMaintenanceDate && eq.status !== 'broken') {
      const diff = daysUntil(eq.nextMaintenanceDate);
      if (diff !== null && diff < 0) {
        items.push({
          id: `auto_eq_overdue_${eq.id}`,
          source: 'overdue_equipment',
          severity: diff < -7 ? 'critical' : 'warning',
          title: `Quá hạn bảo dưỡng chu kỳ (${Math.abs(diff)} ngày)`,
          detail: `${eq.code} (${eq.name}) đến hạn từ ${formatDateVN(eq.nextMaintenanceDate)}.`,
          equipmentId: eq.id,
          equipmentCode: eq.code,
          equipmentName: eq.name,
          category: eq.category,
          location: eq.location,
          dateRef: eq.nextMaintenanceDate,
        });
      } else if (diff !== null && diff >= 0 && diff <= leadDays) {
        items.push({
          id: `auto_eq_soon_${eq.id}`,
          source: 'upcoming_task',
          severity: 'info',
          title: diff === 0 ? `Đến hạn bảo dưỡng hôm nay` : `Sắp đến hạn bảo dưỡng (${diff} ngày nữa)`,
          detail: `${eq.code} (${eq.name}) thuộc hạng mục ${CATEGORY_LABELS[eq.category]}.`,
          equipmentId: eq.id,
          equipmentCode: eq.code,
          equipmentName: eq.name,
          category: eq.category,
          location: eq.location,
          dateRef: eq.nextMaintenanceDate,
        });
      }
    }
  }

  for (const task of tasks) {
    if (task.status !== 'completed' && task.scheduledDate) {
      const endDate = getTaskEndDate(task);
      const diff = daysUntil(endDate);
      if (diff !== null && diff < 0) {
        items.push({
          id: `auto_task_overdue_${task.id}`,
          source: 'overdue_task',
          severity: diff < -7 ? 'critical' : 'warning',
          title: `Lịch quá hạn ${Math.abs(diff)} ngày: ${task.title}`,
          detail: `Thiết bị: ${task.equipmentName}${task.assignee ? ` · Phụ trách: ${task.assignee}` : ''}`,
          equipmentId: task.equipmentId,
          equipmentCode: task.equipmentCode,
          equipmentName: task.equipmentName,
          category: task.category,
          location: task.location,
          dateRef: endDate,
          taskId: task.id,
        });
      } else if (diff !== null && diff >= 0 && diff <= leadDays) {
        items.push({
          id: `auto_task_soon_${task.id}`,
          source: 'upcoming_task',
          severity: 'info',
          title:
            diff === 0
              ? `Lịch bảo dưỡng hôm nay: ${task.title}`
              : `Sắp tới hạn (${diff} ngày): ${task.title}`,
          detail: `Thiết bị: ${task.equipmentName}${task.assignee ? ` · Phụ trách: ${task.assignee}` : ''}`,
          equipmentId: task.equipmentId,
          equipmentCode: task.equipmentCode,
          equipmentName: task.equipmentName,
          category: task.category,
          location: task.location,
          dateRef: task.scheduledDate,
          taskId: task.id,
        });
      }
    }

    if (
      task.status === 'completed' &&
      task.estimatedCost > 0 &&
      task.actualCost > task.estimatedCost * 1.15
    ) {
      const pct = Math.round(((task.actualCost - task.estimatedCost) / task.estimatedCost) * 100);
      items.push({
        id: `auto_cost_over_${task.id}`,
        source: 'cost_overrun',
        severity: pct >= 35 ? 'warning' : 'info',
        title: `Chi phí vượt dự toán +${pct}%: ${task.title}`,
        detail: `Dự toán ${formatVNDShort(task.estimatedCost)} · Thực tế ${formatVNDShort(task.actualCost)}`,
        equipmentId: task.equipmentId,
        equipmentCode: task.equipmentCode,
        equipmentName: task.equipmentName,
        category: task.category,
        location: task.location,
        dateRef: task.completedDate || task.scheduledDate,
        taskId: task.id,
      });
    }
  }

  const weight: Record<string, number> = { critical: 0, warning: 1, info: 2 };
  return items.sort((a, b) => weight[a.severity] - weight[b.severity]);
}

export function countOpenAlerts(manualAlerts: AlertRecord[], autoAlerts: AutoAlertItem[]): number {
  const openManual = manualAlerts.filter((a) => a.status !== 'resolved').length;
  const criticalOrWarningAuto = autoAlerts.filter(
    (a) => a.severity === 'critical' || a.severity === 'warning'
  ).length;
  return openManual + criticalOrWarningAuto;
}
