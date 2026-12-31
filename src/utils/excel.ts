import * as XLSX from 'xlsx';
import type {
  AlertRecord,
  CostRecord,
  CostType,
  Equipment,
  EquipmentCategory,
  EquipmentPriority,
  EquipmentStatus,
  ExternalRepairRecord,
  MaintenanceTask,
  TaskStatus,
  TaskType,
} from '../types';
import {
  ALERT_SEVERITY_LABELS,
  ALERT_STATUS_LABELS,
  CATEGORY_LABELS,
  COST_TYPE_LABELS,
  EXTERNAL_REPAIR_STATUS_LABELS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  TASK_STATUS_LABELS,
  TASK_TYPE_LABELS,
} from '../types';
import {
  addDaysISO,
  daysUntil,
  formatDateVN,
  formatIntervalVN,
  intervalToDays,
  normalizeDateInput,
  todayISO,
} from './format';

function stripAccents(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

function getCell(row: Record<string, unknown>, aliases: string[]): unknown {
  const normalizedAliases = aliases.map(stripAccents);
  for (const key of Object.keys(row)) {
    const normKey = stripAccents(key);
    if (normalizedAliases.some((a) => normKey === a || normKey.includes(a))) {
      return row[key];
    }
  }
  return '';
}

function parseCategory(raw: unknown): EquipmentCategory {
  const s = stripAccents(String(raw || ''));
  if (!s) return 'Other';
  if (s.includes('hvac') || s.includes('dieu hoa') || s.includes('chiller') || s.includes('may lanh'))
    return 'HVAC';
  if (s.includes('electrical') || s.includes('dien') || s.includes('chieu sang') || s.includes('ups'))
    return 'Electrical';
  if (s.includes('plumbing') || s.includes('nuoc') || s.includes('ong') || s.includes('bom tang ap'))
    return 'Plumbing';
  if (s.includes('pool') || s.includes('ho boi') || s.includes('be boi') || s.includes('spa'))
    return 'Pool';
  if (s.includes('power') || s.includes('fire') || s.includes('may phat') || s.includes('pccc'))
    return 'PowerFire';
  if (s.includes('kitchen') || s.includes('laundry') || s.includes('bep') || s.includes('giat'))
    return 'KitchenLaundry';
  if (s.includes('struct') || s.includes('xay dung') || s.includes('noi that') || s.includes('mai'))
    return 'Structural';
  return 'Other';
}

function parseStatus(raw: unknown): EquipmentStatus {
  const s = stripAccents(String(raw || ''));
  if (s.includes('broken') || s.includes('hong') || s.includes('su co')) return 'broken';
  if (s.includes('warning') || s.includes('canh bao')) return 'warning';
  if (s.includes('maint') || s.includes('bao tri') || s.includes('sua')) return 'maintenance';
  return 'operational';
}

function parsePriority(raw: unknown): EquipmentPriority {
  const s = stripAccents(String(raw || ''));
  if (s.includes('critical') || s.includes('khan')) return 'critical';
  if (s.includes('high') || s.includes('cao')) return 'high';
  if (s.includes('low') || s.includes('thap')) return 'low';
  return 'medium';
}

function parseTaskType(raw: unknown): TaskType {
  const s = stripAccents(String(raw || ''));
  if (s.includes('correct') || s.includes('sua')) return 'corrective';
  if (s.includes('inspect') || s.includes('kiem tra')) return 'inspection';
  return 'preventive';
}

function parseTaskStatus(raw: unknown): TaskStatus {
  const s = stripAccents(String(raw || ''));
  if (s.includes('comp') || s.includes('hoan thanh') || s.includes('xong')) return 'completed';
  if (s.includes('prog') || s.includes('dang')) return 'in_progress';
  return 'pending';
}

function parseCostType(raw: unknown): CostType {
  const s = stripAccents(String(raw || ''));
  if (s.includes('labor') || s.includes('nhan cong')) return 'labor';
  if (s.includes('contract') || s.includes('nha thau') || s.includes('thue')) return 'contractor';
  if (s.includes('consum') || s.includes('tieu hao')) return 'consumables';
  return 'parts';
}

function parseMoney(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.max(0, Math.round(raw));
  const cleaned = String(raw || '').replace(/[^\d.-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
}

function parseIntervalDays(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.min(3650, Math.max(1, Math.round(raw)));
  }
  const str = stripAccents(String(raw || ''));
  const numMatch = str.match(/(\d+)/);
  const num = numMatch ? Math.max(1, Number(numMatch[1])) : 30;
  if (str.includes('nam') || str.includes('year') || str.includes('yr')) {
    return intervalToDays(num, 'year');
  }
  if (str.includes('thang') || str.includes('month') || str.includes('mo')) {
    return intervalToDays(num, 'month');
  }
  return Math.min(3650, num);
}

export interface ParsedEquipmentRow {
  rowNum: number;
  valid: boolean;
  error?: string;
  data: Omit<Equipment, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;
}

export interface ParsedTaskRow {
  rowNum: number;
  valid: boolean;
  error?: string;
  data: Omit<MaintenanceTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;
}

export interface ParsedCostRow {
  rowNum: number;
  valid: boolean;
  error?: string;
  data: Omit<CostRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;
}

export interface ExcelParseResult {
  fileName: string;
  equipment: ParsedEquipmentRow[];
  tasks: ParsedTaskRow[];
  costs: ParsedCostRow[];
}

export async function parseExcelFile(file: File): Promise<ExcelParseResult> {
  const buf = await file.arrayBuffer();
  const workbook = XLSX.read(buf, { type: 'array', cellDates: true });

  const equipment: ParsedEquipmentRow[] = [];
  const tasks: ParsedTaskRow[] = [];
  const costs: ParsedCostRow[] = [];

  for (const sheetName of workbook.SheetNames) {
    const norm = stripAccents(sheetName);
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    if (rows.length === 0) continue;

    const firstKeys = Object.keys(rows[0]).map(stripAccents).join(' ');

    const isEquipmentSheet =
      norm.includes('thiet bi') ||
      norm.includes('thietbi') ||
      norm.includes('equipment') ||
      (workbook.SheetNames.length === 1 && firstKeys.includes('ma thiet bi') && !firstKeys.includes('cong viec'));

    const isTaskSheet =
      norm.includes('lich') ||
      norm.includes('bao tri') ||
      norm.includes('schedule') ||
      norm.includes('task') ||
      firstKeys.includes('cong viec') ||
      firstKeys.includes('ngay bat dau') ||
      firstKeys.includes('ngay du kien');

    const isCostSheet =
      norm.includes('chi phi') ||
      norm.includes('chiphi') ||
      norm.includes('cost') ||
      firstKeys.includes('so tien');

    if (isEquipmentSheet) {
      rows.forEach((r, idx) => {
        const code = String(getCell(r, ['Ma thiet bi', 'Ma TB', 'Code', 'Asset Code']) || '').trim();
        const name = String(getCell(r, ['Ten thiet bi', 'Ten TB', 'Name']) || '').trim();
        if (!code && !name) return;
        const location = String(getCell(r, ['Khu vuc', 'Vi tri', 'Location', 'Zone']) || 'Khối Khách Sạn Chính').trim();
        const intervalRaw = parseIntervalDays(getCell(r, ['Chu ky bao duong', 'Chu ky', 'Interval']));
        const lastMaint = normalizeDateInput(getCell(r, ['Bao duong gan nhat', 'Ngay BT gan nhat', 'Last Maintenance']));
        const explicitNext = normalizeDateInput(getCell(r, ['Bao duong tiep theo', 'Ngay BT tiep theo', 'Next Maintenance']));
        const nextMaint = explicitNext || (lastMaint ? addDaysISO(lastMaint, intervalRaw) : addDaysISO(todayISO(), intervalRaw));
        const valid = Boolean(code && name);
        equipment.push({
          rowNum: idx + 2,
          valid,
          error: valid ? undefined : 'Thiếu mã hoặc tên thiết bị',
          data: {
            code: code.slice(0, 64),
            name: name.slice(0, 160),
            category: parseCategory(getCell(r, ['Hang muc', 'Loai', 'Category'])),
            location: location.slice(0, 120),
            manufacturerModel: String(getCell(r, ['Hang / Model', 'Hang', 'Model', 'Manufacturer']) || '').trim().slice(0, 120),
            serialNumber: String(getCell(r, ['Serial', 'So se-ri', 'SN']) || '').trim().slice(0, 80),
            installDate: normalizeDateInput(getCell(r, ['Ngay lap dat', 'Install Date'])),
            maintenanceIntervalDays: Math.min(3650, Math.max(1, intervalRaw)),
            lastMaintenanceDate: lastMaint,
            nextMaintenanceDate: nextMaint,
            status: parseStatus(getCell(r, ['Trang thai', 'Status'])),
            priority: parsePriority(getCell(r, ['Uu tien', 'Muc uu tien', 'Priority'])),
            notes: String(getCell(r, ['Ghi chu', 'Notes']) || '').trim().slice(0, 1000),
          },
        });
      });
    } else if (isTaskSheet) {
      rows.forEach((r, idx) => {
        const title = String(getCell(r, ['Noi dung bao tri', 'Tieu de', 'Cong viec', 'Title']) || '').trim();
        const equipmentName = String(getCell(r, ['Ten thiet bi', 'Thiet bi', 'Equipment Name']) || '').trim();
        const equipmentCode = String(getCell(r, ['Ma thiet bi', 'Ma TB', 'Code']) || '').trim();
        if (!title && !equipmentName && !equipmentCode) return;
        const scheduledDate =
          normalizeDateInput(
            getCell(r, ['Ngay bat dau', 'Ngay du kien', 'Ngay thuc hien', 'Start Date', 'Scheduled Date', 'Date'])
          ) || todayISO();
        const rawEndDate = normalizeDateInput(
          getCell(r, ['Ngay ket thuc', 'End Date'])
        );
        const endDate = rawEndDate && rawEndDate >= scheduledDate ? rawEndDate : scheduledDate;
        const valid = Boolean(title && (equipmentName || equipmentCode));
        tasks.push({
          rowNum: idx + 2,
          valid,
          error: valid ? undefined : 'Thiếu tiêu đề công việc hoặc thiết bị',
          data: {
            equipmentId: '',
            equipmentCode: equipmentCode.slice(0, 64),
            equipmentName: (equipmentName || equipmentCode).slice(0, 160),
            title: title.slice(0, 200),
            type: parseTaskType(getCell(r, ['Loai cong viec', 'Loai BT', 'Type'])),
            category: parseCategory(getCell(r, ['Hang muc', 'Category'])),
            location: String(getCell(r, ['Khu vuc', 'Location']) || '').trim().slice(0, 120),
            scheduledDate,
            endDate,
            completedDate: normalizeDateInput(getCell(r, ['Ngay hoan thanh', 'Completed Date'])),
            assignee: String(getCell(r, ['Phu trach', 'Ky thuat vien', 'Assignee']) || '').trim().slice(0, 100),
            status: parseTaskStatus(getCell(r, ['Trang thai', 'Status'])),
            estimatedCost: parseMoney(getCell(r, ['Du toan', 'Chi phi du kien', 'Estimated Cost'])),
            actualCost: parseMoney(getCell(r, ['Chi phi thuc te', 'Thuc te', 'Actual Cost'])),
            notes: String(getCell(r, ['Ghi chu', 'Notes']) || '').trim().slice(0, 1000),
          },
        });
      });
    } else if (isCostSheet) {
      rows.forEach((r, idx) => {
        const description = String(getCell(r, ['Noi dung', 'Mo ta', 'Description']) || '').trim();
        const amount = parseMoney(getCell(r, ['So tien', 'Chi phi thuc te', 'Amount']));
        if (!description && !amount) return;
        const date = normalizeDateInput(getCell(r, ['Ngay chi', 'Ngay', 'Date'])) || todayISO();
        const valid = Boolean(description && amount >= 0);
        costs.push({
          rowNum: idx + 2,
          valid,
          error: valid ? undefined : 'Thiếu nội dung chi phí',
          data: {
            date,
            category: parseCategory(getCell(r, ['Hang muc', 'Category'])),
            costType: parseCostType(getCell(r, ['Loai chi phi', 'Cost Type'])),
            equipmentId: '',
            equipmentCode: String(getCell(r, ['Ma thiet bi', 'Code']) || '').trim().slice(0, 64),
            taskId: '',
            description: description.slice(0, 240),
            vendor: String(getCell(r, ['Nha cung cap', 'Don vi', 'Vendor']) || '').trim().slice(0, 120),
            invoiceRef: String(getCell(r, ['So hoa don', 'Ma chung tu', 'Invoice']) || '').trim().slice(0, 80),
            amount,
            budgetAmount: parseMoney(getCell(r, ['Du toan', 'Ngan sach', 'Budget'])),
          },
        });
      });
    }
  }

  return { fileName: file.name, equipment, tasks, costs };
}

export function downloadExcelTemplate(): void {
  const wb = XLSX.utils.book_new();

  const eqData = [
    {
      'Mã thiết bị': 'HVAC-010',
      'Tên thiết bị': 'Máy lạnh VRV Tòa B - Tổ 2',
      'Hạng mục': 'Điều hòa / HVAC',
      'Khu vực': 'Khối Khách Sạn Chính',
      'Hãng / Model': 'Daikin RXQ16AYM',
      'Số sê-ri': 'DK-2024-8891',
      'Ngày lắp đặt': '2024-03-15',
      'Chu kỳ bảo dưỡng (ngày)': 60,
      'Bảo dưỡng gần nhất': '2026-11-15',
      'Bảo dưỡng tiếp theo': '2027-01-14',
      'Trạng thái': 'Hoạt động tốt',
      'Mức ưu tiên': 'Cao',
      'Ghi chú': 'Vệ sinh dàn nóng định kỳ do hơi muối biển',
    },
    {
      'Mã thiết bị': 'POOL-005',
      'Tên thiết bị': 'Hệ thống châm hóa chất tự động',
      'Hạng mục': 'Hồ bơi & Xử lý nước',
      'Khu vực': 'Hồ Bơi Vô Cực',
      'Hãng / Model': 'AstralPool Control Basic',
      'Số sê-ri': 'AP-2025-1102',
      'Ngày lắp đặt': '2025-01-10',
      'Chu kỳ bảo dưỡng (ngày)': 30,
      'Bảo dưỡng gần nhất': '2026-12-01',
      'Bảo dưỡng tiếp theo': '2026-12-31',
      'Trạng thái': 'Hoạt động tốt',
      'Mức ưu tiên': 'Trung bình',
      'Ghi chú': 'Hiệu chuẩn đầu dò pH và ORP hàng tháng',
    },
  ];
  const wsEq = XLSX.utils.json_to_sheet(eqData);
  wsEq['!cols'] = [
    { wch: 14 }, { wch: 30 }, { wch: 22 }, { wch: 22 }, { wch: 22 },
    { wch: 16 }, { wch: 14 }, { wch: 20 }, { wch: 18 }, { wch: 18 },
    { wch: 16 }, { wch: 14 }, { wch: 34 },
  ];
  XLSX.utils.book_append_sheet(wb, wsEq, 'ThietBi');

  const taskData = [
    {
      'Mã thiết bị': 'HVAC-010',
      'Tên thiết bị': 'Máy lạnh VRV Tòa B - Tổ 2',
      'Nội dung bảo trì': 'Rửa dàn nóng, kiểm tra áp suất gas R410A',
      'Loại công việc': 'Bảo dưỡng định kỳ',
      'Hạng mục': 'Điều hòa / HVAC',
      'Khu vực': 'Khối Khách Sạn Chính',
      'Ngày bắt đầu': '2027-01-14',
      'Ngày kết thúc': '2027-01-15',
      'Phụ trách': 'Nguyễn Minh Tuấn',
      'Trạng thái': 'Chờ thực hiện',
      'Dự toán (VND)': 3500000,
      'Chi phí thực tế (VND)': 0,
      'Ghi chú': 'Chuẩn bị máy xịt áp lực thấp',
    },
    {
      'Mã thiết bị': 'POOL-005',
      'Tên thiết bị': 'Hệ thống châm hóa chất tự động',
      'Nội dung bảo trì': 'Hiệu chuẩn điện cực pH & kiểm tra bơm định lượng',
      'Loại công việc': 'Kiểm tra an toàn',
      'Hạng mục': 'Hồ bơi & Xử lý nước',
      'Khu vực': 'Hồ Bơi Vô Cực',
      'Ngày bắt đầu': '2026-12-31',
      'Ngày kết thúc': '2026-12-31',
      'Phụ trách': 'Trần Quốc Bảo',
      'Trạng thái': 'Chờ thực hiện',
      'Dự toán (VND)': 1200000,
      'Chi phí thực tế (VND)': 0,
      'Ghi chú': 'Kiểm tra vào khung giờ 05:30 sáng',
    },
  ];
  const wsTask = XLSX.utils.json_to_sheet(taskData);
  wsTask['!cols'] = [
    { wch: 14 }, { wch: 30 }, { wch: 36 }, { wch: 20 }, { wch: 22 },
    { wch: 22 }, { wch: 14 }, { wch: 14 }, { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 18 }, { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, wsTask, 'LichBaoTri');

  const costData = [
    {
      'Ngày chi': '2026-12-18',
      'Hạng mục': 'Điều hòa / HVAC',
      'Loại chi phí': 'Vật tư / Phụ tùng',
      'Mã thiết bị': 'HVAC-010',
      'Nội dung': 'Thay van tiết lưu và lọc gas',
      'Nhà cung cấp': 'Công ty TNHH Điện Lạnh Biển Đông',
      'Số hóa đơn': 'HD-2026-0412',
      'Dự toán (VND)': 4000000,
      'Số tiền (VND)': 3850000,
    },
  ];
  const wsCost = XLSX.utils.json_to_sheet(costData);
  wsCost['!cols'] = [
    { wch: 14 }, { wch: 22 }, { wch: 20 }, { wch: 14 }, { wch: 34 },
    { wch: 30 }, { wch: 16 }, { wch: 16 }, { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(wb, wsCost, 'ChiPhi');

  XLSX.writeFile(wb, 'Mau_Nhap_Thiet_Bi_Va_Lich_Bao_Tri_Resort.xlsx');
}

function getWarrantyExportStatus(warrantyUntil: string): { label: string; daysLeft: string } {
  if (!warrantyUntil) return { label: 'Không bảo hành', daysLeft: '' };
  const diff = daysUntil(warrantyUntil);
  if (diff === null) return { label: 'Không rõ', daysLeft: '' };
  if (diff < 0) return { label: 'Đã hết bảo hành', daysLeft: `Quá ${Math.abs(diff)} ngày` };
  if (diff <= 15) {
    return {
      label: 'Sắp hết bảo hành',
      daysLeft: diff === 0 ? 'Hết hôm nay' : `Còn ${diff} ngày`,
    };
  }
  return { label: 'Còn bảo hành', daysLeft: `Còn ${diff} ngày` };
}

function buildExternalRepairRows(repairs: ExternalRepairRecord[]) {
  return [...repairs]
    .sort((a, b) => b.sentDate.localeCompare(a.sentDate))
    .map((r, idx) => {
      const missing =
        r.status === 'cancelled'
          ? 0
          : Math.max(0, (r.quantitySent || 0) - (r.quantityReceived || 0));
      const warranty = getWarrantyExportStatus(r.warrantyUntil);
      return {
        STT: idx + 1,
        'Ngày gửi sửa': formatDateVN(r.sentDate),
        'Mã thiết bị': r.equipmentCode || '',
        'Tên thiết bị': r.equipmentName || '',
        'Hạng mục': CATEGORY_LABELS[r.category],
        'Khu vực': r.location || '',
        'SL gửi': r.quantitySent || 0,
        'SL nhận thực tế': r.quantityReceived || 0,
        'Còn thiếu': missing,
        'Tình trạng hư hỏng': r.issueDescription || '',
        'Nhà cung cấp': r.vendor || '',
        'Liên hệ NCC': r.vendorContact || '',
        'Ngày dự kiến nhận': r.expectedReturnDate ? formatDateVN(r.expectedReturnDate) : '',
        'Ngày nhận thực tế': r.receivedDate ? formatDateVN(r.receivedDate) : '',
        'Kết quả sửa chữa': r.repairResult || '',
        'Chi phí (VND)': r.repairCost || 0,
        'Thời hạn BH (tháng)': r.warrantyMonths || 0,
        'Hạn bảo hành': r.warrantyUntil ? formatDateVN(r.warrantyUntil) : '',
        'Trạng thái BH': warranty.label,
        'Số ngày BH': warranty.daysLeft,
        'Ghi chú bảo hành': r.warrantyNotes || '',
        'Trạng thái phiếu': EXTERNAL_REPAIR_STATUS_LABELS[r.status],
      };
    });
}

const REPAIR_COL_WIDTHS = [
  { wch: 6 },  // STT
  { wch: 14 }, // Ngày gửi
  { wch: 13 }, // Mã TB
  { wch: 28 }, // Tên TB
  { wch: 20 }, // Hạng mục
  { wch: 20 }, // Khu vực
  { wch: 8 },  // SL gửi
  { wch: 14 }, // SL nhận
  { wch: 10 }, // Còn thiếu
  { wch: 34 }, // Tình trạng hư hỏng
  { wch: 26 }, // NCC
  { wch: 20 }, // Liên hệ NCC
  { wch: 16 }, // Dự kiến nhận
  { wch: 16 }, // Nhận thực tế
  { wch: 30 }, // Kết quả sửa
  { wch: 16 }, // Chi phí
  { wch: 16 }, // Thời hạn BH
  { wch: 14 }, // Hạn BH
  { wch: 18 }, // Trạng thái BH
  { wch: 15 }, // Số ngày BH
  { wch: 28 }, // Ghi chú BH
  { wch: 16 }, // Trạng thái phiếu
];

export function exportExternalRepairsExcel(
  repairs: ExternalRepairRecord[],
  options?: { titleSuffix?: string; fileTag?: string }
): void {
  const wb = XLSX.utils.book_new();
  const today = todayISO();

  const activeList = repairs.filter((r) => r.status !== 'cancelled');
  const totalSent = activeList.reduce((s, r) => s + (r.quantitySent || 0), 0);
  const totalReceived = activeList.reduce((s, r) => s + (r.quantityReceived || 0), 0);
  const totalMissing = activeList.reduce(
    (s, r) => s + Math.max(0, (r.quantitySent || 0) - (r.quantityReceived || 0)),
    0
  );
  const totalCost = activeList.reduce((s, r) => s + (r.repairCost || 0), 0);

  const countSent = repairs.filter((r) => r.status === 'sent').length;
  const countPartial = repairs.filter((r) => r.status === 'partial_received').length;
  const countCompleted = repairs.filter((r) => r.status === 'completed').length;
  const countCancelled = repairs.filter((r) => r.status === 'cancelled').length;

  const warrantyActive = activeList.filter((r) => {
    const diff = r.warrantyUntil ? daysUntil(r.warrantyUntil) : null;
    return diff !== null && diff >= 0;
  });
  const warrantyExpiring = warrantyActive.filter((r) => {
    const diff = r.warrantyUntil ? daysUntil(r.warrantyUntil) : null;
    return diff !== null && diff >= 0 && diff <= 15;
  });

  // Summary Sheet (KPIs + Vendor Breakdown)
  const summaryData: (string | number)[][] = [
    [
      options?.titleSuffix
        ? `BÁO CÁO SỬA CHỮA THIẾT BỊ BÊN NGOÀI - ${options.titleSuffix}`
        : 'BÁO CÁO SỬA CHỮA THIẾT BỊ BÊN NGOÀI',
    ],
    ['Ngày xuất báo cáo', formatDateVN(today)],
    [],
    ['CHỈ SỐ TỔNG HỢP', 'GIÁ TRỊ'],
    ['Tổng số phiếu ghi nhận', repairs.length],
    ['Phiếu đang gửi sửa', countSent],
    ['Phiếu nhận một phần', countPartial],
    ['Phiếu đã nhận đủ', countCompleted],
    ['Phiếu đã hủy', countCancelled],
    ['Tổng số lượng gửi sửa', totalSent],
    ['Tổng số lượng nhận thực tế', totalReceived],
    ['Số lượng còn thiếu / chưa nhận', totalMissing],
    ['Phiếu còn bảo hành sau sửa', warrantyActive.length],
    ['Phiếu sắp hết bảo hành (≤ 15 ngày)', warrantyExpiring.length],
    ['Tổng chi phí sửa chữa (VND)', totalCost],
    [],
    ['THỐNG KÊ THEO NHÀ CUNG CẤP', 'Số phiếu', 'SL gửi', 'SL nhận', 'Còn thiếu', 'Tổng chi phí (VND)'],
  ];

  const byVendor = new Map<
    string,
    { count: number; sent: number; received: number; missing: number; cost: number }
  >();
  for (const r of activeList) {
    const key = r.vendor.trim() || 'Chưa rõ nhà cung cấp';
    const curr = byVendor.get(key) || { count: 0, sent: 0, received: 0, missing: 0, cost: 0 };
    curr.count += 1;
    curr.sent += r.quantitySent || 0;
    curr.received += r.quantityReceived || 0;
    curr.missing += Math.max(0, (r.quantitySent || 0) - (r.quantityReceived || 0));
    curr.cost += r.repairCost || 0;
    byVendor.set(key, curr);
  }

  for (const [vendor, stat] of Array.from(byVendor.entries()).sort(
    (a, b) => b[1].cost - a[1].cost
  )) {
    summaryData.push([vendor, stat.count, stat.sent, stat.received, stat.missing, stat.cost]);
  }

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
  wsSummary['!cols'] = [
    { wch: 36 },
    { wch: 16 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'TongHop');

  // Detail Sheet
  const detailRows = buildExternalRepairRows(repairs);
  const wsDetail = XLSX.utils.json_to_sheet(
    detailRows.length > 0
      ? detailRows
      : [
          {
            'Ghi chú': 'Chưa có phiếu sửa chữa ngoài nào trong phạm vi xuất báo cáo.',
          },
        ]
  );
  wsDetail['!cols'] = REPAIR_COL_WIDTHS;
  XLSX.utils.book_append_sheet(wb, wsDetail, 'SuaChuaNgoai');

  // Warranty Sheet
  const warrantyRows = activeList
    .filter((r) => Boolean(r.warrantyUntil) || (r.warrantyMonths || 0) > 0)
    .sort((a, b) => {
      if (!a.warrantyUntil && !b.warrantyUntil) return 0;
      if (!a.warrantyUntil) return 1;
      if (!b.warrantyUntil) return -1;
      return a.warrantyUntil.localeCompare(b.warrantyUntil);
    })
    .map((r, idx) => {
      const w = getWarrantyExportStatus(r.warrantyUntil);
      return {
        STT: idx + 1,
        'Mã thiết bị': r.equipmentCode || '',
        'Tên thiết bị': r.equipmentName || '',
        'Nhà cung cấp': r.vendor || '',
        'Liên hệ NCC': r.vendorContact || '',
        'SL đã nhận': r.quantityReceived || r.quantitySent || 0,
        'Ngày nhận lại': r.receivedDate ? formatDateVN(r.receivedDate) : '',
        'Thời hạn BH (tháng)': r.warrantyMonths || 0,
        'Hạn bảo hành': r.warrantyUntil ? formatDateVN(r.warrantyUntil) : '',
        'Trạng thái BH': w.label,
        'Còn lại': w.daysLeft,
        'Kết quả sửa chữa': r.repairResult || '',
        'Ghi chú BH': r.warrantyNotes || '',
      };
    });

  const wsWarranty = XLSX.utils.json_to_sheet(
    warrantyRows.length > 0
      ? warrantyRows
      : [{ 'Ghi chú': 'Chưa có thiết bị nào được cập nhật bảo hành sau sửa chữa.' }]
  );
  wsWarranty['!cols'] = [
    { wch: 6 },
    { wch: 13 },
    { wch: 28 },
    { wch: 26 },
    { wch: 20 },
    { wch: 12 },
    { wch: 15 },
    { wch: 16 },
    { wch: 14 },
    { wch: 18 },
    { wch: 15 },
    { wch: 30 },
    { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, wsWarranty, 'BaoHanh');

  const safeTag = (options?.fileTag || today).replace(/[^a-zA-Z0-9_-]/g, '_');
  XLSX.writeFile(wb, `Bao_Cao_Sua_Chua_Ngoai_${safeTag}.xlsx`);
}

export function exportFullReportExcel(
  equipment: Equipment[],
  tasks: MaintenanceTask[],
  alerts: AlertRecord[],
  costs: CostRecord[],
  externalRepairs: ExternalRepairRecord[] = []
): void {
  const wb = XLSX.utils.book_new();

  const eqRows = equipment.map((e) => ({
    'Mã thiết bị': e.code,
    'Tên thiết bị': e.name,
    'Hạng mục': CATEGORY_LABELS[e.category],
    'Khu vực': e.location,
    'Hãng / Model': e.manufacturerModel,
    'Số sê-ri': e.serialNumber,
    'Ngày lắp đặt': e.installDate,
    'Chu kỳ bảo dưỡng': formatIntervalVN(e.maintenanceIntervalDays),
    'BT gần nhất': e.lastMaintenanceDate,
    'BT tiếp theo': e.nextMaintenanceDate,
    'Trạng thái': STATUS_LABELS[e.status],
    'Ưu tiên': PRIORITY_LABELS[e.priority],
    'Ghi chú': e.notes,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(eqRows), 'ThietBi');

  const taskRows = tasks.map((t) => ({
    'Mã thiết bị': t.equipmentCode,
    'Tên thiết bị': t.equipmentName,
    'Nội dung bảo trì': t.title,
    'Loại': TASK_TYPE_LABELS[t.type],
    'Hạng mục': CATEGORY_LABELS[t.category],
    'Khu vực': t.location,
    'Ngày bắt đầu': t.scheduledDate,
    'Ngày kết thúc': t.endDate || t.scheduledDate,
    'Ngày hoàn thành': t.completedDate,
    'Phụ trách': t.assignee,
    'Trạng thái': TASK_STATUS_LABELS[t.status],
    'Dự toán (VND)': t.estimatedCost,
    'Thực tế (VND)': t.actualCost,
    'Ghi chú': t.notes,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(taskRows), 'LichBaoTri');

  if (externalRepairs.length > 0) {
    const wsRepairs = XLSX.utils.json_to_sheet(buildExternalRepairRows(externalRepairs));
    wsRepairs['!cols'] = REPAIR_COL_WIDTHS;
    XLSX.utils.book_append_sheet(wb, wsRepairs, 'SuaChuaNgoai');
  }

  const alertRows = alerts.map((a) => ({
    'Mã thiết bị': a.equipmentCode,
    'Tên thiết bị': a.equipmentName,
    'Hạng mục': CATEGORY_LABELS[a.category],
    'Khu vực': a.location,
    'Cảnh báo': a.title,
    'Mức độ': ALERT_SEVERITY_LABELS[a.severity],
    'Trạng thái': ALERT_STATUS_LABELS[a.status],
    'Người báo': a.reportedBy,
    'Mô tả': a.description,
    'Hướng xử lý': a.resolutionNote,
    'Ngày khắc phục': a.resolvedAt,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(alertRows), 'CanhBao');

  const costRows = costs.map((c) => ({
    'Ngày chi': c.date,
    'Hạng mục': CATEGORY_LABELS[c.category],
    'Loại chi phí': COST_TYPE_LABELS[c.costType],
    'Mã thiết bị': c.equipmentCode,
    'Nội dung': c.description,
    'Nhà cung cấp': c.vendor,
    'Số hóa đơn': c.invoiceRef,
    'Dự toán (VND)': c.budgetAmount,
    'Thực tế (VND)': c.amount,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(costRows), 'ChiPhi');

  XLSX.writeFile(wb, `Bao_Cao_Bao_Tri_Resort_${todayISO()}.xlsx`);
}
