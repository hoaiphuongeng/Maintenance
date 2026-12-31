import { useMemo, useState } from 'react';
import {
  CalendarPlus,
  Edit3,
  Eye,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  CostRecord,
  Equipment,
  EquipmentCategory,
  EquipmentPriority,
  EquipmentStatus,
  MaintenanceTask,
} from '../types';
import {
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
  PRIORITY_LABELS,
  RESORT_LOCATIONS,
  STATUS_LABELS,
} from '../types';
import {
  addIntervalISO,
  daysUntil,
  decomposeIntervalDays,
  formatDateVN,
  formatIntervalVN,
  formatVND,
  intervalToDays,
  todayISO,
  type IntervalUnit,
} from '../utils/format';
import { Modal } from './Modal';
import { EquipmentStatusText, PriorityText, TaskStatusText } from './StatusText';

interface EquipmentViewProps {
  equipment: Equipment[];
  tasks: MaintenanceTask[];
  costs: CostRecord[];
  onSave: (
    data: Omit<Equipment, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDelete: (item: Equipment) => Promise<void>;
  onScheduleForEquipment: (item: Equipment) => void;
  externalCreateTrigger: number;
}

const EMPTY_FORM = {
  code: '',
  name: '',
  category: 'HVAC' as EquipmentCategory,
  location: RESORT_LOCATIONS[0],
  manufacturerModel: '',
  serialNumber: '',
  installDate: todayISO(),
  maintenanceIntervalDays: 30,
  intervalValue: 1,
  intervalUnit: 'month' as IntervalUnit,
  lastMaintenanceDate: todayISO(),
  nextMaintenanceDate: addIntervalISO(todayISO(), 1, 'month'),
  status: 'operational' as EquipmentStatus,
  priority: 'medium' as EquipmentPriority,
  notes: '',
};

export function EquipmentView({
  equipment,
  tasks,
  costs,
  onSave,
  onDelete,
  onScheduleForEquipment,
  externalCreateTrigger,
}: EquipmentViewProps) {
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Equipment | null>(null);
  const [detailItem, setDetailItem] = useState<Equipment | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [lastTrigger, setLastTrigger] = useState(externalCreateTrigger);

  if (externalCreateTrigger !== lastTrigger) {
    setLastTrigger(externalCreateTrigger);
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setFormError('');
    setModalOpen(true);
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return equipment.filter((item) => {
      if (filterCat !== 'all' && item.category !== filterCat) return false;
      if (filterStatus !== 'all' && item.status !== filterStatus) return false;
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.manufacturerModel.toLowerCase().includes(q)
      );
    });
  }, [equipment, search, filterCat, filterStatus]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (item: Equipment) => {
    const parsedInterval = decomposeIntervalDays(item.maintenanceIntervalDays);
    setEditing(item);
    setForm({
      code: item.code,
      name: item.name,
      category: item.category,
      location: item.location,
      manufacturerModel: item.manufacturerModel,
      serialNumber: item.serialNumber,
      installDate: item.installDate,
      maintenanceIntervalDays: item.maintenanceIntervalDays,
      intervalValue: parsedInterval.value,
      intervalUnit: parsedInterval.unit,
      lastMaintenanceDate: item.lastMaintenanceDate,
      nextMaintenanceDate: item.nextMaintenanceDate,
      status: item.status,
      priority: item.priority,
      notes: item.notes,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.code.trim() || !form.name.trim()) {
      setFormError('Vui lòng nhập đầy đủ mã thiết bị và tên thiết bị.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const days = intervalToDays(form.intervalValue, form.intervalUnit);
      await onSave(
        {
          code: form.code.trim().toUpperCase(),
          name: form.name.trim(),
          category: form.category,
          location: form.location,
          manufacturerModel: form.manufacturerModel,
          serialNumber: form.serialNumber,
          installDate: form.installDate,
          maintenanceIntervalDays: days,
          lastMaintenanceDate: form.lastMaintenanceDate,
          nextMaintenanceDate:
            form.nextMaintenanceDate ||
            addIntervalISO(form.lastMaintenanceDate || todayISO(), form.intervalValue, form.intervalUnit),
          status: form.status,
          priority: form.priority,
          notes: form.notes,
        },
        editing?.id
      );
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể lưu thiết bị.');
    } finally {
      setSaving(false);
    }
  };

  const linkedTasks = useMemo(() => {
    if (!detailItem) return [];
    return tasks.filter(
      (t) =>
        t.equipmentId === detailItem.id ||
        (t.equipmentCode && t.equipmentCode.toUpperCase() === detailItem.code.toUpperCase())
    );
  }, [detailItem, tasks]);

  const linkedCosts = useMemo(() => {
    if (!detailItem) return [];
    return costs.filter(
      (c) =>
        c.equipmentId === detailItem.id ||
        (c.equipmentCode && c.equipmentCode.toUpperCase() === detailItem.code.toUpperCase())
    );
  }, [detailItem, costs]);

  return (
    <div className="space-y-5">
      {/* Filter & Action Toolbar */}
      <div className="ios-card p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 flex-1">
          <div className="relative flex-1 min-w-[180px] sm:max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã, tên, model, khu vực..."
              className="w-full pl-10 pr-3.5 py-2 min-h-[42px] text-sm border border-slate-200/80 rounded-full focus:bg-white focus:outline-none bg-[#F2F2F7]/80"
            />
          </div>
          <div className="grid grid-cols-2 sm:flex gap-2.5 sm:gap-3">
            <select
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value)}
              aria-label="Lọc theo hạng mục"
              className="w-full sm:w-auto px-3.5 py-2 min-h-[42px] text-sm border border-slate-200/80 rounded-full bg-[#F2F2F7]/80 text-slate-800 font-medium focus:bg-white focus:outline-none"
            >
              <option value="all">Tất cả hạng mục</option>
              {CATEGORY_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              aria-label="Lọc theo trạng thái"
              className="w-full sm:w-auto px-3.5 py-2 min-h-[42px] text-sm border border-slate-200/80 rounded-full bg-[#F2F2F7]/80 text-slate-800 font-medium focus:bg-white focus:outline-none"
            >
              <option value="all">Tất cả trạng thái</option>
              {(Object.keys(STATUS_LABELS) as EquipmentStatus[]).map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-5 py-2 min-h-[44px] w-full sm:w-auto text-sm font-semibold text-white bg-gradient-to-b from-[#14B8A6] to-[#0D9488] hover:from-[#0D9488] hover:to-[#0F766E] rounded-full shadow-[0_6px_16px_-6px_rgba(13,148,136,0.5)] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Thêm thiết bị
        </button>
      </div>

      {/* Equipment Data Grid */}
      <div className="ios-card overflow-hidden">
        <div className="px-4 sm:px-6 py-3 border-b border-slate-200/60 flex items-center justify-between text-xs font-medium text-slate-500">
          <span className="tabular-nums">
            Hiển thị {filtered.length} / {equipment.length} thiết bị kỹ thuật
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <p className="text-sm text-slate-500">
              {equipment.length === 0
                ? 'Chưa có thiết bị nào trong danh mục.'
                : 'Không tìm thấy thiết bị phù hợp với bộ lọc.'}
            </p>
            {equipment.length === 0 && (
              <button
                type="button"
                onClick={openCreate}
                className="mt-4 inline-flex items-center gap-2 px-5 min-h-[44px] text-sm font-semibold text-white bg-gradient-to-b from-[#14B8A6] to-[#0D9488] rounded-full shadow-[0_6px_16px_-6px_rgba(13,148,136,0.5)] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Thêm thiết bị đầu tiên
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {filtered.map((item) => {
                const diff = daysUntil(item.nextMaintenanceDate);
                const isOverdue = diff !== null && diff < 0;
                const isSoon = diff !== null && diff >= 0 && diff <= 7;
                return (
                  <div key={item.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-900">
                            {item.code}
                          </span>
                          <PriorityText priority={item.priority} />
                        </div>
                        <p className="text-sm font-semibold text-slate-900 mt-0.5 leading-snug">
                          {item.name}
                        </p>
                      </div>
                      <EquipmentStatusText status={item.status} />
                    </div>

                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-slate-600">
                      <div className="truncate">
                        <span className="text-slate-400">Hạng mục: </span>
                        {CATEGORY_LABELS[item.category]}
                      </div>
                      <div className="truncate">
                        <span className="text-slate-400">Vị trí: </span>
                        {item.location}
                      </div>
                      <div className="tabular-nums">
                        <span className="text-slate-400">Chu kỳ: </span>
                        <span className="font-mono">{formatIntervalVN(item.maintenanceIntervalDays)}</span>
                      </div>
                      <div className="tabular-nums">
                        <span className="text-slate-400">BT tới: </span>
                        <span
                          className={`font-mono ${
                            isOverdue
                              ? 'text-red-700 font-semibold'
                              : isSoon
                                ? 'text-amber-700 font-medium'
                                : 'text-slate-800'
                          }`}
                        >
                          {formatDateVN(item.nextMaintenanceDate)}
                        </span>
                        {isOverdue && diff !== null && (
                          <span className="text-[11px] text-red-600 ml-1">
                            (Quá {Math.abs(diff)}n)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setDetailItem(item)}
                        className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2 text-xs font-semibold text-slate-700 bg-[#F2F2F7] hover:bg-slate-200 rounded-full cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Xem</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onScheduleForEquipment(item)}
                        className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2 text-xs font-semibold text-[#007AFF] bg-[#007AFF]/[0.1] hover:bg-[#007AFF]/[0.16] rounded-full cursor-pointer"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>Lịch</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2 text-xs font-semibold text-[#0D9488] bg-[#0D9488]/[0.1] hover:bg-[#0D9488]/[0.16] rounded-full cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Sửa</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item)}
                        aria-label="Xóa thiết bị"
                        className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2 text-xs font-semibold text-[#FF3B30] bg-[#FF3B30]/[0.09] hover:bg-[#FF3B30]/[0.15] rounded-full cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa</span>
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
                  <th className="py-2.5 px-6 whitespace-nowrap">Mã TB</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Tên thiết bị & Model</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Hạng mục / Khu vực</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Chu kỳ</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Bảo dưỡng tới</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Ưu tiên</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Trạng thái</th>
                  <th className="py-2.5 px-6 text-right whitespace-nowrap">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => {
                  const diff = daysUntil(item.nextMaintenanceDate);
                  const isOverdue = diff !== null && diff < 0;
                  const isSoon = diff !== null && diff >= 0 && diff <= 7;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-6 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {item.code}
                      </td>
                      <td className="py-3 px-4 min-w-[200px]">
                        <div className="font-medium text-slate-900">{item.name}</div>
                        {item.manufacturerModel && (
                          <div className="text-xs text-slate-500">{item.manufacturerModel}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="text-xs font-medium text-slate-800">
                          {CATEGORY_LABELS[item.category]}
                        </div>
                        <div className="text-xs text-slate-500">{item.location}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {formatIntervalVN(item.maintenanceIntervalDays)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div
                          className={`font-mono text-xs tabular-nums ${
                            isOverdue
                              ? 'text-red-700 font-semibold'
                              : isSoon
                                ? 'text-amber-700 font-medium'
                                : 'text-slate-700'
                          }`}
                        >
                          {formatDateVN(item.nextMaintenanceDate)}
                        </div>
                        {isOverdue && diff !== null && (
                          <div className="text-[11px] text-red-600 tabular-nums">
                            Quá {Math.abs(diff)} ngày
                          </div>
                        )}
                        {isSoon && diff !== null && (
                          <div className="text-[11px] text-amber-600 tabular-nums">
                            {diff === 0 ? 'Hôm nay' : `Còn ${diff} ngày`}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <PriorityText priority={item.priority} />
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <EquipmentStatusText status={item.status} />
                      </td>
                      <td className="py-3 px-6 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailItem(item)}
                            title="Xem hồ sơ thiết bị"
                            aria-label="Xem hồ sơ thiết bị"
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onScheduleForEquipment(item)}
                            title="Lập lịch bảo dưỡng"
                            aria-label="Lập lịch bảo dưỡng"
                            className="p-1.5 text-slate-500 hover:text-[#0F766E] hover:bg-teal-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <CalendarPlus className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            title="Chỉnh sửa"
                            aria-label="Chỉnh sửa"
                            className="p-1.5 text-slate-500 hover:text-sky-700 hover:bg-sky-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(item)}
                            title="Xóa thiết bị"
                            aria-label="Xóa thiết bị"
                            className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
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

      {/* Add / Edit Equipment Modal */}
      <Modal
        open={modalOpen}
        title={editing ? `Cập nhật thiết bị: ${editing.code}` : 'Thêm thiết bị kỹ thuật mới'}
        subtitle="Ngày bảo dưỡng tiếp theo tự động tính theo chu kỳ nếu để trống"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mã thiết bị <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="VD: HVAC-001"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#0F766E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Hạng mục <span className="text-red-600">*</span>
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as EquipmentCategory })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#0F766E] focus:outline-none"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tên thiết bị <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="VD: Hệ thống Chiller trung tâm #1 (350RT)"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#0F766E] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Khu vực lắp đặt</label>
              <input
                list="resort-locations"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#0F766E] focus:outline-none"
              />
              <datalist id="resort-locations">
                {RESORT_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Hãng / Model</label>
              <input
                type="text"
                value={form.manufacturerModel}
                onChange={(e) => setForm({ ...form, manufacturerModel: e.target.value })}
                placeholder="VD: Trane RTAC 350"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#0F766E] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Số sê-ri</label>
              <input
                type="text"
                value={form.serialNumber}
                onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#0F766E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Ngày lắp đặt</label>
              <input
                type="date"
                value={form.installDate}
                onChange={(e) => setForm({ ...form, installDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#0F766E] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Chu kỳ bảo dưỡng
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={form.intervalUnit === 'year' ? 10 : form.intervalUnit === 'month' ? 120 : 3650}
                  value={form.intervalValue}
                  onChange={(e) => {
                    const val = Math.max(1, Number(e.target.value) || 1);
                    const days = intervalToDays(val, form.intervalUnit);
                    setForm({
                      ...form,
                      intervalValue: val,
                      maintenanceIntervalDays: days,
                      nextMaintenanceDate: form.lastMaintenanceDate
                        ? addIntervalISO(form.lastMaintenanceDate, val, form.intervalUnit)
                        : form.nextMaintenanceDate,
                    });
                  }}
                  className="w-20 px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:border-[#0F766E] focus:outline-none"
                />
                <select
                  aria-label="Đơn vị chu kỳ bảo dưỡng"
                  value={form.intervalUnit}
                  onChange={(e) => {
                    const unit = e.target.value as IntervalUnit;
                    const maxForUnit = unit === 'year' ? 10 : unit === 'month' ? 120 : 3650;
                    const val = Math.min(maxForUnit, Math.max(1, unit === 'year' && form.intervalValue > 10 ? 1 : form.intervalValue));
                    const days = intervalToDays(val, unit);
                    setForm({
                      ...form,
                      intervalUnit: unit,
                      intervalValue: val,
                      maintenanceIntervalDays: days,
                      nextMaintenanceDate: form.lastMaintenanceDate
                        ? addIntervalISO(form.lastMaintenanceDate, val, unit)
                        : form.nextMaintenanceDate,
                    });
                  }}
                  className="flex-1 min-w-[92px] px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#0F766E] focus:outline-none"
                >
                  <option value="day">Ngày</option>
                  <option value="month">Tháng</option>
                  <option value="year">Năm</option>
                </select>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                Quy đổi: {intervalToDays(form.intervalValue, form.intervalUnit)} ngày
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Bảo dưỡng gần nhất
              </label>
              <input
                type="date"
                value={form.lastMaintenanceDate}
                onChange={(e) => {
                  const last = e.target.value;
                  setForm({
                    ...form,
                    lastMaintenanceDate: last,
                    nextMaintenanceDate: last
                      ? addIntervalISO(last, form.intervalValue, form.intervalUnit)
                      : form.nextMaintenanceDate,
                  });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#0F766E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Bảo dưỡng tiếp theo
              </label>
              <input
                type="date"
                value={form.nextMaintenanceDate}
                onChange={(e) => setForm({ ...form, nextMaintenanceDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#0F766E] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Trạng thái</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as EquipmentStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#0F766E] focus:outline-none"
              >
                {(Object.keys(STATUS_LABELS) as EquipmentStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mức ưu tiên</label>
              <select
                value={form.priority}
                onChange={(e) =>
                  setForm({ ...form, priority: e.target.value as EquipmentPriority })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#0F766E] focus:outline-none"
              >
                {(Object.keys(PRIORITY_LABELS) as EquipmentPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Ghi chú kỹ thuật</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#0F766E] focus:outline-none"
            />
          </div>

          {formError && <p className="text-xs text-red-700">{formError}</p>}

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
              {saving ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Thêm thiết bị'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Equipment Detail Modal */}
      <Modal
        open={Boolean(detailItem)}
        title={detailItem ? `${detailItem.code} — ${detailItem.name}` : ''}
        subtitle={
          detailItem
            ? `${CATEGORY_LABELS[detailItem.category]} · ${detailItem.location}`
            : undefined
        }
        onClose={() => setDetailItem(null)}
        size="xl"
      >
        {detailItem && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-slate-200 text-xs">
              <div>
                <p className="text-slate-500">Trạng thái</p>
                <div className="mt-1">
                  <EquipmentStatusText status={detailItem.status} />
                </div>
              </div>
              <div>
                <p className="text-slate-500">Hãng / Model</p>
                <p className="mt-1 font-medium text-slate-900">
                  {detailItem.manufacturerModel || '—'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Bảo dưỡng gần nhất</p>
                <p className="mt-1 font-mono tabular-nums text-slate-900">
                  {formatDateVN(detailItem.lastMaintenanceDate)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Bảo dưỡng tiếp theo</p>
                <p className="mt-1 font-mono tabular-nums text-slate-900">
                  {formatDateVN(detailItem.nextMaintenanceDate)}
                </p>
                <p className="text-[11px] text-slate-500">
                  Chu kỳ: {formatIntervalVN(detailItem.maintenanceIntervalDays)}
                </p>
              </div>
            </div>

            {detailItem.notes && (
              <div className="text-sm text-slate-600 bg-slate-50 rounded-lg p-3 border border-slate-200">
                <span className="font-semibold text-slate-800">Ghi chú: </span>
                {detailItem.notes}
              </div>
            )}

            <div>
              <h3 className="text-sm font-bold font-display text-slate-900 mb-2">
                Lịch bảo dưỡng liên quan ({linkedTasks.length})
              </h3>
              {linkedTasks.length === 0 ? (
                <p className="text-xs text-slate-400">Chưa có công việc nào gắn với thiết bị này.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {linkedTasks.map((t) => (
                    <div
                      key={t.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 truncate">{t.title}</p>
                        <p className="text-slate-500 font-mono tabular-nums">
                          {formatDateVN(t.scheduledDate)} · {t.assignee || 'Chưa phân công'}
                        </p>
                      </div>
                      <TaskStatusText status={t.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-sm font-bold font-display text-slate-900 mb-2">
                Lịch sử chi phí ({linkedCosts.length}) · Tổng{' '}
                <span className="font-mono tabular-nums">
                  {formatVND(linkedCosts.reduce((s, c) => s + c.amount, 0))}
                </span>
              </h3>
              {linkedCosts.length === 0 ? (
                <p className="text-xs text-slate-400">Chưa ghi nhận chi phí nào.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {linkedCosts.map((c) => (
                    <div
                      key={c.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 truncate">{c.description}</p>
                        <p className="text-slate-500 font-mono tabular-nums">
                          {formatDateVN(c.date)} · {c.vendor || 'Nội bộ'}
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                        {formatVND(c.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
