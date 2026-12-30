import { useState } from 'react';
import { CalendarClock, FileSpreadsheet, ShieldCheck, TrendingUp } from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';

export function LoginView() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user')) {
        setError('Cửa sổ đăng nhập đã bị đóng trước khi hoàn tất.');
      } else if (msg.includes('unauthorized-domain')) {
        setError('Tên miền hiện tại chưa được thêm vào Authorized domains trong Firebase Console.');
      } else {
        setError('Không thể đăng nhập lúc này. Vui lòng thử lại.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] grid lg:grid-cols-12">
      {/* Left visual panel */}
      <div className="relative lg:col-span-7 bg-[#0F172A] min-h-[300px] lg:min-h-screen overflow-hidden flex flex-col justify-end">
        {!imgFailed ? (
          <img
            src="/src/assets/images/resort_engineering_hero_1798601414919.jpg"
            alt="Toàn cảnh resort ven biển được vận hành kỹ thuật đồng bộ"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#0F766E] via-[#134E4A] to-[#0F172A]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/90 via-[#0F172A]/35 to-transparent" />
        <div className="relative z-10 p-8 lg:p-14 max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-teal-200 mb-3">
            Quản lý kỹ thuật & vận hành khu nghỉ dưỡng
          </p>
          <h1
            className="text-3xl lg:text-4xl font-bold font-display text-white leading-tight mb-4"
            style={{ textWrap: 'balance' }}
          >
            Kiểm soát thiết bị, lịch bảo dưỡng và chi phí kỹ thuật trên một nền tảng duy nhất
          </h1>
          <p className="text-sm lg:text-base text-slate-200 leading-relaxed max-w-xl">
            Đồng bộ dữ liệu thời gian thực với Firestore, tự động cảnh báo hạn bảo dưỡng và sự cố thiết bị, hỗ trợ nạp danh sách nhanh từ file Excel.
          </p>
        </div>
      </div>

      {/* Right auth panel */}
      <div className="lg:col-span-5 flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16 bg-white border-l border-slate-200">
        <div className="max-w-sm w-full mx-auto">
          <div className="mb-10">
            <div className="text-xl font-bold font-display tracking-tight text-slate-900">
              ResortCare CMMS
            </div>
            <p className="text-sm text-slate-500 mt-1.5">
              Đăng nhập bằng tài khoản Google để truy cập và đồng bộ dữ liệu bảo trì trên Firestore.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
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
            <p className="mt-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2.5">
              {error}
            </p>
          )}

          <div className="mt-10 pt-8 border-t border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <CalendarClock className="w-4 h-4 text-[#0F766E] mt-0.5 shrink-0" />
              <div className="text-xs text-slate-600 leading-relaxed">
                <span className="font-semibold text-slate-900">Lịch bảo dưỡng định kỳ</span> tự động tính ngày đến hạn và nhắc trước.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <FileSpreadsheet className="w-4 h-4 text-[#0F766E] mt-0.5 shrink-0" />
              <div className="text-xs text-slate-600 leading-relaxed">
                <span className="font-semibold text-slate-900">Nhập & xuất Excel (.xlsx)</span> cho danh mục thiết bị, lịch bảo trì và chi phí.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <TrendingUp className="w-4 h-4 text-[#0F766E] mt-0.5 shrink-0" />
              <div className="text-xs text-slate-600 leading-relaxed">
                <span className="font-semibold text-slate-900">Kiểm soát chi phí</span> thực tế so với dự toán theo từng hạng mục kỹ thuật.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-[#0F766E] mt-0.5 shrink-0" />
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
