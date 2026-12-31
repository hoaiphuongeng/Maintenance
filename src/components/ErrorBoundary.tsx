import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { FIREBASE_CONSOLE_INFO } from '../firebase';

interface State {
  hasError: boolean;
  message: string;
  isQuota: boolean;
  isPermission: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isQuota: false,
      isPermission: false,
    };
  }

  static getDerivedStateFromError(error: Error): State {
    const raw = error?.message || 'Đã xảy ra lỗi không xác định.';
    let parsedMsg = raw;
    try {
      const obj = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
      if (obj.error) {
        parsedMsg = `${obj.operationType || 'thao tác'} tại ${obj.path || 'Firestore'}: ${obj.error}`;
      }
    } catch {
      // plain error string
    }
    const lower = raw.toLowerCase();
    return {
      hasError: true,
      message: parsedMsg,
      isQuota: lower.includes('quota exceeded'),
      isPermission: lower.includes('permission') || lower.includes('insufficient'),
    };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const upgradeUrl = `https://console.firebase.google.com/project/${FIREBASE_CONSOLE_INFO.projectId}/firestore/databases/${FIREBASE_CONSOLE_INFO.databaseId}/data?openUpgradeDialog=true`;

    return (
      <div className="min-h-screen ios-canvas flex items-center justify-center p-5">
        <div className="max-w-lg w-full ios-card p-7 sm:p-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-[14px] bg-gradient-to-br from-[#FF3B30] to-[#FB7185] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-lg font-bold font-display text-slate-900">
              Không thể tải dữ liệu
            </h1>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed mb-4">
            {this.state.isQuota
              ? 'Dự án Firestore đã chạm giới hạn hạn mức miễn phí trong ngày (đặt lại vào nửa đêm giờ Thái Bình Dương).'
              : this.state.isPermission
                ? 'Tài khoản hiện tại không đủ quyền truy cập hoặc chưa xác minh email Google.'
                : 'Hệ thống gặp sự cố khi đồng bộ với Firestore.'}
          </p>
          <div className="bg-[#F2F2F7] rounded-[16px] p-3.5 text-xs font-mono text-slate-700 break-words mb-6">
            {this.state.message}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-b from-[#0A84FF] to-[#007AFF] hover:from-[#007AFF] hover:to-[#0066D6] rounded-full shadow-[0_6px_16px_-6px_rgba(0,122,255,0.5)] transition-all whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Tải lại trang
            </button>
            {this.state.isQuota && (
              <a
                href={upgradeUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center px-5 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-full transition-colors whitespace-nowrap"
              >
                Mở bảng hạn mức Firebase
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }
}
