import { Component, type ReactNode } from 'react';

/** three.js báo "Error creating WebGL context" khi trình duyệt tắt WebGL hoặc máy không hỗ trợ. */
const isWebglError = (error: unknown): boolean => /webgl/i.test(error instanceof Error ? error.message : String(error));

/** Thay cho khung 3D khi không vẽ được. Tắt WebGL thì tải lại trang cũng vô ích, nên chỉ cách bật và cách làm việc khi không có hình. */
export function ViewerError({ error }: { error: unknown }) {
  return (
    <div role="alert" className="grid h-full place-items-center overflow-y-auto p-4 text-center text-xs text-slate-600 dark:text-slate-300">
      {isWebglError(error) ? (
        <div className="max-w-md space-y-2">
          <p className="text-sm font-semibold">Trình duyệt không bật được WebGL nên không có hình 3D</p>
          <p>Sơ đồ bay và các bảng tính bên dưới vẫn dùng được. Cẩu chỉ chạy cùng hình 3D: ở mục Tốc độ cần cẩu, chọn Tức thời để hàng lên xuống tàu ngay.</p>
          <p>Để có hình 3D, bật tăng tốc phần cứng (đồ họa) trong cài đặt trình duyệt rồi mở lại trình duyệt, hoặc dùng trình duyệt khác.</p>
        </div>
      ) : (
        <div>
          <p>Không hiển thị được khung 3D. Các bảng khác vẫn dùng được.</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-2 rounded-md bg-cyan-700 px-3 py-1.5 font-semibold text-white">
            Tải lại trang
          </button>
        </div>
      )}
    </div>
  );
}

/** Khung 3D lỗi thì chỉ khung 3D báo lỗi, bảng dưới vẫn chạy. */
export class ViewerBoundary extends Component<{ children: ReactNode }, { failure: { error: unknown } | null }> {
  state: { failure: { error: unknown } | null } = { failure: null };

  static getDerivedStateFromError(error: unknown) {
    return { failure: { error } };
  }

  render() {
    return this.state.failure ? <ViewerError error={this.state.failure.error} /> : this.props.children;
  }
}
