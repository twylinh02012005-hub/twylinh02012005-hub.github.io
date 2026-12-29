import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { setSelectedPort } from '../../features/stowage/stowageSlice';
import { PORTS } from '../../services/stowage';
import { Button, Field } from '../ui';
import { PortDot } from '../ui/PortDot';

/** Chọn cảng dỡ cho container sắp xếp. */
export function PortPicker() {
  const dispatch = useAppDispatch();
  const selected = useAppSelector((state) => state.stowage.selectedPort);
  return (
    <Field label="Cảng dỡ của container mới">
      <div className="flex flex-wrap gap-1.5">
        <Button variant="outline" size="sm" active={selected === 'auto'} onClick={() => dispatch(setSelectedPort('auto'))}>Theo tuyến</Button>
        {PORTS.filter((port) => port.id !== 'other').map((port) => (
          <Button key={port.id} variant="outline" size="sm" active={selected === port.id} onClick={() => dispatch(setSelectedPort(port.id))}>
            <PortDot color={port.color} />
            {port.name}
          </Button>
        ))}
      </div>
    </Field>
  );
}
