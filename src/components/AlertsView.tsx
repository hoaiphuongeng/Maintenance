import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Plus,
  Trash2,
  Wrench,
} from 'lucide-react';
import type {
  AlertRecord,
  AlertSeverity,
  AutoAlertItem,
  Equipment,
  EquipmentCategory,
} from '../types';
import {
  ALERT_SEVERITY_LABELS,
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
} from '../types';
import { formatDateVN, todayISO } from '../utils/format';
import { Modal } from './Modal';
import { AlertStatusText, SeverityText } from './StatusText';

interface AlertsViewProps {
  equipment: Equipment[];
  autoAlerts: AutoAlertItem[];
  manualAlerts: AlertRecord[];
  alertLeadDays: number;
  onSaveLeadDays: (days: number) => Promise<void>;
  onCreateAlert: (
    data: Omit<AlertRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onAcknowledgeAlert: (alert: AlertRecord) => Promise<void>;
  onResolveAlert: (alert: AlertRecord, resolutionNote: string) => Promise<void>;
  onDeleteAlert: (alert: AlertRecord) => Promise<void>;
  onConvertAutoAlertToTask: (item: AutoAlertItem) => void;
  externalCreateTrigger: number;
}

export function AlertsView({
  equipment,
  autoAlerts,
  manualAlerts,
  alertLeadDays,
  onSaveLeadDays,
  onCreateAlert,
  onAcknowledgeAlert,
  onResolveAlert,
  onDeleteAlert,
  onConvertAutoAlertToTask,
  externalCreateTrigger,
}: AlertsViewProps) {
  const [tab, setTab] = useState<'auto' | 'manual'>('auto');
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [resolving, setResolving] = useState<AlertRecord | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [leadInput, setLeadInput] = useState(alertLeadDays);
  const [saving, setSaving] = useState(false);
  const [lastTrigger, setLastTrigger] = useState(externalCreateTrigger);

  const [form, setForm] = useState({
    equipmentId: '',
    equipmentCode: '',
    equipmentName: '',
    category: 'HVAC' as EquipmentCategory,
    location: '',
    title: '',
    description: '',
    severity: 'warning' as AlertSeverity,
    reportedBy: '',
  });

  if (externalCreateTrigger !== lastTrigger) {
    setLastTrigger(externalCreateTrigger);
    setModalOpen(true);
  }

  const filteredAuto = useMemo(() => {
    if (severityFilter === 'all') return autoAlerts;
    return autoAlerts.filter((a) => a.severity === severityFilter);
  }, [autoAlerts, severityFilter]);

  const filteredManual = useMemo(() => {
    if (severityFilter === 'all') return manualAlerts;
    return manualAlerts.filter((a) => a.severity === severityFilter);
  }, [manualAlerts, severityFilter]);

  const handleSelectEquipment = (id: string) => {
    const eq = equipment.find((e) => e.id === id);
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.equipmentName.trim()) return;
    setSaving(true);
    try {
      await onCreateAlert({
        equipmentId: form.equipmentId,
        equipmentCode: form.equipmentCode,
        equipmentName: form.equipmentName.trim(),
        category: form.category,
        location: form.location,
        title: form.title.trim(),
        description: form.description.trim(),
        severity: form.severity,
        status: 'open',
        reportedBy: form.reportedBy.trim(),
        resolutionNote: '',
        resolvedAt: '',
      });
      setModalOpen(false);
      setTab('manual');
      setForm({
        equipmentId: '',
        equipmentCode: '',
        equipmentName: '',
        category: 'HVAC',
        location: '',
        title: '',
        description: '',
        severity: 'warning',
        reportedBy: '',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolving) return;
    setSaving(true);
    try {
      await onResolveAlert(resolving, resolutionNote.trim() || 'Đã xử lý xong sự cố.');
      setResolving(null);
      setResolutionNote('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="ios-card p-3.5 sm:p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
          <div className="ios-segmented grid grid-cols-2 sm:flex">
            <button
              type="button"
              onClick={() => setTab('auto')}
              className={`px-3.5 min-h-[38px] text-xs font-semibold rounded-full transition-all whitespace-nowrap cursor-pointer ${
                tab === 'auto'
                  ? 'ios-segmented-active text-slate-900'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tự động ({autoAlerts.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('manual')}
              className={`px-3.5 min-h-[38px] text-xs font-semibold rounded-full transition-all whitespace-nowrap cursor-pointer ${
                tab === 'manual'
                  ? 'ios-segmented-active text-slate-900'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sự cố ({manualAlerts.filter((m) => m.status !== 'resolved').length} mở)
            </button>
          </div>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            aria-label="Lọc theo mức độ"
            className="w-full sm:w-auto px-3.5 py-2 min-h-[42px] text-sm border border-slate-200/80 rounded-full bg-[#F2F2F7]/80 text-slate-800 font-medium focus:outline-none focus:bg-white"
          >
            <option value="all">Mọi mức độ</option>
            <option value="critical">Nghiêm trọng</option>
            <option value="warning">Cảnh báo</option>
            <option value="info">Thông tin</option>
          </select>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-600 bg-[#F2F2F7]/80 px-3 py-1.5 rounded-full">
            <span className="whitespace-nowrap font-medium">Nhắc trước hạn:</span>
            <input
              type="number"
              min={1}
              max={60}
              value={leadInput}
              onChange={(e) => setLeadInput(Math.max(1, Math.min(60, Number(e.target.value) || 7)))}
              className="w-14 px-2 py-1 min-h-[32px] text-xs font-mono font-semibold tabular-nums border border-slate-200 rounded-full bg-white text-center"
            />
            <span>ngày</span>
            <button
              type="button"
              onClick={() => onSaveLeadDays(leadInput)}
              className="px-3 min-h-[32px] text-xs font-semibold text-[#007AFF] bg-white hover:bg-[#007AFF]/10 rounded-full shadow-xs whitespace-nowrap cursor-pointer"
            >
              Áp dụng
            </button>
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] w-full sm:w-auto text-sm font-semibold text-white bg-gradient-to-b from-[#FF453A] to-[#FF3B30] hover:from-[#FF3B30] hover:to-[#E02D22] rounded-full shadow-[0_6px_16px_-6px_rgba(255,59,48,0.5)] active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Báo sự cố mới
          </button>
        </div>
      </div>

      {/* Auto Alerts List */}
      {tab === 'auto' ? (
        <div className="ios-card p-4 sm:p-5 space-y-3">
          <p className="px-1 text-xs text-slate-500">
            Hệ thống tự động quét hạn bảo dưỡng, trạng thái hỏng/bất thường và sai lệch dự toán trên dữ liệu Firestore hiện tại.
          </p>
          {filteredAuto.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-400">
              Không có cảnh báo tự động nào trong mục này.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredAuto.map((item) => {
                const tint =
                  item.severity === 'critical'
                    ? 'bg-[#FF3B30]/[0.07] border-[#FF3B30]/20'
                    : item.severity === 'warning'
                      ? 'bg-[#FF9500]/[0.08] border-[#FF9500]/22'
                      : 'bg-[#007AFF]/[0.06] border-[#007AFF]/18';
                return (
                  <div
                    key={item.id}
                    className={`rounded-[18px] border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 transition-all ${tint}`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <SeverityText severity={item.severity} />
                        <span className="font-mono font-semibold text-slate-700">
                          {item.equipmentCode || '—'}
                        </span>
                        <span>·</span>
                        <span>{CATEGORY_LABELS[item.category]}</span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">{formatDateVN(item.dateRef)}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                      <p className="text-xs text-slate-600">{item.detail}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onConvertAutoAlertToTask(item)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[40px] w-full sm:w-auto text-xs font-semibold text-white bg-[#007AFF] hover:bg-[#0066D6] rounded-full shadow-[0_4px_12px_-4px_rgba(0,122,255,0.45)] whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] transition-all"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      Tạo lịch xử lý
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Manual Incident Alerts */
        <div className="ios-card p-4 sm:p-5">
          {filteredManual.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-400">
              Chưa có sự cố nào được ghi nhận thủ công.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredManual.map((a) => {
                const tint =
                  a.status === 'resolved'
                    ? 'bg-[#22C55E]/[0.06] border-[#22C55E]/20'
                    : a.severity === 'critical'
                      ? 'bg-[#FF3B30]/[0.07] border-[#FF3B30]/20'
                      : a.severity === 'warning'
                        ? 'bg-[#FF9500]/[0.08] border-[#FF9500]/22'
                        : 'bg-[#007AFF]/[0.06] border-[#007AFF]/18';
                return (
                  <div
                    key={a.id}
                    className={`rounded-[18px] border p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 transition-all ${tint}`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <SeverityText severity={a.severity} />
                        <AlertStatusText status={a.status} />
                        <span className="font-mono font-semibold text-slate-700">
                          {a.equipmentCode || '—'}
                        </span>
                        <span>·</span>
                        <span>{a.location || CATEGORY_LABELS[a.category]}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900">{a.title}</h3>
                      {a.description && <p className="text-xs text-slate-600">{a.description}</p>}
                      {a.reportedBy && (
                        <p className="text-xs text-slate-500">Người báo: {a.reportedBy}</p>
                      )}
                      {a.resolutionNote && (
                        <p className="text-xs text-emerald-900 bg-white/80 border border-emerald-200/80 rounded-xl px-3 py-2 mt-2">
                          Hướng xử lý: {a.resolutionNote}
                          {a.resolvedAt ? ` (${formatDateVN(a.resolvedAt)})` : ''}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                      {a.status === 'open' && (
                        <button
                          type="button"
                          onClick={() => onAcknowledgeAlert(a)}
                          className="flex-1 sm:flex-none px-3.5 min-h-[40px] text-xs font-semibold text-amber-800 bg-white border border-amber-200 hover:bg-amber-50 rounded-full whitespace-nowrap cursor-pointer"
                        >
                          Tiếp nhận
                        </button>
                      )}
                      {a.status !== 'resolved' && (
                        <button
                          type="button"
                          onClick={() => {
                            setResolving(a);
                            setResolutionNote(a.resolutionNote || '');
                          }}
                          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-4 min-h-[40px] text-xs font-semibold text-white bg-gradient-to-b from-[#34D399] to-[#16A34A] hover:from-[#22C55E] hover:to-[#15803D] rounded-full shadow-[0_4px_12px_-4px_rgba(22,163,74,0.45)] whitespace-nowrap cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Đã khắc phục
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteAlert(a)}
                        title="Xóa cảnh báo"
                        aria-label="Xóa cảnh báo"
                        className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-slate-400 hover:text-red-700 bg-white/80 hover:bg-red-50 rounded-full cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Create Fault Alert Modal */}
      <Modal
        open={modalOpen}
        title="Ghi nhận sự cố / cảnh báo thiết bị"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {equipment.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Chọn thiết bị liên quan
              </label>
              <select
                value={form.equipmentId}
                onChange={(e) => handleSelectEquipment(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">-- Nhập thủ công hoặc chọn thiết bị --</option>
                {equipment.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.code} — {eq.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mã TB</label>
              <input
                type="text"
                value={form.equipmentCode}
                onChange={(e) => setForm({ ...form, equipmentCode: e.target.value })}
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
              Tiêu đề sự cố <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="VD: Rò rỉ nước tại van khóa tầng 3"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mức độ</label>
              <select
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value as AlertSeverity })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {(Object.keys(ALERT_SEVERITY_LABELS) as AlertSeverity[]).map((s) => (
                  <option key={s} value={s}>
                    {ALERT_SEVERITY_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Khu vực</label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Người báo cáo</label>
            <input
              type="text"
              value={form.reportedBy}
              onChange={(e) => setForm({ ...form, reportedBy: e.target.value })}
              placeholder="Họ tên & ca trực"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Mô tả chi tiết</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {saving ? 'Đang gửi...' : 'Ghi nhận sự cố'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Resolve Alert Modal */}
      <Modal
        open={Boolean(resolving)}
        title="Đánh dấu đã khắc phục sự cố"
        subtitle={resolving?.title}
        onClose={() => setResolving(null)}
        size="md"
      >
        <form onSubmit={handleResolveSubmit} className="space-y-4">
          <p className="text-xs text-slate-500">
            Ngày xác nhận: <span className="font-mono">{formatDateVN(todayISO())}</span>. Sau khi đánh dấu đã khắc phục, sự cố sẽ chuyển sang trạng thái hoàn tất.
          </p>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Biện pháp xử lý / nguyên nhân gốc
            </label>
            <textarea
              rows={3}
              required
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              placeholder="Mô tả vật tư đã thay thế và tình trạng vận hành sau kiểm tra..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setResolving(null)}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
            >
              Xác nhận hoàn tất
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
