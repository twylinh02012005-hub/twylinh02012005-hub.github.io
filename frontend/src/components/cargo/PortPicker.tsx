import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { setSelectedPort } from '../../features/stowage/stowageSlice';
import { DISCHARGE_PORTS } from '../../services/route';
import { Button, Field } from '../ui';
import { PortBadge } from '../ui/PortDot';

/** Chọn cảng dỡ cho container sắp xếp. */
export function PortPicker() {
  const dispatch = useAppDispatch();
  const selected = useAppSelector((state) => state.stowage.selectedPort);
  return (
    <Field label="Cảng dỡ của container mới">
      <div className="flex flex-wrap gap-1.5">
        <Button variant="outline" size="sm" active={selected === 'auto'} onClick={() => dispatch(setSelectedPort('auto'))}>Tự động theo tuyến</Button>
        {DISCHARGE_PORTS.map((port) => (
          <Button key={port.id} variant="outline" size="sm" active={selected === port.id} onClick={() => dispatch(setSelectedPort(port.id))}>
            <PortBadge port={port} />
            {port.name}
          </Button>
        ))}
      </div>
    </Field>
  );
}
