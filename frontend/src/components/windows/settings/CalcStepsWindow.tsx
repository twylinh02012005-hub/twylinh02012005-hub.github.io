import { useCalmDossier } from '../../../hooks/useCalmStowage';
import { useMemo, type ReactNode } from 'react';
import { FEEDER_BEAM as B, FEEDER_DEPTH, FEEDER_LPP as L } from '../../../services/shipConstants';
import { firstRoot } from '../../../services/gzCurve';
import { cargoGzCurve } from '../../../services/loadingStability';
import type { WeightGroup } from '../../../types/ship';
import { Katex } from '../../math/Katex';
import { n, out, p } from '../../math/tex';
import { PassBadge } from '../../math/FormulaStep';
import { Num } from '../../math/Num';
import { MathText } from '../../math/MathText';

const t = String.raw;
const GROUPS: [WeightGroup, string][] = [
  ['lightship', 'Tàu không'],
  ['consumables', 'Nhiên liệu, dầu, nước ngọt'],
  ['ballast', 'Nước dằn'],
  ['cargoHold', 'Container trong hầm'],
  ['cargoDeck', 'Container trên boong'],
];
const ANGLES = [10, 20, 30, 40, 50, 60];

const F = ({ tex }: { tex: string }) => <Katex tex={tex} className="text-[13px]" />;

function Step({ index, title, tex, children }: { index: number; title: string; tex: string[]; children?: ReactNode }) {
  return (
    <li className="formula-block grid grid-cols-[1.75rem_minmax(0,1fr)] py-2">
      <span className="tabular-nums text-sm font-semibold text-cyan-700 dark:text-cyan-300">{index}</span>
      <div className="min-w-0 space-y-1">
        <p className="font-medium text-slate-800 dark:text-slate-100"><MathText>{title}</MathText></p>
        {tex.map((line) => <div key={line} className="overflow-x-auto overflow-y-hidden py-0.5"><F tex={line} /></div>)}
        {children}
      </div>
    </li>
  );
}

/** Tab "Cách tính": từng bước từ trọng lượng đến kết luận, thay số theo trạng thái tải hiện tại. */
export function CalcStepsWindow() {
  const { ops, cargoKn, criteria, weather, strength } = useCalmDossier();
  const curve = useMemo(() => (ops && cargoKn.length ? cargoGzCurve(cargoKn, ops) : null), [ops, cargoKn]);
  if (!ops) return <p className="text-xs text-slate-500">Đang tính trạng thái tải…</p>;

  const rows = GROUPS.map(([group, label]) => {
    const items = ops.items.filter((item) => item.group === group);
    const sum = (f: (item: (typeof items)[number]) => number) => items.reduce((s, item) => s + f(item), 0);
    return {
      label,
      w: sum((i) => i.weight),
      x: sum((i) => i.weight * i.lcgFromAP),
      z: sum((i) => i.weight * i.vcg),
      y: sum((i) => i.weight * i.tcg),
    };
  }).filter((row) => row.w > 0);
  const total = rows.reduce((s, r) => ({ w: s.w + r.w, x: s.x + r.x, z: s.z + r.z, y: s.y + r.y }), { w: 0, x: 0, z: 0, y: 0 });

  const stable = ops.gm > 0.05;
  // Góc GZ = 0. GM âm thì tàu thẳng đứng không bền: tìm góc cân bằng khác 0.
  const equilibrium = curve ? firstRoot(curve.gz, ops.gm > 0 ? 0 : 0.5, curve.maxAngle) : Number.NaN;
  const side = Math.abs(ops.tcg) < 5e-4 ? '' : ops.tcg > 0 ? ' về mạn phải' : ' về mạn trái';
  const passed = criteria.filter((c) => c.pass).length;
  const governing = strength?.governing;

  const th = 'px-2.5 py-1 text-right font-semibold';
  const td = 'px-2.5 py-1 text-right tabular-nums';
  const cells = (r: typeof total) => (
    <>
      <td className={td}><Num value={r.w} digits={1} fixed /></td>
      <td className={td}><Num value={r.x / r.w} fixed /></td>
      <td className={td}><Num value={r.z / r.w} fixed /></td>
      <td className={td}><Num value={r.y / r.w} digits={3} fixed /></td>
      <td className={td}><Num value={r.x} digits={0} fixed /></td>
      <td className={td}><Num value={r.z} digits={0} fixed /></td>
      <td className={td}><Num value={r.y} digits={0} fixed /></td>
    </>
  );

  return (
    <div className="max-w-[920px] text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] border-collapse text-xs [&_tr]:border-b [&_tr]:border-slate-200 dark:[&_tr]:border-white/10">
          <thead>
            <tr>
              <th className="px-2.5 py-1 text-left font-semibold">Khoản mục</th>
              <th className={th}><MathText>$w$ (t)</MathText></th><th className={th}><MathText>LCG (m)</MathText></th><th className={th}><MathText>VCG (m)</MathText></th><th className={th}><MathText>TCG (m)</MathText></th>
              <th className={th}><MathText>{'$w\\cdot LCG$'}</MathText></th><th className={th}><MathText>{'$w\\cdot VCG$'}</MathText></th><th className={th}><MathText>{'$w\\cdot TCG$'}</MathText></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => <tr key={r.label}><td className="px-2.5 py-1">{r.label}</td>{cells(r)}</tr>)}
            <tr className="font-semibold text-slate-900 dark:text-slate-100"><td className="px-2.5 py-1">Tổng</td>{cells(total)}</tr>
          </tbody>
        </table>
      </div>

      <ol className="mt-2 divide-y divide-slate-200 dark:divide-white/10">
        <Step index={1} title="Lượng chiếm nước bằng tổng trọng lượng" tex={[
          t`\Delta = \sum w_i = ${out(ops.displacement, 1, 't')}`,
        ]} />
        <Step index={2} title="Trọng tâm tàu từ tổng mômen" tex={[
          t`KG = \dfrac{\sum w_i\,VCG_i}{\Delta} = \dfrac{${n(total.z, 0)}}{${n(ops.displacement, 1)}} = ${out(ops.kg, 3, 'm')}`,
          t`LCG = \dfrac{\sum w_i\,LCG_i}{\Delta} = \dfrac{${n(total.x, 0)}}{${n(ops.displacement, 1)}} = ${out(ops.lcgFromAP, 3, 'm')}`,
          t`TCG = \dfrac{\sum w_i\,TCG_i}{\Delta} = \dfrac{${n(total.y, 0)}}{${n(ops.displacement, 1)}} = ${out(ops.tcg, 3, 'm')}`,
        ]}>
          <p className="text-xs"><MathText>KG tính từ ky, LCG từ đường vuông góc lái, TCG dương về mạn phải.</MathText></p>
        </Step>
        <Step index={3} title="Thể tích chiếm nước, mớn nước và các yếu tố thủy tĩnh" tex={[
          t`\nabla = \dfrac{\Delta}{\rho} = \dfrac{${n(ops.displacement, 1)}}{${n(ops.density, 3)}} = ${out(ops.volume, 1, 'm³')}\;\Rightarrow\; T = ${out(ops.draftMid, 3, 'm')}`,
          t`KM = KB + BM = ${n(ops.kb, 3)} + ${n(ops.bmt, 3)} = ${out(ops.kmt, 3, 'm')}`,
          t`MCTC = \dfrac{\Delta\,GM_L}{100\,L} = \dfrac{${n(ops.displacement, 1)}\times ${n(ops.gml)}}{100\times ${n(L, 0)}} = ${out(ops.mctc, 1, 't·m/cm')}`,
          t`LCB = ${n(ops.lcbFromAP)}\ \text{m},\quad LCF = ${n(ops.lcfFromAP)}\ \text{m},\quad TPC = ${n(ops.tpc)}\ \text{t/cm}`,
        ]}>
          <p className="text-xs"><MathText>$T$ là mớn tại LCF, tìm từ đường cong thể tích ∇(T) của vỏ tàu.</MathText></p>
        </Step>
        <Step index={4} title="Hiệu chỉnh mặt thoáng trong các két không đầy" tex={[
          t`FSC = \dfrac{\sum FSM}{\Delta} = \dfrac{${n(ops.fsm, 0)}}{${n(ops.displacement, 1)}} = ${out(ops.fsc, 3, 'm')},\qquad FSM = \rho_{l}\,\dfrac{l\,b^3}{12\,n^2}`,
        ]}>
          <p className="text-xs">l, b là chiều dài và chiều rộng mặt thoáng; n là số ngăn chia theo chiều rộng két. Đang có {ops.tanks.filter((x) => x.slack).length} két lưng.</p>
        </Step>
        <Step index={5} title="Chiều cao thế vững" tex={[
          t`GM = KM - (KG + FSC) = ${n(ops.kmt, 3)} - ${n(ops.kgCorr, 3)} = ${out(ops.gm, 3, 'm')}`,
        ]} />
        <Step index={6} title="Hiệu số mớn nước (dương là chúi lái)" tex={[
          t`t = \dfrac{\Delta\,(LCB - LCG)}{100\,MCTC} = \dfrac{${n(ops.displacement, 1)}\times(${n(ops.lcbFromAP, 3)} - ${n(ops.lcgFromAP, 3)})}{100\times ${n(ops.mctc, 1)}} = ${out(ops.trimByStern, 3, 'm')}`,
        ]} />
        <Step index={7} title="Mớn lái và mớn mũi" tex={[
          t`T_A = T + t\,\dfrac{LCF}{L} = ${n(ops.draftMid, 3)} + ${p(ops.trimByStern, 3)}\times\dfrac{${n(ops.lcfFromAP)}}{${n(L, 0)}} = ${out(ops.draftStern, 3, 'm')}`,
          t`T_F = T - t\,\dfrac{L - LCF}{L} = ${n(ops.draftMid, 3)} - ${p(ops.trimByStern, 3)}\times\dfrac{${n(L - ops.lcfFromAP)}}{${n(L, 0)}} = ${out(ops.draftBow, 3, 'm')}`,
        ]} />
        <Step index={8} title="Góc nghiêng cân bằng" tex={[
          stable
            ? t`\tan\varphi \approx \dfrac{TCG}{GM} = \dfrac{${n(ops.tcg, 3)}}{${n(ops.gm, 3)}}\;\Rightarrow\;\varphi \approx ${out(ops.heelDeg, 2, '°')}`
            : t`\tan\varphi \approx \dfrac{TCG}{GM}\quad\text{không dùng được khi GM gần 0 hoặc âm}`,
          ...(curve ? [Number.isFinite(equilibrium)
            ? t`GZ(\varphi) = 0\;\Rightarrow\;|\varphi| = ${out(equilibrium, 2, '°')}`
            : t`GZ(\varphi) = 0\;\Rightarrow\;\text{không có góc cân bằng, tàu có thể lật}`] : []),
        ]}>
          <p className="text-xs">
            {stable
              ? <MathText>{`Dòng đầu dùng cho góc nhỏ${side ? `, tàu nghiêng${side}` : ''}. Dòng sau lấy từ đường cong GZ ở bước 10.`}</MathText>
              : Number.isFinite(equilibrium)
                ? <MathText>{'Khi GM gần 0 hoặc âm, góc tàu nằm lại phải lấy từ đường cong GZ ở bước 10.'}</MathText>
                : <MathText>{'GZ âm ở mọi góc đã tính (bước 10), nên không có mômen hồi phục giữ tàu lại.'}</MathText>}
          </p>
        </Step>
        <Step index={9} title="Chu kỳ lắc ngang (QCVN 21)" tex={[
          t`C = 0{,}373 + 0{,}023\,\dfrac{B}{T} - 0{,}043\,\dfrac{L}{100} = 0{,}373 + 0{,}023\times\dfrac{${n(B, 0)}}{${n(ops.draftMid, 3)}} - 0{,}043\times\dfrac{${n(L, 0)}}{100} = ${n(ops.rollC, 4)}`,
          ops.gm > 0
            ? t`T_r = \dfrac{2\,C\,B}{\sqrt{GM}} = \dfrac{2\times ${n(ops.rollC, 4)}\times ${n(B, 0)}}{\sqrt{${n(ops.gm, 3)}}} = ${out(ops.rollPeriod, 1, 's')}`
            : t`T_r = \dfrac{2\,C\,B}{\sqrt{GM}}\quad\text{không xác định khi GM ≤ 0}`,
        ]}>
          <p className="text-xs"><MathText>GM lớn: tàu lắc nhanh và gắt. GM nhỏ: tàu lắc chậm, dự trữ ổn định ít.</MathText></p>
        </Step>
        {curve && (
          <Step index={10} title="Cánh tay đòn ổn định GZ và tiêu chí IMO 2.2" tex={[
            t`GZ(\varphi) = KN(\varphi) - (KG + FSC)\sin\varphi - |TCG|\cos\varphi`,
            t`GZ(30^\circ) = ${n(curve.kn(30), 3)} - ${n(ops.kgCorr, 3)}\times 0{,}5 - ${n(Math.abs(ops.tcg), 3)}\times 0{,}866 = ${out(curve.gz(30), 3, 'm')}`,
          ]}>
            <div className="overflow-x-auto">
              <table className="border-collapse text-xs">
                <tbody>
                  <tr><th className="py-0.5 pr-3 text-left font-semibold"><MathText>φ</MathText></th>{ANGLES.map((a) => <th key={a} className={th}><Num value={a} digits={0} unit="°" /></th>)}</tr>
                  <tr><th className="py-0.5 pr-3 text-left font-semibold"><MathText>KN (m)</MathText></th>{ANGLES.map((a) => <td key={a} className={td}><Num value={curve.kn(a)} digits={3} fixed /></td>)}</tr>
                  <tr><th className="py-0.5 pr-3 text-left font-semibold"><MathText>GZ (m)</MathText></th>{ANGLES.map((a) => <td key={a} className={td}><Num value={curve.gz(a)} digits={3} fixed /></td>)}</tr>
                </tbody>
              </table>
            </div>
            <ul className="grid gap-x-8 gap-y-1 pt-1 text-xs sm:grid-cols-2">
              {criteria.map((c) => {
                const digits = c.unit === 'm·rad' ? 3 : c.unit === '°' ? 1 : 2;
                return (
                  <li key={c.id} className="flex items-center justify-between gap-2">
                    <span><MathText>{c.label}</MathText>: <b className="tabular-nums"><Num value={c.value} digits={digits} fixed /></b> <MathText>≥</MathText> <Num value={c.required} digits={digits} unit={c.unit} fixed /></span>
                    <PassBadge pass={c.pass} />
                  </li>
                );
              })}
            </ul>
            <p className="text-xs">Đạt {passed}/{criteria.length} <MathText>tiêu chí. Diện tích dưới đường GZ tính bằng quy tắc Simpson.</MathText></p>
          </Step>
        )}
        {weather && (
          <Step index={11} title="Tiêu chuẩn thời tiết QCVN 21" tex={[
            t`l_{w1} = \dfrac{P\,A\,Z}{1000\,g\,\Delta} = \dfrac{${n(weather.windPressure, 0)}\times ${n(weather.windArea, 1)}\times ${n(weather.leverZ)}}{1000\times 9{,}81\times ${n(ops.displacement, 1)}} = ${out(weather.lw1, 4, 'm')},\qquad l_{w2} = 1{,}5\,l_{w1} = ${out(weather.lw2, 4, 'm')}`,
            t`\varphi_0 = ${out(weather.phi0, 1, '°')} \;(\text{giới hạn } ${n(weather.phi0Limit, 1)}^\circ),\qquad \varphi_1 = 109\,k\,X_1 X_2\sqrt{r\,S} = ${n(weather.phi1Exact, 1)}^\circ \to ${out(weather.phi1, 0, '°')}`,
            t`k = ${n(weather.k, 3)},\quad X_1 = ${n(weather.X1, 3)},\quad X_2 = ${n(weather.X2, 3)},\quad r = ${n(weather.r, 3)},\quad S = ${n(weather.s, 3)}`,
            t`a = ${out(weather.areaA, 3, 'm·rad')},\qquad b = ${out(weather.areaB, 3, 'm·rad')}`,
          ]}>
            <p className="flex flex-wrap items-center gap-2 text-xs">{Number.isFinite(weather.areaA) ? <MathText>{'Đạt khi φ₀ không vượt giới hạn và b ≥ a.'}</MathText> : <MathText>{'Đường GZ không cắt cánh tay đòn gió l_w2 nên không tính được diện tích $a$.'}</MathText>} <PassBadge pass={weather.pass} /></p>
          </Step>
        )}
        {strength && governing && (
          <Step index={12} title="Sức bền dọc trên nước lặng" tex={[
            t`F(x) = \int_0^x (w - b)\,dx,\qquad M(x) = \int_0^x F\,dx`,
            t`\dfrac{|M|}{M_{cp}} = \dfrac{${n(Math.abs(governing.value), 0)}}{${n(governing.limit, 0)}} = ${out(governing.usage * 100, 0, '%')}`,
          ]}>
            <p className="flex flex-wrap items-center gap-2 text-xs">
              Mômen {governing.value >= 0 ? 'vồng' : 'võng'} <MathText>(t·m) tại x =</MathText> <Num value={governing.x} digits={1} unit="m" fixed /> từ đường vuông góc lái, nơi sát giới hạn nhất. <PassBadge pass={governing.usage <= 1} />
            </p>
          </Step>
        )}
      </ol>

      <p className="mt-2 border-t border-slate-200 pt-2 text-xs dark:border-white/10">
        Mô hình phục vụ giảng dạy: L = <Num value={L} digits={0} unit="m" fixed />, <MathText>$B =$</MathText> <Num value={B} digits={0} unit="m" fixed />, <MathText>$D =$</MathText> <Num value={FEEDER_DEPTH} digits={0} unit="m" fixed /><MathText>. Thủy tĩnh và KN tính trực tiếp từ
        hình dáng vỏ, không phải hồ sơ ổn định của tàu thật. KN tính với tàu cân bằng mũi lái. Giới hạn mômen là giá trị tham chiếu
        theo IACS UR S11, không thay Loading Manual.</MathText>
      </p>
    </div>
  );
}
