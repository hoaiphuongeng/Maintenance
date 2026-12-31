export type EquipmentCategory =
  | 'HVAC'
  | 'Electrical'
  | 'Plumbing'
  | 'Pool'
  | 'PowerFire'
  | 'KitchenLaundry'
  | 'Structural'
  | 'Other';

export type EquipmentStatus = 'operational' | 'maintenance' | 'warning' | 'broken';
export type EquipmentPriority = 'low' | 'medium' | 'high' | 'critical';
export type TaskType = 'preventive' | 'corrective' | 'inspection';
export type TaskStatus = 'pending' | 'in_progress' | 'completed';
export type AlertSeverity = 'info' | 'warning' | 'critical';
export type AlertStatus = 'open' | 'acknowledged' | 'resolved';
export type CostType = 'labor' | 'parts' | 'contractor' | 'consumables';
export type ExternalRepairStatus = 'sent' | 'partial_received' | 'completed' | 'cancelled';

export type NavSection =
  | 'dashboard'
  | 'equipment'
  | 'library'
  | 'schedule'
  | 'repairs'
  | 'alerts'
  | 'costs'
  | 'excel'
  | 'guide';

export interface Equipment {
  id: string;
  ownerId: string;
  code: string;
  name: string;
  category: EquipmentCategory;
  location: string;
  manufacturerModel: string;
  serialNumber: string;
  installDate: string;
  maintenanceIntervalDays: number;
  lastMaintenanceDate: string;
  nextMaintenanceDate: string;
  status: EquipmentStatus;
  priority: EquipmentPriority;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MaintenanceTask {
  id: string;
  ownerId: string;
  equipmentId: string;
  equipmentCode: string;
  equipmentName: string;
  title: string;
  type: TaskType;
  category: EquipmentCategory;
  location: string;
  scheduledDate: string;
  endDate?: string;
  completedDate: string;
  assignee: string;
  status: TaskStatus;
  estimatedCost: number;
  actualCost: number;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AlertRecord {
  id: string;
  ownerId: string;
  equipmentId: string;
  equipmentCode: string;
  equipmentName: string;
  category: EquipmentCategory;
  location: string;
  title: string;
  description: string;
  severity: AlertSeverity;
  status: AlertStatus;
  reportedBy: string;
  resolutionNote: string;
  resolvedAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CostRecord {
  id: string;
  ownerId: string;
  date: string;
  category: EquipmentCategory;
  costType: CostType;
  equipmentId: string;
  equipmentCode: string;
  taskId: string;
  description: string;
  vendor: string;
  invoiceRef: string;
  amount: number;
  budgetAmount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppSettings {
  ownerId: string;
  resortName: string;
  monthlyBudget: number;
  alertLeadDays: number;
  demoSeeded: boolean;
  updatedAt?: unknown;
}

export interface EquipmentFolder {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  color: string;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EquipmentPhoto {
  id: string;
  url: string;
  caption: string;
  addedAt: string;
}

export interface EquipmentDossier {
  id: string;
  ownerId: string;
  folderId: string;
  equipmentId: string;
  code: string;
  name: string;
  category: EquipmentCategory;
  location: string;
  manufacturer: string;
  model: string;
  serialNumber: string;
  powerSpec: string;
  dimensions: string;
  supplier: string;
  warrantyUntil: string;
  technicalDetails: string;
  photos: EquipmentPhoto[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const FOLDER_COLORS = [
  { value: '#0F766E', label: 'Xanh ngọc' },
  { value: '#0284C7', label: 'Xanh dương' },
  { value: '#2563EB', label: 'Xanh đậm' },
  { value: '#D97706', label: 'Vàng hổ phách' },
  { value: '#DC2626', label: 'Đỏ kỹ thuật' },
  { value: '#475569', label: 'Xám đá' },
] as const;

export interface ExternalRepairRecord {
  id: string;
  ownerId: string;
  equipmentId: string;
  equipmentCode: string;
  equipmentName: string;
  category: EquipmentCategory;
  location: string;
  sentDate: string;
  quantitySent: number;
  issueDescription: string;
  vendor: string;
  vendorContact: string;
  expectedReturnDate: string;
  receivedDate: string;
  quantityReceived: number;
  repairResult: string;
  repairCost: number;
  warrantyMonths: number;
  warrantyUntil: string;
  warrantyNotes: string;
  status: ExternalRepairStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AutoAlertItem {
  id: string;
  source: 'overdue_task' | 'upcoming_task' | 'equipment_fault' | 'overdue_equipment' | 'cost_overrun';
  severity: AlertSeverity;
  title: string;
  detail: string;
  equipmentId: string;
  equipmentCode: string;
  equipmentName: string;
  category: EquipmentCategory;
  location: string;
  dateRef: string;
  taskId?: string;
}

export const CATEGORY_LABELS: Record<EquipmentCategory, string> = {
  HVAC: 'Điều hòa / HVAC',
  Electrical: 'Điện & Chiếu sáng',
  Plumbing: 'Cấp thoát nước',
  Pool: 'Hồ bơi & Xử lý nước',
  PowerFire: 'Máy phát & PCCC',
  KitchenLaundry: 'Bếp & Giặt là',
  Structural: 'Xây dựng & Nội thất',
  Other: 'Hạng mục khác',
};

export const CATEGORY_COLORS: Record<EquipmentCategory, string> = {
  HVAC: '#0F766E',
  Electrical: '#0284C7',
  Plumbing: '#2563EB',
  Pool: '#0891B2',
  PowerFire: '#DC2626',
  KitchenLaundry: '#D97706',
  Structural: '#475569',
  Other: '#64748B',
};

export const CATEGORY_OPTIONS: EquipmentCategory[] = [
  'HVAC',
  'Electrical',
  'Plumbing',
  'Pool',
  'PowerFire',
  'KitchenLaundry',
  'Structural',
  'Other',
];

export const RESORT_LOCATIONS = [
  'Khối Khách Sạn Chính',
  'Khu Villa Biển',
  'Khu Villa Đồi',
  'Hồ Bơi Vô Cực',
  'Phòng Máy Trung Tâm',
  'Nhà Hàng & Bếp',
  'Spa & Phòng Gym',
  'Khu Giặt Là',
  'Hạ tầng & Cảnh quan',
  'Sảnh Lễ Tân',
];

export const STATUS_LABELS: Record<EquipmentStatus, string> = {
  operational: 'Hoạt động tốt',
  maintenance: 'Đang bảo trì',
  warning: 'Cảnh báo nhẹ',
  broken: 'Sự cố / Hỏng',
};

export const PRIORITY_LABELS: Record<EquipmentPriority, string> = {
  low: 'Thấp',
  medium: 'Trung bình',
  high: 'Cao',
  critical: 'Khẩn cấp',
};

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  preventive: 'Bảo dưỡng định kỳ',
  corrective: 'Sửa chữa sự cố',
  inspection: 'Kiểm tra an toàn',
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  pending: 'Chờ thực hiện',
  in_progress: 'Đang thực hiện',
  completed: 'Đã hoàn thành',
};

export const ALERT_SEVERITY_LABELS: Record<AlertSeverity, string> = {
  info: 'Thông tin',
  warning: 'Cảnh báo',
  critical: 'Nghiêm trọng',
};

export const ALERT_STATUS_LABELS: Record<AlertStatus, string> = {
  open: 'Đang mở',
  acknowledged: 'Đã tiếp nhận',
  resolved: 'Đã khắc phục',
};

export const COST_TYPE_LABELS: Record<CostType, string> = {
  labor: 'Nhân công',
  parts: 'Vật tư / Phụ tùng',
  contractor: 'Nhà thầu ngoài',
  consumables: 'Vật liệu tiêu hao',
};

export const EXTERNAL_REPAIR_STATUS_LABELS: Record<ExternalRepairStatus, string> = {
  sent: 'Đang gửi sửa',
  partial_received: 'Nhận một phần',
  completed: 'Đã nhận đủ',
  cancelled: 'Đã hủy',
};
