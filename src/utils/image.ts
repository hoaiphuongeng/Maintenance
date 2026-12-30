/**
 * Client-side image compression helper so photos can be stored directly
 * in Firestore documents without requiring separate Storage bucket CORS setup.
 */

export interface CompressedImageResult {
  dataUrl: string;
  sizeBytes: number;
  width: number;
  height: number;
}

const DEFAULT_MAX_EDGE = 960;
const FALLBACK_MAX_EDGE = 720;

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const base64Len = dataUrl.length - commaIdx - 1;
  return Math.floor((base64Len * 3) / 4);
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc file ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Định dạng ảnh không được hỗ trợ.'));
      img.onload = () => resolve(img);
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function renderCompressed(
  img: HTMLImageElement,
  maxEdge: number,
  quality: number
): CompressedImageResult {
  const natW = img.naturalWidth || img.width || 1;
  const natH = img.naturalHeight || img.height || 1;
  const longest = Math.max(natW, natH);
  const scale = longest > maxEdge ? maxEdge / longest : 1;
  const width = Math.max(1, Math.round(natW * scale));
  const height = Math.max(1, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ xử lý hình ảnh.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  return {
    dataUrl,
    sizeBytes: estimateDataUrlBytes(dataUrl),
    width,
    height,
  };
}

/**
 * Compresses an uploaded image file to a JPEG data URL small enough to fit
 * comfortably inside a Firestore document (target <= maxBytes).
 */
export async function compressImageFile(
  file: File,
  maxBytes = 140 * 1024
): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Vui lòng chọn tệp hình ảnh (JPG, PNG, WebP...).');
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error('Ảnh gốc quá lớn (tối đa 20 MB).');
  }

  const img = await loadImageFromFile(file);

  const attempts: { maxEdge: number; quality: number }[] = [
    { maxEdge: DEFAULT_MAX_EDGE, quality: 0.74 },
    { maxEdge: DEFAULT_MAX_EDGE, quality: 0.58 },
    { maxEdge: FALLBACK_MAX_EDGE, quality: 0.52 },
    { maxEdge: 560, quality: 0.45 },
  ];

  let last = renderCompressed(img, attempts[0].maxEdge, attempts[0].quality);
  if (last.sizeBytes <= maxBytes) return last;

  for (let i = 1; i < attempts.length; i++) {
    last = renderCompressed(img, attempts[i].maxEdge, attempts[i].quality);
    if (last.sizeBytes <= maxBytes) return last;
  }

  return last;
}

export function isValidImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('data:image/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatFileSizeKB(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${Math.round(bytes / 1024)} KB`;
}
