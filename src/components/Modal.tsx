import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  size?: 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  size = 'lg',
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const widthCls =
    size === 'md' ? 'max-w-lg' : size === 'xl' ? 'max-w-4xl' : 'max-w-2xl';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/35 backdrop-blur-sm sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${widthCls} bg-white/96 backdrop-blur-2xl border-t sm:border border-white/90 rounded-t-[28px] sm:rounded-[26px] shadow-[0_24px_60px_-16px_rgba(15,23,42,0.28)] sm:my-auto overflow-hidden pb-safe`}
      >
        <div
          className="sm:hidden w-10 h-1.5 bg-slate-300/90 rounded-full mx-auto mt-2.5 mb-1"
          aria-hidden="true"
        />
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-3.5 sm:py-4 border-b border-black/[0.06]">
          <div className="min-w-0">
            <h2
              id="modal-title"
              className="text-[17px] font-bold font-display tracking-tight text-slate-900 truncate"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="min-h-[34px] min-w-[34px] flex items-center justify-center text-slate-500 hover:text-slate-900 bg-black/[0.06] hover:bg-black/[0.1] rounded-full transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-5 sm:px-6 py-4 sm:py-5 max-h-[78vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
