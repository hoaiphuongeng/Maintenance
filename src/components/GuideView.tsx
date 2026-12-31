import { useEffect, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Database,
  ExternalLink,
  Github,
  RefreshCw,
  Settings,
  Smartphone,
} from 'lucide-react';
import { FIREBASE_CONSOLE_INFO } from '../firebase';
import type { AppSettings } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface GuideViewProps {
  settings: AppSettings | null;
  onSaveSettings: (resortName: string, monthlyBudget: number, alertLeadDays: number) => Promise<void>;
}

function CopyBlock({ label, code }: { label: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard fallback
    }
  };

  return (
    <div className="border border-slate-200/80 rounded-[18px] overflow-hidden shadow-xs">
      <div className="flex items-center justify-between px-4 py-2.5 bg-[#F2F2F7] border-b border-slate-200/70">
        <span className="text-xs font-semibold text-slate-600">{label}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007AFF] hover:underline cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Đã sao chép' : 'Sao chép'}
        </button>
      </div>
      <pre className="p-4 text-xs font-mono text-slate-800 bg-white overflow-x-auto leading-relaxed">
        {code}
      </pre>
    </div>
  );
}

export function GuideView({ settings, onSaveSettings }: GuideViewProps) {
  const [resortName, setResortName] = useState(settings?.resortName || 'Resort Kỹ Thuật');
  const [monthlyBudget, setMonthlyBudget] = useState(settings?.monthlyBudget || 80000000);
  const [alertLeadDays, setAlertLeadDays] = useState(settings?.alertLeadDays || 7);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    if (!settings) return;
    setResortName(settings.resortName || 'Resort Kỹ Thuật');
    setMonthlyBudget(settings.monthlyBudget || 80000000);
    setAlertLeadDays(settings.alertLeadDays || 7);
  }, [settings?.resortName, settings?.monthlyBudget, settings?.alertLeadDays]);

  const handleSubmitSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      await onSaveSettings(
        resortName.trim() || 'Resort Kỹ Thuật',
        Math.max(0, Number(monthlyBudget) || 0),
        Math.max(1, Math.min(90, Number(alertLeadDays) || 7))
      );
      setSavedMsg('Đã lưu cài đặt workspace lên Firestore.');
    } finally {
      setSaving(false);
    }
  };

  const firestoreConsoleUrl = `https://console.firebase.google.com/project/${FIREBASE_CONSOLE_INFO.projectId}/firestore/databases/${FIREBASE_CONSOLE_INFO.databaseId}/data`;

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Mobile PWA Install Card */}
      <section className="rounded-[24px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-br from-[#007AFF]/[0.12] via-white to-white border border-[#007AFF]/20 shadow-[0_10px_28px_-12px_rgba(0,122,255,0.22),0_2px_6px_rgba(15,23,42,0.03)]">
        <div className="space-y-1.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[13px] bg-gradient-to-br from-[#007AFF] to-[#38BDF8] shadow-[0_6px_16px_-6px_rgba(0,122,255,0.5)] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5 text-white" />
            </div>
            <h2 className="text-base font-bold font-display text-slate-900">
              Cài đặt ứng dụng trên điện thoại (PWA)
            </h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Đưa ResortCare ra màn hình chính iPhone hoặc Android để mở toàn màn hình, thao tác nhanh bằng một tay và hỗ trợ bộ nhớ đệm khi sóng yếu.
          </p>
        </div>
        <div className="shrink-0">
          <PWAInstallButton variant="card" />
        </div>
      </section>

      {/* Workspace Settings */}
      <section className="ios-card p-5 sm:p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-[13px] bg-gradient-to-br from-[#475569] to-[#64748B] flex items-center justify-center shrink-0">
            <Settings className="w-5 h-5 text-white" />
          </div>
          <h2 className="text-base font-bold font-display text-slate-900">
            Cấu hình khu nghỉ dưỡng
          </h2>
        </div>

        <form onSubmit={handleSubmitSettings} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tên Resort / Đơn vị
            </label>
            <input
              type="text"
              value={resortName}
              onChange={(e) => setResortName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Ngân sách tháng (VND)
            </label>
            <input
              type="number"
              min={0}
              step={1000000}
              value={monthlyBudget}
              onChange={(e) => setMonthlyBudget(Number(e.target.value) || 0)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Cảnh báo trước hạn (ngày)
            </label>
            <input
              type="number"
              min={1}
              max={90}
              value={alertLeadDays}
              onChange={(e) => setAlertLeadDays(Number(e.target.value) || 7)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-3 flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="px-5 min-h-[42px] text-sm font-semibold text-white bg-gradient-to-b from-[#0A84FF] to-[#007AFF] hover:from-[#007AFF] hover:to-[#0066D6] disabled:opacity-60 rounded-full shadow-[0_6px_16px_-6px_rgba(0,122,255,0.5)] cursor-pointer"
            >
              {saving ? 'Đang lưu...' : 'Lưu cấu hình'}
            </button>
            {savedMsg && <span className="text-xs text-emerald-700 font-semibold">{savedMsg}</span>}
          </div>
        </form>
      </section>

      {/* Firebase Connection Info */}
      <section className="ios-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[13px] bg-gradient-to-br from-[#FF9500] to-[#FBBF24] flex items-center justify-center shrink-0">
              <Database className="w-5 h-5 text-white" />
            </div>
            <h2 className="text-base font-bold font-display text-slate-900">
              1. Cấu hình Firebase & Firestore Database
            </h2>
          </div>
          <a
            href={firestoreConsoleUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007AFF] hover:underline whitespace-nowrap"
          >
            Mở Firestore Console
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-[#F2F2F7] rounded-[18px] p-4 text-xs">
          <div>
            <p className="text-slate-500">Project ID</p>
            <p className="font-mono font-semibold text-slate-900 mt-1 break-all">
              {FIREBASE_CONSOLE_INFO.projectId}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Firestore Database ID</p>
            <p className="font-mono font-semibold text-slate-900 mt-1 break-all">
              {FIREBASE_CONSOLE_INFO.databaseId}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Auth Domain</p>
            <p className="font-mono font-semibold text-slate-900 mt-1 break-all">
              {FIREBASE_CONSOLE_INFO.authDomain}
            </p>
          </div>
        </div>

        <ol className="list-decimal list-inside text-sm text-slate-700 space-y-2 leading-relaxed">
          <li>
            Trong <strong>Firebase Console → Authentication → Sign-in method</strong>, đảm bảo nhà
            cung cấp <strong>Google</strong> đã được bật.
          </li>
          <li>
            Trong <strong>Authentication → Settings → Authorized domains</strong>, thêm tên miền
            triển khai (ví dụ <code className="font-mono text-xs bg-slate-100 px-1 rounded">localhost</code>,{' '}
            <code className="font-mono text-xs bg-slate-100 px-1 rounded">*.vercel.app</code>).
          </li>
          <li>
            File quy tắc bảo mật <code className="font-mono text-xs bg-slate-100 px-1 rounded">firestore.rules</code>{' '}
            và lược đồ <code className="font-mono text-xs bg-slate-100 px-1 rounded">firebase-blueprint.json</code>{' '}
            đã sẵn sàng ở thư mục gốc của mã nguồn.
          </li>
        </ol>

        <CopyBlock
          label="Triển khai Firestore Security Rules bằng CLI"
          code={`npm install -g firebase-tools
firebase login
firebase use ${FIREBASE_CONSOLE_INFO.projectId}
firebase deploy --only firestore:rules`}
        />
      </section>

      {/* GitHub Sync Guide */}
      <section className="ios-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[13px] bg-gradient-to-br from-[#5856D6] to-[#818CF8] flex items-center justify-center shrink-0">
            <Github className="w-5 h-5 text-white" />
          </div>
          <h2 className="text-base font-bold font-display text-slate-900">
            2. Đưa mã nguồn lên GitHub & Triển khai Web
          </h2>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          Bạn có thể dùng trực tiếp <strong>nút GitHub</strong> hiển thị ở cuối khung chat để liên kết và đẩy toàn bộ mã nguồn lên repository GitHub chỉ trong vài giây, hoặc thực hiện thủ công bằng lệnh Git bên dưới:
        </p>

        <CopyBlock
          label="Đẩy mã nguồn thủ công lên GitHub"
          code={`git init
git add .
git commit -m "feat: ResortCare CMMS with Firestore & Excel import"
git branch -M main
git remote add origin https://github.com/<tai-khoan>/<ten-repo>.git
git push -u origin main`}
        />

        <CopyBlock
          label="Chạy kiểm thử cục bộ & Build triển khai (Vercel / Netlify)"
          code={`npm install
npm run dev       # Chạy tại http://localhost:3000
npm run build     # Build thư mục dist/ cho Vercel hoặc Netlify`}
        />

        <p className="text-xs text-slate-500 leading-relaxed">
          Lưu ý bảo mật: Hãy rà soát lại file <code className="font-mono">firestore.rules</code> và kiểm tra danh sách email quản trị trước khi chia sẻ ứng dụng rộng rãi cho nhiều phòng ban.
        </p>
      </section>

      {/* Cloudflare Pages Auto-Deploy Guide */}
      <section className="ios-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[13px] bg-gradient-to-br from-[#0284C7] to-[#38BDF8] flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5 text-white" />
            </div>
            <h2 className="text-base font-bold font-display text-slate-900">
              3. Tự động cập nhật Cloudflare Pages khi đẩy lên GitHub
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#007AFF]/[0.1] text-[#007AFF] text-[11px] font-semibold font-mono">
            <RefreshCw className="w-3 h-3" />
            Bản hiện tại: {typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : 'dev'}
          </span>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          Dự án đã cấu hình sẵn workflow <code className="font-mono text-xs bg-slate-100 px-1 rounded">.github/workflows/cloudflare-deploy.yml</code>, file <code className="font-mono text-xs bg-slate-100 px-1 rounded">public/_headers</code> và <code className="font-mono text-xs bg-slate-100 px-1 rounded">version.json</code>. Mỗi khi bạn đẩy code mới lên nhánh <code className="font-mono text-xs bg-slate-100 px-1 rounded">main</code> trên GitHub, Cloudflare Pages sẽ tự động build & phát hành, đồng thời tất cả thiết bị đang đăng nhập sẽ tự nhận bản cập nhật mới và đồng bộ dữ liệu Firestore tức thì.
        </p>

        <ol className="list-decimal list-inside text-sm text-slate-700 space-y-2 leading-relaxed">
          <li>
            Trong <strong>Cloudflare Dashboard → Workers & Pages → Create → Pages</strong>, tạo dự án (hoặc kết nối trực tiếp repo GitHub với Build command <code className="font-mono text-xs bg-slate-100 px-1 rounded">npm run build</code> và Output directory <code className="font-mono text-xs bg-slate-100 px-1 rounded">dist</code>).
          </li>
          <li>
            Nếu dùng GitHub Actions tự động triển khai, vào <strong>GitHub Repo → Settings → Secrets and variables → Actions</strong> và thêm 3 Secret bên dưới.
          </li>
          <li>
            Vào <strong>Firebase Console → Authentication → Settings → Authorized domains</strong>, thêm tên miền <code className="font-mono text-xs bg-slate-100 px-1 rounded">*.pages.dev</code> (hoặc tên miền riêng Cloudflare) để đăng nhập Google hoạt động bình thường.
          </li>
        </ol>

        <CopyBlock
          label="3 GitHub Actions Secrets cần khai báo"
          code={`CLOUDFLARE_API_TOKEN=      # API Token có quyền Cloudflare Pages: Edit
CLOUDFLARE_ACCOUNT_ID=     # Account ID ở góc phải Cloudflare Dashboard
CLOUDFLARE_PROJECT_NAME=   # Tên dự án Cloudflare Pages của bạn`}
        />

        <p className="text-xs text-slate-500 leading-relaxed">
          Dữ liệu nghiệp vụ (thiết bị, hồ sơ ảnh, lịch bảo dưỡng, cảnh báo, chi phí, cài đặt) luôn tự động đồng bộ thời gian thực qua Firestore đến mọi thiết bị đang đăng nhập mà không cần tải lại trang.
        </p>
      </section>
    </div>
  );
}
