import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { FileSpreadsheet, Menu, Search } from 'lucide-react';
import {
  auth,
  cleanNum,
  cleanStr,
  db,
  handleFirestoreError,
  makeSafeDocId,
  OperationType,
  testConnection,
} from './firebase';
import type {
  AlertRecord,
  AppSettings,
  AutoAlertItem,
  CostRecord,
  Equipment,
  EquipmentDossier,
  EquipmentFolder,
  ExternalRepairRecord,
  ExternalRepairStatus,
  MaintenanceTask,
  NavSection,
} from './types';
import { buildDemoSeedData } from './utils/demoData';
import { exportFullReportExcel, type ExcelParseResult } from './utils/excel';
import {
  addIntervalISO,
  computeAutoAlerts,
  countOpenAlerts,
  decomposeIntervalDays,
  todayISO,
} from './utils/format';
import { AlertsView } from './components/AlertsView';
import { AppUpdateBanner } from './components/AppUpdateBanner';
import { CostsView } from './components/CostsView';
import { DashboardView } from './components/DashboardView';
import { useAutoUpdate } from './hooks/useAutoUpdate';
import { EquipmentLibraryView } from './components/EquipmentLibraryView';
import { EquipmentView } from './components/EquipmentView';
import { ExternalRepairsView } from './components/ExternalRepairsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExcelView } from './components/ExcelView';
import { GuideView } from './components/GuideView';
import { LoginView } from './components/LoginView';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OfflineBanner } from './components/OfflineBanner';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QuickSearchModal } from './components/QuickSearchModal';
import { ScheduleView } from './components/ScheduleView';
import { Sidebar } from './components/Sidebar';

const SECTION_TITLES: Record<NavSection, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Tổng quan vận hành kỹ thuật',
    subtitle: 'Theo dõi thiết bị, lịch bảo dưỡng, cảnh báo và chi phí đồng bộ Firestore',
  },
  equipment: {
    title: 'Danh mục thiết bị kỹ thuật',
    subtitle: 'Quản lý hồ sơ máy móc, vị trí lắp đặt và chu kỳ bảo dưỡng định kỳ',
  },
  library: {
    title: 'Hồ sơ & Ảnh thiết bị',
    subtitle: 'Lưu thông số kỹ thuật chi tiết, hình ảnh thực tế và gom nhóm theo thư mục',
  },
  schedule: {
    title: 'Lịch bảo dưỡng & sửa chữa',
    subtitle: 'Lập kế hoạch có ngày bắt đầu/kết thúc, xem trước theo tuần, tháng hoặc danh sách',
  },
  repairs: {
    title: 'Sửa chữa thiết bị bên ngoài',
    subtitle: 'Theo dõi thiết bị gửi sửa theo ngày, số lượng nhận thực tế, nhà cung cấp và bảo hành',
  },
  alerts: {
    title: 'Trung tâm cảnh báo lỗi tự động',
    subtitle: 'Phát hiện quá hạn bảo dưỡng, thiết bị sự cố và theo dõi khắc phục',
  },
  costs: {
    title: 'Theo dõi chi phí bảo trì',
    subtitle: 'Phân tích dự toán và thực chi theo từng hạng mục kỹ thuật',
  },
  excel: {
    title: 'Nhập / Xuất dữ liệu Excel',
    subtitle: 'Nạp danh sách thiết bị, lịch bảo trì hàng loạt và xuất báo cáo .xlsx',
  },
  guide: {
    title: 'GitHub & Hướng dẫn cấu hình',
    subtitle: 'Thông tin kết nối Firestore, triển khai quy tắc bảo mật và đồng bộ GitHub',
  },
};

function MainApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [active, setActive] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const appUpdate = useAutoUpdate();

  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [folders, setFolders] = useState<EquipmentFolder[]>([]);
  const [dossiers, setDossiers] = useState<EquipmentDossier[]>([]);
  const [tasks, setTasks] = useState<MaintenanceTask[]>([]);
  const [externalRepairs, setExternalRepairs] = useState<ExternalRepairRecord[]>([]);
  const [repairSyncError, setRepairSyncError] = useState<string | null>(null);
  const [repairRetryTick, setRepairRetryTick] = useState(0);
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [costs, setCosts] = useState<CostRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const [toast, setToast] = useState<{ text: string; kind: 'ok' | 'err' } | null>(null);
  const [eqCreateTrigger, setEqCreateTrigger] = useState(0);
  const [taskCreateTrigger, setTaskCreateTrigger] = useState(0);
  const [alertCreateTrigger, setAlertCreateTrigger] = useState(0);
  const [repairCreateTrigger, setRepairCreateTrigger] = useState(0);
  const [preselectedEquipment, setPreselectedEquipment] = useState<Equipment | null>(null);

  const showToast = (text: string, kind: 'ok' | 'err' = 'ok') => {
    setToast({ text, kind });
    setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3400);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSearchOpen((prev) => !prev);
        return;
      }
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (
          tag === 'input' ||
          tag === 'textarea' ||
          tag === 'select' ||
          target?.isContentEditable
        ) {
          return;
        }
        e.preventDefault();
        setQuickSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setEquipment([]);
        setFolders([]);
        setDossiers([]);
        setTasks([]);
        setExternalRepairs([]);
        setRepairSyncError(null);
        setAlerts([]);
        setCosts([]);
        setSettings(null);
        setLoadingData(false);
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid;
  const emailVerified = user?.emailVerified;

  useEffect(() => {
    if (!authReady || !uid || !emailVerified) return;
    setLoadingData(true);

    const eqQ = query(
      collection(db, 'equipment'),
      where('ownerId', '==', uid),
      limit(300)
    );
    const taskQ = query(
      collection(db, 'maintenanceTasks'),
      where('ownerId', '==', uid),
      limit(300)
    );
    const alertQ = query(
      collection(db, 'alerts'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const costQ = query(
      collection(db, 'costRecords'),
      where('ownerId', '==', uid),
      limit(400)
    );
    const folderQ = query(
      collection(db, 'equipmentFolders'),
      where('ownerId', '==', uid),
      limit(150)
    );
    const dossierQ = query(
      collection(db, 'equipmentDossiers'),
      where('ownerId', '==', uid),
      limit(300)
    );

    const unsubEq = onSnapshot(
      eqQ,
      (snap) => {
        setEquipment(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Equipment, 'id'>) }))
        );
        setLoadingData(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'equipment')
    );

    const unsubTask = onSnapshot(
      taskQ,
      (snap) => {
        setTasks(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MaintenanceTask, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'maintenanceTasks')
    );

    const unsubAlert = onSnapshot(
      alertQ,
      (snap) => {
        setAlerts(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AlertRecord, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'alerts')
    );

    const unsubCost = onSnapshot(
      costQ,
      (snap) => {
        setCosts(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CostRecord, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'costRecords')
    );

    const unsubFolders = onSnapshot(
      folderQ,
      (snap) => {
        setFolders(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EquipmentFolder, 'id'>) }))
        );
      },
      (err) => {
        console.warn('equipmentFolders sync error:', err.message);
      }
    );

    const unsubDossiers = onSnapshot(
      dossierQ,
      (snap) => {
        setDossiers(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EquipmentDossier, 'id'>) }))
        );
      },
      (err) => {
        console.warn('equipmentDossiers sync error:', err.message);
      }
    );

    const settingsRef = doc(db, 'appSettings', uid);
    const unsubSettings = onSnapshot(
      settingsRef,
      (snap) => {
        if (snap.exists()) {
          setSettings(snap.data() as AppSettings);
        } else {
          setSettings({
            ownerId: uid,
            resortName: 'Khu Nghỉ Dưỡng Biển',
            monthlyBudget: 80000000,
            alertLeadDays: 7,
            demoSeeded: false,
          });
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `appSettings/${uid}`)
    );

    return () => {
      unsubEq();
      unsubTask();
      unsubAlert();
      unsubCost();
      unsubFolders();
      unsubDossiers();
      unsubSettings();
    };
  }, [authReady, uid, emailVerified]);

  // Dedicated listener for externalRepairs so it can reconnect independently on retry
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) return;
    setRepairSyncError(null);
    const repairQ = query(
      collection(db, 'externalRepairs'),
      where('ownerId', '==', uid),
      limit(300)
    );
    const unsubRepairs = onSnapshot(
      repairQ,
      (snap) => {
        setRepairSyncError(null);
        setExternalRepairs(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ExternalRepairRecord, 'id'>),
          }))
        );
      },
      (err) => {
        console.warn('externalRepairs sync error:', err.message);
        const msg = err.message || '';
        if (msg.toLowerCase().includes('permission')) {
          setRepairSyncError(
            'Chưa cấp quyền đọc/ghi Firestore cho mục Sửa chữa bên ngoài. Vui lòng cập nhật và Publish lại tệp firestore.rules trên Firebase Console.'
          );
        } else {
          setRepairSyncError(`Lỗi đồng bộ phiếu sửa chữa từ Firestore: ${msg}`);
        }
      }
    );
    return () => unsubRepairs();
  }, [authReady, uid, emailVerified, repairRetryTick]);

  const alertLeadDays = settings?.alertLeadDays || 7;
  const autoAlerts = useMemo(
    () => computeAutoAlerts(equipment, tasks, alertLeadDays),
    [equipment, tasks, alertLeadDays]
  );
  const totalOpenAlerts = useMemo(
    () => countOpenAlerts(alerts, autoAlerts),
    [alerts, autoAlerts]
  );
  const activeRepairCount = useMemo(
    () =>
      externalRepairs.filter(
        (r) => r.status === 'sent' || r.status === 'partial_received'
      ).length,
    [externalRepairs]
  );

  // --- CRUD Helpers ---
  const ensureSettings = async (partial: Partial<AppSettings>) => {
    if (!uid) return;
    const path = `appSettings/${uid}`;
    const payload: AppSettings = {
      ownerId: uid,
      resortName: cleanStr(partial.resortName ?? settings?.resortName ?? 'Khu Nghỉ Dưỡng Biển', 120) || 'Resort',
      monthlyBudget: cleanNum(partial.monthlyBudget ?? settings?.monthlyBudget ?? 80000000, 0, 1000000000000),
      alertLeadDays: cleanNum(partial.alertLeadDays ?? settings?.alertLeadDays ?? 7, 1, 90),
      demoSeeded: Boolean(partial.demoSeeded ?? settings?.demoSeeded ?? false),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'appSettings', uid), payload);
      setSettings({ ...payload, updatedAt: new Date().toISOString() });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const handleSeedDemo = async () => {
    if (!uid || seeding) return;
    setSeeding(true);
    try {
      const demo = buildDemoSeedData();
      const batch = writeBatch(db);
      const codeToId = new Map<string, string>();

      for (const eq of demo.equipment) {
        const id = makeSafeDocId('eq');
        codeToId.set(eq.code, id);
        batch.set(doc(db, 'equipment', id), {
          ownerId: uid,
          code: cleanStr(eq.code, 64),
          name: cleanStr(eq.name, 160),
          category: eq.category,
          location: cleanStr(eq.location, 120),
          manufacturerModel: cleanStr(eq.manufacturerModel, 120),
          serialNumber: cleanStr(eq.serialNumber, 80),
          installDate: cleanStr(eq.installDate, 20),
          maintenanceIntervalDays: cleanNum(eq.maintenanceIntervalDays, 1, 3650),
          lastMaintenanceDate: cleanStr(eq.lastMaintenanceDate, 20),
          nextMaintenanceDate: cleanStr(eq.nextMaintenanceDate, 20),
          status: eq.status,
          priority: eq.priority,
          notes: cleanStr(eq.notes, 1000),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const t of demo.tasks) {
        const id = makeSafeDocId('task');
        batch.set(doc(db, 'maintenanceTasks', id), {
          ownerId: uid,
          equipmentId: codeToId.get(t.equipmentCode) || '',
          equipmentCode: cleanStr(t.equipmentCode, 64),
          equipmentName: cleanStr(t.equipmentName, 160),
          title: cleanStr(t.title, 200),
          type: t.type,
          category: t.category,
          location: cleanStr(t.location, 120),
          scheduledDate: cleanStr(t.scheduledDate, 20),
          endDate: cleanStr(t.endDate || t.scheduledDate, 20),
          completedDate: cleanStr(t.completedDate, 20),
          assignee: cleanStr(t.assignee, 100),
          status: t.status,
          estimatedCost: cleanNum(t.estimatedCost),
          actualCost: cleanNum(t.actualCost),
          notes: cleanStr(t.notes, 1000),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const a of demo.alerts) {
        const id = makeSafeDocId('alert');
        batch.set(doc(db, 'alerts', id), {
          ownerId: uid,
          equipmentId: codeToId.get(a.equipmentCode) || '',
          equipmentCode: cleanStr(a.equipmentCode, 64),
          equipmentName: cleanStr(a.equipmentName, 160),
          category: a.category,
          location: cleanStr(a.location, 120),
          title: cleanStr(a.title, 200),
          description: cleanStr(a.description, 1000),
          severity: a.severity,
          status: a.status,
          reportedBy: cleanStr(a.reportedBy, 100),
          resolutionNote: cleanStr(a.resolutionNote, 1000),
          resolvedAt: cleanStr(a.resolvedAt, 40),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const c of demo.costs) {
        const id = makeSafeDocId('cost');
        batch.set(doc(db, 'costRecords', id), {
          ownerId: uid,
          date: cleanStr(c.date, 20),
          category: c.category,
          costType: c.costType,
          equipmentId: codeToId.get(c.equipmentCode) || '',
          equipmentCode: cleanStr(c.equipmentCode, 64),
          taskId: '',
          description: cleanStr(c.description, 240),
          vendor: cleanStr(c.vendor, 120),
          invoiceRef: cleanStr(c.invoiceRef, 80),
          amount: cleanNum(c.amount),
          budgetAmount: cleanNum(c.budgetAmount),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'appSettings', uid), {
        ownerId: uid,
        resortName: settings?.resortName || 'Khu Nghỉ Dưỡng Biển',
        monthlyBudget: settings?.monthlyBudget || 80000000,
        alertLeadDays: settings?.alertLeadDays || 7,
        demoSeeded: true,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setSettings((prev) => ({
        ownerId: uid,
        resortName: prev?.resortName || 'Khu Nghỉ Dưỡng Biển',
        monthlyBudget: prev?.monthlyBudget || 80000000,
        alertLeadDays: prev?.alertLeadDays || 7,
        demoSeeded: true,
      }));
      showToast('Đã nạp thành công dữ liệu mẫu resort lên Firestore.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'batch_seed_demo');
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveEquipment = async (
    data: Omit<Equipment, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!uid) return;
    const id = existingId || makeSafeDocId('eq');
    const path = `equipment/${id}`;
    const payload = {
      code: cleanStr(data.code, 64),
      name: cleanStr(data.name, 160),
      category: data.category,
      location: cleanStr(data.location, 120) || 'Chưa phân khu',
      manufacturerModel: cleanStr(data.manufacturerModel, 120),
      serialNumber: cleanStr(data.serialNumber, 80),
      installDate: cleanStr(data.installDate, 20),
      maintenanceIntervalDays: cleanNum(data.maintenanceIntervalDays, 1, 3650),
      lastMaintenanceDate: cleanStr(data.lastMaintenanceDate, 20),
      nextMaintenanceDate: cleanStr(data.nextMaintenanceDate, 20),
      status: data.status,
      priority: data.priority,
      notes: cleanStr(data.notes, 1000),
      updatedAt: serverTimestamp(),
    };
    try {
      if (existingId) {
        await updateDoc(doc(db, 'equipment', id), payload);
        showToast(`Đã cập nhật thiết bị ${payload.code}.`);
      } else {
        await setDoc(doc(db, 'equipment', id), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
        });
        showToast(`Đã thêm thiết bị ${payload.code}.`);
      }
    } catch (err) {
      handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  };

  const handleDeleteEquipment = async (item: Equipment) => {
    try {
      await deleteDoc(doc(db, 'equipment', item.id));
      showToast(`Đã xóa thiết bị ${item.code}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `equipment/${item.id}`);
    }
  };

  // --- Equipment Library Folder & Dossier CRUD ---
  const formatLibraryError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('permission')) {
      return 'Chưa cấp quyền Firestore cho thư mục/hồ sơ mới. Vui lòng cập nhật lại firestore.rules trong Firebase Console.';
    }
    return msg || 'Không thể đồng bộ Firestore.';
  };

  const handleSaveFolder = async (
    data: Omit<EquipmentFolder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!uid) return;
    const id = existingId || makeSafeDocId('fld');
    const payload = {
      name: cleanStr(data.name, 80),
      description: cleanStr(data.description, 300),
      color: cleanStr(data.color, 20) || '#0F766E',
      sortOrder: cleanNum(data.sortOrder, 0, 10000),
      updatedAt: serverTimestamp(),
    };
    try {
      if (existingId) {
        await updateDoc(doc(db, 'equipmentFolders', id), payload);
        showToast(`Đã cập nhật thư mục "${payload.name}".`);
      } else {
        await setDoc(doc(db, 'equipmentFolders', id), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
        });
        showToast(`Đã tạo thư mục "${payload.name}".`);
      }
    } catch (err) {
      const msg = formatLibraryError(err);
      showToast(msg, 'err');
      throw new Error(msg);
    }
  };

  const handleDeleteFolder = async (folder: EquipmentFolder) => {
    try {
      const batch = writeBatch(db);
      const inside = dossiers.filter((d) => d.folderId === folder.id);
      for (const d of inside) {
        batch.update(doc(db, 'equipmentDossiers', d.id), {
          folderId: '',
          updatedAt: serverTimestamp(),
        });
      }
      batch.delete(doc(db, 'equipmentFolders', folder.id));
      await batch.commit();
      showToast(`Đã xóa thư mục "${folder.name}".`);
    } catch (err) {
      showToast(formatLibraryError(err), 'err');
    }
  };

  const handleSaveDossier = async (
    data: Omit<EquipmentDossier, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!uid) return;
    const id = existingId || makeSafeDocId('dos');
    const safePhotos = (data.photos || []).slice(0, 6).map((p) => ({
      id: cleanStr(p.id, 64) || makeSafeDocId('ph'),
      url: String(p.url || ''),
      caption: cleanStr(p.caption, 120),
      addedAt: cleanStr(p.addedAt, 20) || todayISO(),
    }));
    const payload = {
      folderId: cleanStr(data.folderId, 128),
      equipmentId: cleanStr(data.equipmentId, 128),
      code: cleanStr(data.code, 64),
      name: cleanStr(data.name, 160),
      category: data.category,
      location: cleanStr(data.location, 120),
      manufacturer: cleanStr(data.manufacturer, 120),
      model: cleanStr(data.model, 120),
      serialNumber: cleanStr(data.serialNumber, 80),
      powerSpec: cleanStr(data.powerSpec, 120),
      dimensions: cleanStr(data.dimensions, 120),
      supplier: cleanStr(data.supplier, 120),
      warrantyUntil: cleanStr(data.warrantyUntil, 20),
      technicalDetails: cleanStr(data.technicalDetails, 3000),
      photos: safePhotos,
      updatedAt: serverTimestamp(),
    };
    try {
      if (existingId) {
        await updateDoc(doc(db, 'equipmentDossiers', id), payload);
        showToast(`Đã cập nhật hồ sơ "${payload.name}".`);
      } else {
        await setDoc(doc(db, 'equipmentDossiers', id), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
        });
        showToast(`Đã lưu hồ sơ "${payload.name}".`);
      }
    } catch (err) {
      const msg = formatLibraryError(err);
      showToast(msg, 'err');
      throw new Error(msg);
    }
  };

  const handleDeleteDossier = async (dossier: EquipmentDossier) => {
    try {
      await deleteDoc(doc(db, 'equipmentDossiers', dossier.id));
      showToast(`Đã xóa hồ sơ "${dossier.name}".`);
    } catch (err) {
      showToast(formatLibraryError(err), 'err');
    }
  };

  const handleBatchAddFromEquipment = async (items: Equipment[], folderId: string) => {
    if (!uid || items.length === 0) return;
    try {
      const batch = writeBatch(db);
      for (const eq of items) {
        const id = makeSafeDocId('dos');
        const parts = (eq.manufacturerModel || '').trim().split(/\s+/);
        batch.set(doc(db, 'equipmentDossiers', id), {
          ownerId: uid,
          folderId: cleanStr(folderId, 128),
          equipmentId: eq.id,
          code: cleanStr(eq.code, 64),
          name: cleanStr(eq.name, 160),
          category: eq.category,
          location: cleanStr(eq.location, 120),
          manufacturer: cleanStr(parts[0] || '', 120),
          model: cleanStr(parts.slice(1).join(' ') || eq.manufacturerModel, 120),
          serialNumber: cleanStr(eq.serialNumber, 80),
          powerSpec: '',
          dimensions: '',
          supplier: '',
          warrantyUntil: '',
          technicalDetails: cleanStr(eq.notes, 3000),
          photos: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      showToast(`Đã thêm ${items.length} thiết bị vào thư mục.`);
    } catch (err) {
      showToast(formatLibraryError(err), 'err');
    }
  };

  const handleMoveDossierToFolder = async (dossier: EquipmentDossier, folderId: string) => {
    try {
      await updateDoc(doc(db, 'equipmentDossiers', dossier.id), {
        folderId: cleanStr(folderId, 128),
        updatedAt: serverTimestamp(),
      });
      showToast('Đã chuyển thiết bị sang thư mục mới.');
    } catch (err) {
      showToast(formatLibraryError(err), 'err');
    }
  };

  const handleSaveTask = async (
    data: Omit<MaintenanceTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!uid) return;
    const id = existingId || makeSafeDocId('task');
    const path = `maintenanceTasks/${id}`;
    const payload = {
      equipmentId: cleanStr(data.equipmentId, 128),
      equipmentCode: cleanStr(data.equipmentCode, 64),
      equipmentName: cleanStr(data.equipmentName, 160),
      title: cleanStr(data.title, 200),
      type: data.type,
      category: data.category,
      location: cleanStr(data.location, 120),
      scheduledDate: cleanStr(data.scheduledDate, 20) || todayISO(),
      endDate: cleanStr(data.endDate || data.scheduledDate, 20) || todayISO(),
      completedDate: cleanStr(data.completedDate, 20),
      assignee: cleanStr(data.assignee, 100),
      status: data.status,
      estimatedCost: cleanNum(data.estimatedCost),
      actualCost: cleanNum(data.actualCost),
      notes: cleanStr(data.notes, 1000),
      updatedAt: serverTimestamp(),
    };
    try {
      if (existingId) {
        await updateDoc(doc(db, 'maintenanceTasks', id), payload);
        showToast('Đã cập nhật lịch bảo dưỡng.');
      } else {
        await setDoc(doc(db, 'maintenanceTasks', id), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
        });
        showToast('Đã tạo lịch bảo dưỡng mới.');
      }
    } catch (err) {
      handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  };

  const handleCompleteTask = async (
    task: MaintenanceTask,
    payload: {
      completedDate: string;
      actualCost: number;
      notes: string;
      logCost: boolean;
      vendor: string;
    }
  ) => {
    if (!uid) return;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'maintenanceTasks', task.id), {
        status: 'completed',
        completedDate: cleanStr(payload.completedDate, 20) || todayISO(),
        actualCost: cleanNum(payload.actualCost),
        notes: cleanStr(payload.notes, 1000),
        updatedAt: serverTimestamp(),
      });

      const linkedEq = equipment.find(
        (e) =>
          (task.equipmentId && e.id === task.equipmentId) ||
          (task.equipmentCode && e.code.toUpperCase() === task.equipmentCode.toUpperCase())
      );
      if (linkedEq) {
        const { value, unit } = decomposeIntervalDays(linkedEq.maintenanceIntervalDays || 30);
        const nextDate = addIntervalISO(
          payload.completedDate || todayISO(),
          value,
          unit
        );
        batch.update(doc(db, 'equipment', linkedEq.id), {
          lastMaintenanceDate: cleanStr(payload.completedDate, 20) || todayISO(),
          nextMaintenanceDate: nextDate,
          status: linkedEq.status === 'broken' || linkedEq.status === 'maintenance' ? 'operational' : linkedEq.status,
          updatedAt: serverTimestamp(),
        });
      }

      if (payload.logCost && payload.actualCost > 0) {
        const costId = makeSafeDocId('cost');
        batch.set(doc(db, 'costRecords', costId), {
          ownerId: uid,
          date: cleanStr(payload.completedDate, 20) || todayISO(),
          category: task.category,
          costType: payload.vendor.trim() ? 'contractor' : 'parts',
          equipmentId: cleanStr(task.equipmentId || linkedEq?.id || '', 128),
          equipmentCode: cleanStr(task.equipmentCode, 64),
          taskId: task.id,
          description: cleanStr(`${task.title} (${task.equipmentName})`, 240),
          vendor: cleanStr(payload.vendor, 120),
          invoiceRef: '',
          amount: cleanNum(payload.actualCost),
          budgetAmount: cleanNum(task.estimatedCost),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      showToast('Đã hoàn thành bảo dưỡng và đồng bộ chi phí / chu kỳ thiết bị.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `maintenanceTasks/${task.id}`);
    }
  };

  const handleDeleteTask = async (task: MaintenanceTask) => {
    try {
      await deleteDoc(doc(db, 'maintenanceTasks', task.id));
      showToast('Đã xóa lịch bảo dưỡng.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `maintenanceTasks/${task.id}`);
    }
  };

  // --- External Repairs CRUD ---
  const formatRepairError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('permission')) {
      return 'Chưa cấp quyền Firestore cho mục Sửa chữa bên ngoài. Vui lòng cập nhật lại firestore.rules trong Firebase Console.';
    }
    return msg || 'Không thể đồng bộ Firestore.';
  };

  const handleSaveExternalRepair = async (
    data: Omit<ExternalRepairRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!uid) return;
    const id = existingId || makeSafeDocId('rep');
    const qtySent = cleanNum(data.quantitySent, 1, 10000);
    const qtyReceived = cleanNum(data.quantityReceived, 0, 10000);
    const payload = {
      equipmentId: cleanStr(data.equipmentId, 128),
      equipmentCode: cleanStr(data.equipmentCode, 64),
      equipmentName: cleanStr(data.equipmentName, 160),
      category: data.category,
      location: cleanStr(data.location, 120),
      sentDate: cleanStr(data.sentDate, 20) || todayISO(),
      quantitySent: qtySent,
      issueDescription: cleanStr(data.issueDescription, 1000),
      vendor: cleanStr(data.vendor, 160),
      vendorContact: cleanStr(data.vendorContact, 120),
      expectedReturnDate: cleanStr(data.expectedReturnDate, 20),
      receivedDate: cleanStr(data.receivedDate, 20),
      quantityReceived: qtyReceived,
      repairResult: cleanStr(data.repairResult, 1000),
      repairCost: cleanNum(data.repairCost, 0, 100000000000),
      warrantyMonths: cleanNum(data.warrantyMonths, 0, 120),
      warrantyUntil: cleanStr(data.warrantyUntil, 20),
      warrantyNotes: cleanStr(data.warrantyNotes, 500),
      status: data.status,
      updatedAt: serverTimestamp(),
    };
    try {
      if (existingId) {
        await updateDoc(doc(db, 'externalRepairs', id), payload);
        setExternalRepairs((prev) =>
          prev.map((r) =>
            r.id === id
              ? {
                  ...r,
                  ...payload,
                  updatedAt: new Date().toISOString(),
                }
              : r
          )
        );
        showToast(`Đã cập nhật phiếu sửa chữa "${payload.equipmentName}".`);
      } else {
        await setDoc(doc(db, 'externalRepairs', id), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
        });
        const optimisticRecord: ExternalRepairRecord = {
          id,
          ownerId: uid,
          equipmentId: payload.equipmentId,
          equipmentCode: payload.equipmentCode,
          equipmentName: payload.equipmentName,
          category: payload.category,
          location: payload.location,
          sentDate: payload.sentDate,
          quantitySent: payload.quantitySent,
          issueDescription: payload.issueDescription,
          vendor: payload.vendor,
          vendorContact: payload.vendorContact,
          expectedReturnDate: payload.expectedReturnDate,
          receivedDate: payload.receivedDate,
          quantityReceived: payload.quantityReceived,
          repairResult: payload.repairResult,
          repairCost: payload.repairCost,
          warrantyMonths: payload.warrantyMonths,
          warrantyUntil: payload.warrantyUntil,
          warrantyNotes: payload.warrantyNotes,
          status: payload.status,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        setExternalRepairs((prev) =>
          prev.some((r) => r.id === id) ? prev : [optimisticRecord, ...prev]
        );
        showToast(`Đã ghi nhận gửi sửa "${payload.equipmentName}".`);
      }
      if (repairSyncError) {
        setRepairRetryTick((n) => n + 1);
      }
    } catch (err) {
      const msg = formatRepairError(err);
      showToast(msg, 'err');
      throw new Error(msg);
    }
  };

  const handleReceiveExternalRepair = async (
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
  ) => {
    if (!uid) return;
    const safeRecDate = cleanStr(payload.receivedDate, 20) || todayISO();
    const safeCost = cleanNum(payload.repairCost, 0, 100000000000);
    const updates = {
      receivedDate: safeRecDate,
      quantityReceived: cleanNum(payload.quantityReceived, 0, 10000),
      repairResult: cleanStr(payload.repairResult, 1000),
      repairCost: safeCost,
      warrantyMonths: cleanNum(payload.warrantyMonths, 0, 120),
      warrantyUntil: cleanStr(payload.warrantyUntil, 20),
      warrantyNotes: cleanStr(payload.warrantyNotes, 500),
      status: payload.status,
    };
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'externalRepairs', record.id), {
        ...updates,
        updatedAt: serverTimestamp(),
      });

      if (payload.logCost && safeCost > 0) {
        const costId = makeSafeDocId('cost');
        batch.set(doc(db, 'costRecords', costId), {
          ownerId: uid,
          date: safeRecDate,
          category: record.category,
          costType: 'contractor',
          equipmentId: cleanStr(record.equipmentId, 128),
          equipmentCode: cleanStr(record.equipmentCode, 64),
          taskId: '',
          description: cleanStr(`Sửa chữa ngoài: ${record.equipmentName}`, 240),
          vendor: cleanStr(record.vendor, 120),
          invoiceRef: '',
          amount: safeCost,
          budgetAmount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setExternalRepairs((prev) =>
        prev.map((r) =>
          r.id === record.id
            ? {
                ...r,
                ...updates,
                updatedAt: new Date().toISOString(),
              }
            : r
        )
      );
      if (repairSyncError) {
        setRepairRetryTick((n) => n + 1);
      }
      showToast(
        payload.logCost && safeCost > 0
          ? 'Đã cập nhật nhận hàng, bảo hành và ghi vào Sổ chi phí.'
          : 'Đã cập nhật nhận hàng và thông tin bảo hành.'
      );
    } catch (err) {
      const msg = formatRepairError(err);
      showToast(msg, 'err');
      throw new Error(msg);
    }
  };

  const handleDeleteExternalRepair = async (record: ExternalRepairRecord) => {
    try {
      await deleteDoc(doc(db, 'externalRepairs', record.id));
      setExternalRepairs((prev) => prev.filter((r) => r.id !== record.id));
      showToast(`Đã xóa phiếu sửa chữa "${record.equipmentName}".`);
    } catch (err) {
      showToast(formatRepairError(err), 'err');
    }
  };

  const handleCreateAlert = async (
    data: Omit<AlertRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!uid) return;
    const id = makeSafeDocId('alert');
    try {
      await setDoc(doc(db, 'alerts', id), {
        ownerId: uid,
        equipmentId: cleanStr(data.equipmentId, 128),
        equipmentCode: cleanStr(data.equipmentCode, 64),
        equipmentName: cleanStr(data.equipmentName, 160),
        category: data.category,
        location: cleanStr(data.location, 120),
        title: cleanStr(data.title, 200),
        description: cleanStr(data.description, 1000),
        severity: data.severity,
        status: 'open',
        reportedBy: cleanStr(data.reportedBy, 100),
        resolutionNote: '',
        resolvedAt: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('Đã ghi nhận sự cố thiết bị.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `alerts/${id}`);
    }
  };

  const handleAcknowledgeAlert = async (alert: AlertRecord) => {
    try {
      await updateDoc(doc(db, 'alerts', alert.id), {
        status: 'acknowledged',
        updatedAt: serverTimestamp(),
      });
      showToast('Đã tiếp nhận xử lý sự cố.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `alerts/${alert.id}`);
    }
  };

  const handleResolveAlert = async (alert: AlertRecord, resolutionNote: string) => {
    try {
      await updateDoc(doc(db, 'alerts', alert.id), {
        status: 'resolved',
        resolutionNote: cleanStr(resolutionNote, 1000),
        resolvedAt: todayISO(),
        updatedAt: serverTimestamp(),
      });
      showToast('Đã đánh dấu khắc phục xong sự cố.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `alerts/${alert.id}`);
    }
  };

  const handleDeleteAlert = async (alert: AlertRecord) => {
    try {
      await deleteDoc(doc(db, 'alerts', alert.id));
      showToast('Đã xóa cảnh báo.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `alerts/${alert.id}`);
    }
  };

  const handleSaveCost = async (
    data: Omit<CostRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!uid) return;
    const id = existingId || makeSafeDocId('cost');
    const path = `costRecords/${id}`;
    const payload = {
      date: cleanStr(data.date, 20) || todayISO(),
      category: data.category,
      costType: data.costType,
      equipmentId: cleanStr(data.equipmentId, 128),
      equipmentCode: cleanStr(data.equipmentCode, 64),
      taskId: cleanStr(data.taskId, 128),
      description: cleanStr(data.description, 240),
      vendor: cleanStr(data.vendor, 120),
      invoiceRef: cleanStr(data.invoiceRef, 80),
      amount: cleanNum(data.amount),
      budgetAmount: cleanNum(data.budgetAmount),
      updatedAt: serverTimestamp(),
    };
    try {
      if (existingId) {
        await updateDoc(doc(db, 'costRecords', id), payload);
        showToast('Đã cập nhật khoản chi phí.');
      } else {
        await setDoc(doc(db, 'costRecords', id), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
        });
        showToast('Đã lưu khoản chi phí mới.');
      }
    } catch (err) {
      handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  };

  const handleDeleteCost = async (record: CostRecord) => {
    try {
      await deleteDoc(doc(db, 'costRecords', record.id));
      showToast('Đã xóa khoản chi phí.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `costRecords/${record.id}`);
    }
  };

  const handleImportExcel = async (result: ExcelParseResult) => {
    if (!uid) throw new Error('Vui lòng đăng nhập lại.');
    const existingCodeToId = new Map<string, string>();
    for (const eq of equipment) {
      existingCodeToId.set(eq.code.toUpperCase(), eq.id);
    }

    const validEq = result.equipment.filter((r) => r.valid);
    const validTasks = result.tasks.filter((r) => r.valid);
    const validCosts = result.costs.filter((r) => r.valid);

    const ops: { col: string; id: string; data: Record<string, unknown> }[] = [];

    for (const row of validEq) {
      const code = cleanStr(row.data.code, 64).toUpperCase();
      const id = makeSafeDocId('eq');
      existingCodeToId.set(code, id);
      ops.push({
        col: 'equipment',
        id,
        data: {
          ownerId: uid,
          code,
          name: cleanStr(row.data.name, 160),
          category: row.data.category,
          location: cleanStr(row.data.location, 120) || 'Chưa phân khu',
          manufacturerModel: cleanStr(row.data.manufacturerModel, 120),
          serialNumber: cleanStr(row.data.serialNumber, 80),
          installDate: cleanStr(row.data.installDate, 20),
          maintenanceIntervalDays: cleanNum(row.data.maintenanceIntervalDays, 1, 3650),
          lastMaintenanceDate: cleanStr(row.data.lastMaintenanceDate, 20),
          nextMaintenanceDate: cleanStr(row.data.nextMaintenanceDate, 20),
          status: row.data.status,
          priority: row.data.priority,
          notes: cleanStr(row.data.notes, 1000),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (const row of validTasks) {
      const codeUpper = cleanStr(row.data.equipmentCode, 64).toUpperCase();
      ops.push({
        col: 'maintenanceTasks',
        id: makeSafeDocId('task'),
        data: {
          ownerId: uid,
          equipmentId: existingCodeToId.get(codeUpper) || '',
          equipmentCode: codeUpper,
          equipmentName: cleanStr(row.data.equipmentName, 160),
          title: cleanStr(row.data.title, 200),
          type: row.data.type,
          category: row.data.category,
          location: cleanStr(row.data.location, 120),
          scheduledDate: cleanStr(row.data.scheduledDate, 20) || todayISO(),
          endDate: cleanStr(row.data.endDate || row.data.scheduledDate, 20) || todayISO(),
          completedDate: cleanStr(row.data.completedDate, 20),
          assignee: cleanStr(row.data.assignee, 100),
          status: row.data.status,
          estimatedCost: cleanNum(row.data.estimatedCost),
          actualCost: cleanNum(row.data.actualCost),
          notes: cleanStr(row.data.notes, 1000),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (const row of validCosts) {
      const codeUpper = cleanStr(row.data.equipmentCode, 64).toUpperCase();
      ops.push({
        col: 'costRecords',
        id: makeSafeDocId('cost'),
        data: {
          ownerId: uid,
          date: cleanStr(row.data.date, 20) || todayISO(),
          category: row.data.category,
          costType: row.data.costType,
          equipmentId: existingCodeToId.get(codeUpper) || '',
          equipmentCode: codeUpper,
          taskId: '',
          description: cleanStr(row.data.description, 240),
          vendor: cleanStr(row.data.vendor, 120),
          invoiceRef: cleanStr(row.data.invoiceRef, 80),
          amount: cleanNum(row.data.amount),
          budgetAmount: cleanNum(row.data.budgetAmount),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    const CHUNK = 350;
    try {
      for (let i = 0; i < ops.length; i += CHUNK) {
        const batch = writeBatch(db);
        const slice = ops.slice(i, i + CHUNK);
        for (const op of slice) {
          batch.set(doc(db, op.col, op.id), op.data);
        }
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'excel_batch_import');
    }

    showToast(
      `Đã nhập ${validEq.length} thiết bị, ${validTasks.length} lịch và ${validCosts.length} chi phí.`
    );
    return {
      equipmentCount: validEq.length,
      taskCount: validTasks.length,
      costCount: validCosts.length,
    };
  };

  const handleConvertAutoAlertToTask = (item: AutoAlertItem) => {
    const eq = equipment.find((e) => e.id === item.equipmentId);
    if (eq) {
      setPreselectedEquipment(eq);
    } else {
      setTaskCreateTrigger((n) => n + 1);
    }
    setActive('schedule');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen ios-canvas flex items-center justify-center">
        <div className="ios-card px-6 py-4 text-sm font-medium text-slate-600">
          Đang khởi tạo hệ thống...
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginView />;
  }

  const headerMeta = SECTION_TITLES[active];

  return (
    <div className="min-h-screen ios-canvas flex">
      <Sidebar
        active={active}
        onSelect={setActive}
        alertCount={totalOpenAlerts}
        activeRepairCount={activeRepairCount}
        resortName={settings?.resortName || 'Khu Nghỉ Dưỡng Biển'}
        user={user}
        onSignOut={() => signOut(auth)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Frosted Liquid Glass Top Bar */}
        <header className="h-14 lg:h-16 ios-glass border-b border-black/[0.05] px-3.5 sm:px-8 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-30 pt-safe">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-700 bg-black/[0.045] hover:bg-black/[0.08] rounded-full shrink-0 cursor-pointer active:scale-95 transition-transform"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-[16px] sm:text-[19px] font-bold font-display tracking-tight text-slate-900 truncate">
                {headerMeta.title}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                {headerMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setQuickSearchOpen(true)}
              aria-label="Tìm kiếm nhanh"
              className="inline-flex items-center justify-center sm:justify-between gap-2 px-2.5 sm:px-3.5 min-w-[40px] sm:min-w-[200px] lg:min-w-[240px] min-h-[40px] text-xs font-medium text-slate-500 hover:text-slate-900 bg-black/[0.045] hover:bg-black/[0.075] border border-white/70 rounded-full transition-all cursor-pointer active:scale-[0.98]"
            >
              <span className="inline-flex items-center gap-2">
                <Search className="w-4 h-4 text-[#007AFF] shrink-0" />
                <span className="hidden sm:inline">Tìm nhanh...</span>
              </span>
              <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono text-slate-500 bg-white/90 border border-black/[0.06] rounded-md shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                ⌘K
              </kbd>
            </button>
            <PWAInstallButton variant="header" />
            <button
              type="button"
              onClick={() =>
                exportFullReportExcel(equipment, tasks, alerts, costs, externalRepairs)
              }
              className="inline-flex items-center justify-center gap-2 px-2.5 sm:px-3.5 py-2 min-h-[40px] text-xs font-semibold text-slate-800 bg-white/90 hover:bg-white border border-black/[0.06] rounded-full shadow-[0_2px_8px_-2px_rgba(15,23,42,0.08)] transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-95"
              aria-label="Xuất báo cáo Excel"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#16A34A]" />
              <span className="hidden sm:inline">Xuất Excel</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 pb-28 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {loadingData ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-32 ios-card animate-pulse"
                  />
                ))}
              </div>
              <div className="h-80 ios-card animate-pulse" />
            </div>
          ) : (
            <>
              {active === 'dashboard' && (
                <DashboardView
                  equipment={equipment}
                  tasks={tasks}
                  alerts={alerts}
                  autoAlerts={autoAlerts}
                  costs={costs}
                  externalRepairs={externalRepairs}
                  settings={settings}
                  seeding={seeding}
                  onSeedDemo={handleSeedDemo}
                  onNavigate={setActive}
                  onQuickAddEquipment={() => {
                    setActive('equipment');
                    setEqCreateTrigger((n) => n + 1);
                  }}
                  onQuickAddTask={() => {
                    setActive('schedule');
                    setTaskCreateTrigger((n) => n + 1);
                  }}
                  onQuickAddAlert={() => {
                    setActive('alerts');
                    setAlertCreateTrigger((n) => n + 1);
                  }}
                  onQuickAddRepair={() => {
                    setActive('repairs');
                    setRepairCreateTrigger((n) => n + 1);
                  }}
                />
              )}
              {active === 'equipment' && (
                <EquipmentView
                  equipment={equipment}
                  tasks={tasks}
                  costs={costs}
                  onSave={handleSaveEquipment}
                  onDelete={handleDeleteEquipment}
                  onScheduleForEquipment={(item) => {
                    setPreselectedEquipment(item);
                    setActive('schedule');
                  }}
                  externalCreateTrigger={eqCreateTrigger}
                />
              )}
              {active === 'library' && (
                <EquipmentLibraryView
                  folders={folders}
                  dossiers={dossiers}
                  equipment={equipment}
                  onSaveFolder={handleSaveFolder}
                  onDeleteFolder={handleDeleteFolder}
                  onSaveDossier={handleSaveDossier}
                  onDeleteDossier={handleDeleteDossier}
                  onBatchAddFromEquipment={handleBatchAddFromEquipment}
                  onMoveDossierToFolder={handleMoveDossierToFolder}
                />
              )}
              {active === 'schedule' && (
                <ScheduleView
                  equipment={equipment}
                  tasks={tasks}
                  onSaveTask={handleSaveTask}
                  onCompleteTask={handleCompleteTask}
                  onDeleteTask={handleDeleteTask}
                  preselectedEquipment={preselectedEquipment}
                  onClearPreselected={() => setPreselectedEquipment(null)}
                  externalCreateTrigger={taskCreateTrigger}
                />
              )}
              {active === 'repairs' && (
                <ExternalRepairsView
                  equipment={equipment}
                  repairs={externalRepairs}
                  syncError={repairSyncError}
                  onRetrySync={() => setRepairRetryTick((n) => n + 1)}
                  onNotify={showToast}
                  onSaveRepair={handleSaveExternalRepair}
                  onReceiveRepair={handleReceiveExternalRepair}
                  onDeleteRepair={handleDeleteExternalRepair}
                  externalCreateTrigger={repairCreateTrigger}
                />
              )}
              {active === 'alerts' && (
                <AlertsView
                  equipment={equipment}
                  autoAlerts={autoAlerts}
                  manualAlerts={alerts}
                  alertLeadDays={alertLeadDays}
                  onSaveLeadDays={async (days) => {
                    await ensureSettings({ alertLeadDays: days });
                    showToast(`Đã cập nhật ngưỡng cảnh báo trước ${days} ngày.`);
                  }}
                  onCreateAlert={handleCreateAlert}
                  onAcknowledgeAlert={handleAcknowledgeAlert}
                  onResolveAlert={handleResolveAlert}
                  onDeleteAlert={handleDeleteAlert}
                  onConvertAutoAlertToTask={handleConvertAutoAlertToTask}
                  externalCreateTrigger={alertCreateTrigger}
                />
              )}
              {active === 'costs' && (
                <CostsView
                  equipment={equipment}
                  costs={costs}
                  monthlyBudget={settings?.monthlyBudget || 80000000}
                  onSaveBudget={async (amount) => {
                    await ensureSettings({ monthlyBudget: amount });
                    showToast('Đã cập nhật định mức ngân sách tháng.');
                  }}
                  onSaveCost={handleSaveCost}
                  onDeleteCost={handleDeleteCost}
                  onExportExcel={() =>
                    exportFullReportExcel(equipment, tasks, alerts, costs, externalRepairs)
                  }
                />
              )}
              {active === 'excel' && (
                <ExcelView
                  onImportParsed={handleImportExcel}
                  onExportFullReport={() =>
                    exportFullReportExcel(equipment, tasks, alerts, costs, externalRepairs)
                  }
                  totalEquipment={equipment.length}
                  totalTasks={tasks.length}
                  totalCosts={costs.length}
                />
              )}
              {active === 'guide' && (
                <GuideView
                  settings={settings}
                  onSaveSettings={async (resortName, monthlyBudget, leadDays) => {
                    await ensureSettings({
                      resortName,
                      monthlyBudget,
                      alertLeadDays: leadDays,
                    });
                    showToast('Đã lưu cấu hình khu nghỉ dưỡng.');
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>

      <MobileBottomNav active={active} onSelect={setActive} alertCount={totalOpenAlerts} />
      <QuickSearchModal
        open={quickSearchOpen}
        onClose={() => setQuickSearchOpen(false)}
        equipment={equipment}
        folders={folders}
        dossiers={dossiers}
        tasks={tasks}
        externalRepairs={externalRepairs}
        alerts={alerts}
        autoAlerts={autoAlerts}
        costs={costs}
        onNavigate={setActive}
        onQuickAddEquipment={() => {
          setActive('equipment');
          setEqCreateTrigger((n) => n + 1);
        }}
        onQuickAddTask={() => {
          setActive('schedule');
          setTaskCreateTrigger((n) => n + 1);
        }}
        onQuickAddAlert={() => {
          setActive('alerts');
          setAlertCreateTrigger((n) => n + 1);
        }}
        onQuickAddRepair={() => {
          setActive('repairs');
          setRepairCreateTrigger((n) => n + 1);
        }}
        onExportExcel={() =>
          exportFullReportExcel(equipment, tasks, alerts, costs, externalRepairs)
        }
      />
      <OfflineBanner />
      <AppUpdateBanner update={appUpdate} />

      {/* Transient iOS Floating Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-24 lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 px-4 py-3 text-sm font-medium rounded-2xl shadow-[0_14px_34px_-10px_rgba(15,23,42,0.3)] backdrop-blur-2xl border transition-all ${
            toast.kind === 'err'
              ? 'bg-[#FFF1F0]/95 text-[#B91C1C] border-[#FF3B30]/25'
              : 'bg-slate-900/92 text-white border-white/15'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
