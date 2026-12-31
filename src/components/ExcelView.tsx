import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import { CATEGORY_LABELS, STATUS_LABELS } from '../types';
import {
  downloadExcelTemplate,
  parseExcelFile,
  type ExcelParseResult,
} from '../utils/excel';
import { formatDateVN, formatVND } from '../utils/format';

interface ExcelViewProps {
  onImportParsed: (result: ExcelParseResult) => Promise<{
    equipmentCount: number;
    taskCount: number;
    costCount: number;
  }>;
  onExportFullReport: () => void;
  totalEquipment: number;
  totalTasks: number;
  totalCosts: number;
}

export function ExcelView({
  onImportParsed,
  onExportFullReport,
  totalEquipment,
  totalTasks,
  totalCosts,
}: ExcelViewProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [parsed, setParsed] = useState<ExcelParseResult | null>(null);
  const [parseError, setParseError] = useState('');
  const [importing, setImporting] = useState(false);
  const [importDone, setImportDone] = useState<{
    equipmentCount: number;
    taskCount: number;
    costCount: number;
  } | null>(null);
  const [previewTab, setPreviewTab] = useState<'equipment' | 'tasks' | 'costs'>('equipment');

  const handleFile = async (file: File) => {
    setParseError('');
    setImportDone(null);
    try {
      const result = await parseExcelFile(file);
      if (
        result.equipment.length === 0 &&
        result.tasks.length === 0 &&
        result.costs.length === 0
      ) {
        setParseError(
          'Không tìm thấy dòng dữ liệu hợp lệ. Vui lòng sử dụng file mẫu với tên sheet ThietBi, LichBaoTri hoặc ChiPhi.'
        );
        setParsed(null);
        return;
      }
      setParsed(result);
      if (result.equipment.length > 0) setPreviewTab('equipment');
      else if (result.tasks.length > 0) setPreviewTab('tasks');
      else setPreviewTab('costs');
    } catch {
      setParseError('Không thể đọc file. Vui lòng kiểm tra định dạng .xlsx, .xls hoặc .csv.');
      setParsed(null);
    }
  };

  const validEquipmentCount = parsed?.equipment.filter((r) => r.valid).length || 0;
  const validTaskCount = parsed?.tasks.filter((r) => r.valid).length || 0;
  const validCostCount = parsed?.costs.filter((r) => r.valid).length || 0;
  const totalValid = validEquipmentCount + validTaskCount + validCostCount;

  const handleConfirmImport = async () => {
    if (!parsed || totalValid === 0) return;
    setImporting(true);
    setParseError('');
    try {
      const res = await onImportParsed(parsed);
      setImportDone(res);
      setParsed(null);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Đồng bộ Firestore thất bại.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top 2 Action Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 items-stretch">
        <section className="rounded-[24px] p-5 sm:p-6 flex flex-col justify-between bg-gradient-to-br from-[#FF9500]/[0.12] via-white to-white shadow-[0_10px_28px_-12px_rgba(255,149,0,0.22),0_2px_6px_rgba(15,23,42,0.03)] border border-[#FF9500]/20">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-[13px] bg-gradient-to-br from-[#FF9500] to-[#FBBF24] shadow-[0_6px_16px_-6px_rgba(255,149,0,0.55)] flex items-center justify-center shrink-0">
                <Download className="w-5 h-5 text-white" />
              </div>
              <h2 className="text-base font-bold font-display text-slate-900">
                1. Tải file mẫu Excel chuẩn
              </h2>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              File mẫu gồm 3 sheet: <strong className="font-mono text-xs text-slate-900">ThietBi</strong>,{' '}
              <strong className="font-mono text-xs text-slate-900">LichBaoTri</strong> và{' '}
              <strong className="font-mono text-xs text-slate-900">ChiPhi</strong> kèm sẵn dòng ví dụ đúng định dạng.
            </p>
          </div>
          <div className="mt-5">
            <button
              type="button"
              onClick={downloadExcelTemplate}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[44px] text-sm font-semibold text-white bg-gradient-to-b from-[#FF9F0A] to-[#FF9500] hover:from-[#FF9500] hover:to-[#E08600] rounded-full shadow-[0_6px_16px_-6px_rgba(255,149,0,0.5)] active:scale-[0.98] transition-all cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Tải file mẫu Excel (.xlsx)
            </button>
          </div>
        </section>

        <section className="rounded-[24px] p-5 sm:p-6 flex flex-col justify-between bg-gradient-to-br from-[#22C55E]/[0.12] via-white to-white shadow-[0_10px_28px_-12px_rgba(34,197,94,0.22),0_2px_6px_rgba(15,23,42,0.03)] border border-[#22C55E]/20">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-[13px] bg-gradient-to-br from-[#22C55E] to-[#34D399] shadow-[0_6px_16px_-6px_rgba(34,197,94,0.55)] flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5 text-white" />
              </div>
              <h2 className="text-base font-bold font-display text-slate-900">
                Xuất báo cáo tổng hợp ra Excel
              </h2>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed tabular-nums">
              Sao lưu toàn bộ dữ liệu Firestore hiện có: <strong>{totalEquipment}</strong> thiết bị · <strong>{totalTasks}</strong>{' '}
              lịch bảo dưỡng · <strong>{totalCosts}</strong> chứng từ chi phí.
            </p>
          </div>
          <div className="mt-5">
            <button
              type="button"
              onClick={onExportFullReport}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[44px] text-sm font-semibold text-white bg-gradient-to-b from-[#34D399] to-[#16A34A] hover:from-[#22C55E] hover:to-[#15803D] rounded-full shadow-[0_6px_16px_-6px_rgba(22,163,74,0.5)] active:scale-[0.98] transition-all cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Xuất toàn bộ báo cáo (.xlsx)
            </button>
          </div>
        </section>
      </div>

      {/* Upload Dropzone */}
      <section className="ios-card p-5 sm:p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-[13px] bg-gradient-to-br from-[#007AFF] to-[#38BDF8] shadow-[0_6px_16px_-6px_rgba(0,122,255,0.5)] flex items-center justify-center shrink-0">
            <Upload className="w-5 h-5 text-white" />
          </div>
          <h2 className="text-base font-bold font-display text-slate-900">
            2. Nạp danh sách thiết bị & lịch bảo trì từ file Excel
          </h2>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) handleFile(file);
          }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
          }}
          className={`border-2 border-dashed rounded-[22px] p-7 sm:p-10 text-center cursor-pointer transition-all ${
            dragging
              ? 'border-[#007AFF] bg-[#007AFF]/[0.06]'
              : 'border-slate-300/90 bg-[#F2F2F7]/50 hover:border-[#007AFF]/60 hover:bg-[#007AFF]/[0.03]'
          }`}
        >
          <div className="w-12 h-12 rounded-[16px] bg-white shadow-sm flex items-center justify-center mx-auto mb-3">
            <Upload className="w-6 h-6 text-[#007AFF]" />
          </div>
          <p className="text-sm font-semibold text-slate-900">
            Kéo thả file Excel vào đây hoặc nhấn để chọn file
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Hỗ trợ định dạng .xlsx, .xls, .csv (tự động nhận diện tiêu đề tiếng Việt)
          </p>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
              e.target.value = '';
            }}
          />
        </div>

        {parseError && (
          <div className="mt-4 flex items-center gap-2 text-xs text-red-800 bg-[#FF3B30]/[0.08] border border-[#FF3B30]/20 rounded-[16px] px-4 py-3">
            <AlertCircle className="w-4 h-4 shrink-0 text-[#FF3B30]" />
            <span>{parseError}</span>
          </div>
        )}

        {importDone && (
          <div className="mt-4 flex items-center gap-2 text-xs text-emerald-900 bg-[#22C55E]/[0.1] border border-[#22C55E]/25 rounded-[16px] px-4 py-3 tabular-nums">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#16A34A]" />
            <span>
              Đã đồng bộ thành công lên Firestore: <strong>{importDone.equipmentCount}</strong> thiết
              bị, <strong>{importDone.taskCount}</strong> lịch bảo dưỡng và{' '}
              <strong>{importDone.costCount}</strong> khoản chi phí.
            </span>
          </div>
        )}
      </section>

      {/* Preview Table */}
      {parsed && (
        <section className="ios-card overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold font-display text-slate-900">
                Xem trước dữ liệu: {parsed.fileName}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                Sẵn sàng đồng bộ {totalValid} dòng hợp lệ lên Firestore
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setParsed(null)}
                className="px-4 min-h-[40px] text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-full cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={importing || totalValid === 0}
                className="inline-flex items-center gap-2 px-5 min-h-[40px] text-xs font-semibold text-white bg-gradient-to-b from-[#0A84FF] to-[#007AFF] hover:from-[#007AFF] hover:to-[#0066D6] disabled:opacity-60 rounded-full shadow-[0_6px_16px_-6px_rgba(0,122,255,0.5)] whitespace-nowrap cursor-pointer"
              >
                {importing
                  ? 'Đang đồng bộ Firestore...'
                  : `Đồng bộ ${totalValid} dòng vào Firestore`}
              </button>
            </div>
          </div>

          <div className="px-4 sm:px-6 py-3 border-b border-slate-100 flex items-center gap-2 overflow-x-auto">
            <div className="ios-segmented shrink-0">
              <button
                type="button"
                onClick={() => setPreviewTab('equipment')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                  previewTab === 'equipment' ? 'ios-segmented-active text-slate-900' : 'text-slate-600'
                }`}
              >
                Thiết bị ({parsed.equipment.length})
              </button>
              <button
                type="button"
                onClick={() => setPreviewTab('tasks')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                  previewTab === 'tasks' ? 'ios-segmented-active text-slate-900' : 'text-slate-600'
                }`}
              >
                Lịch bảo trì ({parsed.tasks.length})
              </button>
              <button
                type="button"
                onClick={() => setPreviewTab('costs')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                  previewTab === 'costs' ? 'ios-segmented-active text-slate-900' : 'text-slate-600'
                }`}
              >
                Chi phí ({parsed.costs.length})
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-96">
            {previewTab === 'equipment' && (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 px-4">Dòng</th>
                    <th className="py-2 px-4">Mã TB</th>
                    <th className="py-2 px-4">Tên thiết bị</th>
                    <th className="py-2 px-4">Hạng mục</th>
                    <th className="py-2 px-4">Khu vực</th>
                    <th className="py-2 px-4">BT tiếp theo</th>
                    <th className="py-2 px-4">Trạng thái</th>
                    <th className="py-2 px-4">Kiểm tra</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsed.equipment.map((r) => (
                    <tr key={r.rowNum} className={r.valid ? '' : 'bg-red-50/50'}>
                      <td className="py-2 px-4 font-mono tabular-nums">{r.rowNum}</td>
                      <td className="py-2 px-4 font-mono font-semibold">{r.data.code || '—'}</td>
                      <td className="py-2 px-4">{r.data.name || '—'}</td>
                      <td className="py-2 px-4">{CATEGORY_LABELS[r.data.category]}</td>
                      <td className="py-2 px-4">{r.data.location}</td>
                      <td className="py-2 px-4 font-mono tabular-nums">
                        {formatDateVN(r.data.nextMaintenanceDate)}
                      </td>
                      <td className="py-2 px-4">{STATUS_LABELS[r.data.status]}</td>
                      <td className="py-2 px-4">
                        {r.valid ? (
                          <span className="text-emerald-700 font-medium">Hợp lệ</span>
                        ) : (
                          <span className="text-red-700 font-medium">{r.error}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {previewTab === 'tasks' && (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 px-4">Dòng</th>
                    <th className="py-2 px-4">Mã TB</th>
                    <th className="py-2 px-4">Tên thiết bị</th>
                    <th className="py-2 px-4">Nội dung bảo trì</th>
                    <th className="py-2 px-4">Ngày dự kiến</th>
                    <th className="py-2 px-4 text-right">Dự toán</th>
                    <th className="py-2 px-4">Kiểm tra</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsed.tasks.map((r) => (
                    <tr key={r.rowNum} className={r.valid ? '' : 'bg-red-50/50'}>
                      <td className="py-2 px-4 font-mono tabular-nums">{r.rowNum}</td>
                      <td className="py-2 px-4 font-mono">{r.data.equipmentCode || '—'}</td>
                      <td className="py-2 px-4">{r.data.equipmentName}</td>
                      <td className="py-2 px-4">{r.data.title}</td>
                      <td className="py-2 px-4 font-mono tabular-nums">
                        {formatDateVN(r.data.scheduledDate)}
                      </td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums">
                        {formatVND(r.data.estimatedCost)}
                      </td>
                      <td className="py-2 px-4">
                        {r.valid ? (
                          <span className="text-emerald-700 font-medium">Hợp lệ</span>
                        ) : (
                          <span className="text-red-700 font-medium">{r.error}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {previewTab === 'costs' && (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 px-4">Dòng</th>
                    <th className="py-2 px-4">Ngày chi</th>
                    <th className="py-2 px-4">Hạng mục</th>
                    <th className="py-2 px-4">Nội dung</th>
                    <th className="py-2 px-4 text-right">Số tiền</th>
                    <th className="py-2 px-4">Kiểm tra</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsed.costs.map((r) => (
                    <tr key={r.rowNum} className={r.valid ? '' : 'bg-red-50/50'}>
                      <td className="py-2 px-4 font-mono tabular-nums">{r.rowNum}</td>
                      <td className="py-2 px-4 font-mono tabular-nums">
                        {formatDateVN(r.data.date)}
                      </td>
                      <td className="py-2 px-4">{CATEGORY_LABELS[r.data.category]}</td>
                      <td className="py-2 px-4">{r.data.description}</td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums">
                        {formatVND(r.data.amount)}
                      </td>
                      <td className="py-2 px-4">
                        {r.valid ? (
                          <span className="text-emerald-700 font-medium">Hợp lệ</span>
                        ) : (
                          <span className="text-red-700 font-medium">{r.error}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
