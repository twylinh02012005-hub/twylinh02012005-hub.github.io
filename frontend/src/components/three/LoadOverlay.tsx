import { Loader2, TriangleAlert } from 'lucide-react';

/** Lớp phủ khi đang nạp mô hình hoặc nạp không được. */
export function LoadOverlay({ error }: { error: string | null }) {
  return (
    <div className="absolute inset-0 grid place-items-center bg-slate-950/35">
      {error ? (
        <div className="max-w-sm rounded-xl border border-rose-500/30 bg-rose-950/70 p-4 text-center text-xs text-rose-100">
          <TriangleAlert className="mx-auto mb-2 size-5 text-rose-400" />
          <p className="font-semibold">Không nạp được mô hình</p>
          <p className="mt-1 break-words opacity-80">{error}</p>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-full bg-slate-950/70 px-4 py-2 text-xs text-slate-200">
          <Loader2 className="size-4 animate-spin text-cyan-400" />
          Đang nạp mô hình và dựng vỏ tàu…
        </div>
      )}
    </div>
  );
}
