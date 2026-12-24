import { FEEDER_BEAM, QUAY_EDGE_X, STS_CRANE } from '../../services/shipConstants';

const { rails, boomX, boomLength, boomY, apexX, apexY } = STS_CRANE;
const tip = boomX - boomLength / 2;
const tail = boomX + boomLength / 2;

/** Cẩu bờ nhìn từ đầu cầu tàu, vẽ đúng tỷ lệ theo cẩu trong mô hình 3D (1 đơn vị = 1 m). */
export function Crane() {
  return (
    <svg viewBox="-22 -48 70 58" className="mx-auto block h-52 w-full" role="img" aria-label="Cẩu bờ nhìn từ đầu cầu tàu">
      <rect x="-22" y="0.4" width={QUAY_EDGE_X + 22} height="9.6" fill="#38a3c7" fillOpacity=".3" />
      <path d={`M${-FEEDER_BEAM / 2} -7V5Q${-FEEDER_BEAM / 2} 8 -9 8H9Q${FEEDER_BEAM / 2} 8 ${FEEDER_BEAM / 2} 5V-7Z`} fill="#3c82bb" stroke="#10293a" strokeWidth=".3" />
      <rect x={QUAY_EDGE_X} y="0" width={48 - QUAY_EDGE_X} height="10" fill="#94a3b8" />
      <g stroke="#f5b800" strokeLinecap="square">
        {rails.map((x) => <line key={x} x1={x} x2={x} y1="-1" y2={-boomY} strokeWidth="1.1" />)}
        <line x1={rails[0]} x2={rails[1]} y1="-32.8" y2="-32.8" strokeWidth="1.1" />
        <line x1={tip} x2={tail} y1={-boomY} y2={-boomY} strokeWidth="1.8" />
        <path d={`M20 ${-boomY}L${apexX} ${-apexY}L34 ${-boomY}`} fill="none" strokeWidth=".8" />
      </g>
      <path d={`M${tip} ${-boomY}L${apexX} ${-apexY}L${tail} ${-boomY}`} fill="none" stroke="#c48a06" strokeWidth=".35" />
      <path d={`M-1.2 ${-boomY + 1}V-19M1.2 ${-boomY + 1}V-19`} stroke="#334155" strokeWidth=".2" />
      <rect x="-1.22" y="-19" width="2.44" height="2.59" fill="#c2512f" stroke="#10293a" strokeWidth=".2" />
    </svg>
  );
}
