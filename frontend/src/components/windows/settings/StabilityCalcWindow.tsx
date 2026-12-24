import { useCalmDossier } from '../../../hooks/useCalmStowage';
import { useMemo } from 'react';
import { useUi, type CalcTab } from '../../../features/ui/uiSlice';
import { FEEDER_BEAM, FEEDER_DEPTH, FEEDER_LPP } from '../../../services/shipConstants';
import { cargoGzCurve, isUnstable, K_TABLE, LIGHTSHIP, S_TABLE, UNSTABLE_LABEL, WEATHER, X1_TABLE, X2_TABLE } from '../../../services/loadingStability';
import { firstRoot, maxOf, simpson } from '../../../services/gzCurve';
import type { OpsResult } from '../../../types/ship';
import { formatNumber } from '../../../utils/math';
import { GzChart } from '../../charts/GzChart';
import { FormulaStep, PassBadge, SectionTitle } from '../../math/FormulaStep';
import { tn } from '../../math/tex';
import { SegmentedControl } from '../../ui';
import { Num } from '../../math/Num';
import { MathText } from '../../math/MathText';

const t = String.raw;
const L = FEEDER_LPP;
const B = FEEDER_BEAM;

const th = 'px-1.5 py-1 text-right font-semibold text-slate-600 dark:text-slate-300';
const td = 'px-1.5 py-0.5 text-right tabular-nums';

/** `stacked`: trong popup, bảng tiêu chí GZ và thời tiết nằm dưới đồ thị. */
export function StabilityCalcWindow({ initialTab = 'weights', stacked = false }: { initialTab?: CalcTab; stacked?: boolean } = {}) {
  const dossier = useCalmDossier();
  const [calcTab, setTab] = useUi('calcTab');
  const ops = dossier.ops;
  const showSubtabs = initialTab === 'weights';
  const tab = showSubtabs ? calcTab : initialTab;

  const curve = useMemo(
    () => (ops && dossier.cargoKn.length > 0 ? cargoGzCurve(dossier.cargoKn, ops) : null),
    [ops, dossier.cargoKn],
  );

  if (!ops) {
    return <p className="text-xs text-slate-500">Chưa có trạng thái xếp hàng để tính.</p>;
  }

  return (
    <div className="space-y-3">
      {showSubtabs && <SegmentedControl<CalcTab>
        value={tab}
        options={[
          { value: 'weights', label: '1. Trọng tâm' },
          { value: 'draft', label: '2. Mớn & chúi' },
          { value: 'initial', label: '3. GM & lắc' },
          { value: 'gz', label: '4. GZ & IMO' },
          { value: 'weather', label: '5. Thời tiết' },
          { value: 'small', label: '6. Góc nhỏ' },
        ]}
        onChange={setTab}
      />}
      {tab === 'weights' && <WeightsTab ops={ops} />}
      {tab === 'draft' && <DraftTab ops={ops} />}
      {tab === 'initial' && <InitialTab ops={ops} />}
      {tab === 'gz' && curve && <GzTab ops={ops} curve={curve} stacked={stacked} />}
      {tab === 'weather' && curve && <WeatherTab ops={ops} curve={curve} stacked={stacked} />}
      {tab === 'small' && curve && <SmallTab ops={ops} />}
      {(tab === 'gz' || tab === 'weather' || tab === 'small') && !curve && (
        <p className="text-xs text-slate-500"><MathText>Đang tính đường cong KN…</MathText></p>
      )}
    </div>
  );
}

/* ====================================================================== */
/*  1. Bảng trọng lượng & trọng tâm                                       */
/* ====================================================================== */

export function WeightsTab({ ops }: { ops: OpsResult }) {
  const [showTanks, setShowTanks] = useUi('calcTanksOpen');
  const [showWeights, setShowWeights] = useUi('calcWeightsOpen');
  const [showFormulas, setShowFormulas] = useUi('calcFormulasOpen');
  const sumW = ops.displacement;
  const sumWz = ops.items.reduce((s, i) => s + i.weight * i.vcg, 0);
  const sumWx = ops.items.reduce((s, i) => s + i.weight * i.lcgFromAP, 0);
  const sumWy = ops.items.reduce((s, i) => s + i.weight * i.tcg, 0);

  return (
    <div className="space-y-3">
      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        <MathText>Toạ độ: $z$ (VCG) đo từ đường cơ bản (ky), $x$ (LCG) đo từ đường vuông góc lái AP, $y$ (TCG) dương về mạn phải. Hàng
        được gộp theo bay và vùng (hầm/boong); mỗi container 40′ có trọng tâm tại giữa khối.</MathText>
      </p>
      <button type="button" className="text-left text-xs font-semibold text-slate-700 dark:text-slate-200" onClick={() => setShowWeights(!showWeights)}>{showWeights ? '▾' : '▸'} Bảng trọng lượng và trọng tâm</button>
      {showWeights && <div className="max-h-[320px] overflow-auto rounded-lg border border-slate-200 group-data-[maximized]/window:max-h-none dark:border-white/10">
        <table className="w-full border-collapse text-[11px]">
          <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800">
            <tr>
              <th className="px-1.5 py-1 text-left font-semibold text-slate-600 dark:text-slate-300">Hạng mục</th>
              <th className={th}><MathText>$w$ (t)</MathText></th>
              <th className={th}><MathText>LCG (m)</MathText></th>
              <th className={th}><MathText>VCG (m)</MathText></th>
              <th className={th}><MathText>TCG (m)</MathText></th>
              <th className={th}><MathText>{'$w\\cdot LCG$'}</MathText></th>
              <th className={th}><MathText>{'$w\\cdot VCG$'}</MathText></th>
              <th className={th}><MathText>{'$w\\cdot TCG$'}</MathText></th>
            </tr>
          </thead>
          <tbody className="text-slate-600 dark:text-slate-300">
            {ops.items.map((item) => (
              <tr key={item.id} className="odd:bg-slate-50 dark:odd:bg-white/[0.02]">
                <td className="px-1.5 py-0.5">
                  <MathText>{item.label}</MathText>
                  {item.count ? <span className="text-slate-400"> ({item.count})</span> : null}
                </td>
                <td className={td}><Num value={item.weight} digits={1} fixed /></td>
                <td className={td}><Num value={item.lcgFromAP} fixed /></td>
                <td className={td}><Num value={item.vcg} fixed /></td>
                <td className={td}><Num value={item.tcg} fixed /></td>
                <td className={td}><Num value={item.weight * item.lcgFromAP} digits={0} fixed /></td>
                <td className={td}><Num value={item.weight * item.vcg} digits={0} fixed /></td>
                <td className={td}><Num value={item.weight * item.tcg} digits={0} fixed /></td>
              </tr>
            ))}
          </tbody>
          <tfoot className="sticky bottom-0 bg-slate-100 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <tr>
              <td className="px-1.5 py-1">Tổng <MathText>{'$\\Sigma$'}</MathText></td>
              <td className={td}><Num value={sumW} digits={1} fixed /></td>
              <td className={td}><Num value={ops.lcgFromAP} digits={3} fixed /></td>
              <td className={td}><Num value={ops.kg} digits={3} fixed /></td>
              <td className={td}><Num value={ops.tcg} digits={3} fixed /></td>
              <td className={td}><Num value={sumWx} digits={0} fixed /></td>
              <td className={td}><Num value={sumWz} digits={0} fixed /></td>
              <td className={td}><Num value={sumWy} digits={0} fixed /></td>
            </tr>
          </tfoot>
        </table>
      </div>}

      <button type="button" className="text-left text-xs font-semibold text-slate-700 dark:text-slate-200" onClick={() => setShowFormulas(!showFormulas)}>{showFormulas ? '▾' : '▸'} Công thức và số liệu tính toán</button>
      {showFormulas && <div className="grid gap-2 sm:grid-cols-2">
        <FormulaStep
          index="1.1"
          title="Lượng chiếm nước"
          formula={t`\Delta = \sum w_i = W_{LS} + W_{C} + W_{B} + W_{H}`}
          note="W_LS tàu không, W_C nhiên liệu–dầu–nước ngọt, W_B nước dằn, W_H hàng container."
          substitution={t`\Delta = ${tn(LIGHTSHIP.weight, 0)} + ${tn(ops.consumablesWeight, 1)} + ${tn(ops.ballastWeight, 1)} + ${tn(ops.cargoWeight, 1)} = \mathbf{${tn(sumW, 1)}\,\mathrm{t}}`}
        />
        <FormulaStep
          index="1.2"
          title="Chiều cao trọng tâm KG"
          formula={t`KG = \dfrac{\sum w_i\,z_i}{\Delta}`}
          substitution={t`KG = \dfrac{${tn(sumWz, 0)}}{${tn(sumW, 1)}} = \mathbf{${tn(ops.kg, 3)}\,\mathrm{m}}`}
        />
        <FormulaStep
          index="1.3"
          title="Trọng tâm dọc LCG (từ AP)"
          formula={t`LCG = \dfrac{\sum w_i\,x_i}{\Delta}`}
          substitution={t`LCG = \dfrac{${tn(sumWx, 0)}}{${tn(sumW, 1)}} = \mathbf{${tn(ops.lcgFromAP, 3)}\,\mathrm{m}}`}
        />
        <FormulaStep
          index="1.4"
          title="Trọng tâm ngang TCG"
          formula={t`TCG = \dfrac{\sum w_i\,y_i}{\Delta}`}
          substitution={t`TCG = \dfrac{${tn(sumWy, 1)}}{${tn(sumW, 1)}} = \mathbf{${tn(ops.tcg, 4)}\,\mathrm{m}}`}
        />
      </div>}

      <section className="rounded-lg border border-slate-200 p-2 dark:border-white/10">
        <button
          type="button"
          className="text-xs font-semibold text-slate-700 dark:text-slate-200"
          onClick={() => setShowTanks(!showTanks)}
          aria-expanded={showTanks}
        >
          {showTanks ? '▾' : '▸'} Bảng két: mức đầy, trọng tâm, mômen mặt thoáng ({ops.tanks.filter((x) => x.slack).length} két lưng chừng)
        </button>
        {showTanks && (
          <table className="mt-2 w-full border-collapse text-[11px]">
            <thead className="bg-slate-100 dark:bg-slate-800">
              <tr>
                <th className="px-1.5 py-1 text-left font-semibold text-slate-600 dark:text-slate-300">Két</th>
                <th className={th}>Đầy %</th>
                <th className={th}><MathText>$w$ (t)</MathText></th>
                <th className={th}><MathText>z (m)</MathText></th>
                <th className={th}><MathText>x (m)</MathText></th>
                <th className={th}><MathText>i (m⁴)</MathText></th>
                <th className={th}><MathText>FSM (t·m)</MathText></th>
              </tr>
            </thead>
            <tbody className="text-slate-600 dark:text-slate-300">
              {ops.tanks.map((tank) => (
                <tr key={tank.id} className={tank.slack ? 'bg-amber-500/[0.07]' : 'odd:bg-slate-50 dark:odd:bg-white/[0.02]'}>
                  <td className="px-1.5 py-0.5">{tank.name}</td>
                  <td className={td}><Num value={tank.fill * 100} digits={0} fixed /></td>
                  <td className={td}><Num value={tank.weight} digits={1} fixed /></td>
                  <td className={td}><Num value={tank.vcg} fixed /></td>
                  <td className={td}><Num value={tank.lcgFromAP} digits={1} fixed /></td>
                  <td className={td}>{tank.slack ? <Num value={tank.inertia} digits={0} fixed /> : '—'}</td>
                  <td className={td}>{tank.slack ? <Num value={tank.fsm} digits={0} fixed /> : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-1 text-[10.5px] text-slate-500 dark:text-slate-400">
          <MathText>Nước dằn bơm theo nhóm từ lái lên mũi (két lái → két đáy 4 → két mạn 4 → … → két mũi), mỗi lúc chỉ một nhóm
          lưng chừng. Két coi là lưng chừng khi 2 % &lt; mức đầy &lt; 98 %. Trọng tâm chất lỏng</MathText> <MathText>{'$z = z_{\\text{đáy}} + \\tfrac{1}{2}h_{\\text{lỏng}}$'}</MathText>.
        </p>
      </section>
    </div>
  );
}

/* ====================================================================== */
/*  2. Mớn nước & chúi                                                    */
/* ====================================================================== */

export function DraftTab({ ops }: { ops: OpsResult }) {
  const trimWord = Math.abs(ops.trimByStern) < 0.05 ? 'cân bằng' : ops.trimByStern > 0 ? 'chúi lái' : 'chúi mũi';
  return (
    <div className="space-y-2">
      <FormulaStep
        index="2.1"
        title="Thể tích chiếm nước"
        formula={t`\nabla = \dfrac{\Delta}{\rho}`}
        substitution={t`\nabla = \dfrac{${tn(ops.displacement, 1)}}{${tn(ops.density, 3)}} = \mathbf{${tn(ops.volume, 1)}\,\mathrm{m^3}}`}
      />
      <FormulaStep
        index="2.2"
        title="Mớn nước trung bình (tại LCF) và các yếu tố thủy tĩnh"
        formula={t`\nabla(T) = \int_0^{T} A_{WP}(z)\,dz = \nabla \;\Rightarrow\; T_M`}
        substitution={[
          t`T_M = \mathbf{${tn(ops.draftMid, 3)}\,\mathrm{m}}`,
          t`KB = ${tn(ops.kb, 3)},\; BM_T = ${tn(ops.bmt, 3)},\; BM_L = ${tn(ops.bml, 1)},\; LCB = ${tn(ops.lcbFromAP, 2)},\; LCF = ${tn(ops.lcfFromAP, 2)}\ \text{m}`,
          t`A_{WP} = ${tn(ops.waterplaneArea, 0)}\,\mathrm{m^2},\quad TPC = \dfrac{A_{WP}\,\rho}{100} = ${tn(ops.tpc, 2)}\,\mathrm{t/cm},\quad C_B = \dfrac{\nabla}{L\,B\,T} = ${tn(ops.cb, 3)}`,
        ]}
        note="T_M giải bằng phương pháp chia đôi trên đường cong thể tích ∇(T) dựng từ đám mây điểm vỏ."
      />
      <FormulaStep
        index="2.3"
        title="GM dọc và mômen chúi 1 cm (MCTC)"
        formula={t`GM_L = KB + BM_L - KG_f,\qquad MCTC = \dfrac{\Delta\cdot GM_L}{100\,L}`}
        substitution={[
          t`GM_L = ${tn(ops.kb, 3)} + ${tn(ops.bml, 2)} - ${tn(ops.kgCorr, 3)} = ${tn(ops.gml, 2)}\,\mathrm{m}`,
          t`MCTC = \dfrac{${tn(ops.displacement, 1)}\times ${tn(ops.gml, 2)}}{100\times ${tn(L, 0)}} = \mathbf{${tn(ops.mctc, 1)}\,\mathrm{t\cdot m/cm}}`,
        ]}
      />
      <FormulaStep
        index="2.4"
        title="Độ chúi (dương = chúi lái)"
        formula={t`t = T_A - T_F = \dfrac{\Delta\,(LCB - LCG)}{100\cdot MCTC}`}
        substitution={t`t = \dfrac{${tn(ops.displacement, 1)}\times(${tn(ops.lcbFromAP, 3)} - ${tn(ops.lcgFromAP, 3)})}{100\times ${tn(ops.mctc, 1)}} = \mathbf{${tn(ops.trimByStern, 3)}\,\mathrm{m}}`}
        note={`Kết quả: tàu ${trimWord}.`}
        tone={Math.abs(ops.trimByStern) > 0.015 * L ? 'bad' : 'default'}
      />
      <FormulaStep
        index="2.5"
        title="Mớn lái và mớn mũi (tàu chúi quanh LCF)"
        formula={t`T_A = T_M + t\,\dfrac{LCF}{L},\qquad T_F = T_M - t\,\dfrac{L - LCF}{L}`}
        substitution={[
          t`T_A = ${tn(ops.draftMid, 3)} + ${tn(ops.trimByStern, 3)}\times\dfrac{${tn(ops.lcfFromAP, 2)}}{${tn(L, 0)}} = \mathbf{${tn(ops.draftStern, 3)}\,\mathrm{m}}`,
          t`T_F = ${tn(ops.draftMid, 3)} - ${tn(ops.trimByStern, 3)}\times\dfrac{${tn(L - ops.lcfFromAP, 2)}}{${tn(L, 0)}} = \mathbf{${tn(ops.draftBow, 3)}\,\mathrm{m}}`,
        ]}
      />
      <FormulaStep
        index="2.6"
        title="Mạn khô và góc ngập mép boong"
        formula={t`f = D - T_M,\qquad \varphi_d = \arctan\dfrac{2f}{B}`}
        substitution={t`f = ${tn(FEEDER_DEPTH, 1)} - ${tn(ops.draftMid, 3)} = ${tn(ops.freeboard, 3)}\,\mathrm{m},\quad \varphi_d = \arctan\dfrac{2\times ${tn(ops.freeboard, 3)}}{${tn(B, 0)}} = \mathbf{${tn(ops.deckEdgeAngle, 1)}^\circ}`}
      />
      <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
        <MathText>Độ chúi được coi là nhỏ khi |t| ≤ 1,5 % L =</MathText> <Num value={0.015 * L} digits={1} unit="m" /><MathText>; khi đó mớn tại LCF lấy bằng mớn của
        tàu cân bằng cùng thể tích.</MathText>
      </p>
    </div>
  );
}

/* ====================================================================== */
/*  3. Ổn định ban đầu, mặt thoáng, nghiêng, chu kỳ lắc                   */
/* ====================================================================== */

export function InitialTab({ ops }: { ops: OpsResult }) {
  const slack = ops.tanks.filter((x) => x.slack);
  return (
    <div className="space-y-2">
      <FormulaStep
        index="3.1"
        title="Chiều cao tâm nghiêng ngang KM"
        formula={t`KM = KB + BM_T,\qquad BM_T = \dfrac{I_T}{\nabla}`}
        substitution={t`KM = ${tn(ops.kb, 3)} + ${tn(ops.bmt, 3)} = \mathbf{${tn(ops.kmt, 3)}\,\mathrm{m}}`}
      />
      <FormulaStep
        index="3.2"
        title="Chiều cao thế vững chưa hiệu chỉnh"
        formula={t`GM = KM - KG`}
        substitution={t`GM = ${tn(ops.kmt, 3)} - ${tn(ops.kg, 3)} = ${tn(ops.gmSolid, 3)}\,\mathrm{m}`}
      />
      <FormulaStep
        index="3.3"
        title="Hiệu chỉnh mặt thoáng chất lỏng (FSC)"
        formula={t`FSC = GG_0 = \dfrac{\sum \rho_l\, i_x}{\Delta},\qquad i_x = \dfrac{l\,b^3}{12\,n^2}`}
        substitution={[
          slack.length > 0
            ? t`\sum\rho_l i_x = ${slack
                .slice(0, 4)
                .map((x) => tn(x.fsm, 0))
                .join(' + ')}${slack.length > 4 ? t` + \dots` : ''} = ${tn(ops.fsm, 0)}\,\mathrm{t\cdot m}`
            : t`\sum\rho_l i_x = 0`,
          t`FSC = \dfrac{${tn(ops.fsm, 0)}}{${tn(ops.displacement, 1)}} = \mathbf{${tn(ops.fsc, 3)}\,\mathrm{m}}`,
        ]}
        note="l, b: chiều dài và chiều rộng mặt thoáng; n: số ngăn chia bởi vách dọc (sống đáy giữa n = 2). Mặt thoáng làm trọng tâm 'ảo' nâng lên G₀."
      />
      <FormulaStep
        index="3.4"
        title="Chiều cao thế vững ban đầu đã hiệu chỉnh GM₀"
        formula={t`GM_0 = KM - (KG + FSC) = GM - FSC \;\ge\; 0{,}15\,\mathrm{m}`}
        substitution={t`GM_0 = ${tn(ops.gmSolid, 3)} - ${tn(ops.fsc, 3)} = \mathbf{${tn(ops.gm, 3)}\,\mathrm{m}}`}
        tone={ops.gm >= 0.15 ? 'good' : 'bad'}
      />
      <FormulaStep
        index="3.5"
        title="Góc nghiêng tĩnh do lệch trọng tâm ngang"
        formula={t`\tan\varphi = \dfrac{TCG}{GM_0}`}
        substitution={isUnstable(ops.gm) ? t`GM_0 = ${tn(ops.gm, 3)}\,\mathrm{m} \le 0 \Rightarrow \text{${UNSTABLE_LABEL}}` : t`\tan\varphi = \dfrac{${tn(ops.tcg, 4)}}{${tn(ops.gm, 3)}} = ${tn(ops.tanHeel, 5)}\Rightarrow \varphi = \mathbf{${tn(ops.heelDeg, 2)}^\circ}`}
        note={isUnstable(ops.gm) ? 'Không dùng được công thức góc nhỏ khi GM ≤ 0.' : Math.abs(ops.heelDeg) < 0.005 ? 'Trọng tâm gần như nằm trên mặt phẳng giữa tàu nên tàu thẳng.' : `Nghiêng về ${ops.heelDeg >= 0 ? 'mạn phải' : 'mạn trái'} (TCG ${ops.tcg >= 0 ? 'dương' : 'âm'}).`}
        tone={isUnstable(ops.gm) || Math.abs(ops.heelDeg) > 3 ? 'bad' : 'default'}
      />
      <FormulaStep
        index="3.6"
        title="Chu kỳ lắc ngang (IMO IS Code 2008, 2.3.4)"
        formula={t`T_\varphi = \dfrac{2\,C\,B}{\sqrt{GM_0}},\qquad C = 0{,}373 + 0{,}023\,\dfrac{B}{d} - 0{,}043\,\dfrac{L_{WL}}{100}`}
        substitution={[
          t`C = 0{,}373 + 0{,}023\times\dfrac{${tn(B, 0)}}{${tn(ops.draftMid, 3)}} - 0{,}043\times\dfrac{${tn(L, 0)}}{100} = ${tn(ops.rollC, 4)}`,
          isUnstable(ops.gm) ? t`GM_0 \le 0 \Rightarrow T_\varphi\ \text{không xác định}` : t`T_\varphi = \dfrac{2\times ${tn(ops.rollC, 4)}\times ${tn(B, 0)}}{\sqrt{${tn(ops.gm, 3)}}} = \mathbf{${tn(ops.rollPeriod, 2)}\,\mathrm{s}}`,
        ]}
        note="Tương đương công thức lý thuyết $T = 2\pi k/\sqrt{g\,GM}$ với bán kính quán tính $k \approx C B\sqrt{g}/\pi$. GM lớn → tàu 'cứng', lắc nhanh, gia tốc lớn lên hàng trên boong; GM nhỏ → lắc chậm, êm nhưng dự trữ ổn định ít."
      />
    </div>
  );
}

/* ====================================================================== */
/*  4. Đường cong GZ & tiêu chí IMO                                       */
/* ====================================================================== */

export function GzTab({ ops, curve, stacked }: { ops: OpsResult; curve: ReturnType<typeof cargoGzCurve>; stacked?: boolean }) {
  const dossier = useCalmDossier();
  const angles = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80];
  const maxPoint = maxOf(curve.gz, 0, curve.maxAngle).angle;
  const rad = 180 / Math.PI;
  const zeroAngle = firstRoot(curve.gz, Math.max(maxPoint, 1), 80);

  return (
    // Đủ rộng: đồ thị bên trái, bảng tiêu chí bên phải, cao bằng nhau. Hẹp: bảng xuống dưới.
    <div className="@container"><div className={`grid max-w-[1280px] gap-3 ${stacked ? '' : '@min-[760px]:grid-cols-[minmax(0,1fr)_428px]'}`}>
      <section className="rounded-lg border border-slate-200 p-2 dark:border-white/10">
        <h3 className="mb-1 text-sm font-semibold text-slate-700 dark:text-slate-200"><MathText>Cánh tay đòn ổn định GZ theo góc nghiêng</MathText></h3>
        <GzChart
          ariaLabel="Đường cong GZ của trạng thái xếp hàng"
          xMin={0} xMax={70}
          lines={[{ label: 'GZ(φ)', color: '#0e7490', fn: curve.gz }, { label: 'Tiếp tuyến GM₀', color: '#64748b', dashed: true, fn: (a) => (ops.gm * a) / rad, to: 65 }]}
          areas={[{ label: '0–30°', color: '#0e7490', from: 0, to: 30, upper: curve.gz, lower: () => 0 }, { label: '30–40°', color: '#eab308', from: 30, to: 40, upper: curve.gz, lower: () => 0 }]}
          verticals={[{ angle: 30, label: '30°' }, { angle: 40, label: '40°' }]}
          markers={curve.gz(maxPoint) <= 0 ? [] : [{ angle: maxPoint, value: curve.gz(maxPoint), label: `GZmax ${formatNumber(curve.gz(maxPoint), 2)} m` }]}
          height={stacked ? 170 : 210}
        />
        <p className="mt-1 text-[13.2px] text-slate-500 dark:text-slate-400"><MathText>{'Đường liền: $GZ = KN - KG_{hc}\\sin\\varphi - |TCG|\\cos\\varphi$, với TCG ='}</MathText> <Num value={ops.tcg} digits={3} unit="m" /><MathText>. Đường đứt: tiếp tuyến tại gốc, độ dốc bằng GM₀.</MathText> {Number.isFinite(zeroAngle) ? <MathText>{`Góc GZ triệt tiêu ≈ ${formatNumber(zeroAngle, 0)}°.`}</MathText> : curve.gz(maxPoint) > 0 ? <MathText>{'GZ còn dương đến hết 80°.'}</MathText> : <MathText>{'GZ không dương ở mọi góc.'}</MathText>}</p>
      </section>
      <section className={`flex flex-col rounded-lg border border-slate-200 dark:border-white/10 ${stacked ? 'p-2' : 'p-3'}`}>
        <SectionTitle>Tiêu chuẩn ổn định nguyên vẹn IMO (IS Code 2008)</SectionTitle>
        <ul className={`flex flex-1 flex-col text-[13.2px] ${stacked ? '[&>li]:min-h-[27px]' : '[&>li]:min-h-8'}`}>
          {[...dossier.criteria, ...dossier.gzCriteria].map((c) => <li key={c.id} className="flex flex-1 items-center justify-between gap-2 whitespace-nowrap border-t border-slate-200 px-1 dark:border-white/10"><span><MathText>{c.label}</MathText></span><span className="flex shrink-0 items-center gap-2 tabular-nums"><b><Num value={c.value} digits={3} /></b><span className="w-[86px]"><MathText>≥</MathText> <Num value={c.required} digits={3} unit={c.unit} /></span><PassBadge pass={c.pass} /></span></li>)}
        </ul>
      </section>
    </div></div>
  );

  return (
    <div className="space-y-3">
      <FormulaStep
        title="Cánh tay đòn ổn định tĩnh (từ đường cong KN)"
        formula={t`GZ(\varphi) = KN(\varphi) - KG_f\sin\varphi - |TCG|\cos\varphi`}
        substitution={t`KG_f = KG + FSC = ${tn(ops.kgCorr, 3)}\,\mathrm{m},\quad |TCG| = ${tn(Math.abs(ops.tcg), 4)}\,\mathrm{m}`}
        note="KN tính bằng cách quay mặt cắt ngang thân tàu và tìm tâm nổi tại cùng thể tích ∇ (spline bậc ba giữa các bước 5°). TCG lấy trị tuyệt đối — nghiêng về phía bất lợi."
      />
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.9fr)]">
        <section className="rounded-lg border border-slate-200 p-2 dark:border-white/10">
          <h3 className="mb-1 text-sm font-semibold text-slate-700 dark:text-slate-200"><MathText>Cánh tay đòn ổn định GZ theo góc nghiêng</MathText></h3>
          <GzChart
            ariaLabel="Đường cong GZ của trạng thái xếp hàng"
            xMin={0}
            xMax={80}
            lines={[
              { label: 'GZ(φ)', color: '#0e7490', fn: curve.gz },
              { label: 'Tiếp tuyến GM₀ (tại 57,3°)', color: '#64748b', dashed: true, fn: (a) => (ops.gm * a) / rad, to: Math.min(80, 57.3 * 1.15) },
            ]}
            areas={[{ label: 'Diện tích 0–40°', color: '#0e7490', from: 0, to: 40, upper: curve.gz, lower: () => 0 }]}
            verticals={[{ angle: 30, label: '30°' }, { angle: 40, label: '40°' }, { angle: 57.3, label: '1 rad' }]}
            markers={[{ angle: maxPoint, value: curve.gz(maxPoint), label: `GZmax ≈ ${formatNumber(curve.gz(maxPoint), 2)} m` }]}
          />
        </section>

        <section>
        <SectionTitle>Tiêu chuẩn ổn định nguyên vẹn IMO (IS Code 2008)</SectionTitle>
        <FormulaStep
          title="Diện tích dưới đường cong GZ (quy tắc Simpson, bước h = 0,5°)"
          formula={t`A_{a\to b} = \int_a^b GZ\,d\varphi \approx \dfrac{h}{3}\left[y_0 + 4y_1 + 2y_2 + \dots + 4y_{n-1} + y_n\right]\ (m\cdot rad)`}
        />
        <ul className="mt-2 divide-y divide-slate-200 rounded-lg border border-slate-200 text-[11px] dark:divide-white/10 dark:border-white/10">
          {[...dossier.criteria, ...dossier.gzCriteria].map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 px-2.5 py-1.5">
              <span className="text-slate-600 dark:text-slate-300"><MathText>{c.label}</MathText></span>
              <span className="flex items-center gap-2">
                <span className="tabular-nums text-slate-500 dark:text-slate-400">
                  <Num value={c.value} digits={3} unit={c.unit} /> <MathText>≥</MathText> <Num value={c.required} digits={3} />
                </span>
                <PassBadge pass={c.pass} />
              </span>
            </li>
          ))}
        </ul>
        </section>
      </div>

      <div className="max-h-[260px] overflow-auto rounded-lg border border-slate-200 group-data-[maximized]/window:max-h-none dark:border-white/10">
        <table className="w-full border-collapse text-[11px]">
          <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800">
            <tr>
              <th className="px-1.5 py-1 text-left font-semibold text-slate-600 dark:text-slate-300"><MathText>φ (°)</MathText></th>
              <th className={th}><MathText>KN</MathText></th>
              <th className={th}><MathText>{'$KG_f\\sin\\varphi$'}</MathText></th>
              <th className={th}><MathText>{'$|TCG|\\cos\\varphi$'}</MathText></th>
              <th className={th}><MathText>GZ (m)</MathText></th>
              <th className={th}><MathText>∫GZ 0→φ</MathText></th>
            </tr>
          </thead>
          <tbody className="text-slate-600 dark:text-slate-300">
            {angles.map((a) => {
              const gz = curve.gz(a);
              return (
                <tr key={a} className="odd:bg-slate-50 dark:odd:bg-white/[0.02]">
                  <td className="px-1.5 py-0.5">{a}</td>
                  <td className={td}><Num value={curve.kn(a)} digits={3} fixed /></td>
                  <td className={td}><Num value={ops.kgCorr * Math.sin(a / rad)} digits={3} fixed /></td>
                  <td className={td}><Num value={Math.abs(ops.tcg) * Math.cos(a / rad)} digits={3} fixed /></td>
                  <td className={`${td} font-semibold ${gz < 0 ? 'text-rose-600 dark:text-rose-400' : ''}`}><Num value={gz} digits={3} fixed /></td>
                  <td className={td}><Num value={simpson(curve.gz, 0, a)} digits={4} fixed /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ====================================================================== */
/*  5. Tiêu chí thời tiết                                                 */
/* ====================================================================== */

export function WeatherTab({ ops, curve, stacked }: { ops: OpsResult; curve: ReturnType<typeof cargoGzCurve>; stacked?: boolean }) {
  const w = useCalmDossier().weather!;
  if (!w) return null;
  const start = (Number.isFinite(w.phi0) ? w.phi0 : 0) - w.phi1;
  const fmtTable = (rows: Array<[number, number]>) => rows.map(([x, y]) => `${formatNumber(x, 2)}→${formatNumber(y, 3)}`).join(', ');

  return (
    <div className="@container"><div className={`grid max-w-[1280px] gap-3 ${stacked ? '' : '@min-[760px]:grid-cols-[minmax(0,1fr)_428px]'}`}>
      <section className="rounded-lg border border-slate-200 p-2 dark:border-white/10">
        <h3 className="mb-1 text-sm font-semibold text-slate-700 dark:text-slate-200">Đồ thị tiêu chuẩn thời tiết</h3>
        <GzChart ariaLabel="Tiêu chuẩn thời tiết: đường GZ và cánh tay đòn gió" xMin={Math.floor((start - 5) / 5) * 5} xMax={Math.min(80, Math.max(60, Math.ceil((w.phi2 + 5) / 5) * 5))}
          lines={[{ label: 'GZ(φ)', color: '#0e7490', fn: curve.gz }, { label: 'lw1', color: '#b45309', dashed: true, fn: () => w.lw1 }, { label: 'lw2 = 1,5·lw1', color: '#7c3aed', fn: () => w.lw2 }]}
          areas={Number.isFinite(w.phiC1) ? [{ label: '$a$', color: '#b45309', from: start, to: w.phiC1, upper: () => w.lw2, lower: curve.gz }, { label: '$b$', color: '#0e7490', from: w.phiC1, to: w.phi2, upper: curve.gz, lower: () => w.lw2 }] : []}
          verticals={[
            { angle: start, label: 'θw1' },
            ...(Number.isFinite(w.phiC1) ? [{ angle: w.phiC1, label: 'θw2' }] : []),
            { angle: w.phiF, label: 'θf' },
            ...(Number.isFinite(w.phiC2) ? [{ angle: w.phiC2, label: 'θc' }] : []),
          ]} height={stacked ? 170 : 210} />
        <p className="mt-1 text-[13.2px] text-slate-500 dark:text-slate-400"><MathText>Đồ thị thời tiết dùng GZ hiện tại, lw1, lw2 và diện tích $a$, $b$; kết quả tự tính lại khi thay đổi container, nước dằn hoặc mớn nước.</MathText></p>
      </section>
      <section className={`flex flex-col rounded-lg border border-slate-200 dark:border-white/10 ${stacked ? 'p-2' : 'p-3'}`}>
        <SectionTitle>Tiêu chuẩn thời tiết IMO 2.3</SectionTitle>
        <ul className={`flex flex-1 flex-col text-[13.2px] ${stacked ? '[&>li]:min-h-[27px]' : '[&>li]:min-h-8'}`}>
          <li className="flex flex-1 items-center justify-between gap-2 whitespace-nowrap border-t border-slate-200 px-1 tabular-nums dark:border-white/10"><span>Trạng thái</span><PassBadge pass={w.pass} /></li>
          <li className="flex flex-1 items-center justify-between gap-2 whitespace-nowrap border-t border-slate-200 px-1 tabular-nums dark:border-white/10"><span><MathText>Hệ số $K$</MathText></span><b><Num value={w.k} digits={3} /></b></li>
          <li className="flex flex-1 items-center justify-between gap-2 whitespace-nowrap border-t border-slate-200 px-1 tabular-nums dark:border-white/10"><span><MathText>φ₀ / giới hạn</MathText></span><b><Num value={w.phi0} digits={1} unit="°" /> / <Num value={w.phi0Limit} digits={1} unit="°" /></b></li>
          <li className="flex flex-1 items-center justify-between gap-2 whitespace-nowrap border-t border-slate-200 px-1 tabular-nums dark:border-white/10"><span><MathText>Diện tích $a$</MathText></span><b><Num value={w.areaA} digits={3} unit="m·rad" /></b></li>
          <li className="flex flex-1 items-center justify-between gap-2 whitespace-nowrap border-t border-slate-200 px-1 tabular-nums dark:border-white/10"><span><MathText>Diện tích $b$</MathText></span><b><Num value={w.areaB} digits={3} unit="m·rad" /></b></li>
          <li className="flex flex-1 items-center border-t border-slate-200 px-1 text-slate-500 dark:border-white/10 dark:text-slate-400"><MathText>Yêu cầu: b ≥ a và φ₀ không vượt giới hạn.</MathText></li>
        </ul>
      </section>
    </div></div>
  );

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          IMO IS Code 2008, phần A, 2.3 (QCVN 21:2016/BGTVT áp dụng tương đương): tàu chịu gió ổn định rồi gió giật khi đang
          lắc về phía gió.
        </p>
        <PassBadge pass={w.pass} />
      </div>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.9fr)]">
      <section className="rounded-lg border border-slate-200 p-2 dark:border-white/10">
      <h3 className="mb-1 text-sm font-semibold text-slate-700 dark:text-slate-200"><MathText>Đường cong GZ và tác động gió</MathText></h3>
      <GzChart
        ariaLabel="Tiêu chí thời tiết: đường GZ, cánh tay đòn gió lw1, lw2 và diện tích a, b"
        xMin={Math.floor(start / 5) * 5}
        xMax={Math.min(80, Math.ceil((w.phi2 + 5) / 5) * 5)}
        lines={[
          { label: 'GZ(φ)', color: '#0e7490', fn: curve.gz },
          { label: 'lw1 (gió ổn định)', color: '#b45309', dashed: true, fn: () => w.lw1 },
          { label: 'lw2 = 1,5·lw1 (gió giật)', color: '#7c3aed', fn: () => w.lw2 },
        ]}
        areas={
          Number.isFinite(w.phiC1)
            ? [
                { label: `a = ${formatNumber(w.areaA, 3)} m·rad`, color: '#b45309', from: start, to: w.phiC1, upper: () => w.lw2, lower: curve.gz },
                { label: `b = ${formatNumber(w.areaB, 3)} m·rad`, color: '#0e7490', from: w.phiC1, to: w.phi2, upper: curve.gz, lower: () => w.lw2 },
              ]
            : []
        }
        verticals={[
          { angle: start, label: 'φ₀−φ₁' },
          ...(Number.isFinite(w.phi0) ? [{ angle: w.phi0, label: 'φ₀' }] : []),
          { angle: w.phi2, label: 'φ₂' },
        ]}
      />
      </section>
      <section className="rounded-lg border border-slate-200 p-3 dark:border-white/10">
        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">Tiêu chuẩn thời tiết IMO 2.3</h3>
        <div className="mt-2 space-y-2 text-[11px]">
          <div className="flex justify-between"><span>Trạng thái</span><PassBadge pass={w.pass} /></div>
          <div className="flex justify-between"><span><MathText>Hệ số $K$ hiệu dụng</MathText></span><b><Num value={w.k} digits={3} /></b></div>
          <div className="flex justify-between"><span><MathText>Góc nghiêng φ₀</MathText></span><b><Num value={w.phi0} digits={1} unit="°" /> / <Num value={w.phi0Limit} digits={1} unit="°" /></b></div>
          <div className="flex justify-between"><span><MathText>Diện tích $a$</MathText></span><b><Num value={w.areaA} digits={3} unit="m·rad" /></b></div>
          <div className="flex justify-between"><span><MathText>Diện tích $b$</MathText></span><b><Num value={w.areaB} digits={3} unit="m·rad" /></b></div>
          <div className={`rounded px-2 py-1 ${w.areaB >= w.areaA ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-rose-500/10 text-rose-700 dark:text-rose-300'}`}>
            <MathText>Yêu cầu: b ≥ a và φ₀ không vượt giới hạn.</MathText>
          </div>
        </div>
      </section>
      </div>
      <FormulaStep
        index="5.1"
        title="Diện tích hứng gió và cánh tay đòn gió"
        formula={t`l_{w1} = \dfrac{P\,A\,Z}{1000\,g\,\Delta},\qquad l_{w2} = 1{,}5\,l_{w1}`}
        substitution={[
          t`A = ${ops.windItems.map((i) => tn(i.area, 0)).join(' + ')} = ${tn(w.windArea, 0)}\,\mathrm{m^2}`,
          t`Z = z_A - \tfrac{T}{2} = ${tn(ops.windCentroid, 2)} - \tfrac{${tn(ops.draftMid, 2)}}{2} = ${tn(w.leverZ, 2)}\,\mathrm{m}`,
          t`l_{w1} = \dfrac{${tn(WEATHER.pressure, 0)}\times ${tn(w.windArea, 0)}\times ${tn(w.leverZ, 2)}}{1000\times 9{,}81\times ${tn(ops.displacement, 1)}} = \mathbf{${tn(w.lw1, 4)}\,\mathrm{m}},\quad l_{w2} = ${tn(w.lw2, 4)}\,\mathrm{m}`,
        ]}
        note={`Các phần diện tích: ${ops.windItems.map((i) => `${i.label} ${formatNumber(i.area, 0)} m² (tâm ${formatNumber(i.centroid, 1)} m)`).join('; ')}.`}
      />
      <FormulaStep
        index="5.2"
        title="Góc nghiêng dưới gió ổn định φ₀"
        formula={t`GZ(\varphi_0) = l_{w1},\qquad \varphi_0 \le \min(16^\circ,\ 0{,}8\,\varphi_d)`}
        substitution={t`\varphi_0 = ${tn(w.phi0, 2)}^\circ \;${w.phi0Pass ? '\\le' : '>'}\; \min(16,\ 0{,}8\times ${tn(ops.deckEdgeAngle, 1)}) = ${tn(w.phi0Limit, 1)}^\circ`}
        tone={w.phi0Pass ? 'good' : 'bad'}
      />
      <FormulaStep
        index="5.3"
        title="Góc lắc về phía gió φ₁"
        formula={t`\varphi_1 = 109\,k\,X_1\,X_2\,\sqrt{r\,s},\qquad r = 0{,}73 + 0{,}6\,\dfrac{OG}{d},\quad OG = KG_f - d`}
        substitution={[
          t`B/d = ${tn(w.bOverD, 2)}\Rightarrow X_1 = ${tn(w.X1, 3)};\quad C_B = ${tn(w.cb, 3)}\Rightarrow X_2 = ${tn(w.X2, 3)};\quad \tfrac{100A_k}{LB} = ${tn(w.akRatio, 2)}\Rightarrow k = ${tn(w.k, 3)}`,
          t`OG = ${tn(ops.kgCorr, 3)} - ${tn(ops.draftMid, 3)} = ${tn(w.OG, 3)};\quad r = 0{,}73 + 0{,}6\times\dfrac{${tn(w.OG, 3)}}{${tn(ops.draftMid, 3)}} = ${tn(w.r, 3)}`,
          t`T_\varphi = ${tn(w.rollPeriod, 2)}\,\mathrm{s}\Rightarrow s = ${tn(w.s, 4)};\quad \varphi_1 = 109\times ${tn(w.k, 3)}\times ${tn(w.X1, 3)}\times ${tn(w.X2, 3)}\times\sqrt{${tn(w.r, 3)}\times ${tn(w.s, 4)}} = \mathbf{${tn(w.phi1, 2)}^\circ}`,
        ]}
        note={`Bảng nội suy — X1(B/d): ${fmtTable(X1_TABLE)}. X2(Cb): ${fmtTable(X2_TABLE)}. k(100Ak/LB): ${fmtTable(K_TABLE)}. s(T): ${fmtTable(S_TABLE)}.`}
      />
      <FormulaStep
        index="5.4"
        title="Cân bằng năng lượng: diện tích b ≥ diện tích a"
        formula={t`a = \int_{\varphi_0-\varphi_1}^{\varphi_{c}} (l_{w2} - GZ)\,d\varphi,\qquad b = \int_{\varphi_{c}}^{\varphi_2} (GZ - l_{w2})\,d\varphi,\qquad \varphi_2 = \min(50^\circ,\ \varphi_f,\ \varphi_{c2})`}
        substitution={[
          t`\varphi_c = ${tn(w.phiC1, 2)}^\circ,\quad \varphi_{c2} = ${Number.isFinite(w.phiC2) ? `${tn(w.phiC2, 1)}^\\circ` : t`> 80^\circ`},\quad \varphi_f = ${tn(w.phiF, 0)}^\circ\Rightarrow \varphi_2 = ${tn(w.phi2, 1)}^\circ`,
          t`a = ${tn(w.areaA, 4)}\,\mathrm{m\cdot rad},\quad b = ${tn(w.areaB, 4)}\,\mathrm{m\cdot rad}\;\Rightarrow\; b ${w.areaB >= w.areaA ? '\\ge' : '<'} a`,
        ]}
        tone={w.areaB >= w.areaA ? 'good' : 'bad'}
      />
    </div>
  );
}

/* ====================================================================== */
/*  6. Ổn định ở góc nghiêng nhỏ                                          */
/* ====================================================================== */

export function SmallTab({ ops }: { ops: OpsResult }) {
  const rows = useCalmDossier().smallAngle;
  return (
    <div className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <FormulaStep
          title="Ổn định ban đầu (φ ≤ 10°–12°)"
          formula={t`GZ = GM_0\,\sin\varphi,\qquad M_h = \Delta\cdot GM_0\,\sin\varphi`}
          note="M (tâm nghiêng) coi như cố định khi nghiêng nhỏ; GM₀ là thước đo ổn định ban đầu."
        />
        <FormulaStep
          title="Công thức thành thẳng (wall-sided, đến ~ 20°)"
          formula={t`GZ = \sin\varphi\left(GM_0 + \tfrac12\,BM_T\tan^2\varphi\right)`}
          note="Kể đến tâm nghiêng dịch lên khi góc tăng — khớp tốt khi mép boong chưa ngập."
        />
      </div>
      <table className="w-full border-collapse overflow-hidden rounded-lg border border-slate-200 text-[11px] dark:border-white/10">
        <thead className="bg-slate-100 dark:bg-slate-800">
          <tr>
            <th className="px-1.5 py-1 text-left font-semibold text-slate-600 dark:text-slate-300"><MathText>φ (°)</MathText></th>
            <th className={th}><MathText>{'$GM_0\\sin\\varphi$'}</MathText></th>
            <th className={th}>Thành thẳng</th>
            <th className={th}><MathText>GZ thực (KN)</MathText></th>
            <th className={th}><MathText>{'Sai lệch $GM_0\\sin\\varphi$'}</MathText></th>
            <th className={th}><MathText>M = Δ·GZ (t·m)</MathText></th>
          </tr>
        </thead>
        <tbody className="text-slate-600 dark:text-slate-300">
          {rows.map((r) => (
            <tr key={r.angle} className="odd:bg-slate-50 dark:odd:bg-white/[0.02]">
              <td className="px-1.5 py-0.5">{r.angle}</td>
              <td className={td}><Num value={r.gzInitial} digits={3} fixed /></td>
              <td className={td}><Num value={r.gzWallSided} digits={3} fixed /></td>
              <td className={td}><Num value={r.gzKn} digits={3} fixed /></td>
              <td className={td}>{r.gzKn > 1e-6 ? <Num value={((r.gzInitial - r.gzKn) / r.gzKn) * 100} digits={1} unit="%" fixed /> : '—'}</td>
              <td className={td}><Num value={r.moment} digits={0} fixed /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <FormulaStep
        title="Thí dụ tại φ = 5°"
        formula={t`GZ = ${tn(ops.gm, 3)}\times\sin 5^\circ = ${tn(ops.gm * Math.sin((5 * Math.PI) / 180), 4)}\,\mathrm{m},\quad M_h = ${tn(ops.displacement, 0)}\times ${tn(ops.gm * Math.sin((5 * Math.PI) / 180), 4)} = ${tn(ops.displacement * ops.gm * Math.sin((5 * Math.PI) / 180), 0)}\,\mathrm{t\cdot m}`}
      />
      <p className="text-[10.5px] leading-relaxed text-slate-500 dark:text-slate-400">
        <MathText>GZ thực tính từ KN (quay mặt cắt) không kể TCG. Chênh lệch vài % ở góc rất nhỏ đến từ hai cách tích phân khác nhau (bảng
        tiết diện ngang cho KM và quay mặt cắt cho KN) trên cùng đám mây điểm vỏ; càng nghiêng lớn,</MathText> <MathText>{'$GM_0\\sin\\varphi$'}</MathText> càng sai lệch vì
        tâm nghiêng không còn cố định.
      </p>
    </div>
  );
}
