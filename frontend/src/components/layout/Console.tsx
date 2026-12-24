import { useMemo } from 'react';
import { CheckCircle2, ChevronDown, CircleAlert, CircleDashed } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { useCalmDossier, useCalmStowage } from '../../hooks/useCalmStowage';
import * as plan from '../../features/stowage/stowageSlice';
import { formatFixed, formatNumber } from '../../utils/math';
import { openWindow } from '../../features/windows/windowsSlice';
import { removePlan, savePlan, selectSavedPlans, type SavedPlan } from '../../features/plans/plansSlice';
import { toggleFold, useUi, type ControlsTab, type ReadingsTab } from '../../features/ui/uiSlice';
import { PORTS, ROUTE, BAY_CENTERS, rowsForBay, stackHeight, topContainer } from '../../services/stowage';
import { LESSONS } from '../../services/lessons';
import { usePlannedAssessment, useSafetyAssessment } from '../../hooks/useSafetyAssessment';
import { validateBayPlan } from '../../services/bayValidation';
import { buildScenario, SCENARIOS, scenarioWarning } from '../../services/scenarios';
import { BERTH_DEPTH, FEEDER_DESIGN_DRAFT as design, FEEDER_DEPTH, WATER_DENSITIES } from '../../services/shipConstants';
import { isUnstable, LIGHTSHIP, UNSTABLE_LABEL } from '../../services/loadingStability';
import { NumberInput } from '../ui/NumberInput';
import { ShipProfile } from '../ui/ShipProfile';
import './console.css';
import { Num } from '../math/Num';
import { MathText } from '../math/MathText';
import { SvgMath } from '../math/SvgMath';

const LESSON_NUMBER = /^Bài\s+\d+\s+—\s*/;
const EXTRA_SCENARIOS = LESSONS
  .filter(l => ['fresh-water', 'voyage', 'bay-plan', 'practical-plan'].includes(l.id))
  .map(l => ({ ...l, title: l.title.replace(LESSON_NUMBER, '') }));

/** Thẻ có tiêu đề bấm để xổ/thu nội dung. `bare`: chỉ hiện khung thẻ, không có tiêu đề (dùng trong bảng nổi theo tab). */
function Fold({ title, bare = false, children }: { title: string; bare?: boolean; children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const open = !useAppSelector(state => state.ui.folded[title]);
  if (bare) return <section className="console-card">{children}</section>;
  return <section className="console-card">
    <button type="button" className="fold-head" aria-expanded={open} onClick={() => dispatch(toggleFold(title))}>
      <h2>{title}</h2>
      <ChevronDown className={'size-4 shrink-0 opacity-60 transition-transform '+(open ? '' : '-rotate-90')}/>
    </button>
    {open && children}
  </section>;
}

export function Controls({ tab, className = '' }: { tab?: ControlsTab; className?: string } = {}) {
  const show = (key: ControlsTab) => !tab || tab === key;
  const dispatch = useAppDispatch();
  const s = useCalmStowage();
  const safety = useSafetyAssessment();
  const planned = usePlannedAssessment();
  const {randomWeight:random, placement:zone, observing:observe} = s;
  const [scenarioChoice, select] = useUi('scenarioChoice');
  const scenarioId = scenarioChoice ?? s.scenarioId ?? s.lessonId ?? 'ballast';
  const [animateScenario, setAnimateScenario] = useUi('animateScenario');
  const preset = SCENARIOS.find(item => item.id === scenarioId);
  const lessonScenario = EXTRA_SCENARIOS.find(item => item.id === scenarioId);
  const scenario = preset ?? lessonScenario ?? SCENARIOS[0];
  const selectedScenarioId = preset?.id ?? lessonScenario?.id ?? SCENARIOS[0].id;
  const activeScenario = SCENARIOS.find(item => item.id === s.scenarioId);
  const activeLesson = LESSONS.find(item => item.id === s.lessonId);
  const active = activeScenario ?? activeLesson;
  const activeTitle = active?.title.replace(LESSON_NUMBER, '');
  const activeSetup = useMemo(() => activeScenario ? buildScenario(activeScenario.id) : activeLesson?.build(), [activeScenario, activeLesson]);
  const wrong = scenarioWarning(preset?.id);
  // So với kịch bản gốc để biết hàng, két hoặc tỷ trọng đã được chỉnh, hoặc chỉ nạp một vùng.
  const origin = useMemo(() => {
    if (!activeSetup || s.lift) return '';
    const setup = activeSetup;
    const key = (items: typeof setup.containers) => items
      .map(c => [c.bay,c.row,c.zone,c.tier,c.feet,c.half,c.port,c.weight].join()).sort().join(';');
    const tanksChanged = setup.tankFills
      ? Object.entries(setup.tankFills).some(([id,fill]) => Math.abs((s.tankFills?.[id] ?? -1) - fill) > 1e-6)
      : !!s.tankFills || Math.abs(s.ballastFill - setup.ballastFill) > 1e-6;
    if (s.density === setup.density && !tanksChanged) {
      const onboard = key(s.containers);
      for (const [part,text] of [['auto',''],['hold',' (chỉ hầm)'],['deck',' (chỉ boong)']] as const)
        if (onboard === key(plan.cargoInPlacement(setup.containers,part))) return text;
    }
    return ' (đã điều chỉnh)';
  }, [activeSetup, s.containers, s.tankFills, s.ballastFill, s.density, s.lift]);
  const preview = useMemo(() => {
    const setup = preset ? buildScenario(preset.id) : lessonScenario!.build();
    const cargo = plan.cargoInPlacement(setup.containers, zone);
    const short = cargo.filter(c => c.feet === 20).length;
    return { short, long:cargo.length-short, ballast:Math.round(setup.ballastFill*100), issues:validateBayPlan(setup.containers).length };
  }, [preset, lessonScenario, zone]);
  // Đo thực tế: khoảng 2 giây mỗi container ở 1×, nhanh dần theo đúng tốc độ đã chọn.
  const craneSeconds = (preview.short + preview.long) * 2 / (s.speed || 1);
  const craneTime = craneSeconds < 90 ? Math.max(1, Math.round(craneSeconds / 5) * 5) + ' giây' : Math.round(craneSeconds / 60) + ' phút';
  const clearance = useCalmDossier().clearance;
  const savedPlans = useAppSelector(selectSavedPlans);
  const brokenPlans = useAppSelector(state => state.plans.broken);
  const [showSaved, setShowSaved] = useUi('savedPlansOpen');
  function openSaved(item: SavedPlan) {
    dispatch(plan.loadPlan({
      containers: item.containers,
      ballastFill: item.ballastFill,
      tankFills: item.tankFills,
      density: item.density,
    }));
    setShowSaved(false);
    dispatch(plan.setNotice(`Đã mở phương án "${item.name}".` + (item.name.startsWith('Sai:') ? '\n⚠ Cảnh báo: phương án này không đạt kiểm tra an toàn.' : '')));
  }
  function load() {
    if (s.lift?.kind === 'discharge') {
      dispatch(plan.setNotice('Chờ cẩu dỡ xong trước khi xếp hàng mới.'));
      return;
    }
    const planned = {...s, containers: plan.cargoAfterLoading(s)};
    for (const area of zone === 'auto' ? ['hold','deck'] as const : [zone] as const) {
      const slots = BAY_CENTERS.flatMap((_,bay) => {
        const [a,b] = rowsForBay(bay,area);
        return Array.from({length:b-a+1},(_,i)=>({bay,row:a+i,zone:area}));
      }).filter(p=>plan.canStack(planned,p.bay,p.row,area) && (area==='deck'||!topContainer(planned.containers,p.bay,p.row,'deck')));
      const score = (p:typeof slots[number]) => stackHeight(planned.containers,p.bay,p.row,area)*100 + Math.abs(p.row-4.5)*5 + Math.abs(p.bay-3.5);
      const slot = slots.sort((a,b)=>score(a)-score(b))[0];
      if(slot){
        if(random) dispatch(plan.setNewWeight(4+Math.floor(Math.random()*25)));
        dispatch(plan.loadAt(slot));
        return;
      }
    }
    dispatch(plan.setNotice(zone === 'hold' && planned.containers.some(c => c.zone === 'deck')
      ? 'Không xếp thêm vào hầm được: hầm đã đầy hoặc bị hàng trên nắp hầm chặn. Dỡ hàng boong của bay trước.'
      : 'Không còn vị trí phù hợp trong vùng đã chọn.'));
  }
  function save(){
    // Đang xếp dở thì lưu cả phần hàng chờ cẩu, nên xét kết quả khi xếp xong.
    const failed = (s.lift ? planned : safety)?.checks.find(c => c.level === 'fail');
    const name = (failed ? 'Sai: ' : '') + new Date().toLocaleString('vi-VN');
    const item: SavedPlan = {
      name,
      containers: plan.cargoAfterLoading(s),
      ballastFill: s.ballastFill,
      tankFills: s.tankFills,
      density: s.density,
    };
    // Báo trước, vì nếu trình duyệt không cho ghi thì store sẽ thay bằng thông báo lỗi.
    dispatch(plan.setNotice(`Đã lưu phương án "${name}" trong chương trình.` + (failed ? `\n⚠ Cảnh báo: ${failed.message}` : '')));
    dispatch(savePlan(item));
  }
  return <aside className={'console '+className}>
    {show('ops') && <Fold title="Thao tác" bare={!!tab}>
    <div className="strip"><button onClick={()=>dispatch(plan.undo())} disabled={!s.history.length} className="disabled:opacity-45" title="Hoàn tác thao tác trước">↶ Hoàn tác</button></div>
    <div className="strip">{(['add','remove','view'] as const).map((mode,i)=>
      <button key={mode} aria-pressed={observe?mode==='view':s.mode===mode} onClick={()=>{
        if(mode==='view') dispatch(plan.setCargoOptions({observing:true}));
        if(mode!=='view') dispatch(plan.setPlanMode(mode));
      }}>{['Xếp','Dỡ','Quan sát'][i]}</button>)}</div>
    {observe ? <button onClick={()=>dispatch(openWindow('loadingStability'))}>Xem trạng thái tải</button> :
    s.mode==='remove' ? <><button onClick={()=>dispatch(openWindow('stowagePlan'))}>Chọn ô để dỡ</button>
    {PORTS.map(p=><button key={p.id} onClick={()=>dispatch(plan.dischargePort(p.id))}>Dỡ tại {p.name}</button>)}</> :
    <>
    <label>Kích thước container</label>
    <div className="strip">{([20,40] as const).map(feet=><button key={feet} aria-pressed={s.feet===feet} onClick={()=>dispatch(plan.setCargoOptions({feet}))}>{feet} feet</button>)}</div>
    {s.feet===20 && <small>1 TEU · chọn nửa mũi hoặc nửa lái trên sơ đồ bay</small>}
    <label>Xếp hàng</label>
    <div className="strip">{(['auto','hold','deck'] as const).map((v,i)=><button key={v} aria-pressed={zone===v} onClick={()=>{
        dispatch(plan.setCargoOptions({placement:v}));
      }}>{['Tự động','Hầm','Boong'][i]}</button>)}</div>
    <label>Khối lượng <b><MathText>{`${random?'4–28':formatNumber(s.newWeight,1)} t`}</MathText></b></label>
    <input type="range" aria-label="Khối lượng" min="4" max="30" disabled={random} value={s.newWeight} onChange={e=>dispatch(plan.setNewWeight(+e.target.value))}/>
    <span><input type="checkbox" checked={random} id="randomWeight" onChange={e=>dispatch(plan.setCargoOptions({randomWeight:e.target.checked}))}/> <label htmlFor="randomWeight">Ngẫu nhiên mỗi lần xếp</label></span>
    <label>Cảng xếp<input value={s.origin} onChange={e=>dispatch(plan.setCargoOptions({origin:e.target.value}))}/></label>
    <label>Cảng dỡ</label>
    <div className="grid grid-cols-2 gap-1">{PORTS.map(p=><button key={p.id} aria-pressed={s.selectedPort===p.id} onClick={()=>dispatch(plan.setSelectedPort(p.id))}><i style={{background:p.color}}/>{p.name}</button>)}</div>
    <label>Màu container theo</label>
    <div className="strip">{([['port','Cảng dỡ'],['weight','Khối lượng']] as const).map(([value,label])=>
      <button key={value} aria-pressed={s.colorBy===value} onClick={()=>dispatch(plan.setColorBy(value))}>{label}</button>)}</div>
    <small>{s.colorBy==='weight' ? <MathText>{'Xanh nhạt → đỏ đậm theo w (t).'}</MathText> : `Thứ tự dỡ: ${ROUTE}`}</small>
    <button className="primary" onClick={load}>+ Xếp một container</button>
    <button onClick={()=>dispatch(openWindow('stowagePlan'))}>Chọn vị trí trên sơ đồ</button>
    </>}
    </Fold>}
    {show('scenario') && <Fold title="Kịch bản" bare={!!tab}>
    <select aria-label="Kịch bản" value={selectedScenarioId} onChange={e=>select(e.target.value)}>
      <optgroup label="Phương án xếp dỡ">{SCENARIOS.filter(item=>!scenarioWarning(item.id)).map(item=><option key={item.id} value={item.id}>{item.title}</option>)}{EXTRA_SCENARIOS.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</optgroup>
      <optgroup label="Phương án sai, có cảnh báo">{SCENARIOS.filter(item=>scenarioWarning(item.id)).map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</optgroup>
    </select>
    <div className="rounded-md border border-cyan-600/25 bg-cyan-500/5 px-2.5 py-2 leading-relaxed">
      <p><MathText>{scenario.goal}</MathText></p>
      <p className="mt-1 text-[11px] font-medium tabular-nums text-cyan-700 dark:text-cyan-300">
        {preview.short + preview.long ? preview.short+' × 20′ · '+preview.long+' × 40′' : 'Không hàng'}{zone !== 'auto' && (zone === 'hold' ? ' · Chỉ xếp hầm' : ' · Chỉ xếp boong')} · Dằn <Num value={preview.ballast} digits={0} unit="%" />
      </p>
      {preview.issues > 0 && <p className="mt-1 text-[11px] font-semibold text-red-600 dark:text-red-300">⚠ Kịch bản có {preview.issues} lỗi Bay–Row–Tier.</p>}
    </div>
    {wrong && <p role="alert" className="flex items-start gap-1.5 rounded-md border border-rose-600/30 bg-rose-500/10 px-2.5 py-2 text-[11.5px] leading-relaxed text-rose-700 dark:text-rose-300">
      <CircleAlert className="mt-0.5 size-3.5 shrink-0"/><span><span className="font-semibold">Phương án sai.</span> <MathText>{wrong}</MathText></span></p>}
    <label className="flex cursor-pointer items-center gap-2">
      <input type="checkbox" checked={animateScenario} onChange={e=>setAnimateScenario(e.target.checked)}/>
      Xem cẩu xếp khi nạp kịch bản
    </label>
    {animateScenario && !!s.speed && <small>Cẩu xếp từng container, khoảng {craneTime} ở tốc độ {s.speed}×. Có thể bấm Xếp xong ngay trên khung 3D.</small>}
    {animateScenario && !s.speed && <small>Chọn tốc độ 1×, 4× hoặc 16× để xem cẩu chạy.</small>}
    <button className="primary"
      onClick={()=>dispatch(preset
        ? plan.applyScenario({id:preset.id,animate:animateScenario})
        : plan.applyLesson({id:lessonScenario!.id,animate:animateScenario}))}>Nạp kịch bản</button>
    {active && <small>Kịch bản gốc · <MathText>{activeTitle}</MathText>{origin}</small>}
    {active && <small>Chi tiết mức đầy từng két nằm trong tab Két và nước dằn.</small>}
    </Fold>}
    {show('crane') && <Fold title="Tốc độ cần cẩu" bare={!!tab}>
    <div className="strip">{([1,4,16,0] as const).map(rate=>
      <button key={rate} aria-pressed={s.speed===rate} onClick={()=>dispatch(plan.setCraneSpeed(rate))}>
        {rate ? rate+'×' : 'Tức thời'}
      </button>)}</div>
    {s.lift && <>
      <progress className="w-full" max={s.lift.total} value={s.lift.index}/>
      <span>{s.lift.kind === 'discharge' ? 'Đã dỡ' : 'Đã xếp'} {s.lift.index} / {s.lift.total} container</span>
      <button onClick={()=>dispatch(plan.completeCrane())}>Hoàn thành lượt cẩu</button>
      <button onClick={()=>dispatch(plan.pauseCrane())}>{s.lift.paused?'Tiếp tục':'Tạm dừng'}</button>
    </>}
    </Fold>}
    {show('water') && <Fold title="Vùng nước tại cảng" bare={!!tab}>
    <label><MathText>Tỷ trọng (t/m³)</MathText><select value={s.density} onChange={e=>dispatch(plan.setDensity(+e.target.value))}>
    {[...WATER_DENSITIES,...(WATER_DENSITIES.some(([v])=>v===s.density)?[]:[[s.density,'Tùy chỉnh'] as const])].map(([v,name])=><option key={v} value={v}>{name} · {formatFixed(v,3)}</option>)}</select></label>
    <label><MathText>Độ sâu cầu bến (m)</MathText>
      <NumberInput value={s.berthDepth} min={4} max={30} step={0.1} onCommit={depth=>dispatch(plan.setBerthDepth(depth))}/>
    </label>
    <small>Khoảng nước dưới ki hiện tại {clearance === null ? '—' : <Num value={clearance} unit="m" />}.{Math.abs(s.berthDepth-BERTH_DEPTH)>0.05 && <MathText>{` Hình 3D vẫn vẽ đáy sâu ${formatNumber(BERTH_DEPTH,1)} m.`}</MathText>}</small>
    <button onClick={()=>dispatch(plan.clearCargo())}>Dỡ toàn bộ hàng</button>
    <div className="strip">
      <button onClick={save} title="Lưu phương án trong chương trình">Lưu phương án</button>
      <button onClick={()=>setShowSaved(!showSaved)} title="Mở phương án đã lưu trong chương trình">Mở phương án ({savedPlans.length})</button>
    </div>
    {showSaved && (
      <div className="mt-1 rounded border border-slate-500/20 p-1">
        {brokenPlans > 0 && <small>Bỏ qua {brokenPlans} phương án đã lưu vì dữ liệu bị hỏng.</small>}
        {savedPlans.length === 0 && <small>Chưa có phương án nào được lưu.</small>}
        {savedPlans.map((item, index) => (
          <div key={`${item.name}-${index}`} className="flex items-center justify-between gap-1 py-0.5">
            <span className="truncate text-[11px]">{item.name}</span>
            <span className="flex gap-1">
              <button onClick={()=>openSaved(item)}>Mở</button>
              <button onClick={()=>dispatch(removePlan(index))} title="Xóa phương án này">×</button>
            </span>
          </div>
        ))}
      </div>
    )}
    </Fold>}
  </aside>;
}

export function Readings({ tab, className = 'hidden lg:flex' }: { tab?: ReadingsTab; className?: string } = {}){
  const show = (key: ReadingsTab) => !tab || tab === key;
  const d=useCalmDossier();
  const s=useCalmStowage();
  const dispatch=useAppDispatch();
  const safety=useSafetyAssessment();
  const planned=usePlannedAssessment();
  const o=d.ops;
  const unstable = !!o && isUnstable(o.gm);
  if(!o) return <aside className={'console '+className}>Đang tính trạng thái tải…</aside>;
  const fmt = formatFixed;
  const mid = (o.draftStern + o.draftBow)/2;
  const count20 = s.containers.filter(c=>c.feet===20).length;
  const maxGz = d.gzCriteria.find(c=>c.id==='gzmax');
  const angle = d.criteria.find(c=>c.id==='phimax');
  // Phương án đang xếp mà kết quả cuối không đạt: báo ngay từ đầu, không đợi cẩu xếp xong.
  const doomed = s.lift && planned?.level === 'fail' ? planned : null;
  const criteria = doomed && d.planned ? d.planned.criteria : d.criteria;
  const weather = doomed && d.planned ? d.planned.weather : d.weather;
  const whenDone = doomed && <small className="text-rose-700 dark:text-rose-300">Kết quả khi xếp xong phương án.</small>;
  const status = (pass:boolean | undefined) => pass===undefined ? 'Chưa có dữ liệu' :
    <span className={pass?'text-emerald-600 dark:text-emerald-400':'text-amber-700 dark:text-amber-400'}>{pass?'Đạt':'Chưa đạt'}</span>;
  const row = (name:string, value:React.ReactNode) => <div className="reading"><span><MathText>{name}</MathText></span><strong><MathText>{value}</MathText></strong></div>;
  const checks = (doomed ?? safety)?.checks ?? [];
  // Điều kiện rời bến chỉ xét khi đã làm hàng xong.
  const notable = checks.filter(c => c.level !== 'pass' && !(s.lift && c.group === 'departure'));
  const failures = checks.filter(c => c.level === 'fail').length;
  const mark = { pass:'text-emerald-600', warn:'text-amber-600', fail:'text-rose-600', unknown:'text-slate-500' } as const;
  const checkItem = (c: typeof checks[number]) => <li key={c.id} className="text-slate-900 dark:text-slate-100"><span className={mark[c.level]}>●</span> <MathText>{c.message}</MathText></li>;
  // Cẩu đang làm cả loạt: tàu mới có một phần hàng, số liệu còn thay đổi.
  const working = s.lift && s.lift.total > 1 ? (s.lift.kind === 'discharge' ? 'dỡ' : 'xếp') : null;
  // Hàng vừa đổi mà kết quả chưa tính xong: số đang hiện là của trạng thái trước.
  const stale = !s.lift?.bulk && s.containers !== d.containers;
  /** `listed`: các mục đã liệt kê ngay bên dưới thẻ nên không nhắc lại. */
  const statusCard = (listed = false) => {
    const notes = listed ? <p className="text-[11px] opacity-90">Xem danh sách bên dưới.</p>
      : notable.map(c => <p key={c.id} className="text-[11px] opacity-90"><MathText>{c.message}</MathText></p>);
    if (doomed) {
      const failed = notable.filter(c => c.level === 'fail');
      return (
        <div role="status" className="flex items-start gap-2 rounded-md bg-rose-500/10 px-3 py-2.5 text-rose-700 dark:text-rose-400">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="text-xs font-semibold">Phương án không đạt {failures} mục kiểm tra</p>
            {listed ? notes : failed.map(c => <p key={c.id} className="text-[11px] opacity-90"><MathText>{c.message}</MathText></p>)}
            <p className="mt-1 text-[11px] opacity-90">Đang xếp hàng. Đây là kết quả khi xếp xong.</p>
          </div>
        </div>
      );
    }
    if (working && (safety?.level === 'pass' || safety?.level === 'warn')) {
      return (
        <div role="status" className="flex items-start gap-2 rounded-md bg-cyan-500/10 px-3 py-2.5 text-cyan-800 dark:text-cyan-300">
          <CircleDashed className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="text-xs font-semibold">Đang {working} hàng</p>
            {notable.length > 0 && notes}
            <p className="text-[11px] opacity-90">{!planned ? `Kết quả hiện khi ${working} xong.` : planned.level === 'pass' ? 'Phương án này không vi phạm mục nào khi xếp xong.' : 'Phương án này không trượt mục nào, nhưng có điểm cần lưu ý khi xếp xong.'}</p>
          </div>
        </div>
      );
    }
    if (safety?.level === 'warn') {
      return (
        <div role="status" className="flex items-start gap-2 rounded-md bg-amber-500/10 px-3 py-2.5 text-amber-700 dark:text-amber-400">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="text-xs font-semibold">Có {notable.length} điểm cần lưu ý</p>
            {notes}
          </div>
        </div>
      );
    }
    if (safety?.level === 'pass') {
      return (
        <div role="status" className="flex items-start gap-2 rounded-md bg-emerald-500/10 px-3 py-2.5 text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="text-xs font-semibold">Đạt các tiêu chí của mô hình</p>
            <p className="text-[11px] opacity-90">Kết quả mô phỏng, không thay kiểm tra của sĩ quan trên tàu.</p>
          </div>
        </div>
      );
    }
    if (safety?.level === 'fail') {
      return (
        <div role="status" className="flex items-start gap-2 rounded-md bg-rose-500/10 px-3 py-2.5 text-rose-700 dark:text-rose-400">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="text-xs font-semibold">Chưa đạt {failures} mục kiểm tra</p>
            {listed ? notes : notable.filter(c => c.level === 'fail').map(c => <p key={c.id} className="text-[11px] opacity-90"><MathText>{c.message}</MathText></p>)}
            <p className="mt-1 text-[11px] opacity-90">{working ? `Đang ${working} hàng, kết quả còn thay đổi.` : 'Cần điều chỉnh trước khi tiếp tục làm hàng.'}</p>
          </div>
        </div>
      );
    }
    return (
      <div role="status" className="flex items-start gap-2 rounded-md bg-slate-500/10 px-3 py-2.5 text-slate-600 dark:text-slate-300">
        <CircleDashed className="mt-0.5 size-4 shrink-0" />
        <div>
          <p className="text-xs font-semibold">Chờ dữ liệu</p>
          <p className="text-[11px] opacity-90">Đang tính toán trạng thái tải.</p>
        </div>
      </div>
    );
  };

  return <aside className={'console readings '+className}>
    {show('draft') && <Fold title="Mớn nước" bare={!!tab}>
    {statusCard()}
    {stale && <small role="status">Đang tính lại theo hàng mới…</small>}
    <svg viewBox="0 0 250 90" className="w-full shrink-0" fill="currentColor">
      <path d="M20 70 A55 55 0 0 1 130 70" fill="none" stroke="#64748b" strokeWidth="5" strokeDasharray="2 5"/>
      {!unstable && <path d="M75 70V15" stroke="#06b6d4" strokeWidth="3" transform={`rotate(${Math.max(-90,Math.min(90,o.heelDeg*5))} 75 70)`}/>}
      <circle cx="75" cy="70" r="5"/>
      <text x="8" y="86">Trái</text><text x="110" y="86">Phải</text>
      <text x="151" y="25">Nghiêng</text>{unstable
        ? <text x="151" y="42" fontWeight="700" className="fill-rose-600 dark:fill-rose-400">{UNSTABLE_LABEL}</text>
        : <SvgMath x={151} y={42} fontSize={12} bold>{`${Math.abs(o.heelDeg) < 0.05 ? 0 : fmt(o.heelDeg)}°`}</SvgMath>}
      <text x="151" y="65">Chúi {o.trimByStern>=0?'lái':'mũi'}</text><SvgMath x={151} y={82} fontSize={12} bold>{`${fmt(Math.abs(o.trimByStern))} m`}</SvgMath>
    </svg>
    <ShipProfile state={s} draftStern={o.draftStern} draftBow={o.draftBow} className="w-full shrink-0"/>
    {s.lift?.kind === 'load' && <small>Ô nét đứt là hàng chờ cẩu. Mũi tên cam chỉ bay đang làm.</small>}
    <small><MathText>Mớn hiện tại (m)</MathText>　<span className="text-red-400">┄ Thiết kế <Num value={design} unit="m" fixed /></span></small>
    <small className="text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
      Lái <Num value={o.draftStern} unit="m" fixed /> · Giữa <Num value={mid} unit="m" fixed /> · Mũi <Num value={o.draftBow} unit="m" fixed />
    </small>
    <div className="draft-cards">{[o.draftStern,mid,o.draftBow].map((v,i)=>
      <div key={i}>{['Mớn lái','Mớn giữa','Mớn mũi'][i]}<strong><Num value={v} fixed /></strong></div>)}</div>
    {row('Hiệu số mớn (độ chúi)',Math.abs(o.trimByStern)<0.005?'Cân bằng':(o.trimByStern>0?'Chúi lái ':'Chúi mũi ')+fmt(Math.abs(o.trimByStern))+' m')}
    {row('Mớn tại LCF',fmt(o.draftMid)+' m')}
    {row('Mớn thiết kế (ρ 1,025)',fmt(design)+' m')}
    {row('Mạn khô nhỏ nhất (ước tính)',fmt(FEEDER_DEPTH-Math.max(o.draftStern,o.draftBow))+' m')}
    {row('Khoảng nước dưới ki', d.clearance === null ? '—' :
      <span className={d.clearance <= 0 ? 'text-red-500' : ''}><Num value={d.clearance} unit="m" fixed /></span>)}
    <small>{d.clearance !== null && d.clearance <= 0 ? 'Tàu chạm đáy. ' : ''}Tính từ điểm thấp nhất của vỏ tàu đến đáy bến sâu <Num value={s.berthDepth} digits={1} unit="m" fixed />.</small>
    </Fold>}
    {show('stability') && <Fold title="Ổn định" bare={!!tab}>
    <div className="flex items-center gap-3">
      <strong className={'text-3xl tabular-nums '+(o.gm>=0.15?'text-emerald-600 dark:text-emerald-400':'text-amber-500')}><Num value={o.gm} unit="m" fixed /></strong>
      <small className="flex-1"><MathText>GM đã hiệu chỉnh mặt thoáng</MathText></small>
    </div>
    {row('KM ngang',fmt(o.kmt)+' m')}
    {row('KG',fmt(o.kg)+' m')}
    {row('Hiệu chỉnh mặt thoáng FSC',<span className="text-amber-600 dark:text-amber-400"><Num value={o.fsc} unit="m" fixed /></span>)}
    {row('GM chưa hiệu chỉnh',fmt(o.gmSolid)+' m')}
    {row('Góc nghiêng cân bằng',unstable ? <span className="text-rose-600 dark:text-rose-400">{UNSTABLE_LABEL}</span> : fmt(o.heelDeg,1)+'°')}
    {row('Chu kỳ lắc ước tính',!unstable && Number.isFinite(o.rollPeriod)?fmt(o.rollPeriod,1)+' s':'—')}
    {row('GZ lớn nhất',maxGz && angle ? fmt(maxGz.value)+' m ở '+fmt(angle.value,1)+'°':'—')}
    {row('Hệ số $K$ thời tiết (IMO 2.3)',d.weather ? fmt(d.weather.k,3) : '—')}
    {row('$K$ tra bảng / hiệu chỉnh hàng boong',d.weather ? fmt(d.weather.kBase,3)+' / '+fmt(d.weather.kCargoFactor,3) : '—')}
    </Fold>}
    {show('weight') && <Fold title="Trọng lượng" bare={!!tab}>
    {row('Lượng chiếm nước Δ',fmt(o.displacement,0)+' t')}
    {row('Trọng tải (DWT)',fmt(o.displacement-LIGHTSHIP.weight,0)+' t')}
    {row('Container',count20+' × 20′, '+(s.containers.length-count20)+' × 40′ ('+o.cargoTeu+' TEU)')}
    {row('Khối lượng hàng',fmt(o.cargoWeight,0)+' t')}
    {row('Chất lỏng trong két',fmt(o.ballastWeight+o.consumablesWeight,0)+' t')}
    {row('Nước dằn',fmt(s.ballastFill*100,0)+'%')}
    <input aria-label="Nước dằn" type="range" min="0" max="100" value={Math.round(s.ballastFill*100)} onChange={e=>dispatch(plan.setBallastFill(+e.target.value/100))}/>
    <details><summary>Container theo cảng · {o.cargoTeu} TEU</summary>
    {PORTS.map(p=><div key={p.id}><i style={{background:p.color}}/>{p.name}<b>{s.containers.filter(c=>c.port===p.id).length}</b></div>)}
    </details>
    </Fold>}
    {show('safety') && <>
    <Fold title="Kiểm tra an toàn">
      {statusCard(true)}
      {stale && <small role="status">Đang tính lại theo hàng mới…</small>}
      <ul className="space-y-1 text-[11px]">
        {notable.map(checkItem)}
        {safety && notable.length === 0 && <li className="text-emerald-700 dark:text-emerald-400">● Không có cảnh báo về trạng thái tải.</li>}
      </ul>
      <details><summary>Tất cả {checks.length} mục kiểm tra</summary>
        <ul className="mt-1 space-y-1 text-[11px]">{checks.map(checkItem)}</ul>
      </details>
    </Fold>
    <Fold title="Tiêu chuẩn ổn định · IMO 2.2">
      {whenDone}
      {row('Số tiêu chí đạt',criteria.length ? criteria.filter(c=>c.pass).length+' / '+criteria.length : '—')}
      {criteria.map(c=>{
        const digits = c.unit==='m·rad'?3:c.unit==='°'?1:2;
        return <div key={c.id} className="criterion">
          {row(c.label,status(Number.isFinite(c.value)?c.pass:undefined))}
          <small><Num value={c.value} digits={digits} unit={c.unit} fixed /> <MathText>· Yêu cầu ≥</MathText> <Num value={c.required} digits={digits} unit={c.unit} fixed /></small>
        </div>;
      })}
    </Fold>
    <Fold title="Tiêu chuẩn thời tiết · IMO 2.3">
    {whenDone}
    {row('Kết quả mô phỏng',status(weather?.pass))}
    {weather && <>
      {row('Áp suất gió',fmt(weather.windPressure,0)+' N/m²')}
      {row('Diện tích hứng gió',fmt(weather.windArea,1)+' m²')}
      {row('Hệ số $K$',fmt(weather.k,3))}
      {row('$K$ tra bảng · hệ số hàng boong',fmt(weather.kBase,3)+' · '+fmt(weather.kCargoFactor,3))}
      {row('Nghiêng do gió φ₀ / giới hạn',fmt(weather.phi0,1)+'° / '+fmt(weather.phi0Limit,1)+'°')}
      {row('Góc lắc φ₁',fmt(weather.phi1,1)+'°')}
      {row('Diện tích gió $a$',fmt(weather.areaA,3)+' m·rad')}
      {row('Diện tích hồi phục $b$',fmt(weather.areaB,3)+' m·rad')}
      <small><MathText>Điều kiện đạt khi φ₀ không vượt giới hạn và b ≥ a.</MathText></small>
    </>}
    </Fold>
    <button onClick={()=>dispatch(openWindow('loadingStability'))}>Xem chi tiết tính toán</button>
    </>}
  </aside>;
}
