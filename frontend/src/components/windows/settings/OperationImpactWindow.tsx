import clsx from 'clsx';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { clearImpactLog, selectDossier } from '../../../features/dossier/dossierSlice';
import { FEEDER_LPP } from '../../../services/containerShip';
import type { ImpactResult } from '../../../types/ship';
import { formatNumber } from '../../../utils/math';
import { FormulaStep, SectionTitle, signed, tn } from '../../math/FormulaStep';
import { Button } from '../../ui';

const t = String.raw;
const L = FEEDER_LPP;
const DEG = Math.PI / 180;

const th = 'px-1.5 py-1 text-right font-semibold text-slate-600 dark:text-slate-300';
const td = 'px-1.5 py-0.5 text-right font-mono tabular-nums';

/** Kết quả tính gần đúng theo các công thức "xếp/dỡ/di chuyển vật nhỏ" dựa trên trạng thái trước. */
function approximate(impact: ImpactResult) {
  const { before: b, after: a, loaded, discharged, shifted } = impact;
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

export function OperationImpactWindow() {
  const dispatch = useAppDispatch();
  const dossier = useAppSelector(selectDossier);
  const impact = dossier.impact;

  return (
    <div className="space-y-3">
      {!impact ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Chưa có thao tác nào. Hãy xếp, dỡ hoặc di chuyển container (Sơ đồ xếp dỡ, Bay Plan) hoặc dỡ hàng tại cảng — cửa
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
                  <th className={th}>δΔ (t)</th>
                  <th className={th}>δT_M</th>
                  <th className={th}>δt (chúi)</th>
                  <th className={th}>δKG</th>
                  <th className={th}>δGM₀</th>
                  <th className={th}>φ sau</th>
                </tr>
              </thead>
              <tbody className="text-slate-600 dark:text-slate-300">
                {dossier.impactLog.map((e) => (
                  <tr key={e.opId} className="odd:bg-slate-50 dark:odd:bg-white/[0.02]">
                    <td className="px-1.5 py-0.5 font-mono">{e.opId}</td>
                    <td className="px-1.5 py-0.5">{e.label}</td>
                    <td className={td}>{signed(e.after.displacement - e.before.displacement, 1)}</td>
                    <td className={td}>{signed(e.after.draftMid - e.before.draftMid, 3)}</td>
                    <td className={td}>{signed(e.after.trimByStern - e.before.trimByStern, 3)}</td>
                    <td className={td}>{signed(e.after.kg - e.before.kg, 3)}</td>
                    <td className={clsx(td, e.after.gm - e.before.gm < -0.005 && 'text-rose-600 dark:text-rose-400')}>
                      {signed(e.after.gm - e.before.gm, 3)}
                    </td>
                    <td className={td}>{formatNumber(e.after.heelDeg, 2)}°</td>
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
  const { before: b, after: a, loaded, discharged, shifted } = impact;
  const ap = approximate(impact);
  const small = Math.abs(ap.dW) + ap.ws <= 0.1 * b.displacement;

  const rows: Array<[string, number, number, number, string]> = [
    ['Lượng chiếm nước Δ (t)', b.displacement, a.displacement, 1, ''],
    ['Mớn trung bình T_M (m)', b.draftMid, a.draftMid, 3, ''],
    ['Mớn lái T_A (m)', b.draftStern, a.draftStern, 3, ''],
    ['Mớn mũi T_F (m)', b.draftBow, a.draftBow, 3, ''],
    ['Độ chúi t = T_A − T_F (m)', b.trimByStern, a.trimByStern, 3, '+ chúi lái'],
    ['KG (m)', b.kg, a.kg, 3, ''],
    ['FSC (m)', b.fsc, a.fsc, 3, ''],
    ['KM (m)', b.kmt, a.kmt, 3, 'theo mớn mới'],
    ['GM₀ (m)', b.gm, a.gm, 3, ''],
    ['LCG từ AP (m)', b.lcgFromAP, a.lcgFromAP, 3, ''],
    ['TCG (m)', b.tcg, a.tcg, 4, '+ mạn phải'],
    ['Góc nghiêng φ (°)', b.heelDeg, a.heelDeg, 2, '+ mạn phải'],
    ['Chu kỳ lắc T_φ (s)', b.rollPeriod, a.rollPeriod, 2, ''],
    ['Mạn khô f (m)', b.freeboard, a.freeboard, 3, ''],
  ];

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/[0.05] px-3 py-2">
        <p className="text-[10.5px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Thao tác gần nhất #{impact.opId}</p>
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{impact.label}</p>
        <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
          {loaded.count > 0 && <>Xếp thêm {loaded.count} FEU, {formatNumber(loaded.weight, 1)} t (z̄ = {formatNumber(loaded.vcg, 2)} m, x̄ = {formatNumber(loaded.lcgFromAP, 2)} m, ȳ = {formatNumber(loaded.tcg, 2)} m). </>}
          {discharged.count > 0 && <>Dỡ {discharged.count} FEU, {formatNumber(discharged.weight, 1)} t (z̄ = {formatNumber(discharged.vcg, 2)} m, x̄ = {formatNumber(discharged.lcgFromAP, 2)} m, ȳ = {formatNumber(discharged.tcg, 2)} m). </>}
          {shifted.count > 0 && <>Di chuyển {shifted.count} FEU, {formatNumber(shifted.weight, 1)} t (Δz = {signed(shifted.dz, 2)} m, Δx = {signed(shifted.dx, 2)} m, Δy = {signed(shifted.dy, 2)} m).</>}
          {loaded.count + discharged.count + shifted.count === 0 && 'Không có container nào thay đổi.'}
        </p>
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
                <td className="px-1.5 py-0.5">{label}</td>
                <td className={td}>{formatNumber(before, digits)}</td>
                <td className={td}>{formatNumber(after, digits)}</td>
                <td className={clsx(td, 'font-semibold', Math.abs(delta) >= 0.5 * 10 ** -digits && (delta > 0 ? 'text-sky-700 dark:text-sky-400' : 'text-orange-700 dark:text-orange-400'))}>
                  {signed(delta, digits)}
                </td>
                <td className="px-1.5 py-0.5 text-slate-400">{note}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <section className="space-y-2">
        <SectionTitle>
          Giải thích bằng công thức (lấy trạng thái trước làm cơ sở)
        </SectionTitle>
        {!small && (
          <p className="rounded-md bg-amber-500/10 px-2 py-1 text-[11px] text-amber-800 dark:text-amber-300">
            Khối lượng thay đổi lớn (&gt; 10 % Δ): các công thức “vật nhỏ” chỉ cho xu hướng; dùng cột “Sau” (tính lại từ thủy
            tĩnh) làm kết quả chính thức.
          </p>
        )}
        <p className="text-[10.5px] leading-relaxed text-slate-500 dark:text-slate-400">
          Ký hiệu: w_L — hàng xếp thêm, w_D — hàng dỡ, w_S — hàng di chuyển (Δz, Δx, Δy là độ dời trọng tâm); z, x, y là toạ
          độ trọng tâm nhóm hàng (từ ky, từ AP, + mạn phải). LCF = {formatNumber(ap.lcf, 2)} m từ AP: vật đặt sau LCF (x &lt;
          LCF) làm tàu chúi lái thêm. Giá trị “chính xác” là kết quả tính lại từ thủy tĩnh.
        </p>
        <div className="grid gap-2 lg:grid-cols-2">
          <FormulaStep
            index="a"
            title="Lượng chiếm nước mới"
            formula={t`\Delta_1 = \Delta + \sum w_L - \sum w_D`}
            substitution={t`\Delta_1 = ${tn(b.displacement, 1)} + ${tn(ap.wl, 1)} - ${tn(ap.wd, 1)} = \mathbf{${tn(ap.disp, 1)}\ t}`}
          />
          <FormulaStep
            index="b"
            title="Thay đổi mớn trung bình (chìm/nổi song song)"
            formula={t`\delta T = \dfrac{\sum w_L - \sum w_D}{100\cdot TPC}`}
            substitution={t`\delta T = \dfrac{${tn(ap.dW, 1)}}{100\times ${tn(b.tpc, 2)}} = ${tn(ap.sink, 4)}\ m\quad(\text{chính xác } ${tn(a.draftMid - b.draftMid, 4)}\ m)`}
          />
          <FormulaStep
            index="c"
            title="Chiều cao trọng tâm mới (định lý mômen)"
            formula={t`KG_1 = \dfrac{\Delta\,KG + \sum w_L z - \sum w_D z + \sum w_S\,\Delta z}{\Delta_1}`}
            substitution={t`KG_1 = \dfrac{${tn(b.displacement, 1)}\times ${tn(b.kg, 3)} + ${tn(ap.wl, 1)}\times ${tn(loaded.vcg, 2)} - ${tn(ap.wd, 1)}\times ${tn(discharged.vcg, 2)} + ${tn(ap.ws, 1)}\times(${tn(shifted.dz, 2)})}{${tn(ap.disp, 1)}} = \mathbf{${tn(ap.kg, 3)}\ m}`}
            note={shifted.count > 0 ? `Di chuyển thuần (Δ không đổi): GG₁ = w·Δz/Δ = ${formatNumber((ap.ws * shifted.dz) / b.displacement, 4)} m.` : 'Xếp cao hơn KG → KG tăng; dỡ hàng nằm trên KG → KG giảm.'}
          />
          <FormulaStep
            index="d"
            title="Chiều cao thế vững mới"
            formula={t`GM_{0,1} = KM_1 - KG_1 - FSC_1`}
            substitution={t`GM_{0,1} = ${tn(a.kmt, 3)} - ${tn(ap.kg, 3)} - ${tn(a.fsc, 3)} = \mathbf{${tn(ap.gm, 3)}\ m}\quad(\delta GM_0 = ${tn(ap.gm - b.gm, 3)})`}
            note="KM₁ đọc từ bảng thủy tĩnh tại mớn mới — mớn thay đổi làm KB và BM thay đổi theo."
            tone={ap.gm >= 0.15 ? 'default' : 'bad'}
          />
          <FormulaStep
            index="e"
            title="Thay đổi chúi (mômen quanh LCF)"
            formula={t`\delta t = \dfrac{\sum w_L(LCF - x) - \sum w_D(LCF - x) - \sum w_S\,\Delta x}{100\cdot MCTC}`}
            substitution={[
              t`\delta t = \dfrac{${tn(ap.trimMoment, 0)}}{100\times ${tn(b.mctc, 1)}} = ${tn(ap.dTrim, 4)}\ m\quad(\text{chính xác } ${tn(a.trimByStern - b.trimByStern, 4)}\ m)`,
            ]}
          />
          <FormulaStep
            index="f"
            title="Mớn lái, mớn mũi mới"
            formula={t`T_{A1} = T_A + \delta T + \delta t\,\dfrac{LCF}{L},\qquad T_{F1} = T_F + \delta T - \delta t\,\dfrac{L - LCF}{L}`}
            substitution={[
              t`T_{A1} = ${tn(b.draftStern, 3)} + (${tn(ap.dTA, 4)}) = ${tn(b.draftStern + ap.dTA, 3)}\ m\quad(\text{chính xác } ${tn(a.draftStern, 3)})`,
              t`T_{F1} = ${tn(b.draftBow, 3)} + (${tn(ap.dTF, 4)}) = ${tn(b.draftBow + ap.dTF, 3)}\ m\quad(\text{chính xác } ${tn(a.draftBow, 3)})`,
            ]}
          />
          <FormulaStep
            index="g"
            title="Góc nghiêng mới"
            formula={t`\tan\varphi_1 = \dfrac{\Delta\,TCG + \sum w_L y - \sum w_D y + \sum w_S\,\Delta y}{\Delta_1\cdot GM_{0,1}}`}
            substitution={t`TCG_1 = ${tn(ap.tcg, 4)}\ m\Rightarrow \varphi_1 = \arctan\dfrac{${tn(ap.tcg, 4)}}{${tn(ap.gm, 3)}} = \mathbf{${tn(ap.heel, 2)}^\circ}\quad(\text{chính xác } ${tn(a.heelDeg, 2)}^\circ)`}
          />
          <FormulaStep
            index="h"
            title="Chu kỳ lắc mới"
            formula={t`T_{\varphi 1} = \dfrac{2\,C_1\,B}{\sqrt{GM_{0,1}}}`}
            substitution={t`T_{\varphi 1} = \dfrac{2\times ${tn(a.rollC, 4)}\times 25}{\sqrt{${tn(a.gm, 3)}}} = \mathbf{${tn(a.rollPeriod, 2)}\ s}\quad(T_{\varphi 0} = ${tn(b.rollPeriod, 2)}\ s)`}
          />
        </div>
        <p className="text-[10.5px] leading-relaxed text-slate-500 dark:text-slate-400">
          Quy luật: xếp hàng cao hơn G hoặc dỡ hàng thấp hơn G làm G nâng lên, GM₀ giảm, tàu lắc chậm hơn; xếp phía sau LCF làm
          tàu chúi lái; đặt lệch về một mạn sinh góc nghiêng tỉ lệ nghịch với GM₀. Trạng thái “trước” dùng cùng mức dằn và tỷ
          trọng nước hiện tại để tách riêng ảnh hưởng của hàng.
        </p>
      </section>
    </div>
  );
}
