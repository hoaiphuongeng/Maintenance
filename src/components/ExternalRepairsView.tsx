import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  PackageCheck,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Truck,
} from 'lucide-react';
import type {
  Equipment,
  EquipmentCategory,
  ExternalRepairRecord,
  ExternalRepairStatus,
} from '../types';
import {
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
  EXTERNAL_REPAIR_STATUS_LABELS,
  RESORT_LOCATIONS,
} from '../types';
import {
  addDaysISO,
  addIntervalISO,
  daysUntil,
  formatDateVN,
  formatVND,
  formatVNDShort,
  matchesSearch,
  todayISO,
} from '../utils/format';
import { exportExternalRepairsExcel } from '../utils/excel';
import { Modal } from './Modal';
import {
  ExternalRepairStatusText,
  getExternalRepairVisual,
  WarrantyStatusBadge,
} from './StatusText';

type ViewMode = 'daily' | 'all' | 'warranty';
type WarrantyFilter = 'all' | 'active' | 'expiring' | 'expired';

interface ExternalRepairsViewProps {
  equipment: Equipment[];
  repairs: ExternalRepairRecord[];
  syncError?: string | null;
  onRetrySync?: () => void;
  onNotify?: (text: string, kind?: 'ok' | 'err') => void;
  onSaveRepair: (
    data: Omit<ExternalRepairRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onReceiveRepair: (
    record: ExternalRepairRecord,
    payload: {
      receivedDate: string;
      quantityReceived: number;
      repairResult: string;
      repairCost: number;
      warrantyMonths: number;
      warrantyUntil: string;
      warrantyNotes: string;
      status: ExternalRepairStatus;
      logCost: boolean;
    }
  ) => Promise<void>;
  onDeleteRepair: (record: ExternalRepairRecord) => Promise<void>;
  externalCreateTrigger: number;
}

const WARRANTY_PRESETS = [
  { months: 0, label: 'Không BH' },
  { months: 1, label: '1 tháng' },
  { months: 3, label: '3 tháng' },
  { months: 6, label: '6 tháng' },
  { months: 12, label: '12 tháng' },
  { months: 24, label: '24 tháng' },
];

const STATUS_OPTIONS: ExternalRepairStatus[] = [
  'sent',
  'partial_received',
  'completed',
  'cancelled',
];

const inputCls =
  'w-full px-3.5 py-2.5 min-h-[44px] text-sm text-slate-900 bg-[#F2F2F7]/80 border border-black/[0.06] rounded-[14px] focus:outline-none focus:bg-white focus:border-[#EC4899]/50 focus:ring-4 focus:ring-[#EC4899]/12 transition-all';

const labelCls = 'block text-xs font-semibold text-slate-700 mb-1.5';

function makeEmptyForm(defaultDate: string) {
  return {
    equipmentId: '',
    equipmentCode: '',
    equipmentName: '',
    category: 'HVAC' as EquipmentCategory,
    location: RESORT_LOCATIONS[0],
    sentDate: defaultDate,
    quantitySent: 1,
    issueDescription: '',
    vendor: '',
    vendorContact: '',
    expectedReturnDate: '',
    receivedDate: '',
    quantityReceived: 0,
    repairResult: '',
    repairCost: 0,
    warrantyMonths: 0,
    warrantyUntil: '',
    warrantyNotes: '',
    status: 'sent' as ExternalRepairStatus,
  };
}

export function ExternalRepairsView({
  equipment,
  repairs,
  syncError,
  onRetrySync,
  onNotify,
  onSaveRepair,
  onReceiveRepair,
  onDeleteRepair,
  externalCreateTrigger,
}: ExternalRepairsViewProps) {
  const today = todayISO();
  const [viewMode, setViewMode] = useState<ViewMode>('daily');
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ExternalRepairStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | EquipmentCategory>('all');
  const [warrantyFilter, setWarrantyFilter] = useState<WarrantyFilter>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ExternalRepairRecord | null>(null);
  const [form, setForm] = useState(() => makeEmptyForm(today));
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [receiving, setReceiving] = useState<ExternalRepairRecord | null>(null);
  const [receiveForm, setReceiveForm] = useState({
    receivedDate: today,
    quantityReceived: 1,
    repairResult: '',
    repairCost: 0,
    warrantyMonths: 3,
    warrantyUntil: '',
    warrantyNotes: '',
    logCost: true,
  });
  const [receiveError, setReceiveError] = useState('');
  const [receiveSubmitting, setReceiveSubmitting] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (externalCreateTrigger > 0) {
      setEditing(null);
      setForm(makeEmptyForm(selectedDate || today));
      setFormError('');
      setFormOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalCreateTrigger]);

  const kpis = useMemo(() => {
    const daySlips = repairs.filter(
      (r) => r.sentDate === selectedDate && r.status !== 'cancelled'
    );
    const dayQtySent = daySlips.reduce((s, r) => s + (r.quantitySent || 0), 0);

    const activeSlips = repairs.filter(
      (r) => r.status === 'sent' || r.status === 'partial_received'
    );
    const activeRemainingQty = activeSlips.reduce(
      (s, r) => s + Math.max(0, (r.quantitySent || 0) - (r.quantityReceived || 0)),
      0
    );

    const completedSlips = repairs.filter((r) => r.status === 'completed');
    const completedQty = completedSlips.reduce(
      (s, r) => s + (r.quantityReceived || 0),
      0
    );

    const warrantyActive = repairs.filter((r) => {
      if (!r.warrantyUntil || r.status === 'cancelled') return false;
      const d = daysUntil(r.warrantyUntil);
      return d !== null && d >= 0;
    });
    const warrantyExpiring = warrantyActive.filter((r) => {
      const d = daysUntil(r.warrantyUntil);
      return d !== null && d >= 0 && d <= 15;
    });

    return {
      daySlipsCount: daySlips.length,
      dayQtySent,
      activeSlipsCount: activeSlips.length,
      activeRemainingQty,
      completedSlipsCount: completedSlips.length,
      completedQty,
      warrantyActiveCount: warrantyActive.length,
      warrantyExpiringCount: warrantyExpiring.length,
    };
  }, [repairs, selectedDate]);

  const recentDatesWithRepairs = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of repairs) {
      if (!r.sentDate) continue;
      map.set(r.sentDate, (map.get(r.sentDate) || 0) + 1);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 7);
  }, [repairs]);

  const matchesText = (r: ExternalRepairRecord) =>
    matchesSearch(
      search,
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
      formatDateVN(r.sentDate),
      r.receivedDate,
      formatDateVN(r.receivedDate)
    );

  const dailyRecords = useMemo(() => {
    return repairs
      .filter((r) => r.sentDate === selectedDate && matchesText(r))
      .sort((a, b) => a.equipmentName.localeCompare(b.equipmentName, 'vi'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repairs, selectedDate, search]);

  const dailySummary = useMemo(() => {
    const active = dailyRecords.filter((r) => r.status !== 'cancelled');
    const qtySent = active.reduce((s, r) => s + (r.quantitySent || 0), 0);
    const qtyReceived = active.reduce((s, r) => s + (r.quantityReceived || 0), 0);
    const vendors = Array.from(
      new Set(active.map((r) => r.vendor.trim()).filter(Boolean))
    );
    const totalCost = active.reduce((s, r) => s + (r.repairCost || 0), 0);
    return {
      slipsCount: dailyRecords.length,
      qtySent,
      qtyReceived,
      vendors,
      totalCost,
    };
  }, [dailyRecords]);

  const allRecords = useMemo(() => {
    return repairs
      .filter((r) => {
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
        return matchesText(r);
      })
      .sort((a, b) => b.sentDate.localeCompare(a.sentDate));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repairs, statusFilter, categoryFilter, search]);

  const warrantyRecords = useMemo(() => {
    return repairs
      .filter((r) => {
        if (r.status === 'cancelled') return false;
        if (!r.warrantyUntil && !(r.warrantyMonths > 0)) return false;
        if (!matchesText(r)) return false;
        if (warrantyFilter === 'all') return true;
        const diff = r.warrantyUntil ? daysUntil(r.warrantyUntil) : null;
        if (warrantyFilter === 'active') return diff !== null && diff >= 0;
        if (warrantyFilter === 'expiring') return diff !== null && diff >= 0 && diff <= 15;
        if (warrantyFilter === 'expired') return diff !== null && diff < 0;
        return true;
      })
      .sort((a, b) => {
        if (!a.warrantyUntil && !b.warrantyUntil) return 0;
        if (!a.warrantyUntil) return 1;
        if (!b.warrantyUntil) return -1;
        return a.warrantyUntil.localeCompare(b.warrantyUntil);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repairs, warrantyFilter, search]);

  const openCreateModal = (dateOverride?: string) => {
    setEditing(null);
    setForm(makeEmptyForm(dateOverride || (viewMode === 'daily' ? selectedDate : today)));
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (record: ExternalRepairRecord) => {
    setEditing(record);
    setForm({
      equipmentId: record.equipmentId || '',
      equipmentCode: record.equipmentCode || '',
      equipmentName: record.equipmentName || '',
      category: record.category || 'HVAC',
      location: record.location || RESORT_LOCATIONS[0],
      sentDate: record.sentDate || today,
      quantitySent: Math.max(1, record.quantitySent || 1),
      issueDescription: record.issueDescription || '',
      vendor: record.vendor || '',
      vendorContact: record.vendorContact || '',
      expectedReturnDate: record.expectedReturnDate || '',
      receivedDate: record.receivedDate || '',
      quantityReceived: Math.max(0, record.quantityReceived || 0),
      repairResult: record.repairResult || '',
      repairCost: Math.max(0, record.repairCost || 0),
      warrantyMonths: Math.max(0, record.warrantyMonths || 0),
      warrantyUntil: record.warrantyUntil || '',
      warrantyNotes: record.warrantyNotes || '',
      status: record.status || 'sent',
    });
    setFormError('');
    setFormOpen(true);
  };

  const openReceiveModal = (record: ExternalRepairRecord) => {
    const recDate = record.receivedDate || today;
    const defaultWarrantyMonths =
      record.warrantyMonths > 0 ? record.warrantyMonths : 0;
    const defaultWarrantyUntil =
      record.warrantyUntil ||
      (defaultWarrantyMonths > 0
        ? addIntervalISO(recDate, defaultWarrantyMonths, 'month')
        : '');
    setReceiving(record);
    setReceiveForm({
      receivedDate: recDate,
      quantityReceived:
        record.quantityReceived > 0 ? record.quantityReceived : record.quantitySent,
      repairResult: record.repairResult || '',
      repairCost: record.repairCost || 0,
      warrantyMonths: defaultWarrantyMonths,
      warrantyUntil: defaultWarrantyUntil,
      warrantyNotes: record.warrantyNotes || '',
      logCost: (record.repairCost || 0) === 0,
    });
    setReceiveError('');
  };

  const handleSelectEquipment = (eqId: string) => {
    if (!eqId) {
      setForm((prev) => ({ ...prev, equipmentId: '' }));
      return;
    }
    const found = equipment.find((e) => e.id === eqId);
    if (found) {
      setForm((prev) => ({
        ...prev,
        equipmentId: found.id,
        equipmentCode: found.code,
        equipmentName: found.name,
        category: found.category,
        location: found.location || prev.location,
      }));
    }
  };

  const handleFormWarrantyPreset = (months: number) => {
    const baseDate = form.receivedDate || form.sentDate || today;
    setForm((prev) => ({
      ...prev,
      warrantyMonths: months,
      warrantyUntil:
        months > 0 ? addIntervalISO(baseDate, months, 'month') : '',
    }));
  };

  const handleReceiveWarrantyPreset = (months: number) => {
    const baseDate = receiveForm.receivedDate || today;
    setReceiveForm((prev) => ({
      ...prev,
      warrantyMonths: months,
      warrantyUntil:
        months > 0 ? addIntervalISO(baseDate, months, 'month') : '',
    }));
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.equipmentName.trim()) {
      setFormError('Vui lòng nhập tên thiết bị gửi sửa.');
      return;
    }
    if (!form.issueDescription.trim()) {
      setFormError('Vui lòng mô tả tình trạng hư hỏng.');
      return;
    }
    if (!form.vendor.trim()) {
      setFormError('Vui lòng nhập tên nhà cung cấp / đơn vị sửa chữa.');
      return;
    }
    const qtySent = Math.max(1, Math.round(Number(form.quantitySent) || 1));
    const qtyRec = Math.max(
      0,
      Math.min(10000, Math.round(Number(form.quantityReceived) || 0))
    );
    if (qtyRec > qtySent) {
      setFormError('Số lượng nhận thực tế không nên lớn hơn số lượng gửi sửa.');
      return;
    }

    let nextStatus = form.status;
    if (nextStatus !== 'cancelled') {
      if (qtyRec >= qtySent && qtyRec > 0) {
        nextStatus = 'completed';
      } else if (qtyRec > 0 && qtyRec < qtySent) {
        nextStatus = 'partial_received';
      } else if (!editing) {
        nextStatus = 'sent';
      }
    }

    setSubmitting(true);
    try {
      await onSaveRepair(
        {
          ...form,
          quantitySent: qtySent,
          quantityReceived: qtyRec,
          repairCost: Math.max(0, Number(form.repairCost) || 0),
          warrantyMonths: Math.max(0, Math.round(Number(form.warrantyMonths) || 0)),
          status: nextStatus,
        },
        editing?.id
      );
      const targetDate = form.sentDate || today;
      setSelectedDate(targetDate);
      setSearch('');
      if (viewMode === 'all') {
        if (statusFilter !== 'all' && statusFilter !== nextStatus) {
          setStatusFilter('all');
        }
        if (categoryFilter !== 'all' && categoryFilter !== form.category) {
          setCategoryFilter('all');
        }
      } else if (
        viewMode === 'warranty' &&
        !form.warrantyUntil &&
        !(Number(form.warrantyMonths) > 0)
      ) {
        setViewMode('daily');
      }
      setFormOpen(false);
      setEditing(null);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Không thể lưu phiếu gửi sửa.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitReceive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiving) return;
    setReceiveError('');

    const qtyRec = Math.max(0, Math.round(Number(receiveForm.quantityReceived) || 0));
    if (qtyRec < 0) {
      setReceiveError('Số lượng nhận thực tế không hợp lệ.');
      return;
    }
    if (qtyRec > receiving.quantitySent) {
      setReceiveError(
        `Số lượng nhận (${qtyRec}) vượt quá số lượng đã gửi (${receiving.quantitySent}).`
      );
      return;
    }
    if (!receiveForm.receivedDate) {
      setReceiveError('Vui lòng chọn ngày nhận thực tế.');
      return;
    }

    const derivedStatus: ExternalRepairStatus =
      qtyRec === 0
        ? 'sent'
        : qtyRec >= receiving.quantitySent
          ? 'completed'
          : 'partial_received';

    setReceiveSubmitting(true);
    try {
      await onReceiveRepair(receiving, {
        receivedDate: receiveForm.receivedDate,
        quantityReceived: qtyRec,
        repairResult: receiveForm.repairResult.trim(),
        repairCost: Math.max(0, Number(receiveForm.repairCost) || 0),
        warrantyMonths: Math.max(
          0,
          Math.round(Number(receiveForm.warrantyMonths) || 0)
        ),
        warrantyUntil: receiveForm.warrantyUntil || '',
        warrantyNotes: receiveForm.warrantyNotes.trim(),
        status: derivedStatus,
        logCost:
          receiveForm.logCost && Math.max(0, Number(receiveForm.repairCost) || 0) > 0,
      });
      setReceiving(null);
    } catch (err) {
      setReceiveError(
        err instanceof Error ? err.message : 'Không thể cập nhật nhận hàng.'
      );
    } finally {
      setReceiveSubmitting(false);
    }
  };

  const handleDeleteClick = async (record: ExternalRepairRecord) => {
    if (confirmDeleteId === record.id) {
      setConfirmDeleteId(null);
      await onDeleteRepair(record);
    } else {
      setConfirmDeleteId(record.id);
      window.setTimeout(() => {
        setConfirmDeleteId((curr) => (curr === record.id ? null : curr));
      }, 4000);
    }
  };

  const renderSlipCard = (r: ExternalRepairRecord) => {
    const visual = getExternalRepairVisual(r.status);
    const missing = Math.max(0, (r.quantitySent || 0) - (r.quantityReceived || 0));
    const isConfirmingDelete = confirmDeleteId === r.id;

    return (
      <article
        key={r.id}
        className={`rounded-[22px] border p-4 sm:p-5 shadow-[0_2px_4px_rgba(15,23,42,0.03),0_10px_24px_-12px_rgba(15,23,42,0.12)] transition-all ${visual.card}`}
      >
        {/* Top Row */}
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              {r.equipmentCode && (
                <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-900/[0.06] text-slate-700">
                  {r.equipmentCode}
                </span>
              )}
              <span className="text-[11px] font-medium text-slate-500">
                {CATEGORY_LABELS[r.category]}
                {r.location ? ` · ${r.location}` : ''}
              </span>
            </div>
            <h3 className="text-[15px] sm:text-base font-bold font-display text-slate-900 leading-snug">
              {r.equipmentName}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <ExternalRepairStatusText status={r.status} />
            <WarrantyStatusBadge warrantyUntil={r.warrantyUntil} />
          </div>
        </div>

        {/* Quantity & Issue Block */}
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-4 rounded-[16px] bg-white/90 border border-black/[0.05] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold text-slate-500">Số lượng</p>
              <p className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                Gửi: {r.quantitySent} · Nhận: {r.quantityReceived}
              </p>
            </div>
            {missing > 0 && r.status !== 'cancelled' ? (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FF9500]/15 text-amber-900 tabular-nums whitespace-nowrap">
                Thiếu {missing}
              </span>
            ) : r.status === 'completed' ? (
              <span className="w-7 h-7 rounded-full bg-emerald-500/15 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </span>
            ) : null}
          </div>

          <div className="sm:col-span-8 rounded-[16px] bg-white/90 border border-black/[0.05] px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-slate-500">Tình trạng hư hỏng</p>
            <p className="text-sm text-slate-800 mt-0.5 leading-snug">
              {r.issueDescription || '—'}
            </p>
          </div>
        </div>

        {/* Vendor, Dates & Cost */}
        <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-600">
          <div className="flex items-start gap-2 rounded-[14px] bg-black/[0.025] px-3 py-2">
            <Building2 className="w-3.5 h-3.5 text-[#EC4899] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="font-semibold text-slate-800 truncate">{r.vendor}</p>
              {r.vendorContact && (
                <p className="text-[11px] text-slate-500 inline-flex items-center gap-1 mt-0.5 truncate">
                  <Phone className="w-3 h-3 shrink-0" />
                  {r.vendorContact}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-[14px] bg-black/[0.025] px-3 py-2">
            <CalendarDays className="w-3.5 h-3.5 text-[#007AFF] shrink-0 mt-0.5" />
            <div className="min-w-0 tabular-nums">
              <p className="text-slate-700">
                Gửi: <span className="font-semibold">{formatDateVN(r.sentDate)}</span>
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {r.receivedDate
                  ? `Nhận thực tế: ${formatDateVN(r.receivedDate)}`
                  : r.expectedReturnDate
                    ? `Dự kiến trả: ${formatDateVN(r.expectedReturnDate)}`
                    : 'Chưa có ngày nhận'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-[14px] bg-black/[0.025] px-3 py-2">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="min-w-0 tabular-nums">
              <p className="font-semibold text-slate-800">
                {r.repairCost > 0 ? formatVND(r.repairCost) : 'Chưa cập nhật chi phí'}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                {r.warrantyUntil
                  ? `BH đến ${formatDateVN(r.warrantyUntil)}${
                      r.warrantyMonths > 0 ? ` (${r.warrantyMonths}T)` : ''
                    }`
                  : r.repairResult || 'Chưa có bảo hành'}
              </p>
            </div>
          </div>
        </div>

        {(r.repairResult || r.warrantyNotes) && (
          <div className="mt-2.5 text-xs text-slate-600 bg-white/75 rounded-[14px] px-3 py-2 border border-black/[0.04] space-y-0.5">
            {r.repairResult && (
              <p>
                <span className="font-semibold text-slate-700">Kết quả sửa:</span>{' '}
                {r.repairResult}
              </p>
            )}
            {r.warrantyNotes && (
              <p>
                <span className="font-semibold text-slate-700">Điều kiện BH:</span>{' '}
                {r.warrantyNotes}
              </p>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="mt-3.5 pt-3 border-t border-black/[0.05] flex flex-wrap items-center justify-end gap-2">
          {r.status !== 'cancelled' && (
            <button
              type="button"
              onClick={() => openReceiveModal(r)}
              className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[38px] text-xs font-semibold text-white bg-gradient-to-r from-[#EC4899] to-[#FB7185] hover:opacity-95 rounded-full shadow-[0_6px_14px_-4px_rgba(236,72,153,0.45)] transition-all cursor-pointer active:scale-[0.97]"
            >
              <PackageCheck className="w-3.5 h-3.5" />
              {r.status === 'completed'
                ? 'Cập nhật nhận / BH'
                : 'Cập nhật nhận hàng'}
            </button>
          )}
          <button
            type="button"
            onClick={() => openEditModal(r)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] text-xs font-semibold text-slate-700 bg-white/95 hover:bg-white border border-black/[0.07] rounded-full transition-all cursor-pointer active:scale-[0.97]"
          >
            <Pencil className="w-3.5 h-3.5" />
            Sửa
          </button>
          <button
            type="button"
            onClick={() => handleDeleteClick(r)}
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] text-xs font-semibold rounded-full transition-all cursor-pointer active:scale-[0.97] ${
              isConfirmingDelete
                ? 'bg-[#FF3B30] text-white shadow-[0_4px_12px_-4px_rgba(255,59,48,0.5)]'
                : 'text-[#C81E1E] bg-[#FF3B30]/[0.08] hover:bg-[#FF3B30]/[0.14]'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            {isConfirmingDelete ? 'Xác nhận xóa?' : 'Xóa'}
          </button>
        </div>
      </article>
    );
  };

  const receiveQtyNum = Math.max(0, Math.round(Number(receiveForm.quantityReceived) || 0));
  const receiveMissing = receiving
    ? Math.max(0, receiving.quantitySent - receiveQtyNum)
    : 0;

  return (
    <div className="space-y-4 sm:space-y-5">
      {syncError && (
        <div
          role="alert"
          className="rounded-[20px] bg-[#FFF1F0] border border-[#FF3B30]/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_6px_18px_-8px_rgba(255,59,48,0.28)]"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangle className="w-5 h-5 text-[#FF3B30] shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-[#991B1B] leading-snug">
              <p className="font-bold">Chưa đồng bộ được danh sách từ Firestore</p>
              <p className="mt-0.5 text-[#B91C1C]/90">{syncError}</p>
            </div>
          </div>
          {onRetrySync && (
            <button
              type="button"
              onClick={onRetrySync}
              className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[38px] text-xs font-semibold text-white bg-[#FF3B30] hover:bg-[#DC2626] rounded-full shrink-0 cursor-pointer active:scale-[0.97]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Thử tải lại
            </button>
          )}
        </div>
      )}

      {/* 4 Floating Color-Coded KPI Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-[22px] p-4 sm:p-5 bg-gradient-to-br from-[#FFF1F5] via-[#FFF8FA] to-white border border-pink-200/70 shadow-[0_2px_4px_rgba(236,72,153,0.04),0_10px_24px_-10px_rgba(236,72,153,0.22)]">
          <div className="flex items-start justify-between gap-2">
            <span className="w-10 h-10 rounded-[14px] bg-gradient-to-br from-[#EC4899] to-[#FB7185] text-white shadow-[0_6px_14px_-4px_rgba(236,72,153,0.45)] flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" strokeWidth={2.2} />
            </span>
            <span className="text-[11px] font-mono text-pink-700/80 tabular-nums mt-1">
              {formatDateVN(selectedDate)}
            </span>
          </div>
          <p className="text-[11px] sm:text-xs font-semibold text-pink-900/75 mt-3 leading-snug">
            Gửi sửa ngày chọn
          </p>
          <p className="text-2xl sm:text-[28px] font-bold font-display tracking-tight text-slate-900 tabular-nums mt-0.5">
            {kpis.daySlipsCount}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-600 mt-1 tabular-nums">
            Tổng <span className="font-semibold text-[#BE185D]">{kpis.dayQtySent}</span> thiết bị gửi đi
          </p>
        </div>

        <div className="rounded-[22px] p-4 sm:p-5 bg-gradient-to-br from-[#FFF8EB] via-[#FFFBF4] to-white border border-amber-200/70 shadow-[0_2px_4px_rgba(255,149,0,0.04),0_10px_24px_-10px_rgba(255,149,0,0.22)]">
          <div className="flex items-start justify-between gap-2">
            <span className="w-10 h-10 rounded-[14px] bg-gradient-to-br from-[#FF9500] to-[#FBBF24] text-white shadow-[0_6px_14px_-4px_rgba(255,149,0,0.45)] flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5" strokeWidth={2.2} />
            </span>
          </div>
          <p className="text-[11px] sm:text-xs font-semibold text-amber-900/75 mt-3 leading-snug">
            Đang sửa bên ngoài
          </p>
          <p className="text-2xl sm:text-[28px] font-bold font-display tracking-tight text-slate-900 tabular-nums mt-0.5">
            {kpis.activeSlipsCount}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-600 mt-1 tabular-nums">
            Còn <span className="font-semibold text-amber-800">{kpis.activeRemainingQty}</span> TB chưa nhận
          </p>
        </div>

        <div className="rounded-[22px] p-4 sm:p-5 bg-gradient-to-br from-[#ECFDF5] via-[#F6FEFA] to-white border border-emerald-200/70 shadow-[0_2px_4px_rgba(34,197,94,0.04),0_10px_24px_-10px_rgba(34,197,94,0.2)]">
          <div className="flex items-start justify-between gap-2">
            <span className="w-10 h-10 rounded-[14px] bg-gradient-to-br from-[#22C55E] to-[#34D399] text-white shadow-[0_6px_14px_-4px_rgba(34,197,94,0.45)] flex items-center justify-center shrink-0">
              <PackageCheck className="w-5 h-5" strokeWidth={2.2} />
            </span>
          </div>
          <p className="text-[11px] sm:text-xs font-semibold text-emerald-900/75 mt-3 leading-snug">
            Đã nhận hoàn tất
          </p>
          <p className="text-2xl sm:text-[28px] font-bold font-display tracking-tight text-slate-900 tabular-nums mt-0.5">
            {kpis.completedSlipsCount}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-600 mt-1 tabular-nums">
            Tổng <span className="font-semibold text-emerald-700">{kpis.completedQty}</span> TB đã trả về
          </p>
        </div>

        <div className="rounded-[22px] p-4 sm:p-5 bg-gradient-to-br from-[#EEF2FF] via-[#F6F7FF] to-white border border-indigo-200/70 shadow-[0_2px_4px_rgba(88,86,214,0.04),0_10px_24px_-10px_rgba(88,86,214,0.22)]">
          <div className="flex items-start justify-between gap-2">
            <span className="w-10 h-10 rounded-[14px] bg-gradient-to-br from-[#5856D6] to-[#818CF8] text-white shadow-[0_6px_14px_-4px_rgba(88,86,214,0.45)] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" strokeWidth={2.2} />
            </span>
          </div>
          <p className="text-[11px] sm:text-xs font-semibold text-indigo-900/75 mt-3 leading-snug">
            Còn bảo hành sau sửa
          </p>
          <p className="text-2xl sm:text-[28px] font-bold font-display tracking-tight text-slate-900 tabular-nums mt-0.5">
            {kpis.warrantyActiveCount}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-600 mt-1 tabular-nums">
            <span
              className={
                kpis.warrantyExpiringCount > 0 ? 'text-amber-700 font-semibold' : ''
              }
            >
              {kpis.warrantyExpiringCount} sắp hết
            </span>{' '}
            trong 15 ngày
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="ios-card p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Segmented View Tabs */}
          <div className="ios-segmented inline-flex p-1 overflow-x-auto max-w-full">
            {(
              [
                { key: 'daily', label: 'Theo ngày' },
                { key: 'all', label: 'Tất cả phiếu' },
                { key: 'warranty', label: 'Theo dõi bảo hành' },
              ] as const
            ).map((item) => {
              const active = viewMode === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setViewMode(item.key)}
                  className={`px-3.5 sm:px-4 min-h-[38px] text-xs sm:text-[13px] font-semibold rounded-full whitespace-nowrap transition-all cursor-pointer ${
                    active ? 'ios-segmented-active text-[#BE185D]' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1 sm:w-64 lg:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm thiết bị, lỗi, nhà cung cấp..."
                className="w-full pl-9 pr-3.5 min-h-[42px] text-sm bg-[#F2F2F7]/85 border border-black/[0.05] rounded-full focus:outline-none focus:bg-white focus:border-[#EC4899]/50 transition-all"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (repairs.length === 0) {
                    onNotify?.('Chưa có phiếu sửa chữa nào để xuất báo cáo.', 'err');
                    return;
                  }
                  const exportList =
                    viewMode === 'all' &&
                    (statusFilter !== 'all' || categoryFilter !== 'all' || search.trim())
                      ? allRecords
                      : viewMode === 'warranty'
                        ? warrantyRecords
                        : repairs;
                  if (exportList.length === 0) {
                    onNotify?.('Không có dữ liệu phù hợp bộ lọc để xuất Excel.', 'err');
                    return;
                  }
                  const isFiltered = exportList.length !== repairs.length;
                  exportExternalRepairsExcel(exportList, {
                    titleSuffix:
                      viewMode === 'warranty'
                        ? 'DANH SÁCH BẢO HÀNH'
                        : isFiltered
                          ? 'THEO BỘ LỌC'
                          : undefined,
                    fileTag:
                      viewMode === 'warranty'
                        ? `BaoHanh_${today}`
                        : isFiltered
                          ? `Loc_${today}`
                          : today,
                  });
                  onNotify?.(`Đã xuất báo cáo Excel (${exportList.length} phiếu sửa chữa ngoài).`);
                }}
                disabled={repairs.length === 0}
                className="inline-flex items-center justify-center gap-2 px-4 min-h-[42px] text-sm font-semibold text-[#15803D] bg-white/95 hover:bg-emerald-50 disabled:opacity-50 border border-emerald-200/80 rounded-full shadow-[0_4px_12px_-4px_rgba(22,163,74,0.16)] transition-all whitespace-nowrap cursor-pointer active:scale-[0.98]"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#16A34A]" />
                <span>Xuất Excel</span>
              </button>

              <button
                type="button"
                onClick={() => openCreateModal()}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 min-h-[42px] text-sm font-semibold text-white bg-gradient-to-r from-[#EC4899] to-[#FB7185] hover:opacity-95 rounded-full shadow-[0_6px_16px_-4px_rgba(236,72,153,0.45)] transition-all whitespace-nowrap cursor-pointer active:scale-[0.98]"
              >
                <Plus className="w-4 h-4" strokeWidth={2.4} />
                Ghi nhận gửi sửa
              </button>
            </div>
          </div>
        </div>

        {/* Filter Row for All / Warranty */}
        {viewMode === 'all' && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-black/[0.05]">
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | ExternalRepairStatus)
              }
              aria-label="Lọc trạng thái"
              className="px-3.5 min-h-[38px] text-xs font-semibold text-slate-700 bg-[#F2F2F7] rounded-full border border-black/[0.05] focus:outline-none"
            >
              <option value="all">Tất cả trạng thái</option>
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {EXTERNAL_REPAIR_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'all' | EquipmentCategory)
              }
              aria-label="Lọc hạng mục"
              className="px-3.5 min-h-[38px] text-xs font-semibold text-slate-700 bg-[#F2F2F7] rounded-full border border-black/[0.05] focus:outline-none"
            >
              <option value="all">Tất cả hạng mục</option>
              {CATEGORY_OPTIONS.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
            <span className="text-xs text-slate-500 ml-auto tabular-nums">
              {allRecords.length} phiếu
            </span>
          </div>
        )}

        {viewMode === 'warranty' && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-black/[0.05]">
            {(
              [
                { key: 'all', label: 'Tất cả có BH' },
                { key: 'active', label: 'Còn bảo hành' },
                { key: 'expiring', label: 'Sắp hết (≤15 ngày)' },
                { key: 'expired', label: 'Đã hết BH' },
              ] as const
            ).map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setWarrantyFilter(f.key)}
                className={`px-3.5 min-h-[34px] rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  warrantyFilter === f.key
                    ? 'bg-[#5856D6] text-white shadow-[0_4px_10px_-3px_rgba(88,86,214,0.45)]'
                    : 'bg-[#F2F2F7] text-slate-600 hover:text-slate-900'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* DAILY VIEW */}
      {viewMode === 'daily' && (
        <div className="space-y-4">
          <div className="ios-card p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedDate(addDaysISO(selectedDate, -1))}
                  aria-label="Ngày trước"
                  className="min-w-[40px] min-h-[40px] rounded-full bg-[#F2F2F7] hover:bg-slate-200/80 flex items-center justify-center text-slate-700 cursor-pointer active:scale-95"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value || today)}
                  aria-label="Chọn ngày gửi sửa"
                  className="px-3.5 min-h-[40px] text-sm font-semibold text-slate-900 bg-[#F2F2F7] rounded-full border border-black/[0.05] tabular-nums focus:outline-none focus:bg-white focus:border-[#EC4899]/50"
                />
                <button
                  type="button"
                  onClick={() => setSelectedDate(addDaysISO(selectedDate, 1))}
                  aria-label="Ngày tiếp theo"
                  className="min-w-[40px] min-h-[40px] rounded-full bg-[#F2F2F7] hover:bg-slate-200/80 flex items-center justify-center text-slate-700 cursor-pointer active:scale-95"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                {selectedDate !== today && (
                  <button
                    type="button"
                    onClick={() => setSelectedDate(today)}
                    className="px-3.5 min-h-[40px] text-xs font-semibold text-[#BE185D] bg-pink-50 hover:bg-pink-100 rounded-full cursor-pointer"
                  >
                    Hôm nay
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-slate-600 tabular-nums">
                <span>
                  <strong className="text-slate-900">{dailySummary.slipsCount}</strong> phiếu
                </span>
                <span>
                  Gửi: <strong className="text-[#BE185D]">{dailySummary.qtySent}</strong>
                </span>
                <span>
                  Nhận: <strong className="text-emerald-700">{dailySummary.qtyReceived}</strong>
                </span>
                {dailySummary.totalCost > 0 && (
                  <span>
                    Chi phí:{' '}
                    <strong className="text-slate-900">
                      {formatVNDShort(dailySummary.totalCost)}
                    </strong>
                  </span>
                )}
                {dailyRecords.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      exportExternalRepairsExcel(dailyRecords, {
                        titleSuffix: `NGÀY ${formatDateVN(selectedDate)}`,
                        fileTag: `Ngay_${selectedDate}`,
                      });
                      onNotify?.(
                        `Đã xuất báo cáo Excel ngày ${formatDateVN(selectedDate)} (${dailyRecords.length} phiếu).`
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[32px] rounded-full text-xs font-semibold text-[#15803D] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/70 transition-all cursor-pointer active:scale-[0.97]"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-[#16A34A]" />
                    Xuất ngày
                  </button>
                )}
              </div>
            </div>

            {dailySummary.vendors.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                <span className="font-semibold text-slate-500">Nhà cung cấp trong ngày:</span>
                {dailySummary.vendors.map((v) => (
                  <span
                    key={v}
                    className="px-2.5 py-0.5 rounded-full bg-pink-50 text-[#BE185D] font-medium border border-pink-200/60"
                  >
                    {v}
                  </span>
                ))}
              </div>
            )}

            {recentDatesWithRepairs.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-black/[0.05]">
                <span className="text-[11px] font-semibold text-slate-400 shrink-0 mr-1">
                  Ngày có phiếu:
                </span>
                {recentDatesWithRepairs.map(([dateKey, count]) => {
                  const active = dateKey === selectedDate;
                  return (
                    <button
                      key={dateKey}
                      type="button"
                      onClick={() => setSelectedDate(dateKey)}
                      className={`inline-flex items-center gap-1.5 px-3 min-h-[32px] rounded-full text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#EC4899] text-white shadow-[0_4px_10px_-3px_rgba(236,72,153,0.45)]'
                          : 'bg-[#F2F2F7] text-slate-700 hover:bg-pink-50'
                      }`}
                    >
                      <span>{dateKey === today ? 'Hôm nay' : formatDateVN(dateKey)}</span>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                          active ? 'bg-white/25 text-white' : 'bg-white text-slate-500'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {dailyRecords.length === 0 ? (
            <div className="ios-card p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-[16px] bg-pink-50 text-[#EC4899] flex items-center justify-center mx-auto">
                <Truck className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                Chưa có thiết bị nào được gửi sửa ngày {formatDateVN(selectedDate)}
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Bấm nút bên dưới để ghi nhận thiết bị, số lượng gửi, tình trạng hư hỏng và nhà cung cấp sửa chữa.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => openCreateModal(selectedDate)}
                  className="inline-flex items-center justify-center gap-2 px-5 min-h-[42px] text-xs font-semibold text-white bg-gradient-to-r from-[#EC4899] to-[#FB7185] rounded-full shadow-[0_6px_16px_-4px_rgba(236,72,153,0.45)] cursor-pointer active:scale-[0.98]"
                >
                  <Plus className="w-4 h-4" />
                  Ghi nhận gửi sửa ngày {formatDateVN(selectedDate)}
                </button>
                {repairs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setViewMode('all')}
                    className="inline-flex items-center justify-center gap-2 px-5 min-h-[42px] text-xs font-semibold text-[#BE185D] bg-pink-50 hover:bg-pink-100 rounded-full cursor-pointer active:scale-[0.98]"
                  >
                    Xem tất cả {repairs.length} phiếu
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">{dailyRecords.map(renderSlipCard)}</div>
          )}
        </div>
      )}

      {/* ALL SLIPS VIEW */}
      {viewMode === 'all' && (
        <>
          {allRecords.length === 0 ? (
            <div className="ios-card p-10 text-center text-sm text-slate-500">
              Không có phiếu sửa chữa nào phù hợp bộ lọc hiện tại.
            </div>
          ) : (
            <>
              {/* Mobile cards */}
              <div className="md:hidden space-y-3">
                {allRecords.map(renderSlipCard)}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block ios-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500">
                        <th className="py-3 px-4 whitespace-nowrap">Ngày gửi</th>
                        <th className="py-3 px-4 whitespace-nowrap">Thiết bị</th>
                        <th className="py-3 px-4 whitespace-nowrap">Tình trạng hỏng</th>
                        <th className="py-3 px-4 whitespace-nowrap">Nhà cung cấp</th>
                        <th className="py-3 px-4 text-center whitespace-nowrap">Gửi / Nhận</th>
                        <th className="py-3 px-4 whitespace-nowrap">Ngày nhận</th>
                        <th className="py-3 px-4 whitespace-nowrap">Trạng thái & BH</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {allRecords.map((r) => {
                        const isConfirming = confirmDeleteId === r.id;
                        return (
                          <tr key={r.id} className="hover:bg-pink-50/30 transition-colors">
                            <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap text-slate-700">
                              {formatDateVN(r.sentDate)}
                            </td>
                            <td className="py-3 px-4 min-w-[170px]">
                              <div className="font-semibold text-slate-900">
                                {r.equipmentName}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                {r.equipmentCode || '—'} · {r.location || CATEGORY_LABELS[r.category]}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-700 max-w-[210px]">
                              <p className="line-clamp-2">{r.issueDescription}</p>
                            </td>
                            <td className="py-3 px-4 min-w-[140px]">
                              <div className="text-xs font-semibold text-slate-800">{r.vendor}</div>
                              {r.vendorContact && (
                                <div className="text-[11px] text-slate-500">{r.vendorContact}</div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-center font-mono text-xs tabular-nums whitespace-nowrap">
                              <span className="font-bold text-slate-900">{r.quantitySent}</span>
                              <span className="text-slate-400"> / </span>
                              <span
                                className={
                                  r.quantityReceived >= r.quantitySent
                                    ? 'font-bold text-emerald-700'
                                    : r.quantityReceived > 0
                                      ? 'font-bold text-indigo-700'
                                      : 'text-slate-500'
                                }
                              >
                                {r.quantityReceived}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap text-slate-600">
                              {r.receivedDate ? formatDateVN(r.receivedDate) : '—'}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex flex-col items-start gap-1">
                                <ExternalRepairStatusText status={r.status} />
                                <WarrantyStatusBadge warrantyUntil={r.warrantyUntil} />
                              </div>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap text-right">
                              <div className="inline-flex items-center gap-1.5">
                                {r.status !== 'cancelled' && (
                                  <button
                                    type="button"
                                    onClick={() => openReceiveModal(r)}
                                    title="Cập nhật nhận hàng & bảo hành"
                                    className="px-2.5 py-1.5 rounded-full text-[11px] font-semibold text-white bg-gradient-to-r from-[#EC4899] to-[#FB7185] hover:opacity-95 cursor-pointer"
                                  >
                                    Nhận / BH
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openEditModal(r)}
                                  aria-label="Sửa phiếu"
                                  className="p-1.5 rounded-full text-slate-600 hover:bg-slate-100 cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteClick(r)}
                                  aria-label="Xóa phiếu"
                                  className={`px-2 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                                    isConfirming
                                      ? 'bg-[#FF3B30] text-white'
                                      : 'text-[#C81E1E] hover:bg-red-50'
                                  }`}
                                >
                                  {isConfirming ? 'Xóa?' : <Trash2 className="w-3.5 h-3.5" />}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* WARRANTY VIEW */}
      {viewMode === 'warranty' && (
        <div className="space-y-3">
          {warrantyRecords.length === 0 ? (
            <div className="ios-card p-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-[16px] bg-indigo-50 text-[#5856D6] flex items-center justify-center mx-auto">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                Chưa có thiết bị nào đang theo dõi bảo hành sau sửa
              </p>
              <p className="text-xs text-slate-500">
                Khi cập nhật nhận hàng, hãy chọn thời hạn bảo hành (1–24 tháng) để hệ thống tự theo dõi.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
              {warrantyRecords.map((r) => (
                <article
                  key={r.id}
                  className="ios-card p-4 sm:p-5 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        {r.equipmentCode && (
                          <span className="font-mono text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">
                            {r.equipmentCode}
                          </span>
                        )}
                        <h3 className="text-[15px] font-bold font-display text-slate-900 mt-1">
                          {r.equipmentName}
                        </h3>
                      </div>
                      <WarrantyStatusBadge warrantyUntil={r.warrantyUntil} />
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-[14px] bg-[#F2F2F7]/75 px-3 py-2">
                        <p className="text-[11px] text-slate-500">Đơn vị bảo hành</p>
                        <p className="font-semibold text-slate-900 mt-0.5 truncate">
                          {r.vendor}
                        </p>
                        {r.vendorContact && (
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {r.vendorContact}
                          </p>
                        )}
                      </div>
                      <div className="rounded-[14px] bg-[#F2F2F7]/75 px-3 py-2 tabular-nums">
                        <p className="text-[11px] text-slate-500">Thời hạn BH</p>
                        <p className="font-semibold text-slate-900 mt-0.5">
                          {r.warrantyUntil ? formatDateVN(r.warrantyUntil) : 'Chưa đặt'}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {r.warrantyMonths > 0 ? `${r.warrantyMonths} tháng` : 'Tùy chỉnh'} · SL: {r.quantityReceived || r.quantitySent}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2.5 text-xs text-slate-600 space-y-1">
                      <p className="tabular-nums">
                        <span className="font-semibold text-slate-700">Ngày nhận lại:</span>{' '}
                        {r.receivedDate ? formatDateVN(r.receivedDate) : formatDateVN(r.sentDate)}
                      </p>
                      {r.repairResult && (
                        <p>
                          <span className="font-semibold text-slate-700">Kết quả sửa:</span>{' '}
                          {r.repairResult}
                        </p>
                      )}
                      {r.warrantyNotes && (
                        <p>
                          <span className="font-semibold text-slate-700">Ghi chú BH:</span>{' '}
                          {r.warrantyNotes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-black/[0.05]">
                    <button
                      type="button"
                      onClick={() => openReceiveModal(r)}
                      className="px-3.5 min-h-[36px] rounded-full text-xs font-semibold text-[#4338CA] bg-indigo-50 hover:bg-indigo-100 cursor-pointer"
                    >
                      Cập nhật bảo hành
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CREATE / EDIT MODAL */}
      <Modal
        open={formOpen}
        title={editing ? 'Chỉnh sửa phiếu gửi sửa ngoài' : 'Ghi nhận thiết bị gửi sửa ngoài'}
        subtitle="Theo dõi thiết bị đem đi sửa trong ngày, số lượng, lỗi hư hỏng và nhà cung cấp"
        onClose={() => setFormOpen(false)}
        size="lg"
      >
        <form onSubmit={handleSubmitForm} className="space-y-4">
          {formError && (
            <div className="px-3.5 py-2.5 rounded-[14px] bg-[#FFF1F0] border border-[#FF3B30]/25 text-xs font-semibold text-[#B91C1C]">
              {formError}
            </div>
          )}

          <div>
            <label className={labelCls}>Chọn nhanh từ danh mục thiết bị (tùy chọn)</label>
            <select
              value={form.equipmentId}
              onChange={(e) => handleSelectEquipment(e.target.value)}
              className={inputCls}
            >
              <option value="">-- Nhập thủ công thiết bị / vật tư ngoài danh mục --</option>
              {equipment.map((eq) => (
                <option key={eq.id} value={eq.id}>
                  {eq.code} — {eq.name} ({eq.location})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Ngày gửi sửa *</label>
              <input
                type="date"
                required
                value={form.sentDate}
                onChange={(e) => setForm((p) => ({ ...p, sentDate: e.target.value }))}
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div>
              <label className={labelCls}>Số lượng gửi *</label>
              <input
                type="number"
                min={1}
                max={10000}
                required
                value={form.quantitySent}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    quantitySent: Math.max(1, Number(e.target.value) || 1),
                  }))
                }
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div>
              <label className={labelCls}>Mã thiết bị</label>
              <input
                type="text"
                value={form.equipmentCode}
                onChange={(e) => setForm((p) => ({ ...p, equipmentCode: e.target.value }))}
                placeholder="VD: BOM-01"
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Tên thiết bị / hạng mục gửi sửa *</label>
              <input
                type="text"
                required
                value={form.equipmentName}
                onChange={(e) => setForm((p) => ({ ...p, equipmentName: e.target.value }))}
                placeholder="VD: Motor bơm hồ bơi 3HP"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Hạng mục kỹ thuật</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    category: e.target.value as EquipmentCategory,
                  }))
                }
                className={inputCls}
              >
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={labelCls}>Vị trí / khu vực</label>
            <input
              type="text"
              list="resort-locations-list"
              value={form.location}
              onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
              placeholder="VD: Hồ Bơi Vô Cực"
              className={inputCls}
            />
            <datalist id="resort-locations-list">
              {RESORT_LOCATIONS.map((loc) => (
                <option key={loc} value={loc} />
              ))}
            </datalist>
          </div>

          <div>
            <label className={labelCls}>Tình trạng hư hỏng *</label>
            <textarea
              required
              rows={2}
              value={form.issueDescription}
              onChange={(e) =>
                setForm((p) => ({ ...p, issueDescription: e.target.value }))
              }
              placeholder="Mô tả chi tiết lỗi: cháy cuộn dây, kêu bạc đạn, rò rỉ gas, hỏng bo mạch..."
              className={`${inputCls} min-h-[76px] resize-y`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Nhà cung cấp / đơn vị sửa chữa *</label>
              <input
                type="text"
                required
                value={form.vendor}
                onChange={(e) => setForm((p) => ({ ...p, vendor: e.target.value }))}
                placeholder="VD: Công ty Cơ điện Minh Phát"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Liên hệ / số điện thoại</label>
              <input
                type="text"
                value={form.vendorContact}
                onChange={(e) =>
                  setForm((p) => ({ ...p, vendorContact: e.target.value }))
                }
                placeholder="VD: Anh Hùng - 0905 xxx xxx"
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Ngày dự kiến nhận lại</label>
              <input
                type="date"
                value={form.expectedReturnDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, expectedReturnDate: e.target.value }))
                }
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div>
              <label className={labelCls}>Chi phí sửa dự kiến (VNĐ)</label>
              <input
                type="number"
                min={0}
                step={1000}
                value={form.repairCost}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    repairCost: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div>
              <label className={labelCls}>Trạng thái phiếu</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    status: e.target.value as ExternalRepairStatus,
                  }))
                }
                className={inputCls}
              >
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {EXTERNAL_REPAIR_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Warranty Section (Optional on create/edit) */}
          <div className="rounded-[18px] bg-indigo-50/60 border border-indigo-200/60 p-3.5 space-y-2.5">
            <p className="text-xs font-bold text-indigo-900 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              Bảo hành sau sửa chữa (tùy chọn)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {WARRANTY_PRESETS.map((p) => (
                <button
                  key={p.months}
                  type="button"
                  onClick={() => handleFormWarrantyPreset(p.months)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-all ${
                    form.warrantyMonths === p.months
                      ? 'bg-[#5856D6] text-white'
                      : 'bg-white text-slate-700 border border-indigo-200/70'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Hạn bảo hành đến ngày</label>
                <input
                  type="date"
                  value={form.warrantyUntil}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, warrantyUntil: e.target.value }))
                  }
                  className={`${inputCls} tabular-nums bg-white`}
                />
              </div>
              <div>
                <label className={labelCls}>Ghi chú bảo hành</label>
                <input
                  type="text"
                  value={form.warrantyNotes}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, warrantyNotes: e.target.value }))
                  }
                  placeholder="VD: Bảo hành cuộn dây, không gồm quá tải"
                  className={`${inputCls} bg-white`}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-5 min-h-[44px] rounded-full text-sm font-semibold text-slate-700 bg-black/[0.05] hover:bg-black/[0.08] cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 min-h-[44px] rounded-full text-sm font-semibold text-white bg-gradient-to-r from-[#EC4899] to-[#FB7185] hover:opacity-95 disabled:opacity-60 shadow-[0_6px_16px_-4px_rgba(236,72,153,0.45)] cursor-pointer"
            >
              {submitting
                ? 'Đang lưu...'
                : editing
                  ? 'Lưu thay đổi'
                  : 'Lưu phiếu gửi sửa'}
            </button>
          </div>
        </form>
      </Modal>

      {/* RECEIVE & WARRANTY MODAL */}
      <Modal
        open={Boolean(receiving)}
        title="Cập nhật nhận hàng & bảo hành"
        subtitle={
          receiving
            ? `${receiving.equipmentCode ? `${receiving.equipmentCode} · ` : ''}${
                receiving.equipmentName
              } (${receiving.vendor})`
            : ''
        }
        onClose={() => setReceiving(null)}
        size="md"
      >
        {receiving && (
          <form onSubmit={handleSubmitReceive} className="space-y-4">
            {receiveError && (
              <div className="px-3.5 py-2.5 rounded-[14px] bg-[#FFF1F0] border border-[#FF3B30]/25 text-xs font-semibold text-[#B91C1C]">
                {receiveError}
              </div>
            )}

            <div className="rounded-[18px] bg-pink-50/80 border border-pink-200/70 px-4 py-3 flex items-center justify-between gap-3">
              <div className="text-xs text-pink-900">
                <p className="font-semibold">Số lượng đã gửi sửa</p>
                <p className="text-slate-600 mt-0.5">
                  Gửi ngày {formatDateVN(receiving.sentDate)}
                </p>
              </div>
              <span className="text-2xl font-bold font-display text-[#BE185D] tabular-nums">
                {receiving.quantitySent}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Ngày nhận thực tế *</label>
                <input
                  type="date"
                  required
                  value={receiveForm.receivedDate}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    setReceiveForm((prev) => ({
                      ...prev,
                      receivedDate: nextDate,
                      warrantyUntil:
                        prev.warrantyMonths > 0 && nextDate
                          ? addIntervalISO(nextDate, prev.warrantyMonths, 'month')
                          : prev.warrantyUntil,
                    }));
                  }}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    Số lượng nhận thực tế *
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setReceiveForm((prev) => ({
                        ...prev,
                        quantityReceived: receiving.quantitySent,
                      }))
                    }
                    className="text-[11px] font-bold text-[#BE185D] hover:underline cursor-pointer"
                  >
                    Nhận đủ ({receiving.quantitySent})
                  </button>
                </div>
                <input
                  type="number"
                  min={0}
                  max={receiving.quantitySent}
                  required
                  value={receiveForm.quantityReceived}
                  onChange={(e) =>
                    setReceiveForm((prev) => ({
                      ...prev,
                      quantityReceived: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className={`${inputCls} tabular-nums`}
                />
              </div>
            </div>

            {/* Live Status Preview */}
            <div className="flex items-center justify-between text-xs px-3.5 py-2.5 rounded-[14px] bg-[#F2F2F7]/90">
              <span className="font-semibold text-slate-600">Trạng thái sau cập nhật:</span>
              {receiveQtyNum === 0 ? (
                <ExternalRepairStatusText status="sent" />
              ) : receiveMissing === 0 ? (
                <ExternalRepairStatusText status="completed" />
              ) : (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#4338CA] tabular-nums">
                  <ExternalRepairStatusText status="partial_received" />
                  <span>· thiếu {receiveMissing}</span>
                </span>
              )}
            </div>

            <div>
              <label className={labelCls}>Chi phí sửa chữa thực tế (VNĐ)</label>
              <input
                type="number"
                min={0}
                step={1000}
                value={receiveForm.repairCost}
                onChange={(e) =>
                  setReceiveForm((prev) => ({
                    ...prev,
                    repairCost: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className={`${inputCls} tabular-nums`}
              />
              {receiveForm.repairCost > 0 && (
                <label className="mt-2 inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={receiveForm.logCost}
                    onChange={(e) =>
                      setReceiveForm((prev) => ({ ...prev, logCost: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[#EC4899] rounded"
                  />
                  <span>Tự động ghi khoản này vào Sổ chi phí bảo trì</span>
                </label>
              )}
            </div>

            <div>
              <label className={labelCls}>Kết quả sửa chữa / tình trạng khi nhận lại</label>
              <textarea
                rows={2}
                value={receiveForm.repairResult}
                onChange={(e) =>
                  setReceiveForm((prev) => ({ ...prev, repairResult: e.target.value }))
                }
                placeholder="VD: Đã quấn lại cuộn dây, thay bạc đạn mới, test chạy êm..."
                className={`${inputCls} min-h-[70px] resize-y`}
              />
            </div>

            <div className="rounded-[18px] bg-indigo-50/70 border border-indigo-200/70 p-3.5 space-y-2.5">
              <p className="text-xs font-bold text-indigo-900 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                Thời hạn bảo hành sau khi sửa
              </p>
              <div className="flex flex-wrap gap-1.5">
                {WARRANTY_PRESETS.map((p) => (
                  <button
                    key={p.months}
                    type="button"
                    onClick={() => handleReceiveWarrantyPreset(p.months)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all ${
                      receiveForm.warrantyMonths === p.months
                        ? 'bg-[#5856D6] text-white shadow-xs'
                        : 'bg-white text-slate-700 border border-indigo-200/70'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Bảo hành đến ngày</label>
                  <input
                    type="date"
                    value={receiveForm.warrantyUntil}
                    onChange={(e) =>
                      setReceiveForm((prev) => ({
                        ...prev,
                        warrantyUntil: e.target.value,
                      }))
                    }
                    className={`${inputCls} tabular-nums bg-white`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Điều kiện / ghi chú BH</label>
                  <input
                    type="text"
                    value={receiveForm.warrantyNotes}
                    onChange={(e) =>
                      setReceiveForm((prev) => ({
                        ...prev,
                        warrantyNotes: e.target.value,
                      }))
                    }
                    placeholder="VD: Phiếu BH số #128..."
                    className={`${inputCls} bg-white`}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setReceiving(null)}
                className="px-5 min-h-[44px] rounded-full text-sm font-semibold text-slate-700 bg-black/[0.05] hover:bg-black/[0.08] cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="submit"
                disabled={receiveSubmitting}
                className="px-6 min-h-[44px] rounded-full text-sm font-semibold text-white bg-gradient-to-r from-[#EC4899] to-[#FB7185] hover:opacity-95 disabled:opacity-60 shadow-[0_6px_16px_-4px_rgba(236,72,153,0.45)] cursor-pointer"
              >
                {receiveSubmitting ? 'Đang cập nhật...' : 'Lưu cập nhật nhận hàng'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
