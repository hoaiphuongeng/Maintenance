import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineBanner() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-18 lg:bottom-5 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm z-50 flex items-center gap-2.5 rounded-lg bg-amber-50 text-amber-900 border border-amber-300 px-3.5 py-2.5 text-xs font-medium shadow-md"
    >
      <WifiOff className="w-4 h-4 shrink-0 text-amber-700" aria-hidden="true" />
      <span>Đang ngoại tuyến — ứng dụng vẫn xem được bộ nhớ đệm, dữ liệu sẽ đồng bộ khi có mạng.</span>
    </div>
  );
}
