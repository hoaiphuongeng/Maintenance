import { RefreshCw, X } from 'lucide-react';
import type { AutoUpdateState } from '../hooks/useAutoUpdate';

interface AppUpdateBannerProps {
  update: AutoUpdateState;
}

export function AppUpdateBanner({ update }: AppUpdateBannerProps) {
  if (!update.updateAvailable) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-24 lg:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm z-50 bg-slate-900/92 backdrop-blur-2xl text-white border border-white/15 rounded-[24px] shadow-[0_20px_48px_-12px_rgba(15,23,42,0.45)] p-4 flex items-start gap-3"
    >
      <div className="w-9 h-9 rounded-[12px] bg-gradient-to-br from-[#007AFF] to-[#38BDF8] flex items-center justify-center shrink-0 mt-0.5 shadow-[0_4px_12px_rgba(0,122,255,0.4)]">
        <RefreshCw className={`w-4 h-4 text-white ${update.updating ? 'animate-spin' : ''}`} />
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold leading-snug">
          Đã có phiên bản mới
          {update.latestCommit && (
            <span className="ml-1.5 text-[11px] font-mono text-sky-300">
              #{update.latestCommit}
            </span>
          )}
        </p>
        <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
          {update.updating
            ? 'Đang làm mới bộ nhớ đệm và tải bản cập nhật...'
            : update.countdown !== null
              ? `Tự động cập nhật sau ${update.countdown} giây để đồng bộ giao diện mới nhất.`
              : 'Nhấn cập nhật để áp dụng thay đổi mới nhất từ GitHub / Cloudflare.'}
        </p>
        <div className="mt-2.5 flex items-center gap-2">
          <button
            type="button"
            disabled={update.updating}
            onClick={() => void update.applyUpdate()}
            className="px-3.5 min-h-[34px] text-xs font-semibold text-white bg-[#007AFF] hover:bg-[#0062CC] disabled:opacity-60 rounded-full transition-colors cursor-pointer"
          >
            {update.updating ? 'Đang cập nhật...' : 'Cập nhật ngay'}
          </button>
          {!update.updating && (
            <button
              type="button"
              onClick={update.dismissUpdate}
              className="px-2.5 min-h-[34px] text-xs font-medium text-slate-300 hover:text-white rounded-full cursor-pointer"
            >
              Để sau
            </button>
          )}
        </div>
      </div>

      {!update.updating && (
        <button
          type="button"
          onClick={update.dismissUpdate}
          aria-label="Đóng thông báo cập nhật"
          className="p-1 text-slate-400 hover:text-white rounded-full cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
