import { useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, CircleAlert, CircleDashed } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import * as plan from '../../features/stowage/stowageSlice';
import { selectDossier } from '../../features/dossier/dossierSlice';
import { openWindow } from '../../features/windows/windowsSlice';
import { PORTS, BAY_CENTERS, rowsForBay, stackHeight, topContainer } from '../../services/stowage';
import { LESSONS } from '../../services/lessons';
import { validateBayPlan } from '../../services/bayValidation';
import { buildScenario, SCENARIOS } from '../../services/scenarios';
import { FEEDER_DESIGN_DRAFT as design, FEEDER_DEPTH } from '../../services/containerShip';
import { BERTH_BED_Y } from '../../services/port';
import { LIGHTSHIP } from '../../services/loadingStability';
import './console.css';

const EXTRA_SCENARIOS = LESSONS
  .filter(l => ['fresh-water', 'voyage', 'bay-plan', 'practical-plan'].includes(l.id))
  .map(l => ({ ...l, title: l.title.replace(/^Bài\s+\d+\s+—\s*/, '') }));

/** Thẻ có tiêu đề bấm để xổ/thu nội dung. `bare`: chỉ hiện khung thẻ, không có tiêu đề (dùng trong bảng nổi theo tab). */
function Fold({ title, bare = false, children }: { title: string; bare?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  if (bare) return <section className="console-card">{children}</section>;
  return <section className="console-card">
    <button type="button" className="fold-head" aria-expanded={open} onClick={() => setOpen(!open)}>
      <h2>{title}</h2>
      <ChevronDown className={'size-4 shrink-0 opacity-60 transition-transform '+(open ? '' : '-rotate-90')}/>
    </button>
    {open && children}
  </section>;
}

export type ControlsTab = 'ops' | 'scenario' | 'crane' | 'water';

export function Controls({ tab, className = '' }: { tab?: ControlsTab; className?: string } = {}) {
  const show = (key: ControlsTab) => !tab || tab === key;
  const dispatch = useAppDispatch();
  const s = useAppSelector(plan.selectStowage);
  const {randomWeight:random, placement:zone, observing:observe} = s;
  const [scenarioId, select] = useState<string>(s.scenarioId ?? 'ballast');
  const [animateScenario, setAnimateScenario] = useState(false);
  const preset = SCENARIOS.find(item => item.id === scenarioId);
  const lessonScenario = EXTRA_SCENARIOS.find(item => item.id === scenarioId);
  const scenario = preset ?? lessonScenario ?? SCENARIOS[0];
  const selectedScenarioId = preset?.id ?? lessonScenario?.id ?? SCENARIOS[0].id;
  const active = SCENARIOS.find(item => item.id === s.scenarioId);
  const preview = useMemo(() => {
    const setup = preset ? buildScenario(preset.id) : lessonScenario!.build();
    const short = setup.containers.filter(c => c.feet === 20).length;
    return { short, long:setup.containers.length-short, ballast:Math.round(setup.ballastFill*100), issues:validateBayPlan(setup.containers).length };
  }, [preset, lessonScenario]);
  const waterLevel = useAppSelector(state => state.settings.draft);
  const PLAN_KEY = 'tinh-on-dinh-plans';
  interface SavedPlan {
    name: string;
    containers: Parameters<typeof plan.loadPlan>[0]['containers'];
    ballastFill: number;
    tankFills?: Record<string, number>;
    density: number;
  }
  const [savedPlans, setSavedPlans] = useState<SavedPlan[]>(() => {
    try {
      const raw = localStorage.getItem(PLAN_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [showSaved, setShowSaved] = useState(false);
  function persist(plans: SavedPlan[]) {
    localStorage.setItem(PLAN_KEY, JSON.stringify(plans));
    setSavedPlans(plans);
  }
  function openSaved(item: SavedPlan) {
    dispatch(plan.loadPlan({
      containers: item.containers,
      ballastFill: item.ballastFill,
      tankFills: item.tankFills,
      density: item.density,
    }));
    setShowSaved(false);
    dispatch(plan.setNotice(`Đã mở phương án "${item.name}".`));
  }
  function load() {
    const planned = s.lift ? {...s, containers: [...s.containers, ...s.lift.queue]} : s;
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
    dispatch(plan.setNotice('Không còn vị trí phù hợp trong vùng đã chọn.'));
  }
  function save(){
    const name = new Date().toLocaleString('vi-VN');
    const item: SavedPlan = {
      name,
      containers: s.containers,
      ballastFill: s.ballastFill,
      tankFills: s.tankFills,
      density: s.density,
    };
    persist([item, ...savedPlans].slice(0, 10));
    dispatch(plan.setNotice(`Đã lưu phương án "${name}" trong chương trình.`));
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
    <label>Khối lượng <b>{random?'4–28':s.newWeight} t</b></label>
    <input type="range" aria-label="Khối lượng" min="4" max="30" disabled={random} value={s.newWeight} onChange={e=>dispatch(plan.setNewWeight(+e.target.value))}/>
    <span><input type="checkbox" checked={random} id="randomWeight" onChange={e=>dispatch(plan.setCargoOptions({randomWeight:e.target.checked}))}/> <label htmlFor="randomWeight">Ngẫu nhiên mỗi lần xếp</label></span>
    <label>Cảng xếp<input value={s.origin} onChange={e=>dispatch(plan.setCargoOptions({origin:e.target.value}))}/></label>
    <label>Cảng dỡ</label>
    <div className="grid grid-cols-2 gap-1">{PORTS.map(p=><button key={p.id} aria-pressed={s.selectedPort===p.id} onClick={()=>dispatch(plan.setSelectedPort(p.id))}><i style={{background:p.color}}/>{p.name}</button>)}</div>
    <label>Màu container theo</label>
    <div className="strip">{([['port','Cảng dỡ'],['weight','Khối lượng']] as const).map(([value,label])=>
      <button key={value} aria-pressed={s.colorBy===value} onClick={()=>dispatch(plan.setColorBy(value))}>{label}</button>)}</div>
    <small>{s.colorBy==='weight' ? 'Xanh nhạt → đỏ đậm theo w (t).' : 'Màu theo cảng dỡ như bảng trên.'}</small>
    <button className="primary" onClick={load}>+ Xếp một container</button>
    <button onClick={()=>dispatch(openWindow('stowagePlan'))}>Chọn vị trí trên sơ đồ</button>
    </>}
    </Fold>}
    {show('scenario') && <Fold title="Kịch bản" bare={!!tab}>
    <select aria-label="Kịch bản" value={selectedScenarioId} onChange={e=>select(e.target.value)}>
      <optgroup label="Tình huống ổn định">{SCENARIOS.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}{EXTRA_SCENARIOS.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</optgroup>
    </select>
    <div className="rounded-md border border-cyan-600/25 bg-cyan-500/5 px-2.5 py-2 leading-relaxed">
      <p>{scenario.goal}</p>
      <p className="mt-1 text-[11px] font-medium tabular-nums text-cyan-700 dark:text-cyan-300">
        {preview.short + preview.long ? preview.short+' × 20′ · '+preview.long+' × 40′' : 'Không hàng'} · Dằn {preview.ballast}%
      </p>
      {preview.issues > 0 && <p className="mt-1 text-[11px] font-semibold text-red-600 dark:text-red-300">⚠ Kịch bản có {preview.issues} lỗi Bay–Row–Tier.</p>}
      {['topheavy','list','head','hog','vis'].includes(scenario.id) && <p className="mt-1 text-[11px] font-semibold text-amber-600 dark:text-amber-300">⚠ Kịch bản kiểm tra sai lệch ổn định, không dùng làm phương án chuẩn.</p>}
    </div>
    <label className="flex cursor-pointer items-center gap-2">
      <input type="checkbox" checked={animateScenario} onChange={e=>setAnimateScenario(e.target.checked)}/>
      Xem cẩu xếp khi nạp kịch bản
    </label>
    {animateScenario && !s.speed && <small>Chọn tốc độ 1×, 4× hoặc 16× để xem cẩu chạy.</small>}
    <div className="strip">
      <button disabled={!!s.lift} className="primary disabled:opacity-45"
        onClick={()=>dispatch(preset
          ? plan.applyScenario({id:preset.id,animate:animateScenario})
          : plan.applyLesson({id:lessonScenario!.id,animate:animateScenario}))}>Nạp kịch bản</button>
      <button onClick={()=>dispatch(openWindow('autoStow'))}>Xếp tự động</button>
    </div>
    {active && <small>Kịch bản gốc · {active.title}</small>}
    {active && <small>Chi tiết mức đầy từng két nằm trong tab Két và nước dằn.</small>}
    </Fold>}
    {show('crane') && <Fold title="Tốc độ cần cẩu" bare={!!tab}>
    <label className="flex cursor-pointer items-center gap-2">
      <input type="checkbox" checked={s.craneEnabled} disabled={!!s.lift}
        onChange={e=>dispatch(plan.enableCrane(e.target.checked))}/>
      Dùng cẩu khi xếp thủ công và tự động
    </label>
    <div className="strip">{([1,4,16,0] as const).map(rate=>
      <button key={rate} aria-pressed={s.speed===rate} onClick={()=>dispatch(plan.setCraneSpeed(rate))}>
        {rate ? rate+'×' : 'Tức thời'}
      </button>)}</div>
    {s.lift && <>
      <progress className="w-full" max={s.lift.total} value={s.lift.index}/>
      <span>Đã xếp {s.lift.index} / {s.lift.total} container</span>
      <button onClick={()=>dispatch(plan.completeCrane())}>Hoàn thành lượt cẩu</button>
      <button onClick={()=>dispatch(plan.pauseCrane())}>{s.lift.paused?'Tiếp tục':'Tạm dừng'}</button>
    </>}
    </Fold>}
    {show('water') && <Fold title="Vùng nước tại cảng" bare={!!tab}>
    <label>Tỷ trọng (t/m³)<select value={s.density} onChange={e=>dispatch(plan.setDensity(+e.target.value))}>
    {[1.025,1.012,1,...(![1.025,1.012,1].includes(s.density)?[s.density]:[])].map((v,i)=><option key={v} value={v}>{['Biển','Lợ','Ngọt','Tùy chỉnh'][i]} · {v}</option>)}</select></label>
    <label>Độ sâu cầu bến (m)
      <input type="number" min={4} max={30} step={0.1} value={s.berthDepth}
        onChange={e=>dispatch(plan.setBerthDepth(+e.target.value || 11))}/>
    </label>
    <small>Mớn nước hiện tại {waterLevel.toFixed(2).replace('.', ',')} m · đáy phẳng ngang chân tường bến (mô phỏng {BERTH_BED_Y} m).</small>
    <button onClick={()=>dispatch(plan.clearCargo())}>Dỡ toàn bộ hàng</button>
    <div className="strip">
      <button onClick={save} title="Lưu phương án trong chương trình">Lưu phương án</button>
      <button onClick={()=>setShowSaved(!showSaved)} title="Mở phương án đã lưu trong chương trình">Mở phương án ({savedPlans.length})</button>
    </div>
    {showSaved && (
      <div className="mt-1 rounded border border-slate-500/20 p-1">
        {savedPlans.length === 0 && <small>Chưa có phương án nào được lưu.</small>}
        {savedPlans.map((item, index) => (
          <div key={`${item.name}-${index}`} className="flex items-center justify-between gap-1 py-0.5">
            <span className="truncate text-[11px]">{item.name}</span>
            <span className="flex gap-1">
              <button onClick={()=>openSaved(item)}>Mở</button>
              <button onClick={()=>persist(savedPlans.filter((_,i)=>i!==index))} title="Xóa phương án này">×</button>
            </span>
          </div>
        ))}
      </div>
    )}
    </Fold>}
  </aside>;
}

export type ReadingsTab = 'draft' | 'stability' | 'weight' | 'safety';

export function Readings({ tab, className = 'hidden lg:flex' }: { tab?: ReadingsTab; className?: string } = {}){
  const show = (key: ReadingsTab) => !tab || tab === key;
  const d=useAppSelector(selectDossier);
  const s=useAppSelector(plan.selectStowage);
  const dispatch=useAppDispatch();
  const o=d.ops;
  if(!o) return <aside className={'console '+className}>Đang tính trạng thái tải…</aside>;
  const y=(t:number)=>76-4*t;
  const fmt = (value:number, digits=2) => Number.isFinite(value)
    ? value.toLocaleString('vi-VN',{minimumFractionDigits:digits, maximumFractionDigits:digits}) : '—';
  const mid = (o.draftStern + o.draftBow)/2;
  const count20 = s.containers.filter(c=>c.feet===20).length;
  const maxGz = d.gzCriteria.find(c=>c.id==='gzmax');
  const angle = d.criteria.find(c=>c.id==='phimax');
  const weather = d.weather;
  const status = (pass:boolean | undefined) => pass===undefined ? 'Chưa có dữ liệu' :
    <span className={pass?'text-emerald-600 dark:text-emerald-400':'text-amber-700 dark:text-amber-400'}>{pass?'Đạt':'Chưa đạt'}</span>;
  const row = (name:string, value:React.ReactNode) => <div className="reading"><span>{name}</span><strong>{value}</strong></div>;
  const maxDraft = Math.max(o.draftBow, o.draftStern);
  const bayIssues = validateBayPlan(s.containers);
  const failedCriteria = d.criteria.filter(c => Number.isFinite(c.value) && !c.pass);
  const unsafeScenario = ['topheavy', 'list', 'head', 'hog', 'vis'].includes(s.scenarioId ?? '');
  const deckCargoByBay = BAY_CENTERS.map((_, bay) => {
    const cargo = s.containers.filter(c => c.zone === 'deck' && c.bay === bay);
    return { bay, tiers: cargo.length ? Math.max(...cargo.map(c => c.tier)) + 1 : 0 };
  }).filter(item => item.tiers > 0);
  const checks = [
    ...d.criteria.map(c => Number.isFinite(c.value) ? c.pass : undefined),
    weather?.pass,
    Number.isFinite(maxDraft) ? maxDraft <= design : undefined,
    Number.isFinite(maxDraft) ? maxDraft <= s.berthDepth : undefined,
    bayIssues.length === 0,
    unsafeScenario ? false : true,
  ];
  const safety = checks.includes(false) ? false :
    d.criteria.length === 6 && checks.every(Boolean) ? true : undefined;
  const statusCard = () => {
    if (safety === true) {
      return (
        <div role="status" className="flex items-start gap-2 rounded-md bg-emerald-500/10 px-3 py-2.5 text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="text-xs font-semibold">Trạng thái tải an toàn</p>
            <p className="text-[11px] opacity-90">Có thể tiếp tục làm hàng.</p>
          </div>
        </div>
      );
    }
    if (safety === false) {
      return (
        <div role="status" className="flex items-start gap-2 rounded-md bg-rose-500/10 px-3 py-2.5 text-rose-700 dark:text-rose-400">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="text-xs font-semibold">Trạng thái tải không an toàn</p>
            <p className="text-[11px] opacity-90">Cần điều chỉnh trước khi tiếp tục làm hàng.</p>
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

  // Các lỗi tổng quát đã được nêu ngay dưới tiêu đề Kiểm tra an toàn.
  // Khung chi tiết chỉ giữ lỗi Bay Plan/kịch bản để tránh lặp nội dung và chiếm diện tích.
  const detailWarnings = [
    ...(bayIssues.length ? [`Sơ đồ Bay–Row–Tier có ${bayIssues.length} lỗi: ${bayIssues[0].message}`] : []),
    ...(unsafeScenario ? ['Kịch bản được đánh dấu Sai, chỉ dùng để học và kiểm tra lỗi.'] : []),
  ];

  return <aside className={'console readings '+className}>
    {show('draft') && <Fold title="Mớn nước" bare={!!tab}>
    {statusCard()}
    <svg viewBox="0 0 250 90" className="w-full shrink-0" fill="currentColor">
      <path d="M20 70 A55 55 0 0 1 130 70" fill="none" stroke="#64748b" strokeWidth="5" strokeDasharray="2 5"/>
      <path d="M75 70V15" stroke="#06b6d4" strokeWidth="3" transform={`rotate(${Math.max(-90,Math.min(90,o.heelDeg*5))} 75 70)`}/>
      <circle cx="75" cy="70" r="5"/>
      <text x="8" y="86">Trái</text><text x="110" y="86">Phải</text>
      <text x="151" y="25">Nghiêng</text><text x="151" y="42" fontWeight="700">{fmt(o.heelDeg)}°</text>
      <text x="151" y="65">Chúi {o.trimByStern>=0?'lái':'mũi'}</text><text x="151" y="82" fontWeight="700">{fmt(Math.abs(o.trimByStern))} m</text>
    </svg>
    <svg viewBox="0 0 250 88" className="w-full shrink-0">
      <path d="M8 28H24V8H49V28H209V20H244L223 68Q220 76 204 76H43L8 49Z" fill="#64748b33" stroke="currentColor"/>
      {deckCargoByBay.map(({ bay, tiers }, index) => {
        const x = 48 + index * (184 / Math.max(deckCargoByBay.length, 1));
        const width = Math.max(8, 184 / Math.max(deckCargoByBay.length, 1) - 3);
        const waterY = y(o.draftMid);
        return Array.from({ length: Math.min(tiers, 4) }, (_, tier) => (
          <rect
            key={`draft-cargo-${bay}-${tier}`}
            x={x}
            y={Math.max(8, waterY - 7 - tier * 7)}
            width={width}
            height="6"
            rx="0.8"
            fill="#eab308"
            stroke="#ca8a04"
            strokeWidth="0.5"
          />
        ));
      })}
      <path d={`M0 ${y(design)}H250`} stroke="#f87171" strokeDasharray="5 3"/>
      <path d={`M0 ${y(o.draftStern)}L250 ${y(o.draftBow)}V88H0Z`} stroke="#06b6d4" fill="#06b6d424"/>
    </svg>
    <small>Mớn hiện tại (m)　<span className="text-red-400">┄ Thiết kế {fmt(design)} m</span></small>
    <small className="text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
      Lái {fmt(o.draftStern)} m · Giữa {fmt(mid)} m · Mũi {fmt(o.draftBow)} m
    </small>
    <div className="draft-cards">{[o.draftStern,mid,o.draftBow].map((v,i)=>
      <div key={i}>{['Mớn lái','Mớn giữa','Mớn mũi'][i]}<strong>{fmt(v)}</strong></div>)}</div>
    {row('Hiệu số mớn (trim)',Math.abs(o.trimByStern)<0.005?'Cân bằng':(o.trimByStern>0?'Chúi lái ':'Chúi mũi ')+fmt(Math.abs(o.trimByStern))+' m')}
    {row('Mớn tại LCF',fmt(o.draftMid)+' m')}
    {row('Mớn thiết kế (ρ 1,025)',fmt(design)+' m')}
    {row('Mạn khô nhỏ nhất (ước tính)',fmt(FEEDER_DEPTH-Math.max(o.draftStern,o.draftBow))+' m')}
    {row('Khoảng nước dưới ki', d.clearance === null ? '—' :
      <span className={d.clearance <= 0 ? 'text-red-500' : ''}>{fmt(d.clearance)} m</span>)}
    <small>{d.clearance !== null && d.clearance <= 0 ? 'Chạm đáy mô phỏng. ' : ''}Tính từ điểm thấp nhất của vỏ tàu đến đáy phẳng giả định.</small>
    </Fold>}
    {show('stability') && <Fold title="Ổn định" bare={!!tab}>
    <div className="flex items-center gap-3">
      <strong className={'text-3xl tabular-nums '+(o.gm>=0.15?'text-emerald-600 dark:text-emerald-400':'text-amber-500')}>{fmt(o.gm)} m</strong>
      <small className="flex-1">GM đã hiệu chỉnh mặt thoáng</small>
    </div>
    {row('KM ngang',fmt(o.kmt)+' m')}
    {row('KG',fmt(o.kg)+' m')}
    {row('Hiệu chỉnh mặt thoáng FSC',<span className="text-amber-600 dark:text-amber-400">{fmt(o.fsc)} m</span>)}
    {row('GM chưa hiệu chỉnh',fmt(o.gmSolid)+' m')}
    {row('Góc nghiêng cân bằng',fmt(o.heelDeg,1)+'°')}
    {row('Chu kỳ lắc ước tính',Number.isFinite(o.rollPeriod)?fmt(o.rollPeriod,1)+' s':'—')}
    {row('GZ lớn nhất',maxGz && angle ? fmt(maxGz.value)+' m ở '+fmt(angle.value,1)+'°':'—')}
    {row('Hệ số K thời tiết (IMO 2.3)',weather ? fmt(weather.k,3) : '—')}
    {row('K tra bảng / hiệu chỉnh hàng boong',weather ? fmt(weather.kBase,3)+' / '+fmt(weather.kCargoFactor,3) : '—')}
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
      <ul className="space-y-1 text-[11px]">
        {failedCriteria.length > 0 && <li className="text-slate-900 dark:text-slate-100"><span className="text-rose-600">●</span> Không đạt {failedCriteria.length}/{d.criteria.length} tiêu chuẩn ổn định IMO (xem tab Đường cong GZ).</li>}
        {Math.abs(o.heelDeg) >= 1.5 && <li className="text-slate-900 dark:text-slate-100"><span className="text-amber-600">●</span> Góc nghiêng {fmt(Math.abs(o.heelDeg), 1)}°: nên cân bằng bằng két chống nghiêng.</li>}
        {maxDraft > design && <li className="text-slate-900 dark:text-slate-100"><span className="text-rose-600">●</span> Mớn lớn nhất {fmt(maxDraft)} m vượt mớn thiết kế {fmt(design)} m.</li>}
        {d.clearance !== null && d.clearance <= 0 && <li className="text-slate-900 dark:text-slate-100"><span className="text-rose-600">●</span> Khoảng nước dưới ky không đủ, nguy cơ chạm đáy mô phỏng.</li>}
        {failedCriteria.length === 0 && Math.abs(o.heelDeg) < 1.5 && maxDraft <= design && !(d.clearance !== null && d.clearance <= 0) &&
          <li className="text-emerald-700 dark:text-emerald-400">● Không có cảnh báo chung.</li>}
      </ul>
    </Fold>
    {detailWarnings.length > 0 && <section role="alert" className="rounded-md border border-rose-300/60 bg-rose-500/10 px-3 py-2 text-rose-700 dark:border-rose-400/30 dark:text-rose-300">
      <p className="text-xs font-semibold">⚠ Cảnh báo chi tiết: {detailWarnings.length} lỗi cần xử lý</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] leading-snug">
        {detailWarnings.map((warning, index) => <li key={`${index}-${warning}`}>{warning}</li>)}
      </ul>
    </section>}
    <Fold title="Tiêu chuẩn ổn định · IMO 2.2">
      {row('Số tiêu chí đạt',d.criteria.length ? d.criteria.filter(c=>c.pass).length+' / '+d.criteria.length : '—')}
      {d.criteria.map(c=>{
        const digits = c.unit==='m·rad'?3:c.unit==='°'?1:2;
        return <div key={c.id} className="criterion">
          {row(c.label,status(Number.isFinite(c.value)?c.pass:undefined))}
          <small>{fmt(c.value,digits)} {c.unit} · Yêu cầu ≥ {fmt(c.required,digits)} {c.unit}</small>
        </div>;
      })}
    </Fold>
    <Fold title="Tiêu chuẩn thời tiết · IMO 2.3">
    {row('Kết quả mô phỏng',status(weather?.pass))}
    {weather && <>
      {row('Áp suất gió',fmt(weather.windPressure,0)+' N/m²')}
      {row('Diện tích hứng gió',fmt(weather.windArea,1)+' m²')}
      {row('Hệ số K',fmt(weather.k,3))}
      {row('K tra bảng · hệ số hàng boong',fmt(weather.kBase,3)+' · '+fmt(weather.kCargoFactor,3))}
      {row('Nghiêng do gió φ₀ / giới hạn',fmt(weather.phi0,1)+'° / '+fmt(weather.phi0Limit,1)+'°')}
      {row('Góc lắc φ₁',fmt(weather.phi1,1)+'°')}
      {row('Diện tích gió a',fmt(weather.areaA,3)+' m·rad')}
      {row('Diện tích hồi phục b',fmt(weather.areaB,3)+' m·rad')}
      <small>Điều kiện đạt khi φ₀ không vượt giới hạn và b ≥ a.</small>
    </>}
    </Fold>
    <button onClick={()=>dispatch(openWindow('loadingStability'))}>Xem chi tiết tính toán</button>
    </>}
  </aside>;
}
