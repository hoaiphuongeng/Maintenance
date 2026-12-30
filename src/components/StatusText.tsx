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
  const styles: Record<EquipmentStatus, { cls: string; Icon: typeof CheckCircle2 }> = {
    operational: { cls: 'text-emerald-700', Icon: CheckCircle2 },
    maintenance: { cls: 'text-sky-700', Icon: Wrench },
    warning: { cls: 'text-amber-700', Icon: AlertTriangle },
    broken: { cls: 'text-red-700', Icon: AlertCircle },
  };
  const { cls, Icon } = styles[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${cls}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{STATUS_LABELS[status]}</span>
    </span>
  );
}

export function PriorityText({ priority }: { priority: EquipmentPriority }) {
  const cls: Record<EquipmentPriority, string> = {
    low: 'text-slate-500',
    medium: 'text-slate-700',
    high: 'text-amber-700 font-medium',
    critical: 'text-red-700 font-semibold',
  };
  return <span className={`text-xs whitespace-nowrap ${cls[priority]}`}>{PRIORITY_LABELS[priority]}</span>;
}

export function TaskStatusText({
  status,
  overdue = false,
}: {
  status: TaskStatus;
  overdue?: boolean;
}) {
  if (overdue && status !== 'completed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Quá hạn</span>
      </span>
    );
  }
  const styles: Record<TaskStatus, { cls: string; Icon: typeof CheckCircle2 }> = {
    pending: { cls: 'text-slate-600', Icon: Clock },
    in_progress: { cls: 'text-sky-700', Icon: Wrench },
    completed: { cls: 'text-emerald-700', Icon: CheckCircle2 },
  };
  const { cls, Icon } = styles[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${cls}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{TASK_STATUS_LABELS[status]}</span>
    </span>
  );
}

export function SeverityText({ severity }: { severity: AlertSeverity }) {
  const styles: Record<AlertSeverity, { cls: string; Icon: typeof AlertCircle }> = {
    critical: { cls: 'text-red-700 font-semibold', Icon: AlertCircle },
    warning: { cls: 'text-amber-700 font-medium', Icon: AlertTriangle },
    info: { cls: 'text-sky-700', Icon: Info },
  };
  const { cls, Icon } = styles[severity];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs whitespace-nowrap ${cls}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{ALERT_SEVERITY_LABELS[severity]}</span>
    </span>
  );
}

export function AlertStatusText({ status }: { status: AlertStatus }) {
  const cls: Record<AlertStatus, string> = {
    open: 'text-red-700 font-medium',
    acknowledged: 'text-amber-700 font-medium',
    resolved: 'text-emerald-700 font-medium',
  };
  return <span className={`text-xs whitespace-nowrap ${cls[status]}`}>{ALERT_STATUS_LABELS[status]}</span>;
}
