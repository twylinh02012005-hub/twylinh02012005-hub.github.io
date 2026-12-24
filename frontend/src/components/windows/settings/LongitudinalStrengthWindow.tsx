import { useCalmDossier } from '../../../hooks/useCalmStowage';
import type { ReactNode } from 'react';
import { LPP } from '../../../services/stowage';
import { STRENGTH_WARN } from '../../../services/safetyAssessment';
import { formatNumber, niceStep } from '../../../utils/math';
import { Num } from '../../math/Num';
import { MathText } from '../../math/MathText';
import { SvgMath } from '../../math/SvgMath';

const PAD_L = 50;
const PAD_R = 10;
const PAD_T = 8;
const PAD_B = 18;
const X_STEP = 20; // khoảng cách vạch dọc (m)

interface Series {
  label: string;
  color: string;
  x: number[];
  y: number[];
  dash?: string;
}

/** Một dòng số liệu: tên bên trái, trị số bên phải. */
function Fact({ label, children, title }: { label: string; children: ReactNode; title?: string }) {
  return <p title={title} className="flex flex-wrap justify-between gap-x-2 tabular-nums"><span>{label}</span><span>{children}</span></p>;
}

/** Một khung: ô số liệu ở trên, đồ thị theo chiều dài tàu (từ lái sang mũi, trục đứng riêng) ở dưới. */
function Plot({ title, unit, series, span, wide, signs, children }: {
  title: string; unit: string; series: Series[]; span: number[]; wide?: boolean;
  /** Ý nghĩa phía dương và phía âm của trục đứng, ghi ở góc đồ thị. */
  signs?: [string, string];
  children?: ReactNode;
}) {
  const [W, H] = wide ? [600, 165] : [320, 200];
  const values = series.flatMap((s) => s.y).concat(0);
  const step = niceStep(Math.max(Math.max(...values) - Math.min(...values), 1e-6));
  const lo = Math.floor(Math.min(...values) / step) * step;
  const hi = Math.ceil(Math.max(...values) / step) * step;
  // Trục ngang chung cho cả ba đồ thị để AP, FP thẳng hàng.
  const from = Math.min(0, ...span);
  const to = Math.max(LPP, ...span);
  const X = (x: number) => PAD_L + ((x - from) / (to - from)) * (W - PAD_L - PAD_R);
  const Y = (y: number) => PAD_T + ((hi - y) / (hi - lo)) * (H - PAD_T - PAD_B);
  const ticks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => (Math.round(lo / step) + i) * step);
  const stations = Array.from({ length: LPP / X_STEP + 1 }, (_, i) => i * X_STEP);
  return (
    // Ba hàng (số liệu, chú giải, hình) dùng chung lưới cha nên thẳng hàng giữa các khung.
    <figure className="row-span-3 grid grid-rows-subgrid gap-y-2 rounded-lg border border-slate-200 p-2.5 dark:border-white/10">
      <div className={`text-[13.2px] leading-snug text-slate-600 dark:text-slate-300 ${wide ? 'flex flex-wrap gap-x-6' : ''}`}>{children}</div>
      <figcaption className="flex flex-wrap content-start items-center gap-x-3 text-[12px] text-slate-600 dark:text-slate-300">
        <b><MathText>{`${title} (${unit})`}</MathText></b>
        {series.filter((s) => s.label).map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1">
            <svg width="16" height="6" aria-hidden><path d="M0 3H16" stroke={s.color} strokeWidth="2" strokeDasharray={s.dash} /></svg>
            {s.label}
          </span>
        ))}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full text-slate-600 dark:text-slate-300" role="img" aria-label={title}>
        {stations.map((x) => (
          <line key={x} x1={X(x)} x2={X(x)} y1={PAD_T} y2={H - PAD_B} stroke="currentColor" strokeWidth="0.5" className="text-slate-300 dark:text-slate-700" />
        ))}
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PAD_L} x2={W - PAD_R} y1={Y(v)} y2={Y(v)} stroke="currentColor" strokeWidth={v === 0 ? 1.2 : 0.5} className={v === 0 ? 'text-slate-400 dark:text-slate-500' : 'text-slate-300 dark:text-slate-700'} />
            <SvgMath x={PAD_L - 4} y={Y(v) + 3} anchor="end">{formatNumber(v, 0)}</SvgMath>
          </g>
        ))}
        {stations.map((x) => (
          <SvgMath key={x} x={X(x)} y={H - 5} anchor="middle">
            {x === 0 ? 'AP' : x === LPP ? 'FP' : `${x} m`}
          </SvgMath>
        ))}
        {signs?.map((text, i) => (
          <text key={text} x={PAD_L + 5} y={i ? H - PAD_B - 5 : PAD_T + 11} fontSize="10" fill="currentColor" className="text-slate-500 dark:text-slate-400">{text}</text>
        ))}
        {series.map((s, index) => (
          <path
            key={index}
            d={s.y.map((v, i) => `${i ? 'L' : 'M'}${X(s.x[i]).toFixed(1)},${Y(v).toFixed(1)}`).join('')}
            fill="none"
            stroke={s.color}
            strokeWidth={1.6}
            strokeDasharray={s.dash}
          />
        ))}
      </svg>
    </figure>
  );
}

/** Tải trọng, lực cắt và mômen uốn dọc trên nước lặng, đối chiếu giới hạn tham chiếu. `stacked`: trong popup, ba khung xếp dọc. */
export function LongitudinalStrengthWindow({ stacked = false }: { stacked?: boolean } = {}) {
  const data = useCalmDossier().strength;
  if (!data) return <p className="text-xs text-slate-500">Chưa cân bằng được trọng lượng và lực nổi để tính sức bền dọc.</p>;

  const peak = data.governing;
  const over = !!peak && peak.usage > 1;
  const near = !!peak && !over && peak.usage > STRENGTH_WARN;
  // Cộng tải trọng phân bố (t/m) theo chiều dài: hai tổng phải bằng nhau khi tàu cân bằng.
  const total = (load: number[]) => load.reduce((sum, v) => sum + v, 0) * (data.position[1] - data.position[0]);
  const bend = (m: number) => (m >= 0 ? 'vồng' : 'võng');
  const at = (x: number) => <>tại <Num value={x} digits={0} unit="m" /></>;
  const tone = over ? 'text-rose-600 dark:text-rose-400' : near ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400';

  return (
    <div className="space-y-3">
      <div className={`grid gap-3 ${stacked ? '' : 'grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))]'}`}>
        <Plot wide={stacked} span={data.position} title="Tải trọng" unit="t/m" series={[
          { label: 'trọng lượng', color: '#e11d48', x: data.centers, y: data.weight },
          { label: 'lực nổi', color: '#0891b2', x: data.centers, y: data.buoyancy, dash: '5 3' },
        ]}>
          <Fact label="Tổng trọng lượng"><b><Num value={total(data.weight)} digits={0} unit="t" /></b></Fact>
          <Fact label="Tổng lực nổi"><b><Num value={total(data.buoyancy)} digits={0} unit="t" /></b></Fact>
        </Plot>
        <Plot wide={stacked} span={data.position} title="Lực cắt" unit="t" series={[{ label: 'lực cắt', color: '#d97706', x: data.position, y: data.shear }]}>
          <Fact label="Lực cắt lớn nhất"><b><Num value={Math.abs(data.maxShear.value)} digits={0} unit="t" /></b> {at(data.maxShear.x)}</Fact>
          <Fact label="So với giới hạn" title="Cần chiều dày tôn vỏ để tính giới hạn lực cắt.">chưa có chiều dày tôn</Fact>
        </Plot>
        <Plot wide={stacked} span={data.position} title="Mômen uốn" unit="t·m" signs={['+ vồng', '− võng']} series={[
          { label: 'mômen', color: '#7c3aed', x: data.position, y: data.moment },
          ...(data.limits ? [
            { label: 'giới hạn', color: '#e11d48', x: data.position, y: data.limitHog, dash: '4 3' },
            { label: '', color: '#e11d48', x: data.position, y: data.limitSag, dash: '4 3' },
          ] : []),
        ]}>
          <Fact label="Mômen lớn nhất"><b><Num value={Math.abs(data.maxMoment.value)} digits={0} unit="t·m" /></b> {bend(data.maxMoment.value)} {at(data.maxMoment.x)}</Fact>
          {peak && (
            <Fact label="So với giới hạn" title={`Vị trí sát giới hạn nhất: ${formatNumber(Math.abs(peak.value), 0)} / ${formatNumber(peak.limit, 0)} t·m ${bend(peak.value)}`}>
              <b className={tone}><Num value={peak.usage * 100} digits={0} unit="%" />, {over ? 'vượt' : near ? 'sát giới hạn' : 'đạt'}</b> {at(peak.x)}
            </Fact>
          )}
        </Plot>
      </div>
      <p className="text-[12px] leading-relaxed text-slate-500 dark:text-slate-400">
        Vị trí tính bằng mét từ đường vuông góc lái AP. Giới hạn dùng để học tập, không thay Loading Manual của tàu. Mômen cho phép <MathText>{'$= 175\\,W_{\\min} - M_{\\text{sóng}}$'}</MathText> theo
        IACS UR S7 và S11, thép thường. UR S11 chỉ quy định vùng <MathText>{'$0{,}4L$'}</MathText> giữa tàu; phần hai đầu là giả thiết của mô hình, lấy theo
        hệ số phân bố mômen sóng. UR S11A cho tàu container đời mới chưa được áp dụng. Trọng lượng tàu không được rải tuyến tính.
      </p>
    </div>
  );
}
