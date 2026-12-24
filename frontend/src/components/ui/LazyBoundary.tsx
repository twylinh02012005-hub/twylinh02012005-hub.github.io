import { Loader2 } from 'lucide-react';
import { Component, Suspense, type ReactNode } from 'react';

/** Mất mạng hoặc trang vừa cập nhật làm tệp mã không tải được: báo tại chỗ, phần còn lại của trang vẫn chạy. */
class LoadErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="grid h-full min-h-24 place-items-center p-4 text-center text-xs text-slate-600 dark:text-slate-300">
        <div>
          <p>Không hiển thị được phần này.</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-2 rounded-md bg-cyan-700 px-3 py-1.5 font-semibold text-white">
            Tải lại trang
          </button>
        </div>
      </div>
    );
  }
}

/** Vùng chứa thành phần tải theo nhu cầu: hiện vòng chờ khi đang tải và thông báo khi tải lỗi. */
export function LazyBoundary({ children, label = 'Đang tải…' }: { children: ReactNode; label?: string }) {
  return (
    <LoadErrorBoundary>
      <Suspense
        fallback={
          <div role="status" className="flex h-full min-h-24 items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Loader2 className="size-4 animate-spin text-cyan-500" />
            {label}
          </div>
        }
      >
        {children}
      </Suspense>
    </LoadErrorBoundary>
  );
}
