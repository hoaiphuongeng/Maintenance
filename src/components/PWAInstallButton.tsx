import { useState } from 'react';
import { Download, Share, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Modal } from './Modal';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'header' | 'card';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  const buttonNode =
    variant === 'sidebar' ? (
      <button
        type="button"
        onClick={handleClick}
        className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-[#0F766E] bg-teal-50 hover:bg-teal-100/80 border border-teal-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer min-h-[40px]"
      >
        <Smartphone className="w-4 h-4 shrink-0" />
        <span>Cài app về điện thoại</span>
      </button>
    ) : variant === 'card' ? (
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap cursor-pointer min-h-[44px]"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{isInstallable ? 'Cài đặt ứng dụng ngay' : 'Xem cách cài trên điện thoại'}</span>
      </button>
    ) : (
      <button
        type="button"
        onClick={handleClick}
        title="Cài đặt lên điện thoại"
        aria-label="Cài đặt lên điện thoại"
        className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-medium text-[#0F766E] border border-[#0F766E]/30 hover:bg-teal-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
      >
        <Smartphone className="w-4 h-4 shrink-0" />
        <span className="hidden md:inline">Cài app</span>
      </button>
    );

  // Only show ambient header button on mobile/iOS/installable contexts
  if (variant === 'header' && !isInstallable && !isIOS) {
    return null;
  }

  return (
    <>
      {buttonNode}
      <Modal
        open={showGuide}
        title="Cài ResortCare lên màn hình chính"
        subtitle="Sử dụng toàn màn hình như ứng dụng gốc trên iPhone / Android"
        onClose={() => setShowGuide(false)}
        size="md"
      >
        <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
          {isIOS ? (
            <div className="space-y-3">
              <p className="font-semibold text-slate-900">Hướng dẫn cho iPhone / iPad (Safari):</p>
              <ol className="list-decimal list-inside space-y-2">
                <li>
                  Nhấn biểu tượng <strong className="inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 inline" /> Chia sẻ</strong> ở thanh công cụ Safari.
                </li>
                <li>Cuộn xuống và chọn <strong>Thêm vào MH chính</strong> (Add to Home Screen).</li>
                <li>Nhấn <strong>Thêm</strong> (Add) ở góc trên bên phải.</li>
              </ol>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="font-semibold text-slate-900">Hướng dẫn cho Android (Chrome / Edge):</p>
              <ol className="list-decimal list-inside space-y-2">
                <li>Nhấn menu <strong>⋮</strong> ở góc trên bên phải trình duyệt.</li>
                <li>Chọn <strong>Cài đặt ứng dụng</strong> hoặc <strong>Thêm vào màn hình chính</strong>.</li>
                <li>Xác nhận <strong>Cài đặt</strong> để đưa biểu tượng ResortCare ra màn hình điện thoại.</li>
              </ol>
            </div>
          )}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer min-h-[44px]"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
