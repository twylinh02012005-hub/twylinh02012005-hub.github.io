import { useUi } from '../../../hooks/useUi';
import { HullDrawing } from './arrangement/HullDrawing';
import { TankTableWindow } from './TankTableWindow';

export function GeneralArrangementWindow() {
  const [tanks, setTanks] = useUi('arrangementTanks');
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
