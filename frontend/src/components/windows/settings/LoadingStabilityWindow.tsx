import { useAppDispatch } from '../../../app/hooks';
import { useCalmDossier, useCalmStowage } from '../../../hooks/useCalmStowage';
import { setBallastFill, setDensity } from '../../../features/stowage/stowageSlice';
import { isUnstable, UNSTABLE_LABEL } from '../../../services/loadingStability';
import { WATER_DENSITIES } from '../../../services/shipConstants';
import { formatNumber } from '../../../utils/math';
import { FormulaCard, type FormulaTone } from '../../math/FormulaCard';
import { Katex } from '../../math/Katex';
import { Field, Select, Slider } from '../../ui';
import { Num } from '../../math/Num';
import { MathText } from '../../math/MathText';

export function LoadingStabilityWindow() {
  const dispatch = useAppDispatch();
  const dossier = useCalmDossier();
  const stowage = useCalmStowage();
  const ops = dossier.ops;
  const qcvnWeather = dossier.qcvnWeather;
  const gzCriteria = dossier.gzCriteria;

  if (!ops) {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Chưa tính được trạng thái xếp dỡ. Hãy chắc chắn mớn nước nằm trong thân tàu.
      </p>
    );
  }

  const trimLabel =
    Math.abs(ops.trimByStern) < 0.05
      ? 'Bằng'
      : ops.trimByStern > 0
        ? 'Chúi lái'
        : 'Chúi mũi';
  const unstable = isUnstable(ops.gm);
  const heelTone: FormulaTone = unstable ? 'bad' : Math.abs(ops.heelDeg) < 1.5 ? 'good' : Math.abs(ops.heelDeg) < 4 ? 'warn' : 'bad';
  const gmTone: FormulaTone = ops.gm > 1 ? 'good' : ops.gm > 0.15 ? 'warn' : 'bad';
  const weather = dossier.weather;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Slider
          label="Nước dằn (mức đầy két)"
          min={0}
          max={100}
          step={1}
          value={Math.round(stowage.ballastFill * 100)}
          onChange={(value) => dispatch(setBallastFill(value / 100))}
          format={(value) => `${value}%`}
          hint={`${formatNumber(ops.ballastWeight, 0)} t nước dằn`}
        />
        <Field label="Vùng nước tại cảng">
          <Select
            value={String(stowage.density)}
            options={WATER_DENSITIES.map(([value, name]) => ({ value: String(value), label: `Nước ${name.toLowerCase()} ${formatNumber(value, 3)}` }))}
            onChange={(value) => dispatch(setDensity(Number(value)))}
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <FormulaCard title="Lượng chiếm nước" tex="\Delta" value={formatNumber(ops.displacement, 0)} unit="t" />
        <FormulaCard title="KG hiệu chỉnh" tex="KG + FSC" value={formatNumber(ops.kgCorr, 2)} unit="m" hint={`thô ${formatNumber(ops.kg, 2)} + FSC ${formatNumber(ops.fsc, 2)}`} />
        <FormulaCard title="GM" tex="GM_0 = KM_T - (KG + FSC)" value={formatNumber(ops.gm, 2)} unit="m" tone={gmTone} hint={`KMt ${formatNumber(ops.kmt, 2)} m`} />
        <FormulaCard title="Chu kỳ lắc ban đầu" tex="T_{\varphi} = \dfrac{2\,C\,B}{\sqrt{GM_0}}" value={unstable ? '—' : formatNumber(ops.rollPeriod, 1)} unit="s" hint={`IMO, $C$ = ${formatNumber(ops.rollC, 3)}`} />
        <FormulaCard title="Mớn lái" tex="T_A" value={formatNumber(ops.draftStern, 2)} unit="m" />
        <FormulaCard title="Mớn giữa" tex="T_M" value={formatNumber((ops.draftStern + ops.draftBow) / 2, 2)} unit="m" />
        <FormulaCard title="Mớn mũi" tex="T_F" value={formatNumber(ops.draftBow, 2)} unit="m" />
        <FormulaCard
          title="Độ chúi"
          tex="t = T_A - T_F"
          value={`${formatNumber(Math.abs(ops.trimByStern), 2)} m`}
          hint={trimLabel}
          tone={Math.abs(ops.trimByStern) < 1.5 ? 'good' : 'warn'}
        />
        <FormulaCard
          title="Góc nghiêng ngang"
          tex="\varphi"
          value={unstable ? UNSTABLE_LABEL : `${formatNumber(Math.abs(ops.heelDeg), 1)}°`}
          hint={unstable ? 'GM ≤ 0' : Math.abs(ops.heelDeg) < 0.05 ? 'Tàu thẳng' : ops.heelDeg > 0 ? 'Lệch mạn phải' : 'Lệch mạn trái'}
          tone={heelTone}
        />
        <FormulaCard
          title="Hàng hoá (hầm + boong)"
          tex="W_c"
          value={formatNumber(ops.cargoWeight, 0)}
          unit="t"
          hint={`${ops.cargoTeu} TEU`}
        />
      </div>

      <section className="rounded-lg border border-slate-200 p-3 dark:border-white/10">
        <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          Ổn định nguyên vẹn — tiêu chuẩn IMO (IS Code)
        </h3>
        <ul className="mt-2 space-y-1.5">
          {dossier.criteria.map((criterion) => (
            <li key={criterion.id} className="flex items-center justify-between gap-3 text-[11px]">
              <span className="text-slate-600 dark:text-slate-300"><MathText>{criterion.label}</MathText></span>
              <span className="flex items-center gap-2">
                <span className="tabular-nums text-slate-500 dark:text-slate-400">
                  <Num value={criterion.value} digits={3} /> / <Num value={criterion.required} digits={3} unit={criterion.unit} />
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    criterion.pass
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {criterion.pass ? 'Đạt' : 'Không đạt'}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {weather && (
        <section className="rounded-lg border border-slate-200 p-3 dark:border-white/10">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Tiêu chí thời tiết — IMO IS Code 2008, 2.3
            </h3>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                weather.pass
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
              }`}
            >
              {weather.pass ? <MathText>{'Đạt (b ≥ a)'}</MathText> : <MathText>{'Không đạt (b < a)'}</MathText>}
            </span>
          </div>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
            <div className="flex justify-between"><dt><MathText>φ₀ (nghiêng do gió)</MathText></dt><dd><Num value={weather.phi0} digits={1} unit="°" /></dd></div>
            <div className="flex justify-between"><dt><MathText>φ₁ (góc lắc)</MathText></dt><dd><Num value={weather.phi1} digits={1} unit="°" /></dd></div>
            <div className="flex justify-between"><dt><MathText>lw1</MathText></dt><dd><Num value={weather.lw1} digits={3} unit="m" /></dd></div>
            <div className="flex justify-between"><dt><MathText>lw2</MathText></dt><dd><Num value={weather.lw2} digits={3} unit="m" /></dd></div>
            <div className="flex justify-between"><dt><MathText>$a$ (gió)</MathText></dt><dd><Num value={weather.areaA} digits={3} unit="m·rad" /></dd></div>
            <div className="flex justify-between"><dt><MathText>$b$ (khôi phục)</MathText></dt><dd><Num value={weather.areaB} digits={3} unit="m·rad" /></dd></div>
          </dl>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            <MathText>{'φ₀: góc nghiêng dưới gió ổn định lw1; $\\varphi_1 = 109\\,k\\,X_1 X_2\\sqrt{r\\,s}$. Diện tích hứng gió gồm mạn khô, nắp hầm, chồng container trên boong và thượng tầng ($P$ = 504 Pa). Xem chi tiết trong “Bảng tính ổn định”.'}</MathText>
          </p>
        </section>
      )}

      {qcvnWeather && (
        <section className="rounded-lg border border-slate-200 p-3 dark:border-white/10">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Tiêu chí thời tiết theo QCVN 21:2016/BGTVT
            </h3>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                qcvnWeather.pass
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
              }`}
            >
              {qcvnWeather.pass ? <MathText>{'Đạt (b ≥ a)'}</MathText> : <MathText>{'Không đạt (b < a)'}</MathText>}
            </span>
          </div>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
            <div className="flex justify-between"><dt>Áp suất gió</dt><dd><Num value={qcvnWeather.windPressure} digits={0} unit="N/m²" /></dd></div>
            <div className="flex justify-between"><dt><MathText>{'$l_w$ (gió xoay)'}</MathText></dt><dd><Num value={qcvnWeather.lw} digits={3} unit="m" /></dd></div>
            <div className="flex justify-between"><dt><MathText>φ₀ (nghiêng do gió)</MathText></dt><dd><Num value={qcvnWeather.phi0} digits={1} unit="°" /></dd></div>
            <div className="flex justify-between"><dt><MathText>φ₁ (góc lắc)</MathText></dt><dd><Num value={qcvnWeather.phi1} digits={1} unit="°" /></dd></div>
            <div className="flex justify-between"><dt>Góc nghiêng tối đa</dt><dd><Num value={qcvnWeather.maxHeelAngle} digits={1} unit="°" /></dd></div>
            <div className="flex justify-between"><dt><MathText>$a$ (gió)</MathText></dt><dd><Num value={qcvnWeather.areaA} digits={3} unit="m·rad" /></dd></div>
            <div className="flex justify-between"><dt><MathText>$b$ (khôi phục)</MathText></dt><dd><Num value={qcvnWeather.areaB} digits={3} unit="m·rad" /></dd></div>
          </dl>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            <MathText>QCVN 21: áp suất gió 504 N/m², góc nghiêng tối đa cho phép 16° (hoặc góc tràn mép
            boong, lấy giá trị nhỏ hơn). Điều kiện đạt: diện tích khôi phục b ≥ diện tích gió a và
            góc nghiêng không vượt quá giới hạn cho phép.</MathText>
          </p>
        </section>
      )}

      {gzCriteria.length > 0 && (
        <section className="rounded-lg border border-slate-200 p-3 dark:border-white/10">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
            <MathText>Tiêu chí đánh giá GZ bổ sung (IMO IS Code)</MathText>
          </h3>
          <ul className="space-y-1.5">
            {gzCriteria.map((criterion) => (
              <li key={criterion.id} className="flex items-center justify-between gap-3 text-[11px]">
                <span className="text-slate-600 dark:text-slate-300"><MathText>{criterion.label}</MathText></span>
                <span className="flex items-center gap-2">
                  <span className="tabular-nums text-slate-500 dark:text-slate-400">
                    <Num value={criterion.value} /> / <Num value={criterion.required} unit={criterion.unit} />
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      criterion.pass
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {criterion.pass ? 'Đạt' : 'Không đạt'}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-slate-900/5 px-3 py-2 dark:bg-white/5">
          <Katex tex="t = \dfrac{\Delta(LCB-LCG)}{100\,MCTC}" className="text-xs" />
        </div>
        <div className="rounded-lg bg-slate-900/5 px-3 py-2 dark:bg-white/5">
          <Katex tex="\tan\varphi = \dfrac{\sum w_i y_i}{\Delta \cdot GM_0}" className="text-xs" />
        </div>
      </div>

      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        <MathText>Thêm/dỡ/di chuyển container trên sơ đồ xếp dỡ sẽ cập nhật ngay KG, lượng chiếm nước, mớn
        mũi/lái, trim, heel, chu kỳ lắc và đánh giá IMO; thân tàu trên cảnh 3D cũng chìm, chúi và
        nghiêng theo kết quả.</MathText>
      </p>
    </div>
  );
}
