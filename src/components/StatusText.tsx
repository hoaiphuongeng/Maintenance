import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  Wrench,
} from 'lucide-react';
import type {
  AlertSeverity,
  AlertStatus,
  EquipmentPriority,
  EquipmentStatus,
  ExternalRepairStatus,
  TaskStatus,
} from '../types';
import {
  ALERT_SEVERITY_LABELS,
  ALERT_STATUS_LABELS,
  EXTERNAL_REPAIR_STATUS_LABELS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  TASK_STATUS_LABELS,
} from '../types';
import { daysUntil, formatDateVN } from '../utils/format';

export function EquipmentStatusText({ status }: { status: EquipmentStatus }) {
  const styles: Record<
    EquipmentStatus,
    { badge: string; dot: string; Icon: typeof CheckCircle2 }
  > = {
    operational: {
      badge: 'bg-emerald-500/12 text-emerald-800 border-emerald-500/20',
      dot: 'bg-[#22C55E]',
      Icon: CheckCircle2,
    },
    maintenance: {
      badge: 'bg-[#007AFF]/12 text-[#005BB5] border-[#007AFF]/20',
      dot: 'bg-[#007AFF]',
      Icon: Wrench,
    },
    warning: {
      badge: 'bg-amber-500/14 text-amber-800 border-amber-500/25',
      dot: 'bg-[#FF9500]',
      Icon: AlertTriangle,
    },
    broken: {
      badge: 'bg-[#FF3B30]/12 text-[#B91C1C] border-[#FF3B30]/25',
      dot: 'bg-[#FF3B30]',
      Icon: AlertCircle,
    },
  };
  const { badge, dot } = styles[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${badge}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dot}`} aria-hidden="true" />
      <span>{STATUS_LABELS[status]}</span>
    </span>
  );
}

export function PriorityText({ priority }: { priority: EquipmentPriority }) {
  const styles: Record<EquipmentPriority, string> = {
    low: 'bg-slate-500/10 text-slate-600 border-slate-500/15',
    medium: 'bg-[#007AFF]/10 text-[#0062CC] border-[#007AFF]/20',
    high: 'bg-[#FF9500]/14 text-amber-800 border-[#FF9500]/25',
    critical: 'bg-[#FF3B30]/12 text-[#B91C1C] border-[#FF3B30]/25',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${styles[priority]}`}
    >
      {PRIORITY_LABELS[priority]}
    </span>
  );
}

export function getTaskStatusVisual(status: TaskStatus, overdue = false) {
  if (overdue && status !== 'completed') {
    return {
      key: 'overdue' as const,
      label: 'Quá hạn',
      badge: 'bg-[#FF3B30]/12 text-[#B91C1C] border-[#FF3B30]/25',
      card: 'bg-gradient-to-br from-[#FFF1F0] to-white text-[#991B1B] border-[#FF3B30]/25 shadow-[0_4px_14px_-6px_rgba(255,59,48,0.25)] hover:shadow-[0_6px_18px_-6px_rgba(255,59,48,0.34)]',
      accentBar: 'bg-[#FF3B30]',
      dot: 'bg-[#FF3B30]',
      Icon: AlertCircle,
    };
  }
  const map = {
    pending: {
      key: 'pending' as const,
      label: TASK_STATUS_LABELS.pending,
      badge: 'bg-[#FF9500]/14 text-amber-800 border-[#FF9500]/25',
      card: 'bg-gradient-to-br from-[#FFF8EB] to-white text-[#92400E] border-[#FF9500]/25 shadow-[0_4px_14px_-6px_rgba(255,149,0,0.22)] hover:shadow-[0_6px_18px_-6px_rgba(255,149,0,0.32)]',
      accentBar: 'bg-[#FF9500]',
      dot: 'bg-[#FF9500]',
      Icon: Clock,
    },
    in_progress: {
      key: 'in_progress' as const,
      label: TASK_STATUS_LABELS.in_progress,
      badge: 'bg-[#007AFF]/12 text-[#005BB5] border-[#007AFF]/25',
      card: 'bg-gradient-to-br from-[#EFF6FF] to-white text-[#004A99] border-[#007AFF]/22 shadow-[0_4px_14px_-6px_rgba(0,122,255,0.22)] hover:shadow-[0_6px_18px_-6px_rgba(0,122,255,0.32)]',
      accentBar: 'bg-[#007AFF]',
      dot: 'bg-[#007AFF]',
      Icon: Wrench,
    },
    completed: {
      key: 'completed' as const,
      label: TASK_STATUS_LABELS.completed,
      badge: 'bg-emerald-500/12 text-emerald-800 border-emerald-500/25',
      card: 'bg-gradient-to-br from-[#ECFDF5] to-white text-[#166534] border-emerald-500/22 shadow-[0_4px_14px_-6px_rgba(34,197,94,0.2)] hover:shadow-[0_6px_18px_-6px_rgba(34,197,94,0.3)]',
      accentBar: 'bg-[#22C55E]',
      dot: 'bg-[#22C55E]',
      Icon: CheckCircle2,
    },
  };
  return map[status];
}

export function TaskStatusText({
  status,
  overdue = false,
}: {
  status: TaskStatus;
  overdue?: boolean;
}) {
  const visual = getTaskStatusVisual(status, overdue);
  const { Icon } = visual;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${visual.badge}`}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{visual.label}</span>
    </span>
  );
}

export function SeverityText({ severity }: { severity: AlertSeverity }) {
  const styles: Record<AlertSeverity, { badge: string; Icon: typeof AlertCircle }> = {
    critical: {
      badge: 'bg-[#FF3B30]/12 text-[#B91C1C] border-[#FF3B30]/25',
      Icon: AlertCircle,
    },
    warning: {
      badge: 'bg-[#FF9500]/14 text-amber-800 border-[#FF9500]/25',
      Icon: AlertTriangle,
    },
    info: {
      badge: 'bg-[#007AFF]/12 text-[#005BB5] border-[#007AFF]/20',
      Icon: Info,
    },
  };
  const { badge, Icon } = styles[severity];
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${badge}`}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{ALERT_SEVERITY_LABELS[severity]}</span>
    </span>
  );
}

export function AlertStatusText({ status }: { status: AlertStatus }) {
  const styles: Record<AlertStatus, string> = {
    open: 'bg-[#FF3B30]/12 text-[#B91C1C] border-[#FF3B30]/25',
    acknowledged: 'bg-[#FF9500]/14 text-amber-800 border-[#FF9500]/25',
    resolved: 'bg-emerald-500/12 text-emerald-800 border-emerald-500/25',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${styles[status]}`}
    >
      {ALERT_STATUS_LABELS[status]}
    </span>
  );
}

export function getExternalRepairVisual(status: ExternalRepairStatus) {
  const map: Record<
    ExternalRepairStatus,
    { label: string; badge: string; card: string; dot: string }
  > = {
    sent: {
      label: EXTERNAL_REPAIR_STATUS_LABELS.sent,
      badge: 'bg-[#FF9500]/14 text-amber-900 border-[#FF9500]/28',
      card: 'bg-gradient-to-br from-[#FFF8EB] via-white to-white border-[#FF9500]/24',
      dot: 'bg-[#FF9500]',
    },
    partial_received: {
      label: EXTERNAL_REPAIR_STATUS_LABELS.partial_received,
      badge: 'bg-[#5856D6]/12 text-[#4338CA] border-[#5856D6]/25',
      card: 'bg-gradient-to-br from-[#EEF2FF] via-white to-white border-[#5856D6]/24',
      dot: 'bg-[#5856D6]',
    },
    completed: {
      label: EXTERNAL_REPAIR_STATUS_LABELS.completed,
      badge: 'bg-emerald-500/12 text-emerald-800 border-emerald-500/25',
      card: 'bg-gradient-to-br from-[#ECFDF5] via-white to-white border-emerald-500/22',
      dot: 'bg-[#22C55E]',
    },
    cancelled: {
      label: EXTERNAL_REPAIR_STATUS_LABELS.cancelled,
      badge: 'bg-slate-500/10 text-slate-600 border-slate-500/20',
      card: 'bg-slate-50/80 border-slate-200/80',
      dot: 'bg-slate-400',
    },
  };
  return map[status];
}

export function ExternalRepairStatusText({ status }: { status: ExternalRepairStatus }) {
  const v = getExternalRepairVisual(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${v.badge}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${v.dot}`} aria-hidden="true" />
      <span>{v.label}</span>
    </span>
  );
}

export function WarrantyStatusBadge({ warrantyUntil }: { warrantyUntil?: string }) {
  if (!warrantyUntil) {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-slate-200 bg-slate-100/80 text-[11px] font-medium text-slate-500 whitespace-nowrap">
        Không BH
      </span>
    );
  }
  const diff = daysUntil(warrantyUntil);
  if (diff === null) return null;
  if (diff < 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-slate-300/80 bg-slate-100 text-[11px] font-semibold text-slate-600 whitespace-nowrap tabular-nums">
        Hết BH ({formatDateVN(warrantyUntil)})
      </span>
    );
  }
  if (diff <= 15) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-[#FF9500]/30 bg-[#FF9500]/14 text-[11px] font-semibold text-amber-900 whitespace-nowrap tabular-nums">
        Sắp hết BH · {diff === 0 ? 'Hôm nay' : `còn ${diff} ngày`}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-emerald-500/25 bg-emerald-500/12 text-[11px] font-semibold text-emerald-800 whitespace-nowrap tabular-nums">
      Còn BH {diff} ngày
    </span>
  );
}
