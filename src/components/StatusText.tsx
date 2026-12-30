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
      badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      dot: 'bg-emerald-500',
      Icon: CheckCircle2,
    },
    maintenance: {
      badge: 'bg-sky-50 text-sky-800 border-sky-200',
      dot: 'bg-sky-500',
      Icon: Wrench,
    },
    warning: {
      badge: 'bg-amber-50 text-amber-800 border-amber-200',
      dot: 'bg-amber-500',
      Icon: AlertTriangle,
    },
    broken: {
      badge: 'bg-red-50 text-red-800 border-red-200',
      dot: 'bg-red-600',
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
    low: 'bg-slate-100 text-slate-600 border-slate-200',
    medium: 'bg-sky-50 text-sky-700 border-sky-200',
    high: 'bg-amber-50 text-amber-800 border-amber-200',
    critical: 'bg-red-50 text-red-800 border-red-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap ${styles[priority]}`}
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
      badge: 'bg-red-50 text-red-800 border-red-200',
      card: 'bg-red-50/90 text-red-900 border-red-200 hover:bg-red-100/80',
      accentBar: 'bg-red-500',
      dot: 'bg-red-500',
      Icon: AlertCircle,
    };
  }
  const map = {
    pending: {
      key: 'pending' as const,
      label: TASK_STATUS_LABELS.pending,
      badge: 'bg-amber-50 text-amber-800 border-amber-200',
      card: 'bg-amber-50/90 text-amber-900 border-amber-200 hover:bg-amber-100/80',
      accentBar: 'bg-amber-500',
      dot: 'bg-amber-500',
      Icon: Clock,
    },
    in_progress: {
      key: 'in_progress' as const,
      label: TASK_STATUS_LABELS.in_progress,
      badge: 'bg-sky-50 text-sky-800 border-sky-200',
      card: 'bg-sky-50/90 text-sky-900 border-sky-200 hover:bg-sky-100/80',
      accentBar: 'bg-sky-500',
      dot: 'bg-sky-500',
      Icon: Wrench,
    },
    completed: {
      key: 'completed' as const,
      label: TASK_STATUS_LABELS.completed,
      badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      card: 'bg-emerald-50/90 text-emerald-900 border-emerald-200 hover:bg-emerald-100/80',
      accentBar: 'bg-emerald-500',
      dot: 'bg-emerald-500',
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
      badge: 'bg-red-50 text-red-800 border-red-200',
      Icon: AlertCircle,
    },
    warning: {
      badge: 'bg-amber-50 text-amber-800 border-amber-200',
      Icon: AlertTriangle,
    },
    info: {
      badge: 'bg-sky-50 text-sky-800 border-sky-200',
      Icon: Info,
    },
  };
  const { badge, Icon } = styles[severity];
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${badge}`}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{ALERT_SEVERITY_LABELS[severity]}</span>
    </span>
  );
}

export function AlertStatusText({ status }: { status: AlertStatus }) {
  const styles: Record<AlertStatus, string> = {
    open: 'bg-red-50 text-red-800 border-red-200',
    acknowledged: 'bg-amber-50 text-amber-800 border-amber-200',
    resolved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${styles[status]}`}
    >
      {ALERT_STATUS_LABELS[status]}
    </span>
  );
}
