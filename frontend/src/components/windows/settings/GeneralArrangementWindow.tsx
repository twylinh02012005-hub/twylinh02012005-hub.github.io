import { useMemo, useState } from 'react';
import { TankTableWindow } from './TankTableWindow';
import { useAppSelector } from '../../../app/hooks';
import { selectSettings } from '../../../features/settings/settingsSlice';
import {
  BAY_CENTERS,
  BAY_TIER_CAPS,
  buildFeederHull,
  FEEDER_BEAM,
  FEEDER_DEPTH,
  FEEDER_DESIGN_DRAFT,
  FEEDER_LOA,
  FEEDER_LPP,
} from '../../../services/containerShip';
import { HULL_SECTION_POINTS, HULL_STATIONS } from '../../../services/hull';
import { formatNumber } from '../../../utils/math';

const STATIONS = HULL_STATIONS;
const LOOP = HULL_SECTION_POINTS * 2 - 1;
const KEEL_INDEX = HULL_SECTION_POINTS - 1;
const DECK_INDEX = LOOP - 1;

const BAY_COLORS = ['#2f6da3', '#2f6da3', '#2f6da3', '#c97e2c', '#c97e2c', '#c97e2c', '#3e7d4f', '#3e7d4f'];

interface HullProfile {
  deck: Array<{ z: number; y: number; half: number }>;
  keel: Array<{ z: number; y: number }>;
  deckYAt: (z: number) => number;
}

export function GeneralArrangementWindow() {
  const [tanks, setTanks] = useState(false);
  return (
    <div className="space-y-3">
      <div className="flex gap-1 rounded-lg bg-slate-500/10 p-1">
        {['Mặt bên và mặt bằng', 'Bản vẽ bố trí két'].map((label, index) => (
          <button
            key={label}
            aria-pressed={tanks === (index === 1)}
            onClick={() => setTanks(index === 1)}
            className="flex-1 rounded-md px-2 py-2 text-xs font-semibold hover:bg-cyan-500/10 aria-pressed:bg-cyan-700 aria-pressed:text-white"
          >
            {label}
          </button>
        ))}
      </div>
      {tanks ? <TankTableWindow /> : <HullDrawing />}
    </div>
  );
}

function HullDrawing() {
  const settings = useAppSelector(selectSettings);
  const draft = useAppSelector(state => state.dossier.ops?.draftMid) ?? settings.draft;

  const profile = useMemo<HullProfile>(() => {
    const hull = buildFeederHull();
    const position = hull.geometry.getAttribute('position');
    const deck: HullProfile['deck'] = [];
    const keel: HullProfile['keel'] = [];
    for (let i = 0; i < STATIONS; i += 1) {
      const deckVertex = i * LOOP + DECK_INDEX;
      const keelVertex = i * LOOP + KEEL_INDEX;
      deck.push({
        z: position.getZ(deckVertex),
        y: position.getY(deckVertex),
        half: Math.abs(position.getX(deckVertex)),
      });
      keel.push({
        z: position.getZ(keelVertex),
        y: position.getY(keelVertex),
      });
    }
    const deckYAt = hull.deckYAt;
    hull.geometry.dispose();
    return { deck, keel, deckYAt };
  }, []);

  const side = useMemo(() => {
    const X = (z: number) => 46 + ((z + 82) / 164) * 820;
    const Y = (y: number) => 262 - y * 6.4;
    const deckPath = profile.deck.map((p) => `${X(p.z).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
    const keelPath = [...profile.keel]
      .reverse()
      .map((p) => `${X(p.z).toFixed(1)},${Y(p.y).toFixed(1)}`)
      .join(' ');
    return { X, Y, hullPath: `M ${deckPath} L ${keelPath} Z` };
  }, [profile]);

  const plan = useMemo(() => {
    const X = (z: number) => 46 + ((z + 82) / 164) * 820;
    const Y = (x: number) => 140 - x * 4.4;
    const starboard = profile.deck.map((p) => `${X(p.z).toFixed(1)},${Y(p.half).toFixed(1)}`).join(' ');
    const port = [...profile.deck]
      .reverse()
      .map((p) => `${X(p.z).toFixed(1)},${Y(-p.half).toFixed(1)}`)
      .join(' ');
    return { X, Y, outline: `M ${starboard} L ${port} Z` };
  }, [profile]);

  const sternDeck = profile.deckYAt(-60);
  const labelClass = 'fill-current text-slate-500 dark:text-slate-400';

  return (
    <div className="space-y-4">
      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        Bản bố trí chung SV Feeder 1200 suy từ hình dáng thân tàu: LOA {formatNumber(FEEDER_LOA, 0)}{' '}
        m, Lpp {formatNumber(FEEDER_LPP, 0)} m, B {formatNumber(FEEDER_BEAM, 0)} m, D{' '}
        {formatNumber(FEEDER_DEPTH, 0)} m, mớn hè {formatNumber(FEEDER_DESIGN_DRAFT, 1)} m. Bay đầu
        (sát lầu cầu) để trống làm khoảng tầm nhìn.
      </p>

      <section>
        <h3 className="mb-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
          Nhìn bên — mũi phía phải
        </h3>
        <svg viewBox="0 0 920 300" className="w-full" role="img" aria-label="Bản bố trí chung nhìn bên">
          <rect x={side.X(-76)} y={side.Y(draft)} width={side.X(76) - side.X(-76)} height={side.Y(0) - side.Y(draft)} fill="#0d5c6e" opacity="0.16" />
          <path d={side.hullPath} fill="#3a5a74" fillOpacity="0.28" stroke="#67c7d8" strokeWidth="1.8" />

          {BAY_CENTERS.map((bayZ, i) => {
            const baseY = profile.deckYAt(bayZ) + 1.65;
            const cap = BAY_TIER_CAPS[i];
            return (
              <g key={bayZ}>
                {cap > 0 ? (
                  <rect
                    x={side.X(bayZ - 6.1)}
                    y={side.Y(baseY + cap * 2.62)}
                    width={side.X(bayZ + 6.1) - side.X(bayZ - 6.1)}
                    height={cap * 2.62 * 6.4}
                    fill={BAY_COLORS[i]}
                    opacity="0.82"
                  />
                ) : (
                  <rect
                    x={side.X(bayZ - 6.1)}
                    y={side.Y(profile.deckYAt(bayZ) + 1.65)}
                    width={side.X(bayZ + 6.1) - side.X(bayZ - 6.1)}
                    height={0.55 * 6.4}
                    fill="#7b877d"
                    opacity="0.7"
                  />
                )}
                <text x={side.X(bayZ)} y={side.Y(baseY + cap * 2.62) - 4} textAnchor="middle" fontSize="11" className={labelClass}>
                  {String(i * 4 + 2).padStart(2, '0')}
                </text>
              </g>
            );
          })}

          <rect x={side.X(-65.5)} y={side.Y(sternDeck + 9)} width={side.X(-54.5) - side.X(-65.5)} height={9 * 6.4} fill="#eef1f3" opacity="0.9" />
          <rect x={side.X(-61.5)} y={side.Y(sternDeck + 12.4)} width={side.X(-54.5) - side.X(-61.5)} height={3.4 * 6.4} fill="#eef1f3" opacity="0.95" />
          <rect x={side.X(-61.5)} y={side.Y(sternDeck + 11.8)} width={side.X(-54.5) - side.X(-61.5)} height={1.5 * 6.4} fill="#16222e" opacity="0.9" />
          <rect x={side.X(-67)} y={side.Y(sternDeck + 15.1)} width={side.X(-63) - side.X(-67)} height={6 * 6.4} fill="#33475e" opacity="0.95" />
          <rect x={side.X(-56)} y={side.Y(profile.deckYAt(-52) + 2.8)} width={side.X(-48) - side.X(-56)} height={3.2 * 6.4} fill="#cfd6db" opacity="0.9" />

          <line x1={side.X(-78)} x2={side.X(78)} y1={side.Y(FEEDER_DESIGN_DRAFT)} y2={side.Y(FEEDER_DESIGN_DRAFT)} stroke="#f59e0b" strokeWidth="1.4" strokeDasharray="7 5" />
          <text x={side.X(-78)} y={side.Y(FEEDER_DESIGN_DRAFT) - 4} fontSize="11" fill="#f59e0b">
            T hè {formatNumber(FEEDER_DESIGN_DRAFT, 1)} m
          </text>
          <line x1={side.X(-78)} x2={side.X(78)} y1={side.Y(draft)} y2={side.Y(draft)} stroke="#22d3ee" strokeWidth="1.4" strokeDasharray="2 4" />
          <text x={side.X(-78)} y={side.Y(draft) + 14} fontSize="11" fill="#22d3ee">
            T hiện tại {formatNumber(draft, 1)} m
          </text>

          <g stroke="currentColor" className="text-slate-400" strokeWidth="1">
            <line x1={side.X(-75)} x2={side.X(75)} y1={24} y2={24} />
            <line x1={side.X(-75)} x2={side.X(-75)} y1={18} y2={30} />
            <line x1={side.X(75)} x2={side.X(75)} y1={18} y2={30} />
            <line x1={side.X(-70)} x2={side.X(70)} y1={42} y2={42} />
            <line x1={side.X(-70)} x2={side.X(-70)} y1={36} y2={48} />
            <line x1={side.X(70)} x2={side.X(70)} y1={36} y2={48} />
            <line x1={886} x2={886} y1={side.Y(0)} y2={side.Y(FEEDER_DEPTH)} />
            <line x1={880} x2={892} y1={side.Y(0)} y2={side.Y(0)} />
            <line x1={880} x2={892} y1={side.Y(FEEDER_DEPTH)} y2={side.Y(FEEDER_DEPTH)} />
          </g>
          <text x={side.X(0)} y={17} textAnchor="middle" fontSize="12" className={labelClass}>
            LOA {formatNumber(FEEDER_LOA, 0)} m
          </text>
          <text x={side.X(0)} y={35} textAnchor="middle" fontSize="11" className={labelClass}>
            Lpp {formatNumber(FEEDER_LPP, 0)} m
          </text>
          <text x={896} y={side.Y(FEEDER_DEPTH / 2)} textAnchor="middle" fontSize="11" className={labelClass} transform={`rotate(-90 896 ${side.Y(FEEDER_DEPTH / 2)})`}>
            D {formatNumber(FEEDER_DEPTH, 0)} m
          </text>
          <text x={side.X(72)} y={side.Y(2)} fontSize="12" fontWeight="600" className="fill-current text-slate-500 dark:text-slate-300">
            MŨI
          </text>
        </svg>
      </section>

      <section>
        <h3 className="mb-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
          Nhìn bằng — từ trên xuống
        </h3>
        <svg viewBox="0 0 920 280" className="w-full" role="img" aria-label="Bản bố trí chung nhìn bằng">
          <path d={plan.outline} fill="#3a5a74" fillOpacity="0.22" stroke="#67c7d8" strokeWidth="1.8" />
          <line x1={plan.X(-78)} x2={plan.X(78)} y1={plan.Y(0)} y2={plan.Y(0)} stroke="currentColor" className="text-slate-400" strokeWidth="1" strokeDasharray="8 5" />

          {BAY_CENTERS.map((bayZ, i) => (
            <g key={bayZ}>
              <rect
                x={plan.X(bayZ - 6.1)}
                y={plan.Y(12.4)}
                width={plan.X(bayZ + 6.1) - plan.X(bayZ - 6.1)}
                height={plan.Y(-12.4) - plan.Y(12.4)}
                fill={BAY_TIER_CAPS[i] > 0 ? BAY_COLORS[i] : '#7b877d'}
                opacity={BAY_TIER_CAPS[i] > 0 ? 0.45 : 0.55}
                stroke="currentColor"
                className="text-slate-500/50 dark:text-slate-300/40"
                strokeWidth="0.8"
              />
              <text x={plan.X(bayZ)} y={plan.Y(13.8)} textAnchor="middle" fontSize="10" className={labelClass}>
                {String(i * 4 + 2).padStart(2, '0')}
              </text>
            </g>
          ))}

          <rect x={plan.X(-65.5)} y={plan.Y(10.2)} width={plan.X(-54.5) - plan.X(-65.5)} height={plan.Y(-10.2) - plan.Y(10.2)} fill="#eef1f3" opacity="0.85" />
          <rect x={plan.X(-61.5)} y={plan.Y(12.3)} width={plan.X(-54.5) - plan.X(-61.5)} height={plan.Y(-12.3) - plan.Y(12.3)} fill="none" stroke="#94a3b8" strokeWidth="1.4" />
          <rect x={plan.X(-67)} y={plan.Y(3)} width={plan.X(-63) - plan.X(-67)} height={plan.Y(-3) - plan.Y(3)} fill="#33475e" opacity="0.9" />

          <g stroke="currentColor" className="text-slate-400" strokeWidth="1">
            <line x1={plan.X(-75)} x2={plan.X(75)} y1={22} y2={22} />
            <line x1={plan.X(-75)} x2={plan.X(-75)} y1={16} y2={28} />
            <line x1={plan.X(75)} x2={plan.X(75)} y1={16} y2={28} />
            <line x1={884} x2={884} y1={plan.Y(-12.5)} y2={plan.Y(12.5)} />
            <line x1={878} x2={890} y1={plan.Y(-12.5)} y2={plan.Y(-12.5)} />
            <line x1={878} x2={890} y1={plan.Y(12.5)} y2={plan.Y(12.5)} />
          </g>
          <text x={plan.X(0)} y={15} textAnchor="middle" fontSize="12" className={labelClass}>
            LOA {formatNumber(FEEDER_LOA, 0)} m
          </text>
          <text x={894} y={plan.Y(0)} textAnchor="middle" fontSize="11" className={labelClass} transform={`rotate(-90 894 ${plan.Y(0)})`}>
            B {formatNumber(FEEDER_BEAM, 0)} m
          </text>
          <text x={plan.X(-73)} y={plan.Y(0) - 6} fontSize="12" fontWeight="600" className="fill-current text-slate-500 dark:text-slate-300">
            LÁI
          </text>
          <text x={plan.X(63)} y={plan.Y(0) - 6} fontSize="12" fontWeight="600" className="fill-current text-slate-500 dark:text-slate-300">
            MŨI
          </text>
        </svg>
      </section>
    </div>
  );
}
