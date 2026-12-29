import type { ImoCriterion, OpsResult, StrengthResult, WeatherResult } from '../types/ship';
import { bayCode, positionCodeSpaced } from './autoStow';
import { FEEDER_BEAM, FEEDER_DEPTH, FEEDER_DESIGN_DRAFT, FEEDER_LPP } from './shipConstants';
import { onlyDeparture } from './loadingStatus';
import { isUnstable, UNSTABLE_LABEL } from './loadingStability';
import type { CheckLevel, SafetyAssessment } from './safetyAssessment';
import { BAY_CENTERS, countTeu, PORTS, type CargoContainer } from './stowage';

export const REPORT_SECTIONS = [
  { id: 'condition', label: 'Mớn nước và ổn định' },
  { id: 'criteria', label: 'Tiêu chuẩn IMO và thời tiết' },
  { id: 'gz', label: 'Đường cong GZ' },
  { id: 'strength', label: 'Sức bền dọc' },
  { id: 'cargo', label: 'Hàng theo cảng và theo bay' },
  { id: 'weights', label: 'Bảng trọng lượng' },
  { id: 'list', label: 'Danh sách từng container' },
] as const;

export type ReportSection = (typeof REPORT_SECTIONS)[number]['id'];

export interface ReportInput {
  shipName: string;
  scenario: string;
  voyage: string;
  author: string;
  date: Date;
  sections: readonly ReportSection[];
  containers: CargoContainer[];
  /** Số container còn chờ cẩu, chưa nằm trong kết quả tính. */
  waiting: number;
  density: number;
  ops: OpsResult;
  criteria: ImoCriterion[];
  weather: WeatherResult | null;
  strength: StrengthResult | null;
  blind: number | null;
  safety: SafetyAssessment;
  /** GZ (m) theo góc nghiêng (°); null khi chưa tính xong KN. */
  gz: ((angle: number) => number) | null;
}

const esc = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Số lẻ cố định để các cột thẳng hàng; số làm tròn về 0 thì không mang dấu trừ. */
const num = (value: number, digits = 2) => {
  if (!Number.isFinite(value)) return '—';
  const rounded = Number(value.toFixed(digits)) || 0;
  return rounded.toLocaleString('vi-VN', { minimumFractionDigits: digits, maximumFractionDigits: digits });
};
const portName = (id: CargoContainer['port']) => PORTS.find((p) => p.id === id)?.name ?? id;
const LEVEL: Record<CheckLevel, string> = { pass: 'Đạt', warn: 'Lưu ý', fail: 'Không đạt', unknown: 'Chưa có dữ liệu' };
const badge = (level: CheckLevel) => `<b class="${level}">${LEVEL[level]}</b>`;

/** Bảng: cột đầu là chữ, các cột sau canh phải. Ô đã được thoát ký tự HTML trước khi truyền vào. */
function table(head: string[], rows: string[][], foot?: string[]): string {
  const line = (cells: string[], tag: string) => `<tr>${cells.map((c) => `<${tag}>${c}</${tag}>`).join('')}</tr>`;
  return `<table><thead>${line(head, 'th')}</thead><tbody>${rows.map((r) => line(r, 'td')).join('')}${
    foot ? line(foot, 'td').replace('<tr>', '<tr class="total">') : ''}</tbody></table>`;
}

function gzPlot(gz: (angle: number) => number): string {
  const angles = Array.from({ length: 81 }, (_, i) => i);
  const values = angles.map(gz);
  const hi = Math.max(0.1, ...values);
  const lo = Math.min(0, ...values);
  const X = (a: number) => 46 + (a / 80) * 584;
  const Y = (v: number) => 12 + ((hi - v) / (hi - lo)) * 176;
  const path = values.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
  const peak = values.indexOf(Math.max(...values));
  return `<svg viewBox="0 0 640 216" role="img" aria-label="Đường cong GZ">
${[0, 20, 40, 60, 80].map((a) => `<path d="M${X(a)} 12V188" stroke="#dbe2e8"/><text x="${X(a)}" y="206" text-anchor="middle">${a}°</text>`).join('')}
<path d="M46 ${Y(0)}H630" stroke="#64748b"/><text x="40" y="${Y(0) + 4}" text-anchor="end">0</text>
<text x="40" y="${Y(hi) + 4}" text-anchor="end">${num(hi)}</text>
<path d="${path}" fill="none" stroke="#0e7490" stroke-width="2.5"/>
<circle cx="${X(peak)}" cy="${Y(values[peak])}" r="3.5" fill="#0e7490"/></svg>
<p class="note">GZ lớn nhất ${num(values[peak])} m tại góc nghiêng ${peak}°. Trục đứng: GZ (m).</p>`;
}

function sectionHtml(id: ReportSection, d: ReportInput): string {
  const { ops, containers } = d;
  switch (id) {
    case 'condition': {
      const trim = `${num(Math.abs(ops.trimByStern))} m ${ops.trimByStern >= 0 ? 'về lái' : 'về mũi'}`;
      const side = Math.abs(ops.heelDeg) < 0.05 ? '' : ops.heelDeg > 0 ? ' mạn phải' : ' mạn trái';
      const heel = isUnstable(ops.gm) ? UNSTABLE_LABEL : `${num(Math.abs(ops.heelDeg), 1)}°${side}`;
      return `<div class="two">${table(['Mớn nước', 'Giá trị'], [
        ['Mớn lái', `${num(ops.draftStern)} m`], ['Mớn giữa', `${num((ops.draftStern + ops.draftBow) / 2)} m`], ['Mớn mũi', `${num(ops.draftBow)} m`],
        ['Độ chúi', trim], ['Góc nghiêng', heel], ['Mớn thiết kế', `${num(FEEDER_DESIGN_DRAFT)} m`],
        ['Tỷ trọng nước', `${num(d.density, 3)} t/m³`],
      ])}${table(['Ổn định', 'Giá trị'], [
        ['Lượng chiếm nước', `${num(ops.displacement, 0)} t`], ['Trọng lượng hàng', `${num(ops.cargoWeight, 0)} t`],
        ['Nước dằn', `${num(ops.ballastWeight, 0)} t`], ['KG', `${num(ops.kg)} m`],
        ['Hiệu chỉnh mặt thoáng', `${num(ops.fsc)} m`], ['GM đã hiệu chỉnh', `${num(ops.gm)} m`],
        ['Vùng khuất trước mũi', d.blind === null ? '—' : Number.isFinite(d.blind) ? `${num(d.blind, 0)} m` : 'Che hết tầm nhìn'],
      ])}</div>`;
    }
    case 'criteria': {
      const rows = d.criteria.map((c) => {
        const digits = c.unit === 'm·rad' ? 3 : c.unit === '°' ? 1 : 2;
        return [esc(c.label), `${num(c.value, digits)} ${esc(c.unit)}`, `≥ ${num(c.required, digits)} ${esc(c.unit)}`,
          badge(!Number.isFinite(c.value) ? 'unknown' : c.pass ? 'pass' : 'fail')];
      });
      const w = d.weather;
      if (w) rows.push(['Thời tiết QCVN 21: diện tích b so với a', `${num(w.areaB, 3)} m·rad`, `≥ ${num(w.areaA, 3)} m·rad`, badge(w.pass ? 'pass' : 'fail')]);
      return rows.length ? table(['Tiêu chí', 'Tính được', 'Yêu cầu', 'Kết quả'], rows) : '<p>Chưa tính xong tiêu chuẩn ổn định.</p>';
    }
    case 'gz':
      return d.gz ? gzPlot(d.gz) : '<p>Chưa tính xong đường cong GZ.</p>';
    case 'strength': {
      const s = d.strength;
      if (!s) return '<p>Chưa tính được sức bền dọc.</p>';
      const bend = (m: number) => (m >= 0 ? 'vồng' : 'võng');
      const g = s.governing;
      return `${table(['Đại lượng', 'Giá trị', 'Vị trí từ AP'], [
        ['Mômen uốn lớn nhất', `${num(Math.abs(s.maxMoment.value), 0)} t·m (${bend(s.maxMoment.value)})`, `${num(s.maxMoment.x, 0)} m`],
        ...(g ? [['Tỷ lệ so với giới hạn tham chiếu', `${num(g.usage * 100, 0)}% của ${num(g.limit, 0)} t·m`, `${num(g.x, 0)} m`]] : []),
        ['Lực cắt lớn nhất', `${num(Math.abs(s.maxShear.value), 0)} t`, `${num(s.maxShear.x, 0)} m`],
      ])}<p class="note">Giới hạn mômen tham chiếu theo IACS UR S11, không thay Loading Manual của tàu.</p>`;
    }
    case 'cargo': {
      const total = (items: CargoContainer[]) => [String(items.length), num(countTeu(items), 0),
        num(items.reduce((n, c) => n + c.weight, 0), 1)];
      const ports = PORTS.map((p) => [p, containers.filter((c) => c.port === p.id)] as const).filter(([, items]) => items.length);
      const bays = BAY_CENTERS.map((_, bay) => bay).reverse().map((bay) => {
        const items = containers.filter((c) => c.bay === bay);
        const zone = (z: CargoContainer['zone']) => String(items.filter((c) => c.zone === z).length);
        return [`Bay ${bayCode(bay)}`, zone('hold'), zone('deck'), ...total(items).slice(1)];
      });
      if (!containers.length) return '<p>Tàu chưa có hàng.</p>';
      const count = (z: CargoContainer['zone']) => String(containers.filter((c) => c.zone === z).length);
      return table(['Cảng dỡ', 'Container', 'TEU', 'Tấn'], ports.map(([p, items]) => [p.name, ...total(items)]), ['Tổng', ...total(containers)])
        + table(['Bay (mũi → lái)', 'Trong hầm', 'Trên boong', 'TEU', 'Tấn'], bays,
          ['Tổng', count('hold'), count('deck'), ...total(containers).slice(1)]);
    }
    case 'weights':
      return table(['Hạng mục', 'Trọng lượng (t)', 'VCG (m)', 'LCG từ AP (m)', 'TCG (m)'],
        ops.items.filter((i) => i.weight > 0).map((i) => [esc(i.label), num(i.weight, 1), num(i.vcg), num(i.lcgFromAP), num(i.tcg)]),
        ['Lượng chiếm nước', num(ops.displacement, 1), num(ops.kg), num(ops.lcgFromAP), num(ops.tcg)]);
    case 'list':
      if (!containers.length) return '<p>Tàu chưa có hàng.</p>';
      return table(['Vị trí (Bay Row Tier)', 'Cỡ', 'Vùng', 'Cảng dỡ', 'Tấn'], byPosition(containers).map((c) => [
        positionCodeSpaced(c), `${c.feet ?? 40} ft`, c.zone === 'hold' ? 'Hầm' : 'Boong', portName(c.port), num(c.weight, 1)]));
  }
}

const byPosition = (containers: CargoContainer[]) =>
  [...containers].sort((a, b) => positionCodeSpaced(a).localeCompare(positionCodeSpaced(b)));

const VERDICT: Record<CheckLevel, string> = {
  pass: 'Đạt các tiêu chí của mô hình',
  warn: 'Đạt các tiêu chí của mô hình, có điểm cần lưu ý',
  fail: 'Chưa đạt, cần điều chỉnh trước khi chạy',
  unknown: 'Chưa đủ dữ liệu để kết luận',
};

const STYLE = `@page{size:A4;margin:14mm}*{box-sizing:border-box}
body{margin:0;padding:24px;background:#fff;color:#1e293b;font:13px/1.5 "Segoe UI",Arial,sans-serif;font-variant-numeric:lining-nums tabular-nums}
main{max-width:720px;margin:auto}h1{margin:0 0 4px;font-size:20px;line-height:1.3}h2{margin:20px 0 6px;font-size:14px;break-after:avoid}
p{margin:4px 0}.meta{color:#475569}.verdict{margin:12px 0;padding:8px 12px;border:1px solid #cbd5e1;border-radius:6px}
.verdict ul{margin:4px 0 0;padding-left:18px}table{width:100%;margin:0 0 10px;border-collapse:collapse}
th,td{padding:4px 8px;border-bottom:1px solid #dbe2e8;text-align:right}th:first-child,td:first-child{text-align:left}
th{background:#f1f5f9;font-weight:600}tr.total td{font-weight:600;border-top:1px solid #64748b}tr{break-inside:avoid}
.two{display:grid;grid-template-columns:1fr 1fr;gap:16px}.pass{color:#047857}.warn{color:#b45309}.fail{color:#be123c}.unknown{color:#64748b}
.note{color:#475569;font-size:12px}svg{width:100%;break-inside:avoid}svg text{font-size:11px;fill:#475569}
@media (max-width:640px){body{padding:12px}.two{grid-template-columns:1fr}}
@media print{body{padding:0}th{print-color-adjust:exact;-webkit-print-color-adjust:exact}}`;

/** Trang báo cáo hoàn chỉnh. Bản xem trước và bản in dùng chung nội dung này. */
export function buildReport(d: ReportInput): string {
  const notable = d.safety.checks.filter((c) => c.level !== 'pass');
  const berthed = onlyDeparture(d.safety);
  const sections = REPORT_SECTIONS.filter((s) => d.sections.includes(s.id));
  const meta = [
    `Tàu ${d.shipName}, Lpp ${num(FEEDER_LPP, 0)} m, B ${num(FEEDER_BEAM, 0)} m, D ${num(FEEDER_DEPTH, 0)} m`,
    d.voyage.trim() && `Chuyến: ${d.voyage.trim()}`,
    `Phương án: ${d.scenario}`,
    d.author.trim() && `Người lập: ${d.author.trim()}`,
    `Thời điểm lập: ${d.date.toLocaleString('vi-VN')}`,
  ].filter((line): line is string => !!line);
  return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Báo cáo xếp hàng và ổn định - ${esc(d.shipName)}</title><style>${STYLE}</style></head><body><main>
<h1>Báo cáo xếp hàng và ổn định tàu</h1>${meta.map((line) => `<p class="meta">${esc(line)}</p>`).join('')}
<div class="verdict"><b class="${berthed ? 'pass' : d.safety.level}">${berthed ? 'Tàu ổn định khi nằm cầu, còn việc cần làm trước khi rời bến' : VERDICT[d.safety.level]}</b>${
    notable.length ? `<ul>${notable.map((c) => `<li>${berthed ? 'Trước khi rời bến' : badge(c.level)}: ${esc(c.message)}</li>`).join('')}</ul>` : ''}${
    d.waiting ? `<p>Còn ${d.waiting} container đang chờ cẩu, chưa phản ánh đúng trạng thái cuối.</p>` : ''}</div>
${sections.map((s, i) => `<section><h2>${i + 1}. ${s.label}</h2>${sectionHtml(s.id, d)}</section>`).join('\n')}
<p class="note">Kết quả của chương trình mô phỏng dùng để học tập, không thay kiểm tra của sĩ quan và hồ sơ ổn định của tàu.</p>
</main></body></html>`;
}

/** Danh sách container cho Excel tiếng Việt: phân cách bằng dấu chấm phẩy, số thập phân dùng dấu phẩy. */
export function cargoCsv(containers: CargoContainer[]): string {
  // Ô bắt đầu bằng = + - @ bị Excel hiểu là công thức nên thêm dấu nháy.
  const cell = (value: string) => `"${value.replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const rows = byPosition(containers).map((c) => {
    const [bay, row, tier] = positionCodeSpaced(c).split(' ');
    return [bay, row, tier, String(c.feet ?? 40), c.zone === 'hold' ? 'Hầm' : 'Boong', c.origin ?? '', portName(c.port),
      c.weight.toFixed(1).replace('.', ',')];
  });
  return '\uFEFF' + [['Bay', 'Row', 'Tier', 'Cỡ (ft)', 'Vùng', 'Cảng xếp', 'Cảng dỡ', 'Khối lượng (t)'], ...rows]
    .map((r) => r.map(cell).join(';')).join('\r\n');
}
