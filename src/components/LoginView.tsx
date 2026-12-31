import { useState } from 'react';
import { CalendarClock, Check, Copy, ExternalLink, FileSpreadsheet, ShieldCheck, TrendingUp } from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, FIREBASE_CONSOLE_INFO, googleProvider } from '../firebase';

interface LoginErrorState {
  code: string;
  title: string;
  hint: string;
  showDomain?: boolean;
}

export function LoginView() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<LoginErrorState | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
  const authSettingsUrl = `https://console.firebase.google.com/project/${FIREBASE_CONSOLE_INFO.projectId}/authentication/settings`;
  const authProvidersUrl = `https://console.firebase.google.com/project/${FIREBASE_CONSOLE_INFO.projectId}/authentication/providers`;

  const copyHostname = async () => {
    try {
      await navigator.clipboard.writeText(currentHost);
      setCopiedDomain(true);
      setTimeout(() => setCopiedDomain(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      const msg = err instanceof Error ? err.message : String(err);

      if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
        setError({
          code: 'auth/unauthorized-domain',
          title: 'Tên miền hiện tại chưa được cấp phép đăng nhập Google.',
          hint: 'Hãy thêm tên miền bên dưới vào Authentication → Settings → Authorized domains trên Firebase Console.',
          showDomain: true,
        });
      } else if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
        setError({
          code: 'auth/operation-not-allowed',
          title: 'Chưa bật đăng nhập Google trong Firebase Console.',
          hint: 'Vào Authentication → Sign-in method → Chọn Google → Bật (Enable) và nhấn Save.',
        });
      } else if (code === 'auth/configuration-not-found' || msg.includes('configuration-not-found')) {
        setError({
          code: 'auth/configuration-not-found',
          title: 'Dịch vụ Firebase Authentication chưa được khởi tạo.',
          hint: 'Mở Firebase Console → Authentication → Nhấn "Get started", sau đó bật Google.',
        });
      } else if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        setError({
          code: 'auth/popup-blocked',
          title: 'Trình duyệt đã chặn cửa sổ bật lên (popup) đăng nhập.',
          hint: 'Vui lòng cho phép popup cho trang web này hoặc mở ứng dụng ở tab mới.',
        });
      } else if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        setError({
          code: 'auth/popup-closed-by-user',
          title: 'Cửa sổ đăng nhập đã bị đóng trước khi hoàn tất.',
          hint: 'Vui lòng nhấn lại nút "Đăng nhập với Google" và giữ cửa sổ mở đến khi chọn xong tài khoản.',
        });
      } else if (code === 'auth/invalid-api-key' || msg.includes('invalid-api-key')) {
        setError({
          code: 'auth/invalid-api-key',
          title: 'API Key Firebase không hợp lệ hoặc bị giới hạn.',
          hint: 'Kiểm tra lại cấu hình apiKey của dự án trong Firebase Console.',
        });
      } else {
        setError({
          code: code || 'auth/unknown',
          title: 'Không thể đăng nhập bằng Google lúc này.',
          hint: msg,
          showDomain: true,
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen ios-canvas grid lg:grid-cols-12">
      {/* Left visual panel */}
      <div className="relative lg:col-span-7 bg-[#0F172A] min-h-[290px] lg:min-h-screen overflow-hidden flex flex-col justify-end lg:m-4 lg:rounded-[32px] lg:shadow-[0_24px_60px_-20px_rgba(15,23,42,0.45)]">
        {!imgFailed ? (
          <img
            src="/src/assets/images/resort_engineering_hero_1798601414919.jpg"
            alt="Toàn cảnh resort ven biển được vận hành kỹ thuật đồng bộ"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#007AFF] via-[#0284C7] to-[#0F172A]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/88 via-[#0F172A]/35 to-transparent" />
        <div className="relative z-10 p-7 sm:p-10 lg:p-14 max-w-2xl">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/18 backdrop-blur-md border border-white/25 text-xs font-semibold text-white mb-4">
            Quản lý kỹ thuật & vận hành khu nghỉ dưỡng
          </span>
          <h1
            className="text-2xl sm:text-3xl lg:text-4xl font-bold font-display tracking-[-0.02em] text-white leading-tight mb-3.5"
            style={{ textWrap: 'balance' }}
          >
            Kiểm soát thiết bị, lịch bảo dưỡng và chi phí kỹ thuật trên một nền tảng duy nhất
          </h1>
          <p className="text-sm lg:text-base text-white/85 leading-relaxed max-w-xl">
            Đồng bộ dữ liệu thời gian thực với Firestore, tự động cảnh báo hạn bảo dưỡng và sự cố thiết bị, hỗ trợ nạp danh sách nhanh từ file Excel.
          </p>
        </div>
      </div>

      {/* Right auth panel */}
      <div className="lg:col-span-5 flex flex-col justify-center px-4 py-8 sm:px-10 lg:px-12">
        <div className="max-w-md w-full mx-auto ios-card p-6 sm:p-9">
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-11 h-11 rounded-[14px] bg-gradient-to-br from-[#007AFF] to-[#38BDF8] shadow-[0_8px_20px_-6px_rgba(0,122,255,0.55)] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="text-xl font-bold font-display tracking-[-0.02em] text-slate-900">
                  ResortCare CMMS
                </div>
                <p className="text-xs font-medium text-slate-500">Kỹ thuật & Bảo trì khu nghỉ dưỡng</p>
              </div>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Đăng nhập bằng tài khoản Google để truy cập và đồng bộ dữ liệu bảo trì trên Firestore.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 px-5 py-3.5 min-h-[50px] text-sm font-semibold text-white bg-gradient-to-b from-[#0A84FF] to-[#007AFF] hover:from-[#007AFF] hover:to-[#0066D6] disabled:opacity-60 rounded-full shadow-[0_10px_24px_-8px_rgba(0,122,255,0.55)] active:scale-[0.98] transition-all cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            <span>{loading ? 'Đang kết nối Google...' : 'Đăng nhập với Google'}</span>
          </button>

          {error && (
            <div className="mt-4 text-xs text-red-900 bg-[#FF3B30]/[0.08] border border-[#FF3B30]/20 rounded-[18px] p-4 space-y-2">
              <p className="font-semibold">{error.title}</p>
              <p className="text-red-800 leading-relaxed">{error.hint}</p>
              <p className="font-mono text-[11px] text-red-700/90">
                Mã lỗi: {error.code} · Project: {FIREBASE_CONSOLE_INFO.projectId}
              </p>
              {error.showDomain && currentHost && (
                <div className="flex items-center justify-between gap-2 bg-white border border-red-200/80 rounded-xl px-3 py-2">
                  <span className="font-mono text-[11px] text-slate-800 break-all select-all">
                    {currentHost}
                  </span>
                  <button
                    type="button"
                    onClick={copyHostname}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#007AFF] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedDomain ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedDomain ? 'Đã chép' : 'Chép domain'}
                  </button>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href={authProvidersUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#007AFF] hover:underline"
                >
                  Bật Google Sign-in
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href={authSettingsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#007AFF] hover:underline"
                >
                  Mở Authorized domains
                  <ExternalLink className="w-3 h-3" />
                </a>
                {typeof window !== 'undefined' && (
                  <a
                    href={window.location.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-slate-700 hover:underline"
                  >
                    Mở tab mới
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          )}

          <div className="mt-7 pt-6 border-t border-slate-200/70 space-y-3">
            <div className="flex items-center gap-3 p-2.5 rounded-[16px] bg-[#0284C7]/[0.06]">
              <div className="w-8 h-8 rounded-[10px] bg-gradient-to-br from-[#0284C7] to-[#60A5FA] flex items-center justify-center shrink-0">
                <CalendarClock className="w-4 h-4 text-white" />
              </div>
              <div className="text-xs text-slate-600 leading-relaxed">
                <span className="font-semibold text-slate-900">Lịch bảo dưỡng định kỳ</span> tự động tính ngày đến hạn và nhắc trước.
              </div>
            </div>
            <div className="flex items-center gap-3 p-2.5 rounded-[16px] bg-[#FF9500]/[0.07]">
              <div className="w-8 h-8 rounded-[10px] bg-gradient-to-br from-[#FF9500] to-[#FBBF24] flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-4 h-4 text-white" />
              </div>
              <div className="text-xs text-slate-600 leading-relaxed">
                <span className="font-semibold text-slate-900">Nhập & xuất Excel (.xlsx)</span> cho danh mục thiết bị, lịch bảo trì và chi phí.
              </div>
            </div>
            <div className="flex items-center gap-3 p-2.5 rounded-[16px] bg-[#22C55E]/[0.07]">
              <div className="w-8 h-8 rounded-[10px] bg-gradient-to-br from-[#22C55E] to-[#34D399] flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4 text-white" />
              </div>
              <div className="text-xs text-slate-600 leading-relaxed">
                <span className="font-semibold text-slate-900">Kiểm soát chi phí</span> thực tế so với dự toán theo từng hạng mục kỹ thuật.
              </div>
            </div>
            <div className="flex items-center gap-3 p-2.5 rounded-[16px] bg-[#5856D6]/[0.07]">
              <div className="w-8 h-8 rounded-[10px] bg-gradient-to-br from-[#5856D6] to-[#818CF8] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4 text-white" />
              </div>
              <div className="text-xs text-slate-600 leading-relaxed">
                <span className="font-semibold text-slate-900">Bảo mật Firestore</span> tách biệt dữ liệu theo tài khoản đã xác minh.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
