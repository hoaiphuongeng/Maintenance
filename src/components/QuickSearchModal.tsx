import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  CornerDownLeft,
  FileSpreadsheet,
  FolderOpen,
  Images,
  LayoutDashboard,
  Plus,
  Search,
  Truck,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AlertRecord,
  AutoAlertItem,
  CostRecord,
  Equipment,
  EquipmentDossier,
  EquipmentFolder,
  ExternalRepairRecord,
  MaintenanceTask,
  NavSection,
} from '../types';
import {
  ALERT_SEVERITY_LABELS,
  ALERT_STATUS_LABELS,
  CATEGORY_LABELS,
  COST_TYPE_LABELS,
  EXTERNAL_REPAIR_STATUS_LABELS,
  STATUS_LABELS,
  TASK_STATUS_LABELS,
  TASK_TYPE_LABELS,
} from '../types';
import {
  formatDateVN,
  formatVND,
  getTaskEndDate,
  isTaskOverdue,
  matchesSearch,
} from '../utils/format';
import {
  AlertStatusText,
  EquipmentStatusText,
  ExternalRepairStatusText,
  SeverityText,
  TaskStatusText,
  WarrantyStatusBadge,
} from './StatusText';

type SearchTab = 'all' | 'equipment' | 'library' | 'schedule' | 'repairs' | 'alerts' | 'costs';

interface QuickSearchResult {
  id: string;
  group: Exclude<SearchTab, 'all'>;
  section: NavSection;
  title: string;
  subtitle: string;
  meta?: string;
  badge?: React.ReactNode;
  icon: React.ReactNode;
}

interface QuickSearchModalProps {
  open: boolean;
  onClose: () => void;
  equipment: Equipment[];
  folders: EquipmentFolder[];
  dossiers: EquipmentDossier[];
  tasks: MaintenanceTask[];
  externalRepairs?: ExternalRepairRecord[];
  alerts: AlertRecord[];
  autoAlerts: AutoAlertItem[];
  costs: CostRecord[];
  onNavigate: (section: NavSection) => void;
  onQuickAddEquipment: () => void;
  onQuickAddTask: () => void;
  onQuickAddAlert: () => void;
  onQuickAddRepair?: () => void;
  onExportExcel: () => void;
}

const TAB_LABELS: { key: SearchTab; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'equipment', label: 'Thiết bị' },
  { key: 'library', label: 'Hồ sơ & Ảnh' },
  { key: 'schedule', label: 'Lịch bảo dưỡng' },
  { key: 'repairs', label: 'Sửa ngoài' },
  { key: 'alerts', label: 'Cảnh báo' },
  { key: 'costs', label: 'Chi phí' },
];

export function QuickSearchModal({
  open,
  onClose,
  equipment,
  folders,
  dossiers,
  tasks,
  externalRepairs = [],
  alerts,
  autoAlerts,
  costs,
  onNavigate,
  onQuickAddEquipment,
  onQuickAddTask,
  onQuickAddAlert,
  onQuickAddRepair,
  onExportExcel,
}: QuickSearchModalProps) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<SearchTab>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTab('all');
      setActiveIndex(0);
      const t = window.setTimeout(() => inputRef.current?.focus(), 20);
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        window.clearTimeout(t);
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [open]);

  const folderNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of folders) map.set(f.id, f.name);
    return map;
  }, [folders]);

  const allMatches = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      return {
        equipment: [] as QuickSearchResult[],
        library: [] as QuickSearchResult[],
        schedule: [] as QuickSearchResult[],
        repairs: [] as QuickSearchResult[],
        alerts: [] as QuickSearchResult[],
        costs: [] as QuickSearchResult[],
      };
    }

    const eqRes: QuickSearchResult[] = equipment
      .filter((e) =>
        matchesSearch(
          trimmed,
          e.code,
          e.name,
          e.location,
          e.manufacturerModel,
          e.serialNumber,
          CATEGORY_LABELS[e.category],
          STATUS_LABELS[e.status],
          e.notes
        )
      )
      .slice(0, 12)
      .map((e) => ({
        id: `eq-${e.id}`,
        group: 'equipment',
        section: 'equipment',
        title: e.name,
        subtitle: `${e.code} · ${e.location || CATEGORY_LABELS[e.category]}`,
        meta: e.manufacturerModel || undefined,
        badge: <EquipmentStatusText status={e.status} />,
        icon: <Wrench className="w-4 h-4 text-[#0F766E]" />,
      }));

    const folderRes: QuickSearchResult[] = folders
      .filter((f) => matchesSearch(trimmed, f.name, f.description))
      .slice(0, 5)
      .map((f) => ({
        id: `fld-${f.id}`,
        group: 'library',
        section: 'library',
        title: f.name,
        subtitle: f.description || 'Thư mục gom nhóm thiết bị',
        meta: 'Thư mục',
        icon: <FolderOpen className="w-4 h-4" style={{ color: f.color || '#0F766E' }} />,
      }));

    const dosRes: QuickSearchResult[] = dossiers
      .filter((d) =>
        matchesSearch(
          trimmed,
          d.code,
          d.name,
          d.location,
          d.manufacturer,
          d.model,
          d.serialNumber,
          d.powerSpec,
          d.supplier,
          d.technicalDetails,
          CATEGORY_LABELS[d.category],
          folderNameById.get(d.folderId)
        )
      )
      .slice(0, 10)
      .map((d) => ({
        id: `dos-${d.id}`,
        group: 'library',
        section: 'library',
        title: d.name,
        subtitle: `${d.code || 'Chưa có mã'} · ${
          folderNameById.get(d.folderId) || 'Chưa phân thư mục'
        }`,
        meta: `${d.photos.length} ảnh`,
        icon: <Images className="w-4 h-4 text-indigo-600" />,
      }));

    const taskRes: QuickSearchResult[] = tasks
      .filter((t) => {
        const overdue = isTaskOverdue(t);
        return matchesSearch(
          trimmed,
          t.title,
          t.equipmentCode,
          t.equipmentName,
          t.location,
          t.assignee,
          t.notes,
          CATEGORY_LABELS[t.category],
          TASK_TYPE_LABELS[t.type],
          overdue ? 'quá hạn' : TASK_STATUS_LABELS[t.status],
          t.scheduledDate,
          formatDateVN(t.scheduledDate)
        );
      })
      .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
      .slice(0, 12)
      .map((t) => {
        const overdue = isTaskOverdue(t);
        const end = getTaskEndDate(t);
        const dateRange =
          end > t.scheduledDate
            ? `${formatDateVN(t.scheduledDate)} → ${formatDateVN(end)}`
            : formatDateVN(t.scheduledDate);
        return {
          id: `task-${t.id}`,
          group: 'schedule',
          section: 'schedule',
          title: t.title,
          subtitle: `${t.equipmentCode ? `${t.equipmentCode} · ` : ''}${t.equipmentName}`,
          meta: dateRange,
          badge: <TaskStatusText status={t.status} overdue={overdue} />,
          icon: <CalendarDays className="w-4 h-4 text-sky-600" />,
        };
      });

    const manualAlertRes: QuickSearchResult[] = alerts
      .filter((a) =>
        matchesSearch(
          trimmed,
          a.title,
          a.description,
          a.equipmentCode,
          a.equipmentName,
          a.location,
          a.reportedBy,
          CATEGORY_LABELS[a.category],
          ALERT_SEVERITY_LABELS[a.severity],
          ALERT_STATUS_LABELS[a.status]
        )
      )
      .slice(0, 8)
      .map((a) => ({
        id: `al-${a.id}`,
        group: 'alerts',
        section: 'alerts',
        title: a.title,
        subtitle: `${a.equipmentCode ? `${a.equipmentCode} · ` : ''}${a.equipmentName}`,
        badge: (
          <div className="flex items-center gap-1">
            <SeverityText severity={a.severity} />
            <AlertStatusText status={a.status} />
          </div>
        ),
        icon: <AlertTriangle className="w-4 h-4 text-red-600" />,
      }));

    const autoAlertRes: QuickSearchResult[] = autoAlerts
      .filter((a) =>
        matchesSearch(
          trimmed,
          a.title,
          a.detail,
          a.equipmentCode,
          a.equipmentName,
          a.location,
          CATEGORY_LABELS[a.category],
          ALERT_SEVERITY_LABELS[a.severity]
        )
      )
      .slice(0, 6)
      .map((a) => ({
        id: `auto-${a.id}`,
        group: 'alerts',
        section: 'alerts',
        title: a.title,
        subtitle: a.detail,
        badge: <SeverityText severity={a.severity} />,
        icon: <AlertTriangle className="w-4 h-4 text-amber-600" />,
      }));

    const costRes: QuickSearchResult[] = costs
      .filter((c) =>
        matchesSearch(
          trimmed,
          c.description,
          c.vendor,
          c.invoiceRef,
          c.equipmentCode,
          CATEGORY_LABELS[c.category],
          COST_TYPE_LABELS[c.costType],
          c.date,
          formatDateVN(c.date)
        )
      )
      .slice(0, 10)
      .map((c) => ({
        id: `cost-${c.id}`,
        group: 'costs',
        section: 'costs',
        title: c.description,
        subtitle: `${formatDateVN(c.date)} · ${c.vendor || COST_TYPE_LABELS[c.costType]}`,
        meta: formatVND(c.amount),
        icon: <Wallet className="w-4 h-4 text-emerald-600" />,
      }));

    const repairRes: QuickSearchResult[] = externalRepairs
      .filter((r) =>
        matchesSearch(
          trimmed,
          r.equipmentCode,
          r.equipmentName,
          r.issueDescription,
          r.vendor,
          r.vendorContact,
          r.location,
          r.repairResult,
          r.warrantyNotes,
          CATEGORY_LABELS[r.category],
          EXTERNAL_REPAIR_STATUS_LABELS[r.status],
          r.sentDate,
          formatDateVN(r.sentDate)
        )
      )
      .sort((a, b) => b.sentDate.localeCompare(a.sentDate))
      .slice(0, 10)
      .map((r) => ({
        id: `rep-${r.id}`,
        group: 'repairs',
        section: 'repairs',
        title: r.equipmentName,
        subtitle: `${r.vendor} · Gửi ${r.quantitySent} / Nhận ${r.quantityReceived} · ${r.issueDescription}`,
        meta: formatDateVN(r.sentDate),
        badge: (
          <div className="flex flex-wrap items-center gap-1">
            <ExternalRepairStatusText status={r.status} />
            <WarrantyStatusBadge warrantyUntil={r.warrantyUntil} />
          </div>
        ),
        icon: <Truck className="w-4 h-4 text-[#EC4899]" />,
      }));

    return {
      equipment: eqRes,
      library: [...folderRes, ...dosRes],
      schedule: taskRes,
      repairs: repairRes,
      alerts: [...manualAlertRes, ...autoAlertRes],
      costs: costRes,
    };
  }, [query, equipment, folders, dossiers, tasks, externalRepairs, alerts, autoAlerts, costs, folderNameById]);

  const counts = useMemo(() => {
    const equipmentCount = allMatches.equipment.length;
    const libraryCount = allMatches.library.length;
    const scheduleCount = allMatches.schedule.length;
    const repairsCount = allMatches.repairs.length;
    const alertsCount = allMatches.alerts.length;
    const costsCount = allMatches.costs.length;
    return {
      all: equipmentCount + libraryCount + scheduleCount + repairsCount + alertsCount + costsCount,
      equipment: equipmentCount,
      library: libraryCount,
      schedule: scheduleCount,
      repairs: repairsCount,
      alerts: alertsCount,
      costs: costsCount,
    };
  }, [allMatches]);

  const visibleResults = useMemo(() => {
    if (tab === 'all') {
      return [
        ...allMatches.equipment,
        ...allMatches.library,
        ...allMatches.schedule,
        ...allMatches.repairs,
        ...allMatches.alerts,
        ...allMatches.costs,
      ];
    }
    return allMatches[tab];
  }, [tab, allMatches]);

  const quickNavItems = useMemo(
    () => [
      {
        id: 'nav-dashboard',
        label: 'Tổng quan vận hành',
        meta: 'Bảng điều khiển chính',
        icon: <LayoutDashboard className="w-4 h-4 text-slate-600" />,
        run: () => onNavigate('dashboard'),
      },
      {
        id: 'nav-equipment',
        label: 'Danh mục thiết bị',
        meta: `${equipment.length} thiết bị`,
        icon: <Wrench className="w-4 h-4 text-[#0F766E]" />,
        run: () => onNavigate('equipment'),
      },
      {
        id: 'nav-library',
        label: 'Hồ sơ & Ảnh thiết bị',
        meta: `${folders.length} thư mục · ${dossiers.length} hồ sơ`,
        icon: <Images className="w-4 h-4 text-indigo-600" />,
        run: () => onNavigate('library'),
      },
      {
        id: 'nav-schedule',
        label: 'Lịch bảo dưỡng & sửa chữa',
        meta: `${tasks.length} công việc`,
        icon: <CalendarDays className="w-4 h-4 text-sky-600" />,
        run: () => onNavigate('schedule'),
      },
      {
        id: 'nav-repairs',
        label: 'Sửa chữa bên ngoài',
        meta: `${externalRepairs.length} phiếu`,
        icon: <Truck className="w-4 h-4 text-[#EC4899]" />,
        run: () => onNavigate('repairs'),
      },
      {
        id: 'nav-alerts',
        label: 'Cảnh báo lỗi & đến hạn',
        meta: `${alerts.filter((a) => a.status !== 'resolved').length} sự cố mở`,
        icon: <AlertTriangle className="w-4 h-4 text-red-600" />,
        run: () => onNavigate('alerts'),
      },
      {
        id: 'nav-costs',
        label: 'Chi phí bảo trì',
        meta: `${costs.length} khoản chi`,
        icon: <Wallet className="w-4 h-4 text-emerald-600" />,
        run: () => onNavigate('costs'),
      },
    ],
    [equipment.length, folders.length, dossiers.length, tasks.length, externalRepairs.length, alerts, costs.length, onNavigate]
  );

  const quickActions = useMemo(
    () => [
      {
        id: 'act-add-eq',
        label: 'Thêm thiết bị mới',
        icon: <Plus className="w-4 h-4 text-[#0F766E]" />,
        run: onQuickAddEquipment,
      },
      {
        id: 'act-add-task',
        label: 'Tạo lịch bảo dưỡng',
        icon: <CalendarPlus className="w-4 h-4 text-sky-600" />,
        run: onQuickAddTask,
      },
      {
        id: 'act-add-repair',
        label: 'Ghi nhận gửi sửa ngoài',
        icon: <Truck className="w-4 h-4 text-[#EC4899]" />,
        run: () => (onQuickAddRepair ? onQuickAddRepair() : onNavigate('repairs')),
      },
      {
        id: 'act-add-alert',
        label: 'Báo sự cố thiết bị',
        icon: <AlertTriangle className="w-4 h-4 text-red-600" />,
        run: onQuickAddAlert,
      },
      {
        id: 'act-export',
        label: 'Xuất báo cáo Excel',
        icon: <FileSpreadsheet className="w-4 h-4 text-emerald-600" />,
        run: onExportExcel,
      },
    ],
    [onQuickAddEquipment, onQuickAddTask, onQuickAddRepair, onNavigate, onQuickAddAlert, onExportExcel]
  );

  const hasQuery = query.trim().length > 0;
  const maxIndex = hasQuery ? Math.max(0, visibleResults.length - 1) : 0;

  useEffect(() => {
    setActiveIndex(0);
  }, [query, tab]);

  useEffect(() => {
    if (!hasQuery || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(`[data-idx="${activeIndex}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, hasQuery]);

  if (!open) return null;

  const selectResult = (item: QuickSearchResult) => {
    onNavigate(item.section);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (!hasQuery) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(maxIndex, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && visibleResults[activeIndex]) {
      e.preventDefault();
      selectResult(visibleResults[activeIndex]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-2.5 sm:p-6 sm:pt-[9vh] bg-slate-900/35 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Tìm kiếm nhanh toàn hệ thống"
      onClick={onClose}
      onKeyDown={handleKeyDown}
    >
      <div
        className="w-full max-w-2xl bg-white/95 backdrop-blur-2xl rounded-[28px] shadow-[0_28px_80px_-20px_rgba(15,23,42,0.35)] border border-white/80 overflow-hidden flex flex-col max-h-[86vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-2.5 px-4 sm:px-5 py-3.5 border-b border-slate-200/70">
          <div className="w-8 h-8 rounded-[10px] bg-gradient-to-br from-[#007AFF] to-[#38BDF8] flex items-center justify-center shrink-0">
            <Search className="w-4 h-4 text-white" />
          </div>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm mã TB, tên máy, khu vực, lịch bảo dưỡng, sự cố, chi phí..."
            className="flex-1 min-w-0 text-[15px] text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none py-1"
            autoComplete="off"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Xóa từ khóa"
              className="w-8 h-8 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-full cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-full cursor-pointer shrink-0 transition-colors"
          >
            Đóng
          </button>
        </div>

        {/* Category Tabs (shown when searching) */}
        {hasQuery && (
          <div className="flex items-center gap-1.5 px-3.5 py-2.5 border-b border-slate-200/60 bg-[#F2F2F7]/70 overflow-x-auto">
            {TAB_LABELS.map((t) => {
              const count = counts[t.key];
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-[#007AFF] text-white shadow-[0_4px_12px_-4px_rgba(0,122,255,0.55)]'
                      : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-white/90'
                  }`}
                >
                  <span>{t.label}</span>
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                      active ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Body */}
        <div ref={listRef} className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
          {!hasQuery ? (
            <>
              <div>
                <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Thao tác nhanh
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {quickActions.map((act, i) => {
                    const tints = [
                      'bg-[#0D9488]/[0.08] border-[#0D9488]/20 hover:bg-[#0D9488]/[0.14]',
                      'bg-[#0284C7]/[0.08] border-[#0284C7]/20 hover:bg-[#0284C7]/[0.14]',
                      'bg-[#EC4899]/[0.08] border-[#EC4899]/20 hover:bg-[#EC4899]/[0.14]',
                      'bg-[#FF3B30]/[0.08] border-[#FF3B30]/20 hover:bg-[#FF3B30]/[0.14]',
                      'bg-[#22C55E]/[0.08] border-[#22C55E]/20 hover:bg-[#22C55E]/[0.14]',
                    ];
                    return (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          act.run();
                        }}
                        className={`flex items-center gap-2.5 px-3.5 min-h-[48px] rounded-[16px] text-left text-sm font-semibold text-slate-900 border transition-all active:scale-[0.98] cursor-pointer ${tints[i % tints.length]}`}
                      >
                        <span className="w-8 h-8 rounded-[10px] bg-white shadow-xs flex items-center justify-center shrink-0">
                          {act.icon}
                        </span>
                        <span className="truncate">{act.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Chuyển nhanh mục
                </p>
                <div className="bg-[#F2F2F7]/75 rounded-[20px] p-1.5 space-y-0.5">
                  {quickNavItems.map((nav) => (
                    <button
                      key={nav.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        nav.run();
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 min-h-[46px] rounded-[14px] hover:bg-white hover:shadow-xs transition-all text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-[9px] bg-white shadow-xs flex items-center justify-center shrink-0">
                          {nav.icon}
                        </span>
                        <span className="text-sm font-semibold text-slate-800 truncate">
                          {nav.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-slate-500 font-mono tabular-nums">
                          {nav.meta}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-300" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : visibleResults.length === 0 ? (
            <div className="py-12 text-center px-4">
              <p className="text-sm font-semibold text-slate-700">
                Không tìm thấy kết quả cho &ldquo;{query.trim()}&rdquo;
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Thử tìm không dấu (VD: &ldquo;dieu hoa&rdquo;, &ldquo;ho boi&rdquo;, &ldquo;qua han&rdquo;) hoặc đổi tab lọc phía trên.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {visibleResults.map((item, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-idx={idx}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => selectResult(item)}
                    className={`w-full text-left flex items-start gap-3 px-3.5 py-3 rounded-[18px] border transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#007AFF]/[0.08] border-[#007AFF]/25 shadow-xs'
                        : 'bg-white border-transparent hover:bg-slate-50'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-[12px] bg-[#F2F2F7] flex items-center justify-center shrink-0 mt-0.5">
                      {item.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {item.title}
                        </p>
                        {item.meta && (
                          <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                            {item.meta}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{item.subtitle}</p>
                      {item.badge && <div className="mt-1.5">{item.badge}</div>}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer hint (desktop) */}
        <div className="hidden sm:flex items-center justify-between px-5 py-2.5 border-t border-slate-200/60 bg-[#F2F2F7]/75 text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded-md bg-white border border-slate-200/80 font-mono text-[10px]">
                ↑↓
              </kbd>
              chọn
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded-md bg-white border border-slate-200/80 font-mono text-[10px] inline-flex items-center">
                <CornerDownLeft className="w-2.5 h-2.5" />
              </kbd>
              mở
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded-md bg-white border border-slate-200/80 font-mono text-[10px]">
                Esc
              </kbd>
              đóng
            </span>
          </div>
          <span>Hỗ trợ tìm kiếm tiếng Việt không dấu</span>
        </div>
      </div>
    </div>
  );
}
