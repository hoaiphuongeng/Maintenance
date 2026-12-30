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
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8">
          <div className="flex items-center gap-3 text-red-700 mb-4">
            <AlertTriangle className="w-6 h-6 shrink-0" />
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
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs font-mono text-slate-700 break-words mb-6">
            {this.state.message}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Tải lại trang
            </button>
            {this.state.isQuota && (
              <a
                href={upgradeUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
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
