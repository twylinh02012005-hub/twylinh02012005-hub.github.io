import { useCalmDossier } from '../../../hooks/useCalmStowage';
import clsx from 'clsx';
import { useAppDispatch } from '../../../app/hooks';
import { clearImpactLog } from '../../../features/dossier/dossierSlice';
import { FEEDER_LPP } from '../../../services/shipConstants';
import type { ImpactResult } from '../../../types/ship';
import { isUnstable, UNSTABLE_LABEL } from '../../../services/loadingStability';
import { formatFixed, formatNumber } from '../../../utils/math';
import { FormulaStep, SectionTitle } from '../../math/FormulaStep';
import { tn } from '../../math/tex';
import { Button } from '../../ui';
import { Num } from '../../math/Num';
import { MathText } from '../../math/MathText';

const t = String.raw;
const L = FEEDER_LPP;
const DEG = Math.PI / 180;

const th = 'px-1.5 py-1 text-right font-semibold text-slate-600 dark:text-slate-300';
const td = 'px-1.5 py-0.5 text-right tabular-nums';

/** Kết quả tính gần đúng theo các công thức "xếp/dỡ/di chuyển vật nhỏ" dựa trên trạng thái trước. */
function approximate(impact: ImpactResult) {
  const { base: b, after: a, loaded, discharged, shifted } = impact;
  const wl = loaded.weight;
  const wd = discharged.weight;
  const ws = shifted.weight;
  const dW = wl - wd;
  const disp = b.displacement + dW;
  const sink = dW / (100 * b.tpc);
  const kg = (b.displacement * b.kg + wl * loaded.vcg - wd * discharged.vcg + ws * shifted.dz) / disp;
  const lcf = b.lcfFromAP;
  const trimMoment = wl * (lcf - loaded.lcgFromAP) - wd * (lcf - discharged.lcgFromAP) - ws * shifted.dx;
  const dTrim = trimMoment / (100 * b.mctc);
  const dTA = sink + (dTrim * lcf) / L;
  const dTF = sink - (dTrim * (L - lcf)) / L;
  const gm = a.kmt - kg - a.fsc;
  const tcg = (b.displacement * b.tcg + wl * loaded.tcg - wd * discharged.tcg + ws * shifted.dy) / disp;
  const heel = Math.atan(tcg / Math.max(gm, 0.05)) / DEG;
  return { wl, wd, ws, dW, disp, sink, kg, lcf, trimMoment, dTrim, dTA, dTF, gm, tcg, heel };
}

/** Câu báo két đổi khối lượng cùng thao tác, vd. khi nạp kịch bản; bỏ qua sai lệch làm tròn. */
const tankChange = (name: string, delta: number) =>
  Math.abs(delta) >= 0.05 && `${name} ${delta > 0 ? 'tăng' : 'giảm'} ${formatNumber(Math.abs(delta), 1)} t.`;

export function OperationImpactWindow() {
  const dispatch = useAppDispatch();
  const dossier = useCalmDossier();
  const impact = dossier.impact;

  return (
    <div className="space-y-3">
      {!impact ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Chưa có thao tác nào. Hãy xếp, dỡ hoặc di chuyển container (Sơ đồ xếp dỡ, Mặt cắt bay) hoặc dỡ hàng tại cảng — cửa
          sổ này sẽ cho thấy các thông số ổn định thay đổi ra sao và vì sao.
        </p>
      ) : (
        <ImpactDetail impact={impact} />
      )}

      <section>
        <SectionTitle
          aside={
            dossier.impactLog.length > 0 && (
              <Button variant="ghost" size="sm" onClick={() => dispatch(clearImpactLog())}>
                Xoá nhật ký
              </Button>
            )
          }
        >
          Nhật ký thao tác (thay đổi so với trước thao tác)
        </SectionTitle>
        {dossier.impactLog.length === 0 ? (
          <p className="text-[11px] text-slate-500">Trống.</p>
        ) : (
          <div className="max-h-[240px] overflow-auto rounded-lg border border-slate-200 group-data-[maximized]/window:max-h-none dark:border-white/10">
            <table className="w-full border-collapse text-[11px]">
              <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800">
                <tr>
                  <th className="px-1.5 py-1 text-left font-semibold text-slate-600 dark:text-slate-300">#</th>
                  <th className="px-1.5 py-1 text-left font-semibold text-slate-600 dark:text-slate-300">Thao tác</th>
                  <th className={th}><MathText>δΔ (t)</MathText></th>
                  <th className={th}><MathText>δT_M</MathText></th>
                  <th className={th}><MathText>δt (chúi)</MathText></th>
                  <th className={th}><MathText>δKG</MathText></th>
                  <th className={th}><MathText>δGM₀</MathText></th>
                  <th className={th}><MathText>φ sau</MathText></th>
                </tr>
              </thead>
              <tbody className="text-slate-600 dark:text-slate-300">
                {dossier.impactLog.map((e) => (
                  <tr key={e.opId} className="odd:bg-slate-50 dark:odd:bg-white/[0.02]">
                    <td className="px-1.5 py-0.5 tabular-nums">{e.opId}</td>
                    <td className="px-1.5 py-0.5"><MathText>{e.label}</MathText></td>
                    <td className={td}><Num value={e.after.displacement - e.before.displacement} digits={1} signed fixed /></td>
                    <td className={td}><Num value={e.after.draftMid - e.before.draftMid} digits={3} signed fixed /></td>
                    <td className={td}><Num value={e.after.trimByStern - e.before.trimByStern} digits={3} signed fixed /></td>
                    <td className={td}><Num value={e.after.kg - e.before.kg} digits={3} signed fixed /></td>
                    <td className={clsx(td, e.after.gm - e.before.gm < -0.005 && 'text-rose-600 dark:text-rose-400')}>
                      <Num value={e.after.gm - e.before.gm} digits={3} signed fixed />
                    </td>
                    <td className={td}>{isUnstable(e.after.gm) ? UNSTABLE_LABEL : <Num value={e.after.heelDeg} unit="°" fixed />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function ImpactDetail({ impact }: { impact: ImpactResult }) {
  const { before: b, base, after: a, loaded, discharged, shifted } = impact;
  const ap = approximate(impact);
  const small = Math.abs(ap.dW) + ap.ws <= 0.1 * base.displacement;
  const water = [
    tankChange('Nước dằn', a.ballastWeight - b.ballastWeight),
    tankChange('Nhiên liệu, dầu và nước ngọt', a.consumablesWeight - b.consumablesWeight),
    a.density !== b.density && `Tỷ trọng nước đổi từ ${formatFixed(b.density, 3)} thành ${formatFixed(a.density, 3)} t/m³.`,
  ].filter(Boolean);
  const based = base !== b;

  // Khi GM ≤ 0 góc nghiêng và chu kỳ lắc không xác định: hiện "—".
  const upright = (state: typeof a, value: number) => (isUnstable(state.gm) ? Number.NaN : value);
  const heelNote = isUnstable(a.gm) ? `Sau: ${UNSTABLE_LABEL.toLowerCase()}` : isUnstable(b.gm) ? `Trước: ${UNSTABLE_LABEL.toLowerCase()}` : '+ mạn phải';

  const rows: Array<[string, number, number, number, string]> = [
    ['Lượng chiếm nước Δ (t)', b.displacement, a.displacement, 1, ''],
    ['Mớn trung bình T_M (m)', b.draftMid, a.draftMid, 3, ''],
    ['Mớn lái T_A (m)', b.draftStern, a.draftStern, 3, ''],
    ['Mớn mũi T_F (m)', b.draftBow, a.draftBow, 3, ''],
    ['Độ chúi $t = T_A - T_F$ (m)', b.trimByStern, a.trimByStern, 3, '+ chúi lái'],
    ['KG (m)', b.kg, a.kg, 3, ''],
    ['FSC (m)', b.fsc, a.fsc, 3, ''],
    ['KM (m)', b.kmt, a.kmt, 3, 'theo mớn mới'],
    ['GM₀ (m)', b.gm, a.gm, 3, ''],
    ['LCG từ AP (m)', b.lcgFromAP, a.lcgFromAP, 3, ''],
    ['TCG (m)', b.tcg, a.tcg, 4, '+ mạn phải'],
    ['Góc nghiêng φ (°)', upright(b, b.heelDeg), upright(a, a.heelDeg), 2, heelNote],
    ['Chu kỳ lắc T_φ (s)', upright(b, b.rollPeriod), upright(a, a.rollPeriod), 2, ''],
    ['Mạn khô $f$ (m)', b.freeboard, a.freeboard, 3, ''],
  ];

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/[0.05] px-3 py-2">
        <p className="text-[10.5px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Thao tác gần nhất #{impact.opId}</p>
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100"><MathText>{impact.label}</MathText></p>
        <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
          {loaded.count > 0 && <>Xếp thêm {loaded.count} container, <Num value={loaded.weight} digits={1} unit="t" /> <MathText>(z̄ =</MathText> <Num value={loaded.vcg} unit="m" /><MathText>, x̄ =</MathText> <Num value={loaded.lcgFromAP} unit="m" /><MathText>{', $\\bar y$ ='}</MathText> <Num value={loaded.tcg} unit="m" />). </>}
          {discharged.count > 0 && <>Dỡ {discharged.count} container, <Num value={discharged.weight} digits={1} unit="t" /> <MathText>(z̄ =</MathText> <Num value={discharged.vcg} unit="m" /><MathText>, x̄ =</MathText> <Num value={discharged.lcgFromAP} unit="m" /><MathText>{', $\\bar y$ ='}</MathText> <Num value={discharged.tcg} unit="m" />). </>}
          {shifted.count > 0 && <>Di chuyển {shifted.count} container, <Num value={shifted.weight} digits={1} unit="t" /> <MathText>(Δz =</MathText> <Num value={shifted.dz} unit="m" signed /><MathText>, Δx =</MathText> <Num value={shifted.dx} unit="m" signed /><MathText>, Δy =</MathText> <Num value={shifted.dy} unit="m" signed />).</>}
          {loaded.count + discharged.count + shifted.count === 0 && 'Không có container nào thay đổi.'}
        </p>
        {water.length > 0 && (
          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
            <MathText>{`${water.join(' ')} Tính cả hàng và két, Δ ${a.displacement >= b.displacement ? 'tăng' : 'giảm'} ${formatNumber(Math.abs(a.displacement - b.displacement), 1)} t.`}</MathText>
          </p>
        )}
      </div>

      <table className="w-full border-collapse overflow-hidden rounded-lg border border-slate-200 text-[11px] dark:border-white/10">
        <thead className="bg-slate-100 dark:bg-slate-800">
          <tr>
            <th className="px-1.5 py-1 text-left font-semibold text-slate-600 dark:text-slate-300">Thông số</th>
            <th className={th}>Trước</th>
            <th className={th}>Sau</th>
            <th className={th}>Thay đổi</th>
            <th className="px-1.5 py-1 text-left font-semibold text-slate-600 dark:text-slate-300">Ghi chú</th>
          </tr>
        </thead>
        <tbody className="text-slate-600 dark:text-slate-300">
          {rows.map(([label, before, after, digits, note]) => {
            const delta = after - before;
            return (
              <tr key={label} className="odd:bg-slate-50 dark:odd:bg-white/[0.02]">
                <td className="px-1.5 py-0.5"><MathText>{label}</MathText></td>
                <td className={td}><Num value={before} digits={digits} fixed /></td>
                <td className={td}><Num value={after} digits={digits} fixed /></td>
                <td className={clsx(td, 'font-semibold', Math.abs(delta) >= 0.5 * 10 ** -digits && (delta > 0 ? 'text-sky-700 dark:text-sky-400' : 'text-orange-700 dark:text-orange-400'))}>
                  <Num value={delta} digits={digits} signed fixed />
                </td>
                <td className="px-1.5 py-0.5 text-slate-400"><MathText>{note}</MathText></td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <section className="space-y-2">
        <SectionTitle>
          Giải thích bằng công thức (lấy trạng thái trước làm cơ sở)
        </SectionTitle>
        {based && (
          <p className="text-[11px] text-slate-600 dark:text-slate-300">
            <MathText>{`Két và nước đã đổi cùng lúc với hàng. Các công thức dưới đây tính từ trạng thái trước với két và nước mới (Δ = ${formatNumber(base.displacement, 1)} t, KG = ${formatNumber(base.kg, 3)} m) để chỉ thấy ảnh hưởng của hàng.`}</MathText>
          </p>
        )}
        {!small && (
          <p className="rounded-md bg-amber-500/10 px-2 py-1 text-[11px] text-amber-800 dark:text-amber-300">
            <MathText>Khối lượng thay đổi lớn (&gt; 10 % Δ): các công thức “vật nhỏ” chỉ cho xu hướng; dùng cột “Sau” (tính lại từ thủy
            tĩnh) làm kết quả chính thức.</MathText>
          </p>
        )}
        <p className="text-[10.5px] leading-relaxed text-slate-500 dark:text-slate-400">
          <MathText>Ký hiệu: w_L — hàng xếp thêm, w_D — hàng dỡ, w_S — hàng di chuyển (Δz, Δx, Δy là độ dời trọng tâm); $z$, $x$, $y$ là toạ
          độ trọng tâm nhóm hàng (từ ky, từ AP, + mạn phải). LCF =</MathText> <Num value={ap.lcf} unit="m" /> <MathText>từ AP: vật đặt sau LCF ($x &lt; LCF$) làm tàu chúi lái thêm. Giá trị “chính xác” là kết quả tính lại từ thủy tĩnh.</MathText>
        </p>
        <div className="grid gap-2">
          <FormulaStep
            index="a"
            title="Lượng chiếm nước mới"
            formula={t`\Delta_1 = \Delta + \sum w_L - \sum w_D`}
            substitution={t`\Delta_1 = ${tn(base.displacement, 1)} + ${tn(ap.wl, 1)} - ${tn(ap.wd, 1)} = \mathbf{${tn(ap.disp, 1)}\,\mathrm{t}}`}
          />
          <FormulaStep
            index="b"
            title="Thay đổi mớn trung bình (chìm/nổi song song)"
            formula={t`\delta T = \dfrac{\sum w_L - \sum w_D}{100\cdot TPC}`}
            substitution={t`\delta T = \dfrac{${tn(ap.dW, 1)}}{100\times ${tn(base.tpc, 2)}} = ${tn(ap.sink, 4)}\,\mathrm{m}\quad(\text{chính xác } ${tn(a.draftMid - base.draftMid, 4)}\,\mathrm{m})`}
          />
          <FormulaStep
            index="c"
            title="Chiều cao trọng tâm mới (định lý mômen)"
            formula={t`KG_1 = \dfrac{\Delta\,KG + \sum w_L z - \sum w_D z + \sum w_S\,\Delta z}{\Delta_1}`}
            substitution={t`KG_1 = \dfrac{${tn(base.displacement, 1)}\times ${tn(base.kg, 3)} + ${tn(ap.wl, 1)}\times ${tn(loaded.vcg, 2)} - ${tn(ap.wd, 1)}\times ${tn(discharged.vcg, 2)} + ${tn(ap.ws, 1)}\times(${tn(shifted.dz, 2)})}{${tn(ap.disp, 1)}} = \mathbf{${tn(ap.kg, 3)}\,\mathrm{m}}`}
            note={shifted.count > 0 ? `Di chuyển thuần (Δ không đổi): $GG_1 = w\\,\\Delta z/\\Delta$ = ${formatNumber((ap.ws * shifted.dz) / base.displacement, 4)} m.` : 'Xếp cao hơn KG → KG tăng; dỡ hàng nằm trên KG → KG giảm.'}
          />
          <FormulaStep
            index="d"
            title="Chiều cao thế vững mới"
            formula={t`GM_{0,1} = KM_1 - KG_1 - FSC_1`}
            substitution={t`GM_{0,1} = ${tn(a.kmt, 3)} - ${tn(ap.kg, 3)} - ${tn(a.fsc, 3)} = \mathbf{${tn(ap.gm, 3)}\,\mathrm{m}}\quad(\delta GM_0 = ${tn(ap.gm - base.gm, 3)})`}
            note="KM₁ đọc từ bảng thủy tĩnh tại mớn mới — mớn thay đổi làm KB và BM thay đổi theo."
            tone={ap.gm >= 0.15 ? 'default' : 'bad'}
          />
          <FormulaStep
            index="e"
            title="Thay đổi chúi (mômen quanh LCF)"
            formula={t`\delta t = \dfrac{\sum w_L(LCF - x) - \sum w_D(LCF - x) - \sum w_S\,\Delta x}{100\cdot MCTC}`}
            substitution={[
              t`\delta t = \dfrac{${tn(ap.trimMoment, 0)}}{100\times ${tn(base.mctc, 1)}} = ${tn(ap.dTrim, 4)}\,\mathrm{m}\quad(\text{chính xác } ${tn(a.trimByStern - base.trimByStern, 4)}\,\mathrm{m})`,
            ]}
          />
          <FormulaStep
            index="f"
            title="Mớn lái, mớn mũi mới"
            formula={t`T_{A1} = T_A + \delta T + \delta t\,\dfrac{LCF}{L},\qquad T_{F1} = T_F + \delta T - \delta t\,\dfrac{L - LCF}{L}`}
            substitution={[
              t`T_{A1} = ${tn(base.draftStern, 3)} + (${tn(ap.dTA, 4)}) = ${tn(base.draftStern + ap.dTA, 3)}\,\mathrm{m}\quad(\text{chính xác } ${tn(a.draftStern, 3)})`,
              t`T_{F1} = ${tn(base.draftBow, 3)} + (${tn(ap.dTF, 4)}) = ${tn(base.draftBow + ap.dTF, 3)}\,\mathrm{m}\quad(\text{chính xác } ${tn(a.draftBow, 3)})`,
            ]}
          />
          <FormulaStep
            index="g"
            title="Góc nghiêng mới"
            formula={t`\tan\varphi_1 = \dfrac{\Delta\,TCG + \sum w_L y - \sum w_D y + \sum w_S\,\Delta y}{\Delta_1\cdot GM_{0,1}}`}
            substitution={isUnstable(a.gm) || isUnstable(ap.gm) ? t`GM_{0,1} \le 0 \Rightarrow \text{${UNSTABLE_LABEL}}` : t`TCG_1 = ${tn(ap.tcg, 4)}\,\mathrm{m}\Rightarrow \varphi_1 = \arctan\dfrac{${tn(ap.tcg, 4)}}{${tn(ap.gm, 3)}} = \mathbf{${tn(ap.heel, 2)}^\circ}\quad(\text{chính xác } ${tn(a.heelDeg, 2)}^\circ)`}
          />
          <FormulaStep
            index="h"
            title="Chu kỳ lắc mới"
            formula={t`T_{\varphi 1} = \dfrac{2\,C_1\,B}{\sqrt{GM_{0,1}}}`}
            substitution={isUnstable(a.gm) ? t`GM_{0,1} \le 0 \Rightarrow \text{không xác định}` : t`T_{\varphi 1} = \dfrac{2\times ${tn(a.rollC, 4)}\times 25}{\sqrt{${tn(a.gm, 3)}}} = \mathbf{${tn(a.rollPeriod, 2)}\,\mathrm{s}}\quad(T_{\varphi 0} = ${tn(upright(base, base.rollPeriod), 2)}\,\mathrm{s})`}
          />
        </div>
        <p className="text-[10.5px] leading-relaxed text-slate-500 dark:text-slate-400">
          <MathText>Quy luật: xếp hàng cao hơn G hoặc dỡ hàng thấp hơn G làm G nâng lên, GM₀ giảm, tàu lắc chậm hơn; xếp phía sau LCF làm
          tàu chúi lái; đặt lệch về một mạn sinh góc nghiêng tỉ lệ nghịch với GM₀.</MathText>
        </p>
      </section>
    </div>
  );
}
