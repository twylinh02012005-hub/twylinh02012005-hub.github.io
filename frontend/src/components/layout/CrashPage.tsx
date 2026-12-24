import { discardSession } from '../../features/stowage/session';

/** Thay cho trang lỗi mặc định khi giao diện không vẽ được. */
export function CrashPage() {
  const restart = () => {
    discardSession();
    window.location.reload();
  };
  return (
    <div role="alert" className="grid h-screen place-items-center bg-slate-100 p-6 text-center text-slate-800 dark:bg-slate-950 dark:text-slate-100">
      <div className="max-w-md">
        <h1 className="text-base font-semibold">Chương trình gặp lỗi và phải dừng</h1>
        <p className="mt-2 text-sm">Tải lại trang để làm tiếp. Nếu lỗi vẫn còn, mở lại với tàu chưa có hàng. Các phương án đã lưu không bị xóa.</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2 text-sm">
          <button type="button" onClick={() => window.location.reload()} className="rounded-md bg-cyan-700 px-3 py-1.5 font-semibold text-white">Tải lại trang</button>
          <button type="button" onClick={restart} className="rounded-md border border-slate-400 px-3 py-1.5">Mở lại với tàu chưa có hàng</button>
        </div>
      </div>
    </div>
  );
}
