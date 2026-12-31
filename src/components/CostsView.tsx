import { useMemo, useState } from 'react';
import { Download, Edit3, Plus, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  CostRecord,
  CostType,
  Equipment,
  EquipmentCategory,
} from '../types';
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
  COST_TYPE_LABELS,
} from '../types';
import {
  currentMonthISO,
  formatDateVN,
  formatMonthLabel,
  formatVND,
  formatVNDShort,
  todayISO,
} from '../utils/format';
import { Modal } from './Modal';

interface CostsViewProps {
  equipment: Equipment[];
  costs: CostRecord[];
  monthlyBudget: number;
  onSaveBudget: (amount: number) => Promise<void>;
  onSaveCost: (
    data: Omit<CostRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteCost: (record: CostRecord) => Promise<void>;
  onExportExcel: () => void;
}

const EMPTY_COST = {
  date: todayISO(),
  category: 'HVAC' as EquipmentCategory,
  costType: 'parts' as CostType,
  equipmentId: '',
  equipmentCode: '',
  taskId: '',
  description: '',
  vendor: '',
  invoiceRef: '',
  amount: 0,
  budgetAmount: 0,
};

const COST_TYPE_COLORS: Record<CostType, string> = {
  parts: '#0F766E',
  contractor: '#0284C7',
  consumables: '#D97706',
  labor: '#475569',
};

export function CostsView({
  equipment,
  costs,
  monthlyBudget,
  onSaveBudget,
  onSaveCost,
  onDeleteCost,
  onExportExcel,
}: CostsViewProps) {
  const [filterMonth, setFilterMonth] = useState<string>('all');
  const [filterCat, setFilterCat] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CostRecord | null>(null);
  const [form, setForm] = useState(EMPTY_COST);
  const [saving, setSaving] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState(monthlyBudget);
  const [editingBudget, setEditingBudget] = useState(false);

  const months = useMemo(() => {
    const set = new Set<string>([currentMonthISO()]);
    for (const c of costs) {
      if (c.date && c.date.length >= 7) set.add(c.date.slice(0, 7));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [costs]);

  const filtered = useMemo(() => {
    return costs
      .filter((c) => {
        if (filterMonth !== 'all' && !c.date.startsWith(filterMonth)) return false;
        if (filterCat !== 'all' && c.category !== filterCat) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [costs, filterMonth, filterCat]);

  const summary = useMemo(() => {
    const totalActual = filtered.reduce((s, c) => s + c.amount, 0);
    const totalBudget = filtered.reduce((s, c) => s + c.budgetAmount, 0);
    const variance = totalActual - totalBudget;

    const byCat = CATEGORY_OPTIONS.map((cat) => {
      const items = filtered.filter((c) => c.category === cat);
      return {
        category: cat,
        label: CATEGORY_LABELS[cat].split(' & ')[0].replace('Điều hòa / ', ''),
        fullLabel: CATEGORY_LABELS[cat],
        actual: items.reduce((s, c) => s + c.amount, 0),
        budget: items.reduce((s, c) => s + c.budgetAmount, 0),
        count: items.length,
        color: CATEGORY_COLORS[cat],
      };
    }).filter((x) => x.actual > 0 || x.budget > 0);

    const byType = (Object.keys(COST_TYPE_LABELS) as CostType[])
      .map((type) => ({
        type,
        name: COST_TYPE_LABELS[type],
        value: filtered.filter((c) => c.costType === type).reduce((s, c) => s + c.amount, 0),
        color: COST_TYPE_COLORS[type],
      }))
      .filter((x) => x.value > 0);

    return { totalActual, totalBudget, variance, byCat, byType };
  }, [filtered]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_COST });
    setModalOpen(true);
  };

  const openEdit = (c: CostRecord) => {
    setEditing(c);
    setForm({
      date: c.date,
      category: c.category,
      costType: c.costType,
      equipmentId: c.equipmentId,
      equipmentCode: c.equipmentCode,
      taskId: c.taskId,
      description: c.description,
      vendor: c.vendor,
      invoiceRef: c.invoiceRef,
      amount: c.amount,
      budgetAmount: c.budgetAmount,
    });
    setModalOpen(true);
  };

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
      category: eq.category,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.description.trim()) return;
    setSaving(true);
    try {
      await onSaveCost(
        {
          ...form,
          description: form.description.trim(),
          amount: Math.max(0, Number(form.amount) || 0),
          budgetAmount: Math.max(0, Number(form.budgetAmount) || 0),
        },
        editing?.id
      );
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBudget = async () => {
    await onSaveBudget(Math.max(0, Number(budgetDraft) || 0));
    setEditingBudget(false);
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="ios-card p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3">
          <select
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            aria-label="Lọc theo tháng"
            className="w-full sm:w-auto px-3.5 py-2 min-h-[42px] text-sm border border-slate-200/80 rounded-full bg-[#F2F2F7]/80 text-slate-800 font-medium focus:outline-none focus:bg-white"
          >
            <option value="all">Tất cả tháng</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>

          <select
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
            aria-label="Lọc theo hạng mục"
            className="w-full sm:w-auto px-3.5 py-2 min-h-[42px] text-sm border border-slate-200/80 rounded-full bg-[#F2F2F7]/80 text-slate-800 font-medium focus:outline-none focus:bg-white"
          >
            <option value="all">Tất cả hạng mục</option>
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-full whitespace-nowrap cursor-pointer transition-colors"
          >
            <Download className="w-4 h-4" />
            Xuất Excel
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] text-sm font-semibold text-white bg-gradient-to-b from-[#34D399] to-[#16A34A] hover:from-[#22C55E] hover:to-[#15803D] rounded-full shadow-[0_6px_16px_-6px_rgba(22,163,74,0.5)] active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Ghi nhận chi phí
          </button>
        </div>
      </div>

      {/* Summary Strip — 4 Color-Coded Floating Blocks */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-[22px] p-4 sm:p-5 bg-gradient-to-br from-[#22C55E]/[0.14] via-white to-white border border-[#22C55E]/22 shadow-[0_10px_26px_-12px_rgba(34,197,94,0.22),0_2px_6px_rgba(15,23,42,0.03)]">
          <p className="text-[11px] sm:text-xs font-semibold text-emerald-700">Tổng chi thực tế</p>
          <p className="text-base sm:text-xl font-bold font-mono text-slate-900 tabular-nums mt-1.5 sm:mt-2 truncate">
            <span className="sm:hidden">{formatVNDShort(summary.totalActual)}</span>
            <span className="hidden sm:inline">{formatVND(summary.totalActual)}</span>
          </p>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-1 tabular-nums">{filtered.length} chứng từ</p>
        </div>
        <div className="rounded-[22px] p-4 sm:p-5 bg-gradient-to-br from-[#007AFF]/[0.13] via-white to-white border border-[#007AFF]/20 shadow-[0_10px_26px_-12px_rgba(0,122,255,0.2),0_2px_6px_rgba(15,23,42,0.03)]">
          <p className="text-[11px] sm:text-xs font-semibold text-[#007AFF]">Tổng dự toán</p>
          <p className="text-base sm:text-xl font-bold font-mono text-slate-900 tabular-nums mt-1.5 sm:mt-2 truncate">
            <span className="sm:hidden">{formatVNDShort(summary.totalBudget)}</span>
            <span className="hidden sm:inline">{formatVND(summary.totalBudget)}</span>
          </p>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-1">Theo khoản mục</p>
        </div>
        <div
          className={`rounded-[22px] p-4 sm:p-5 border shadow-[0_10px_26px_-12px_rgba(15,23,42,0.12),0_2px_6px_rgba(15,23,42,0.03)] ${
            summary.variance > 0
              ? 'bg-gradient-to-br from-[#FF3B30]/[0.13] via-white to-white border-[#FF3B30]/25'
              : 'bg-gradient-to-br from-[#0D9488]/[0.13] via-white to-white border-[#0D9488]/22'
          }`}
        >
          <p
            className={`text-[11px] sm:text-xs font-semibold ${
              summary.variance > 0 ? 'text-[#FF3B30]' : 'text-[#0D9488]'
            }`}
          >
            Chênh lệch DT
          </p>
          <p
            className={`text-base sm:text-xl font-bold font-mono tabular-nums mt-1.5 sm:mt-2 truncate ${
              summary.variance > 0 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {summary.variance > 0 ? '+' : ''}
            <span className="sm:hidden">{formatVNDShort(summary.variance)}</span>
            <span className="hidden sm:inline">{formatVND(summary.variance)}</span>
          </p>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-1">
            {summary.variance > 0 ? 'Vượt dự toán' : 'Trong tầm KS'}
          </p>
        </div>
        <div className="rounded-[22px] p-4 sm:p-5 bg-gradient-to-br from-[#FF9500]/[0.14] via-white to-white border border-[#FF9500]/22 shadow-[0_10px_26px_-12px_rgba(255,149,0,0.22),0_2px_6px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] sm:text-xs font-semibold text-amber-700">Định mức tháng</p>
            <button
              type="button"
              onClick={() => {
                setBudgetDraft(monthlyBudget);
                setEditingBudget(!editingBudget);
              }}
              className="text-xs font-semibold text-[#007AFF] hover:underline cursor-pointer"
            >
              {editingBudget ? 'Đóng' : 'Sửa'}
            </button>
          </div>
          {editingBudget ? (
            <div className="mt-2 flex items-center gap-1.5">
              <input
                type="number"
                min={0}
                step={1000000}
                value={budgetDraft}
                onChange={(e) => setBudgetDraft(Number(e.target.value) || 0)}
                className="w-full min-w-0 px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-xl bg-white"
              />
              <button
                type="button"
                onClick={handleSaveBudget}
                className="px-3 py-1.5 min-h-[36px] text-xs font-semibold text-white bg-[#007AFF] rounded-full whitespace-nowrap cursor-pointer"
              >
                Lưu
              </button>
            </div>
          ) : (
            <>
              <p className="text-base sm:text-xl font-bold font-mono text-slate-900 tabular-nums mt-1.5 sm:mt-2 truncate">
                <span className="sm:hidden">{formatVNDShort(monthlyBudget)}</span>
                <span className="hidden sm:inline">{formatVND(monthlyBudget)}</span>
              </p>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-1">Ngân sách / tháng</p>
            </>
          )}
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5">
        <section className="xl:col-span-8 ios-card p-5 sm:p-6">
          <h2 className="text-base font-bold font-display text-slate-900 mb-1">
            Dự toán so với Thực tế theo hạng mục
          </h2>
          <p className="text-xs text-slate-500 mb-4">Đơn vị tính: VND</p>
          {summary.byCat.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
              Chưa có dữ liệu chi phí.
            </div>
          ) : (
            <div className="h-56 sm:h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.byCat} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} />
                  <YAxis
                    tickFormatter={(v) => formatVNDShort(Number(v))}
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                    width={54}
                  />
                  <Tooltip
                    formatter={(val) => formatVND(Number(val))}
                    contentStyle={{ borderRadius: '14px', border: '1px solid #E2E8F0', fontSize: '12px', boxShadow: '0 8px 24px -8px rgba(15,23,42,0.12)' }}
                  />
                  <Bar dataKey="budget" name="Dự toán" fill="#CBD5E1" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="actual" name="Thực tế" fill="#007AFF" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="xl:col-span-4 ios-card p-5 sm:p-6 flex flex-col">
          <h2 className="text-base font-bold font-display text-slate-900 mb-1">
            Cơ cấu theo loại chi phí
          </h2>
          <p className="text-xs text-slate-500 mb-4">Phân bổ vật tư, nhân công, nhà thầu</p>
          {summary.byType.length === 0 ? (
            <div className="flex-1 min-h-[200px] flex items-center justify-center text-sm text-slate-400">
              Chưa có dữ liệu.
            </div>
          ) : (
            <>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.byType}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={2}
                    >
                      {summary.byType.map((entry) => (
                        <Cell key={entry.type} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val) => formatVND(Number(val))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 mt-2">
                {summary.byType.map((item) => (
                  <div key={item.type} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-slate-700">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatVNDShort(item.value)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Category Breakdown Table */}
      {summary.byCat.length > 0 && (
        <section className="ios-card overflow-hidden">
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200">
            <h2 className="text-base font-bold font-display text-slate-900">
              Tổng hợp theo từng hạng mục bảo trì
            </h2>
          </div>

          {/* Mobile Category Summary Cards */}
          <div className="md:hidden divide-y divide-slate-100">
            {summary.byCat.map((row) => {
              const pct = row.budget > 0 ? Math.round((row.actual / row.budget) * 100) : 0;
              return (
                <div key={row.category} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{row.fullLabel}</p>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {row.count} khoản · Dự toán {formatVNDShort(row.budget)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                      {formatVNDShort(row.actual)}
                    </p>
                    <p
                      className={`text-xs font-mono font-medium tabular-nums ${
                        pct > 100 ? 'text-red-700' : 'text-emerald-700'
                      }`}
                    >
                      {row.budget > 0 ? `${pct}%` : '—'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-6">Hạng mục kỹ thuật</th>
                  <th className="py-2.5 px-4 text-right">Số khoản chi</th>
                  <th className="py-2.5 px-4 text-right">Dự toán</th>
                  <th className="py-2.5 px-4 text-right">Thực tế</th>
                  <th className="py-2.5 px-6 text-right">Tỷ lệ / Dự toán</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.byCat.map((row) => {
                  const pct = row.budget > 0 ? Math.round((row.actual / row.budget) * 100) : 0;
                  return (
                    <tr key={row.category} className="hover:bg-slate-50/60">
                      <td className="py-3 px-6 font-medium text-slate-900">{row.fullLabel}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-600">
                        {row.count}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-600">
                        {formatVND(row.budget)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums text-slate-900">
                        {formatVND(row.actual)}
                      </td>
                      <td
                        className={`py-3 px-6 text-right font-mono text-xs font-semibold tabular-nums ${
                          pct > 100 ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {row.budget > 0 ? `${pct}%` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Detailed Ledger */}
      <section className="ios-card overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200">
          <h2 className="text-base font-bold font-display text-slate-900">
            Sổ chi phí bảo trì chi tiết
          </h2>
        </div>
        {filtered.length === 0 ? (
          <div className="py-14 text-center text-sm text-slate-400">
            Chưa có khoản chi phí nào trong kỳ đã chọn.
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {filtered.map((c) => (
                <div key={c.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-slate-500 tabular-nums">
                        {formatDateVN(c.date)}
                        {c.equipmentCode ? ` · ${c.equipmentCode}` : ''}
                      </p>
                      <p className="text-sm font-semibold text-slate-900 mt-0.5 leading-snug">
                        {c.description}
                      </p>
                    </div>
                    <p className="text-sm font-mono font-bold text-slate-900 tabular-nums shrink-0">
                      {formatVNDShort(c.amount)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      {CATEGORY_LABELS[c.category]} · {COST_TYPE_LABELS[c.costType]}
                    </span>
                    <span className="truncate">{c.vendor || 'Nội bộ'}</span>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      className="inline-flex items-center justify-center gap-1 min-h-[38px] px-3 text-xs font-medium text-sky-700 border border-slate-200 hover:bg-sky-50 rounded-lg cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCost(c)}
                      className="inline-flex items-center justify-center gap-1 min-h-[38px] px-3 text-xs font-medium text-red-700 border border-slate-200 hover:bg-red-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Xóa
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-6 whitespace-nowrap">Ngày chi</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Hạng mục / Loại</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Nội dung & Thiết bị</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Nhà cung cấp / HĐ</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Dự toán</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Thực chi</th>
                  <th className="py-2.5 px-6 text-right whitespace-nowrap">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-6 font-mono text-xs tabular-nums whitespace-nowrap text-slate-700">
                      {formatDateVN(c.date)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-xs font-medium text-slate-900">
                        {CATEGORY_LABELS[c.category]}
                      </div>
                      <div className="text-xs text-slate-500">{COST_TYPE_LABELS[c.costType]}</div>
                    </td>
                    <td className="py-3 px-4 min-w-[220px]">
                      <div className="text-slate-900">{c.description}</div>
                      {c.equipmentCode && (
                        <div className="text-xs font-mono text-slate-500">{c.equipmentCode}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      <div>{c.vendor || 'Nội bộ'}</div>
                      {c.invoiceRef && (
                        <div className="font-mono text-slate-400">{c.invoiceRef}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                      {formatVND(c.budgetAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                      {formatVND(c.amount)}
                    </td>
                    <td className="py-3 px-6 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          title="Chỉnh sửa"
                          aria-label="Chỉnh sửa"
                          className="p-1.5 text-slate-500 hover:text-sky-700 hover:bg-sky-50 rounded-lg cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCost(c)}
                          title="Xóa khoản chi"
                          aria-label="Xóa khoản chi"
                          className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </section>

      {/* Add / Edit Cost Modal */}
      <Modal
        open={modalOpen}
        title={editing ? 'Cập nhật khoản chi phí' : 'Ghi nhận chi phí bảo trì mới'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Ngày chi</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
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
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Loại chi phí</label>
              <select
                value={form.costType}
                onChange={(e) => setForm({ ...form, costType: e.target.value as CostType })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {(Object.keys(COST_TYPE_LABELS) as CostType[]).map((t) => (
                  <option key={t} value={t}>
                    {COST_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {equipment.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Gắn với thiết bị (tùy chọn)
              </label>
              <select
                value={form.equipmentId}
                onChange={(e) => handleSelectEquipment(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">-- Chi phí chung theo hạng mục --</option>
                {equipment.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.code} — {eq.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nội dung chi phí <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="VD: Mua vật tư lọc dầu máy phát điện Cummins"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nhà cung cấp / Đơn vị
              </label>
              <input
                type="text"
                value={form.vendor}
                onChange={(e) => setForm({ ...form, vendor: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Số hóa đơn / Chứng từ
              </label>
              <input
                type="text"
                value={form.invoiceRef}
                onChange={(e) => setForm({ ...form, invoiceRef: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Dự toán (VND)</label>
              <input
                type="number"
                min={0}
                value={form.budgetAmount}
                onChange={(e) => setForm({ ...form, budgetAmount: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Thực chi (VND) <span className="text-red-600">*</span>
              </label>
              <input
                type="number"
                min={0}
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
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
              {saving ? 'Đang lưu...' : 'Lưu khoản chi'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
