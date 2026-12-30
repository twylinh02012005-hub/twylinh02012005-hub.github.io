import { useCalmDossier } from '../../../hooks/useCalmStowage';
import { STRENGTH_WARN } from '../../../services/safetyAssessment';
import { formatNumber } from '../../../utils/math';
import { MathText } from '../../math/MathText';
import { Num } from '../../math/Num';
import { Fact, StrengthPlot } from './strength/StrengthPlot';

/** Tải trọng, lực cắt và mômen uốn dọc trên nước lặng, đối chiếu giới hạn tham chiếu. `stacked`: trong popup, ba khung xếp dọc. */
export function LongitudinalStrengthWindow({ stacked = false }: { stacked?: boolean } = {}) {
  const data = useCalmDossier().strength;
  if (!data) return <p className="text-xs text-slate-600 dark:text-slate-400">Chưa cân bằng được trọng lượng và lực nổi để tính sức bền dọc.</p>;

  const peak = data.governing;
  const over = !!peak && peak.usage > 1;
  const near = !!peak && !over && peak.usage > STRENGTH_WARN;
  // Cộng tải trọng phân bố (t/m) theo chiều dài: hai tổng phải bằng nhau khi tàu cân bằng.
  const total = (load: number[]) => load.reduce((sum, v) => sum + v, 0) * (data.position[1] - data.position[0]);
  const bend = (m: number) => (m >= 0 ? 'vồng' : 'võng');
  const at = (x: number) => <>tại <Num value={x} digits={0} unit="m" /></>;
  const tone = over ? 'text-rose-700 dark:text-rose-400' : near ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400';

  return (
    <div className="space-y-3">
      <div className={`grid gap-3 ${stacked ? '' : 'grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))]'}`}>
        <StrengthPlot wide={stacked} span={data.position} title="Tải trọng" unit="t/m" series={[
          { label: 'trọng lượng', color: '#e11d48', x: data.centers, y: data.weight },
          { label: 'lực nổi', color: '#0891b2', x: data.centers, y: data.buoyancy, dash: '5 3' },
        ]}>
          <Fact label="Tổng trọng lượng"><b><Num value={total(data.weight)} digits={0} unit="t" /></b></Fact>
          <Fact label="Tổng lực nổi"><b><Num value={total(data.buoyancy)} digits={0} unit="t" /></b></Fact>
        </StrengthPlot>
        <StrengthPlot wide={stacked} span={data.position} title="Lực cắt" unit="t" series={[{ label: 'lực cắt', color: '#d97706', x: data.position, y: data.shear }]}>
          <Fact label="Lực cắt lớn nhất"><b><Num value={Math.abs(data.maxShear.value)} digits={0} unit="t" /></b> {at(data.maxShear.x)}</Fact>
          <Fact label="So với giới hạn" title="Cần chiều dày tôn vỏ để tính giới hạn lực cắt.">chưa có chiều dày tôn</Fact>
        </StrengthPlot>
        <StrengthPlot wide={stacked} span={data.position} title="Mômen uốn" unit="t·m" signs={['+ vồng', '− võng']} series={[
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
        </StrengthPlot>
      </div>
      <p className="text-[12.5px] leading-relaxed text-slate-600 dark:text-slate-300">
        Vị trí tính bằng mét từ đường vuông góc lái AP. Giới hạn dùng để học tập, không thay Loading Manual của tàu. Mômen cho phép <MathText>{'$= 175\\,W_{\\min} - M_{\\text{sóng}}$'}</MathText> theo
        IACS UR S7 và S11, thép thường. UR S11 chỉ quy định vùng <MathText>{'$0{,}4L$'}</MathText> giữa tàu; phần hai đầu là giả thiết của mô hình, lấy theo
        hệ số phân bố mômen sóng. UR S11A cho tàu container đời mới chưa được áp dụng. Trọng lượng tàu không được rải tuyến tính.
      </p>
    </div>
  );
}
