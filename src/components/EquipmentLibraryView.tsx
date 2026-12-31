import { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Folder,
  FolderOpen,
  FolderPlus,
  ImagePlus,
  Images,
  Link2,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Equipment,
  EquipmentCategory,
  EquipmentDossier,
  EquipmentFolder,
  EquipmentPhoto,
} from '../types';
import {
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
  FOLDER_COLORS,
  RESORT_LOCATIONS,
} from '../types';
import { formatDateVN, todayISO } from '../utils/format';
import {
  compressImageFile,
  estimateDataUrlBytes,
  formatFileSizeKB,
  isValidImageUrl,
} from '../utils/image';
import { Modal } from './Modal';

interface EquipmentLibraryViewProps {
  folders: EquipmentFolder[];
  dossiers: EquipmentDossier[];
  equipment: Equipment[];
  onSaveFolder: (
    data: Omit<EquipmentFolder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteFolder: (folder: EquipmentFolder) => Promise<void>;
  onSaveDossier: (
    data: Omit<EquipmentDossier, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteDossier: (dossier: EquipmentDossier) => Promise<void>;
  onBatchAddFromEquipment: (items: Equipment[], folderId: string) => Promise<void>;
  onMoveDossierToFolder: (dossier: EquipmentDossier, folderId: string) => Promise<void>;
}

const MAX_PHOTOS = 6;
const MAX_TOTAL_PHOTO_BYTES = 600 * 1024; // Safe under Firestore 1 MiB document limit

const EMPTY_DOSSIER = {
  folderId: '',
  equipmentId: '',
  code: '',
  name: '',
  category: 'HVAC' as EquipmentCategory,
  location: RESORT_LOCATIONS[0],
  manufacturer: '',
  model: '',
  serialNumber: '',
  powerSpec: '',
  dimensions: '',
  supplier: '',
  warrantyUntil: '',
  technicalDetails: '',
  photos: [] as EquipmentPhoto[],
};

function calcPhotosTotalBytes(photos: EquipmentPhoto[]): number {
  return photos.reduce((sum, p) => {
    if (p.url.startsWith('data:image/')) {
      return sum + estimateDataUrlBytes(p.url);
    }
    return sum;
  }, 0);
}

export function EquipmentLibraryView({
  folders,
  dossiers,
  equipment,
  onSaveFolder,
  onDeleteFolder,
  onSaveDossier,
  onDeleteDossier,
  onBatchAddFromEquipment,
  onMoveDossierToFolder,
}: EquipmentLibraryViewProps) {
  // 'all' | 'unassigned' | folderId
  const [selectedFolderKey, setSelectedFolderKey] = useState<string>('all');
  const [search, setSearch] = useState('');

  // Folder Modal
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<EquipmentFolder | null>(null);
  const [folderName, setFolderName] = useState('');
  const [folderDesc, setFolderDesc] = useState('');
  const [folderColor, setFolderColor] = useState<string>(FOLDER_COLORS[0].value);
  const [savingFolder, setSavingFolder] = useState(false);
  const [folderError, setFolderError] = useState('');

  // Dossier Create/Edit Modal
  const [dossierModalOpen, setDossierModalOpen] = useState(false);
  const [editingDossier, setEditingDossier] = useState<EquipmentDossier | null>(null);
  const [form, setForm] = useState(EMPTY_DOSSIER);
  const [savingDossier, setSavingDossier] = useState(false);
  const [dossierError, setDossierError] = useState('');
  const [compressingPhotos, setCompressingPhotos] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [photoUrlDraft, setPhotoUrlDraft] = useState('');
  const [photoCaptionDraft, setPhotoCaptionDraft] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Batch Add from Equipment Modal
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchFolderId, setBatchFolderId] = useState('');
  const [batchSearch, setBatchSearch] = useState('');
  const [batchSelectedIds, setBatchSelectedIds] = useState<Set<string>>(new Set());
  const [batchSaving, setBatchSaving] = useState(false);

  // Detail Modal & Lightbox
  const [detailDossier, setDetailDossier] = useState<EquipmentDossier | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Confirm delete states (no window.confirm)
  const [confirmDeleteFolder, setConfirmDeleteFolder] = useState<EquipmentFolder | null>(null);
  const [confirmDeleteDossier, setConfirmDeleteDossier] = useState<EquipmentDossier | null>(null);

  const sortedFolders = useMemo(() => {
    return [...folders].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  }, [folders]);

  const folderMap = useMemo(() => {
    const map = new Map<string, EquipmentFolder>();
    for (const f of folders) map.set(f.id, f);
    return map;
  }, [folders]);

  const countByFolder = useMemo(() => {
    const counts = new Map<string, number>();
    let unassigned = 0;
    for (const d of dossiers) {
      if (d.folderId && folderMap.has(d.folderId)) {
        counts.set(d.folderId, (counts.get(d.folderId) || 0) + 1);
      } else {
        unassigned += 1;
      }
    }
    return { counts, unassigned };
  }, [dossiers, folderMap]);

  const activeFolder =
    selectedFolderKey !== 'all' && selectedFolderKey !== 'unassigned'
      ? folderMap.get(selectedFolderKey) || null
      : null;

  const filteredDossiers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dossiers.filter((d) => {
      if (selectedFolderKey === 'unassigned') {
        if (d.folderId && folderMap.has(d.folderId)) return false;
      } else if (selectedFolderKey !== 'all') {
        if (d.folderId !== selectedFolderKey) return false;
      }

      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        d.manufacturer.toLowerCase().includes(q) ||
        d.model.toLowerCase().includes(q) ||
        d.serialNumber.toLowerCase().includes(q) ||
        d.location.toLowerCase().includes(q)
      );
    });
  }, [dossiers, selectedFolderKey, folderMap, search]);

  const activeDetail = detailDossier
    ? dossiers.find((d) => d.id === detailDossier.id) || detailDossier
    : null;

  // --- Folder Handlers ---
  const openCreateFolder = () => {
    setEditingFolder(null);
    setFolderName('');
    setFolderDesc('');
    setFolderColor(FOLDER_COLORS[sortedFolders.length % FOLDER_COLORS.length].value);
    setFolderError('');
    setFolderModalOpen(true);
  };

  const openEditFolder = (f: EquipmentFolder) => {
    setEditingFolder(f);
    setFolderName(f.name);
    setFolderDesc(f.description);
    setFolderColor(f.color || FOLDER_COLORS[0].value);
    setFolderError('');
    setFolderModalOpen(true);
  };

  const handleFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) {
      setFolderError('Vui lòng nhập tên thư mục.');
      return;
    }
    setSavingFolder(true);
    setFolderError('');
    try {
      await onSaveFolder(
        {
          name: folderName.trim(),
          description: folderDesc.trim(),
          color: folderColor,
          sortOrder: editingFolder ? editingFolder.sortOrder : sortedFolders.length,
        },
        editingFolder?.id
      );
      setFolderModalOpen(false);
    } catch (err) {
      setFolderError(err instanceof Error ? err.message : 'Không thể lưu thư mục.');
    } finally {
      setSavingFolder(false);
    }
  };

  // --- Dossier Handlers ---
  const openCreateDossier = () => {
    setEditingDossier(null);
    setForm({
      ...EMPTY_DOSSIER,
      folderId: activeFolder ? activeFolder.id : '',
    });
    setDossierError('');
    setShowUrlInput(false);
    setPhotoUrlDraft('');
    setPhotoCaptionDraft('');
    setDossierModalOpen(true);
  };

  const openEditDossier = (d: EquipmentDossier) => {
    setEditingDossier(d);
    setForm({
      folderId: d.folderId && folderMap.has(d.folderId) ? d.folderId : '',
      equipmentId: d.equipmentId || '',
      code: d.code || '',
      name: d.name || '',
      category: d.category,
      location: d.location || '',
      manufacturer: d.manufacturer || '',
      model: d.model || '',
      serialNumber: d.serialNumber || '',
      powerSpec: d.powerSpec || '',
      dimensions: d.dimensions || '',
      supplier: d.supplier || '',
      warrantyUntil: d.warrantyUntil || '',
      technicalDetails: d.technicalDetails || '',
      photos: d.photos ? d.photos.map((p) => ({ ...p })) : [],
    });
    setDossierError('');
    setShowUrlInput(false);
    setPhotoUrlDraft('');
    setPhotoCaptionDraft('');
    setDossierModalOpen(true);
  };

  const handlePickEquipmentTemplate = (eqId: string) => {
    const eq = equipment.find((e) => e.id === eqId);
    if (!eq) {
      setForm((prev) => ({ ...prev, equipmentId: '' }));
      return;
    }
    const parts = (eq.manufacturerModel || '').split(/\s+/);
    const manufacturer = parts[0] || '';
    const model = parts.slice(1).join(' ');
    setForm((prev) => ({
      ...prev,
      equipmentId: eq.id,
      code: eq.code,
      name: eq.name,
      category: eq.category,
      location: eq.location,
      manufacturer: prev.manufacturer || manufacturer,
      model: prev.model || model || eq.manufacturerModel,
      serialNumber: prev.serialNumber || eq.serialNumber,
      technicalDetails: prev.technicalDetails || eq.notes,
    }));
  };

  const handleAddFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const remaining = MAX_PHOTOS - form.photos.length;
    if (remaining <= 0) {
      setDossierError(`Mỗi thiết bị tối đa ${MAX_PHOTOS} hình ảnh.`);
      return;
    }

    const files = Array.from(fileList).slice(0, remaining);
    setCompressingPhotos(true);
    setDossierError('');
    try {
      let currentBytes = calcPhotosTotalBytes(form.photos);
      const added: EquipmentPhoto[] = [];

      for (const file of files) {
        const compressed = await compressImageFile(file);
        if (currentBytes + compressed.sizeBytes > MAX_TOTAL_PHOTO_BYTES) {
          setDossierError(
            'Tổng dung lượng ảnh đã chạm giới hạn lưu trữ an toàn (~600 KB/thiết bị). Vui lòng giảm số lượng ảnh.'
          );
          break;
        }
        currentBytes += compressed.sizeBytes;
        added.push({
          id: `ph_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
          url: compressed.dataUrl,
          caption: '',
          addedAt: todayISO(),
        });
      }

      if (added.length > 0) {
        setForm((prev) => ({ ...prev, photos: [...prev.photos, ...added] }));
      }
    } catch (err) {
      setDossierError(err instanceof Error ? err.message : 'Không thể xử lý hình ảnh.');
    } finally {
      setCompressingPhotos(false);
    }
  };

  const handleAddPhotoUrl = () => {
    const trimmed = photoUrlDraft.trim();
    if (form.photos.length >= MAX_PHOTOS) {
      setDossierError(`Mỗi thiết bị tối đa ${MAX_PHOTOS} hình ảnh.`);
      return;
    }
    if (!isValidImageUrl(trimmed)) {
      setDossierError('Đường dẫn ảnh không hợp lệ (cần bắt đầu bằng https:// hoặc http://).');
      return;
    }
    setDossierError('');
    setForm((prev) => ({
      ...prev,
      photos: [
        ...prev.photos,
        {
          id: `ph_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
          url: trimmed,
          caption: photoCaptionDraft.trim().slice(0, 120),
          addedAt: todayISO(),
        },
      ],
    }));
    setPhotoUrlDraft('');
    setPhotoCaptionDraft('');
    setShowUrlInput(false);
  };

  const handlePromoteCover = (index: number) => {
    if (index <= 0) return;
    setForm((prev) => {
      const next = [...prev.photos];
      const [item] = next.splice(index, 1);
      next.unshift(item);
      return { ...prev, photos: next };
    });
  };

  const handleRemovePhoto = (index: number) => {
    setForm((prev) => ({
      ...prev,
      photos: prev.photos.filter((_, i) => i !== index),
    }));
  };

  const handleUpdateCaption = (index: number, caption: string) => {
    setForm((prev) => ({
      ...prev,
      photos: prev.photos.map((p, i) => (i === index ? { ...p, caption } : p)),
    }));
  };

  const handleDossierSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setDossierError('Vui lòng nhập tên thiết bị.');
      return;
    }
    if (calcPhotosTotalBytes(form.photos) > MAX_TOTAL_PHOTO_BYTES + 20 * 1024) {
      setDossierError('Tổng dung lượng hình ảnh vượt quá giới hạn cho phép.');
      return;
    }
    setSavingDossier(true);
    setDossierError('');
    try {
      await onSaveDossier(
        {
          ...form,
          code: form.code.trim().toUpperCase(),
          name: form.name.trim(),
          location: form.location.trim(),
          manufacturer: form.manufacturer.trim(),
          model: form.model.trim(),
          serialNumber: form.serialNumber.trim(),
          powerSpec: form.powerSpec.trim(),
          dimensions: form.dimensions.trim(),
          supplier: form.supplier.trim(),
          warrantyUntil: form.warrantyUntil.trim(),
          technicalDetails: form.technicalDetails.trim(),
          photos: form.photos.slice(0, MAX_PHOTOS),
        },
        editingDossier?.id
      );
      setDossierModalOpen(false);
    } catch (err) {
      setDossierError(err instanceof Error ? err.message : 'Không thể lưu hồ sơ thiết bị.');
    } finally {
      setSavingDossier(false);
    }
  };

  // --- Batch Add Handlers ---
  const openBatchModal = () => {
    setBatchFolderId(activeFolder ? activeFolder.id : '');
    setBatchSearch('');
    setBatchSelectedIds(new Set());
    setBatchModalOpen(true);
  };

  const existingEquipmentIdsInBatchFolder = useMemo(() => {
    const set = new Set<string>();
    for (const d of dossiers) {
      if (d.equipmentId && d.folderId === batchFolderId) {
        set.add(d.equipmentId);
      }
    }
    return set;
  }, [dossiers, batchFolderId]);

  const filteredBatchEquipment = useMemo(() => {
    const q = batchSearch.trim().toLowerCase();
    return equipment.filter((eq) => {
      if (!q) return true;
      return (
        eq.name.toLowerCase().includes(q) ||
        eq.code.toLowerCase().includes(q) ||
        eq.location.toLowerCase().includes(q)
      );
    });
  }, [equipment, batchSearch]);

  const toggleBatchItem = (id: string) => {
    setBatchSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBatchSubmit = async () => {
    const chosen = equipment.filter((e) => batchSelectedIds.has(e.id));
    if (chosen.length === 0) return;
    setBatchSaving(true);
    try {
      await onBatchAddFromEquipment(chosen, batchFolderId);
      setBatchModalOpen(false);
      if (batchFolderId) setSelectedFolderKey(batchFolderId);
    } finally {
      setBatchSaving(false);
    }
  };

  const totalPhotoBytes = calcPhotosTotalBytes(form.photos);

  return (
    <div className="space-y-5">
      {/* Mobile Folder Chip Strip */}
      <div className="lg:hidden flex overflow-x-auto gap-2 pb-1 -mx-1 px-1 items-center">
        <button
          type="button"
          onClick={() => setSelectedFolderKey('all')}
          className={`inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
            selectedFolderKey === 'all'
              ? 'bg-[#5856D6] text-white shadow-[0_4px_12px_-4px_rgba(88,86,214,0.5)]'
              : 'bg-white text-slate-700 border border-slate-200/80 shadow-xs'
          }`}
        >
          <Images className="w-3.5 h-3.5" />
          <span>Tất cả</span>
          <span className="font-mono tabular-nums opacity-80">{dossiers.length}</span>
        </button>

        {sortedFolders.map((folder) => {
          const isSelected = selectedFolderKey === folder.id;
          const cnt = countByFolder.counts.get(folder.id) || 0;
          return (
            <button
              key={folder.id}
              type="button"
              onClick={() => setSelectedFolderKey(folder.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                isSelected
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-white text-slate-700 border border-slate-200/80 shadow-xs'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: folder.color || '#5856D6' }}
              />
              <span>{folder.name}</span>
              <span className="font-mono tabular-nums opacity-75">{cnt}</span>
            </button>
          );
        })}

        {countByFolder.unassigned > 0 && (
          <button
            type="button"
            onClick={() => setSelectedFolderKey('unassigned')}
            className={`inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              selectedFolderKey === 'unassigned'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200/80 shadow-xs'
            }`}
          >
            <span>Chưa phân nhóm</span>
            <span className="font-mono tabular-nums opacity-75">{countByFolder.unassigned}</span>
          </button>
        )}

        <button
          type="button"
          onClick={openCreateFolder}
          className="inline-flex items-center gap-1 px-3.5 min-h-[40px] rounded-full text-xs font-semibold text-[#5856D6] bg-[#5856D6]/[0.08] border border-dashed border-[#5856D6]/45 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FolderPlus className="w-3.5 h-3.5" />
          Thư mục mới
        </button>
      </div>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Desktop Folder Sidebar */}
        <aside className="hidden lg:flex lg:col-span-3 flex-col ios-card overflow-hidden sticky top-24">
          <div className="px-4 py-3.5 border-b border-slate-200/60 flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold font-display text-slate-900">Thư mục thiết bị</h2>
            <button
              type="button"
              onClick={openCreateFolder}
              title="Tạo thư mục mới"
              aria-label="Tạo thư mục mới"
              className="p-1.5 text-[#5856D6] hover:bg-[#5856D6]/10 rounded-full transition-colors cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" />
            </button>
          </div>

          <div className="p-2.5 space-y-0.5 max-h-[68vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setSelectedFolderKey('all')}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm rounded-[14px] transition-colors cursor-pointer ${
                selectedFolderKey === 'all'
                  ? 'bg-[#5856D6]/[0.12] text-[#5856D6] font-semibold'
                  : 'text-slate-700 hover:bg-slate-100/70 font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Images className="w-4 h-4 shrink-0" />
                <span className="truncate">Tất cả hồ sơ</span>
              </span>
              <span className="text-xs font-mono tabular-nums opacity-75">{dossiers.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedFolderKey('unassigned')}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm rounded-[14px] transition-colors cursor-pointer ${
                selectedFolderKey === 'unassigned'
                  ? 'bg-[#5856D6]/[0.12] text-[#5856D6] font-semibold'
                  : 'text-slate-600 hover:bg-slate-100/70 font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Folder className="w-4 h-4 shrink-0 text-slate-400" />
                <span className="truncate">Chưa phân nhóm</span>
              </span>
              <span className="text-xs font-mono tabular-nums opacity-75">
                {countByFolder.unassigned}
              </span>
            </button>

            <div className="my-2 border-t border-slate-100" />

            {sortedFolders.length === 0 ? (
              <div className="px-3 py-4 text-center">
                <p className="text-xs text-slate-400 leading-relaxed">
                  Chưa có thư mục nào. Hãy tạo nhóm theo khu vực hoặc hệ máy (VD: Phòng bơm, HVAC Villa...).
                </p>
              </div>
            ) : (
              sortedFolders.map((folder) => {
                const isSelected = selectedFolderKey === folder.id;
                const count = countByFolder.counts.get(folder.id) || 0;
                return (
                  <div
                    key={folder.id}
                    className={`group flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-[14px] transition-colors ${
                      isSelected ? 'bg-[#5856D6]/[0.12]' : 'hover:bg-slate-100/70'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedFolderKey(folder.id)}
                      className={`flex-1 flex items-center gap-2.5 min-w-0 text-left py-0.5 pl-0.5 text-sm cursor-pointer ${
                        isSelected ? 'text-[#5856D6] font-semibold' : 'text-slate-700 font-medium'
                      }`}
                    >
                      {isSelected ? (
                        <FolderOpen
                          className="w-4 h-4 shrink-0"
                          style={{ color: folder.color || '#0F766E' }}
                        />
                      ) : (
                        <Folder
                          className="w-4 h-4 shrink-0"
                          style={{ color: folder.color || '#0F766E' }}
                        />
                      )}
                      <span className="truncate">{folder.name}</span>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <span className="text-xs font-mono tabular-nums text-slate-400 px-1 group-hover:hidden">
                        {count}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditFolder(folder)}
                        title="Sửa thư mục"
                        aria-label="Sửa thư mục"
                        className="hidden group-hover:inline-flex p-1 text-slate-400 hover:text-sky-700 rounded cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteFolder(folder)}
                        title="Xóa thư mục"
                        aria-label="Xóa thư mục"
                        className="hidden group-hover:inline-flex p-1 text-slate-400 hover:text-red-700 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="p-3 border-t border-slate-200/60">
            <button
              type="button"
              onClick={openCreateFolder}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-[#5856D6] bg-[#5856D6]/[0.08] border border-dashed border-[#5856D6]/40 hover:bg-[#5856D6]/[0.14] rounded-full transition-colors cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              Tạo thư mục mới
            </button>
          </div>
        </aside>

        {/* Right Content Pane */}
        <section className="lg:col-span-9 space-y-4 min-w-0">
          {/* Active Folder Header & Toolbar */}
          <div className="ios-card p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                {activeFolder ? (
                  <FolderOpen
                    className="w-5 h-5 shrink-0"
                    style={{ color: activeFolder.color || '#5856D6' }}
                  />
                ) : (
                  <Images className="w-5 h-5 shrink-0 text-[#5856D6]" />
                )}
                <div className="min-w-0">
                  <h2 className="text-base font-bold font-display text-slate-900 truncate">
                    {activeFolder
                      ? activeFolder.name
                      : selectedFolderKey === 'unassigned'
                        ? 'Thiết bị chưa phân nhóm'
                        : 'Tất cả hồ sơ thiết bị'}
                  </h2>
                  <p className="text-xs text-slate-500 truncate tabular-nums">
                    {activeFolder?.description
                      ? `${activeFolder.description} · `
                      : ''}
                    {filteredDossiers.length} hồ sơ đang hiển thị
                  </p>
                </div>
              </div>

              {activeFolder && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditFolder(activeFolder)}
                    className="inline-flex items-center gap-1.5 px-2.5 min-h-[36px] text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Sửa nhóm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteFolder(activeFolder)}
                    className="inline-flex items-center gap-1.5 px-2.5 min-h-[36px] text-xs font-medium text-red-700 border border-slate-200 hover:bg-red-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Xóa nhóm
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="relative flex-1 sm:max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm mã, tên, hãng, model, serial..."
                  className="w-full pl-10 pr-3.5 py-2 min-h-[42px] text-sm border border-slate-200/80 rounded-full focus:bg-white focus:outline-none bg-[#F2F2F7]/80"
                />
              </div>

              <div className="grid grid-cols-2 sm:flex items-center gap-2">
                {equipment.length > 0 && (
                  <button
                    type="button"
                    onClick={openBatchModal}
                    className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] text-xs sm:text-sm font-semibold text-[#5856D6] bg-[#5856D6]/[0.1] hover:bg-[#5856D6]/[0.16] rounded-full whitespace-nowrap cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4 shrink-0" />
                    <span>Thêm từ DM</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={openCreateDossier}
                  className={`inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] text-xs sm:text-sm font-semibold text-white bg-gradient-to-b from-[#6E6CE8] to-[#5856D6] hover:from-[#5856D6] hover:to-[#4745B8] rounded-full shadow-[0_6px_16px_-6px_rgba(88,86,214,0.5)] active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer ${
                    equipment.length === 0 ? 'col-span-2' : ''
                  }`}
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Thêm hồ sơ</span>
                </button>
              </div>
            </div>
          </div>

          {/* Cards Grid */}
          {filteredDossiers.length === 0 ? (
            <div className="ios-card py-14 px-6 text-center">
              <div className="w-14 h-14 rounded-[18px] bg-gradient-to-br from-[#5856D6]/15 to-[#818CF8]/20 text-[#5856D6] flex items-center justify-center mx-auto mb-3.5">
                <Images className="w-7 h-7" />
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {search.trim()
                  ? 'Không tìm thấy hồ sơ thiết bị phù hợp'
                  : activeFolder
                    ? `Thư mục "${activeFolder.name}" chưa có thiết bị nào`
                    : 'Chưa có hồ sơ thiết bị kèm hình ảnh'}
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Lưu thông số kỹ thuật chi tiết, số sê-ri, nhà cung cấp, hạn bảo hành và hình ảnh thực tế của từng thiết bị theo nhóm thư mục.
              </p>
              <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={openCreateDossier}
                  className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] text-sm font-semibold text-white bg-gradient-to-b from-[#6E6CE8] to-[#5856D6] rounded-full shadow-[0_6px_16px_-6px_rgba(88,86,214,0.5)] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Tạo hồ sơ thiết bị mới
                </button>
                {equipment.length > 0 && (
                  <button
                    type="button"
                    onClick={openBatchModal}
                    className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] text-sm font-semibold text-[#5856D6] bg-[#5856D6]/[0.1] hover:bg-[#5856D6]/[0.16] rounded-full cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4" />
                    Chọn nhiều từ danh mục
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredDossiers.map((item) => {
                const cover = item.photos?.[0];
                const folder = item.folderId ? folderMap.get(item.folderId) : undefined;
                return (
                  <article
                    key={item.id}
                    className="ios-card-interactive overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => setDetailDossier(item)}
                      className="relative block w-full aspect-[16/10] bg-slate-100 overflow-hidden cursor-pointer text-left"
                    >
                      {cover ? (
                        <img
                          src={cover.url}
                          alt={cover.caption || item.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-slate-400">
                          <Camera className="w-7 h-7 stroke-[1.5]" />
                          <span className="text-[11px] font-medium">Chưa có hình ảnh</span>
                        </div>
                      )}
                      {item.photos && item.photos.length > 0 && (
                        <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-slate-900/75 text-white text-[11px] font-mono tabular-nums flex items-center gap-1">
                          <Images className="w-3 h-3" />
                          {item.photos.length}
                        </span>
                      )}
                    </button>

                    <div className="p-4 flex-1 flex flex-col">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono font-semibold text-slate-500 truncate">
                          {item.code || CATEGORY_LABELS[item.category]}
                        </span>
                        {selectedFolderKey === 'all' && folder && (
                          <span className="inline-flex items-center gap-1 text-slate-600 truncate max-w-[140px]">
                            <span
                              className="w-2 h-2 rounded-sm shrink-0"
                              style={{ backgroundColor: folder.color || '#0F766E' }}
                            />
                            <span className="truncate">{folder.name}</span>
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm font-bold text-slate-900 mt-1 line-clamp-2 leading-snug">
                        {item.name}
                      </h3>

                      <div className="mt-2 space-y-0.5 text-xs text-slate-500 flex-1">
                        {(item.manufacturer || item.model) && (
                          <p className="truncate text-slate-600">
                            {[item.manufacturer, item.model].filter(Boolean).join(' · ')}
                          </p>
                        )}
                        {item.location && <p className="truncate">{item.location}</p>}
                        {item.powerSpec && (
                          <p className="truncate font-mono text-[11px] text-slate-500">
                            {item.powerSpec}
                          </p>
                        )}
                      </div>

                      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDetailDossier(item)}
                          className="flex-1 inline-flex items-center justify-center min-h-[38px] px-3 text-xs font-semibold text-[#0F766E] bg-teal-50/70 hover:bg-teal-50 rounded-lg transition-colors cursor-pointer"
                        >
                          Xem chi tiết
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditDossier(item)}
                          title="Chỉnh sửa hồ sơ"
                          aria-label="Chỉnh sửa hồ sơ"
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-500 hover:text-sky-700 hover:bg-sky-50 border border-slate-200 rounded-lg cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDossier(item)}
                          title="Xóa hồ sơ"
                          aria-label="Xóa hồ sơ"
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-400 hover:text-red-700 hover:bg-red-50 border border-slate-200 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Create / Edit Folder Modal */}
      <Modal
        open={folderModalOpen}
        title={editingFolder ? 'Chỉnh sửa thư mục' : 'Tạo thư mục thiết bị mới'}
        subtitle="Gom nhiều thiết bị cùng khu vực hoặc hệ thống kỹ thuật vào một nhóm"
        onClose={() => setFolderModalOpen(false)}
        size="md"
      >
        <form onSubmit={handleFolderSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tên thư mục <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder="VD: Phòng máy Chiller, Bơm hồ bơi vô cực, Khu Villa Biển..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#0F766E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Mô tả ngắn (tùy chọn)
            </label>
            <input
              type="text"
              maxLength={300}
              value={folderDesc}
              onChange={(e) => setFolderDesc(e.target.value)}
              placeholder="VD: Hồ sơ ảnh, bản vẽ và thông số kỹ thuật cụm máy trung tâm"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#0F766E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">Màu nhận diện</label>
            <div className="flex flex-wrap items-center gap-2">
              {FOLDER_COLORS.map((c) => {
                const selected = folderColor === c.value;
                return (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setFolderColor(c.value)}
                    aria-label={c.label}
                    className={`w-9 h-9 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                      selected ? 'ring-2 ring-offset-2 ring-slate-900' : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c.value }}
                  >
                    {selected && <Check className="w-4 h-4 text-white" />}
                  </button>
                );
              })}
            </div>
          </div>

          {folderError && <p className="text-xs text-red-700">{folderError}</p>}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setFolderModalOpen(false)}
              className="flex-1 sm:flex-none px-4 min-h-[44px] text-sm font-medium text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={savingFolder}
              className="flex-1 sm:flex-none px-4 min-h-[44px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {savingFolder ? 'Đang lưu...' : editingFolder ? 'Lưu thư mục' : 'Tạo thư mục'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Create / Edit Dossier Modal */}
      <Modal
        open={dossierModalOpen}
        title={editingDossier ? `Sửa hồ sơ: ${editingDossier.name}` : 'Thêm hồ sơ thiết bị chi tiết'}
        subtitle="Ảnh chụp từ điện thoại được tự động nén gọn để đồng bộ nhanh lên Firestore"
        onClose={() => setDossierModalOpen(false)}
        size="xl"
      >
        <form onSubmit={handleDossierSubmit} className="space-y-5">
          {/* Quick link to existing registry equipment */}
          {!editingDossier && equipment.length > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Lấy nhanh thông tin từ danh mục thiết bị (tùy chọn)
              </label>
              <select
                value={form.equipmentId}
                onChange={(e) => handlePickEquipmentTemplate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">-- Nhập mới thủ công --</option>
                {equipment.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.code} — {eq.name} ({eq.location})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Photos Section */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-800">
                Hình ảnh thiết bị ({form.photos.length}/{MAX_PHOTOS})
              </label>
              <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                Dung lượng ảnh: {formatFileSizeKB(totalPhotoBytes)} / 600 KB
              </span>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
              <button
                type="button"
                disabled={compressingPhotos || form.photos.length >= MAX_PHOTOS}
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[42px] text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>Chụp ảnh</span>
              </button>
              <button
                type="button"
                disabled={compressingPhotos || form.photos.length >= MAX_PHOTOS}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[42px] text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
                <span>Tải từ máy</span>
              </button>
              <button
                type="button"
                disabled={form.photos.length >= MAX_PHOTOS}
                onClick={() => setShowUrlInput((v) => !v)}
                className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3 min-h-[42px] text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <Link2 className="w-4 h-4" />
                <span>Thêm bằng link ảnh</span>
              </button>

              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  handleAddFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleAddFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </div>

            {compressingPhotos && (
              <p className="text-xs text-[#0F766E]">Đang nén và tối ưu ảnh...</p>
            )}

            {showUrlInput && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                <input
                  type="url"
                  value={photoUrlDraft}
                  onChange={(e) => setPhotoUrlDraft(e.target.value)}
                  placeholder="https://example.com/thiet-bi.jpg"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={photoCaptionDraft}
                    onChange={(e) => setPhotoCaptionDraft(e.target.value)}
                    placeholder="Chú thích ảnh (tùy chọn)"
                    className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddPhotoUrl}
                    className="px-3.5 min-h-[40px] text-xs font-semibold text-white bg-[#0F766E] rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    Thêm
                  </button>
                </div>
              </div>
            )}

            {form.photos.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {form.photos.map((photo, idx) => (
                  <div
                    key={photo.id}
                    className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50 flex flex-col"
                  >
                    <div className="relative aspect-[4/3] bg-slate-200">
                      <img
                        src={photo.url}
                        alt={photo.caption || `Ảnh ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      {idx === 0 && (
                        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[10px] font-semibold bg-[#0F766E] text-white rounded">
                          Ảnh bìa
                        </span>
                      )}
                      <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => handlePromoteCover(idx)}
                            title="Đặt làm ảnh bìa"
                            aria-label="Đặt làm ảnh bìa"
                            className="p-1 bg-slate-900/70 hover:bg-[#0F766E] text-white rounded cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(idx)}
                          title="Xóa ảnh"
                          aria-label="Xóa ảnh"
                          className="p-1 bg-slate-900/70 hover:bg-red-600 text-white rounded cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      maxLength={120}
                      value={photo.caption}
                      onChange={(e) => handleUpdateCaption(idx, e.target.value)}
                      placeholder="Chú thích ảnh..."
                      className="px-2 py-1.5 text-xs bg-white border-t border-slate-200 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Core Info */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Thư mục / Nhóm thiết bị
              </label>
              <select
                value={form.folderId}
                onChange={(e) => setForm({ ...form, folderId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">Chưa phân nhóm</option>
                {sortedFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mã thiết bị</label>
              <input
                type="text"
                maxLength={64}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="VD: HVAC-001"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tên thiết bị <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="VD: Bơm lọc tuần hoàn hồ bơi chính"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Vị trí lắp đặt
              </label>
              <input
                list="dossier-locations"
                maxLength={120}
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <datalist id="dossier-locations">
                {RESORT_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Hãng sản xuất</label>
              <input
                type="text"
                maxLength={120}
                value={form.manufacturer}
                onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                placeholder="VD: Grundfos, Trane, Daikin..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Model / Mã máy</label>
              <input
                type="text"
                maxLength={120}
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Số sê-ri (S/N)</label>
              <input
                type="text"
                maxLength={80}
                value={form.serialNumber}
                onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Công suất / Điện áp / Lưu lượng
              </label>
              <input
                type="text"
                maxLength={120}
                value={form.powerSpec}
                onChange={(e) => setForm({ ...form, powerSpec: e.target.value })}
                placeholder="VD: 380V - 3 pha - 15 kW - Q=45m³/h"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kích thước / Trọng lượng
              </label>
              <input
                type="text"
                maxLength={120}
                value={form.dimensions}
                onChange={(e) => setForm({ ...form, dimensions: e.target.value })}
                placeholder="VD: 1200 x 650 x 800 mm · 180 kg"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nhà cung cấp / Đơn vị bảo hành
              </label>
              <input
                type="text"
                maxLength={120}
                value={form.supplier}
                onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Hạn bảo hành</label>
              <input
                type="date"
                value={form.warrantyUntil}
                onChange={(e) => setForm({ ...form, warrantyUntil: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Thông số kỹ thuật chi tiết & ghi chú phụ tùng
            </label>
            <textarea
              rows={4}
              maxLength={3000}
              value={form.technicalDetails}
              onChange={(e) => setForm({ ...form, technicalDetails: e.target.value })}
              placeholder="Ghi chi tiết vòng bi, mã phốt, loại gas, áp suất vận hành chuẩn, lưu ý đấu nối..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          {dossierError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {dossierError}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setDossierModalOpen(false)}
              className="flex-1 sm:flex-none px-4 min-h-[44px] text-sm font-medium text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={savingDossier || compressingPhotos}
              className="flex-1 sm:flex-none px-4 min-h-[44px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {savingDossier
                ? 'Đang lưu...'
                : editingDossier
                  ? 'Lưu thay đổi'
                  : 'Lưu hồ sơ thiết bị'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Batch Add Equipment Modal */}
      <Modal
        open={batchModalOpen}
        title="Thêm nhiều thiết bị vào thư mục"
        subtitle="Chọn các thiết bị có sẵn trong danh mục để đưa nhanh vào cùng một nhóm hồ sơ"
        onClose={() => setBatchModalOpen(false)}
        size="lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Thư mục đích
              </label>
              <select
                value={batchFolderId}
                onChange={(e) => {
                  setBatchFolderId(e.target.value);
                  setBatchSelectedIds(new Set());
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">Chưa phân nhóm</option>
                {sortedFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tìm thiết bị</label>
              <input
                type="text"
                value={batchSearch}
                onChange={(e) => setBatchSearch(e.target.value)}
                placeholder="Mã, tên hoặc khu vực..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="tabular-nums">Đã chọn {batchSelectedIds.size} thiết bị</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const next = new Set<string>();
                  for (const eq of filteredBatchEquipment) {
                    if (!existingEquipmentIdsInBatchFolder.has(eq.id)) next.add(eq.id);
                  }
                  setBatchSelectedIds(next);
                }}
                className="text-[#0F766E] font-medium hover:underline cursor-pointer"
              >
                Chọn tất cả chưa có
              </button>
              <button
                type="button"
                onClick={() => setBatchSelectedIds(new Set())}
                className="text-slate-500 hover:underline cursor-pointer"
              >
                Bỏ chọn
              </button>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {filteredBatchEquipment.map((eq) => {
              const alreadyIn = existingEquipmentIdsInBatchFolder.has(eq.id);
              const checked = batchSelectedIds.has(eq.id);
              return (
                <label
                  key={eq.id}
                  className={`flex items-center gap-3 px-3.5 py-2.5 text-sm ${
                    alreadyIn ? 'bg-slate-50 opacity-60 cursor-default' : 'hover:bg-slate-50 cursor-pointer'
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={alreadyIn}
                    checked={checked}
                    onChange={() => toggleBatchItem(eq.id)}
                    className="rounded border-slate-300 text-[#0F766E] w-4 h-4 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900 truncate">
                      <span className="font-mono text-xs text-slate-500 mr-1.5">{eq.code}</span>
                      {eq.name}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {CATEGORY_LABELS[eq.category]} · {eq.location}
                    </p>
                  </div>
                  {alreadyIn && (
                    <span className="text-[11px] font-medium text-emerald-700 shrink-0">
                      Đã có trong nhóm
                    </span>
                  )}
                </label>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setBatchModalOpen(false)}
              className="flex-1 sm:flex-none px-4 min-h-[44px] text-sm font-medium text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={batchSaving || batchSelectedIds.size === 0}
              onClick={handleBatchSubmit}
              className="flex-1 sm:flex-none px-4 min-h-[44px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 rounded-lg cursor-pointer"
            >
              {batchSaving ? 'Đang thêm...' : `Thêm ${batchSelectedIds.size} thiết bị`}
            </button>
          </div>
        </div>
      </Modal>

      {/* Dossier Detail Modal */}
      <Modal
        open={Boolean(activeDetail)}
        title={
          activeDetail
            ? `${activeDetail.code ? `${activeDetail.code} — ` : ''}${activeDetail.name}`
            : ''
        }
        subtitle={
          activeDetail
            ? `${CATEGORY_LABELS[activeDetail.category]}${
                activeDetail.location ? ` · ${activeDetail.location}` : ''
              }`
            : undefined
        }
        onClose={() => {
          setDetailDossier(null);
          setLightboxIndex(null);
        }}
        size="xl"
      >
        {activeDetail && (
          <div className="space-y-5">
            {/* Gallery */}
            {activeDetail.photos && activeDetail.photos.length > 0 ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setLightboxIndex(0)}
                  className="block w-full aspect-[16/10] sm:aspect-[16/9] bg-slate-100 rounded-xl overflow-hidden cursor-zoom-in"
                >
                  <img
                    src={activeDetail.photos[0].url}
                    alt={activeDetail.photos[0].caption || activeDetail.name}
                    className="w-full h-full object-cover"
                  />
                </button>
                {activeDetail.photos[0].caption && (
                  <p className="text-xs text-slate-600">{activeDetail.photos[0].caption}</p>
                )}
                {activeDetail.photos.length > 1 && (
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {activeDetail.photos.slice(1).map((p, idx) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setLightboxIndex(idx + 1)}
                        className="aspect-square rounded-lg overflow-hidden bg-slate-100 border border-slate-200 hover:border-[#0F766E] cursor-zoom-in"
                      >
                        <img
                          src={p.url}
                          alt={p.caption || `Ảnh ${idx + 2}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="py-8 px-4 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center">
                <Camera className="w-7 h-7 text-slate-300 mx-auto mb-1.5" />
                <p className="text-xs text-slate-500">Chưa có hình ảnh đính kèm cho thiết bị này.</p>
                <button
                  type="button"
                  onClick={() => {
                    const target = activeDetail;
                    setDetailDossier(null);
                    openEditDossier(target);
                  }}
                  className="mt-2.5 text-xs font-semibold text-[#0F766E] hover:underline cursor-pointer"
                >
                  Chụp hoặc tải ảnh lên ngay
                </button>
              </div>
            )}

            {/* Quick Folder Move */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3 px-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-xs font-medium text-slate-600">Thư mục / Nhóm hiện tại:</span>
              <select
                value={activeDetail.folderId && folderMap.has(activeDetail.folderId) ? activeDetail.folderId : ''}
                onChange={(e) => onMoveDossierToFolder(activeDetail, e.target.value)}
                aria-label="Chuyển sang thư mục khác"
                className="px-3 py-1.5 min-h-[38px] text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-800"
              >
                <option value="">Chưa phân nhóm</option>
                {sortedFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Structured Specs Grid */}
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-xs border-b border-slate-200 pb-4">
              <div>
                <dt className="text-slate-400">Hãng sản xuất</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{activeDetail.manufacturer || '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Model / Mã máy</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{activeDetail.model || '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Số sê-ri (S/N)</dt>
                <dd className="mt-0.5 font-mono text-slate-900">{activeDetail.serialNumber || '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Công suất / Điện áp</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{activeDetail.powerSpec || '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Kích thước / KL</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{activeDetail.dimensions || '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Hạn bảo hành</dt>
                <dd className="mt-0.5 font-mono text-slate-900 tabular-nums">
                  {activeDetail.warrantyUntil ? formatDateVN(activeDetail.warrantyUntil) : '—'}
                </dd>
              </div>
              <div className="col-span-2 sm:col-span-3">
                <dt className="text-slate-400">Nhà cung cấp / Đơn vị bảo hành</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{activeDetail.supplier || '—'}</dd>
              </div>
            </dl>

            {/* Technical Details */}
            {activeDetail.technicalDetails && (
              <div>
                <h4 className="text-xs font-semibold text-slate-700 mb-1.5">
                  Thông số chi tiết & ghi chú kỹ thuật
                </h4>
                <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                  {activeDetail.technicalDetails}
                </p>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteDossier(activeDetail);
                }}
                className="inline-flex items-center gap-1.5 px-3 min-h-[42px] text-xs font-medium text-red-700 hover:bg-red-50 border border-red-200 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Xóa hồ sơ
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = activeDetail;
                  setDetailDossier(null);
                  openEditDossier(target);
                }}
                className="inline-flex items-center gap-1.5 px-4 min-h-[42px] text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Chỉnh sửa & quản lý ảnh
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Confirm Delete Folder Modal */}
      <Modal
        open={Boolean(confirmDeleteFolder)}
        title="Xác nhận xóa thư mục"
        onClose={() => setConfirmDeleteFolder(null)}
        size="md"
      >
        {confirmDeleteFolder && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700 leading-relaxed">
              Bạn có chắc muốn xóa thư mục <strong>{confirmDeleteFolder.name}</strong>? Các thiết bị bên trong sẽ <strong>không bị xóa</strong> mà tự động chuyển về mục <strong>Chưa phân nhóm</strong>.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setConfirmDeleteFolder(null)}
                className="flex-1 sm:flex-none px-4 min-h-[44px] text-sm font-medium text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = confirmDeleteFolder;
                  setConfirmDeleteFolder(null);
                  if (selectedFolderKey === target.id) setSelectedFolderKey('all');
                  await onDeleteFolder(target);
                }}
                className="flex-1 sm:flex-none px-4 min-h-[44px] text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
              >
                Xóa thư mục
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Confirm Delete Dossier Modal */}
      <Modal
        open={Boolean(confirmDeleteDossier)}
        title="Xác nhận xóa hồ sơ thiết bị"
        onClose={() => setConfirmDeleteDossier(null)}
        size="md"
      >
        {confirmDeleteDossier && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700 leading-relaxed">
              Xóa hồ sơ và toàn bộ hình ảnh đính kèm của <strong>{confirmDeleteDossier.name}</strong>? Thiết bị gốc trong danh mục bảo trì sẽ không bị ảnh hưởng.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setConfirmDeleteDossier(null)}
                className="flex-1 sm:flex-none px-4 min-h-[44px] text-sm font-medium text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = confirmDeleteDossier;
                  setConfirmDeleteDossier(null);
                  if (detailDossier?.id === target.id) setDetailDossier(null);
                  await onDeleteDossier(target);
                }}
                className="flex-1 sm:flex-none px-4 min-h-[44px] text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
              >
                Xóa hồ sơ
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Fullscreen Photo Lightbox */}
      {activeDetail && lightboxIndex !== null && activeDetail.photos[lightboxIndex] && (
        <div
          className="fixed inset-0 z-[70] bg-slate-950/95 flex flex-col items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxIndex(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label="Đóng ảnh"
            className="absolute top-4 right-4 p-2.5 text-white/80 hover:text-white bg-white/10 rounded-full cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div
            className="relative max-w-4xl w-full flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            {activeDetail.photos.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex(
                    (lightboxIndex - 1 + activeDetail.photos.length) % activeDetail.photos.length
                  )
                }
                aria-label="Ảnh trước"
                className="absolute left-2 p-2.5 text-white bg-black/50 hover:bg-black/75 rounded-full cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <img
              src={activeDetail.photos[lightboxIndex].url}
              alt={activeDetail.photos[lightboxIndex].caption || activeDetail.name}
              className="max-h-[80vh] max-w-full rounded-lg object-contain"
            />

            {activeDetail.photos.length > 1 && (
              <button
                type="button"
                onClick={() => setLightboxIndex((lightboxIndex + 1) % activeDetail.photos.length)}
                aria-label="Ảnh tiếp theo"
                className="absolute right-2 p-2.5 text-white bg-black/50 hover:bg-black/75 rounded-full cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          <div className="mt-4 text-center text-sm text-white/90 max-w-xl">
            <p className="font-mono text-xs text-white/60 mb-1 tabular-nums">
              {lightboxIndex + 1} / {activeDetail.photos.length}
            </p>
            {activeDetail.photos[lightboxIndex].caption && (
              <p>{activeDetail.photos[lightboxIndex].caption}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
