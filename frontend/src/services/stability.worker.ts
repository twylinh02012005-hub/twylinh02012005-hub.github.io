import { answer, type StabilityReply, type StabilityRequest, type StabilitySetup } from './stabilityJob';

/** Tính đường cong KN ở luồng riêng để hình 3D không phải chờ. Thuật toán nằm ở stabilityCurves và knTable. */
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<{ setup: StabilitySetup } | { id: number; request: StabilityRequest }>) => void) | null;
  postMessage: (reply: StabilityReply) => void;
};
let setup: StabilitySetup | null = null;

scope.onmessage = ({ data }) => {
  if ('setup' in data) setup = data.setup;
  else if (setup) scope.postMessage({ id: data.id, result: answer(setup, data.request) });
};
