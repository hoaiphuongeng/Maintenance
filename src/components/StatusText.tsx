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
  TaskStatus,
} from '../types';
import {
  ALERT_SEVERITY_LABELS,
  ALERT_STATUS_LABELS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  TASK_STATUS_LABELS,
} from '../types';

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
