import { describe, expect, it } from 'vitest';
import { buildReport, cargoCsv, REPORT_SECTIONS, type ReportInput } from '../report';
import { buildScenario, type ScenarioId } from '../scenarios';
import { evaluate } from './helpers';

function input(id: ScenarioId, extra: Partial<ReportInput> = {}): ReportInput {
  const setup = buildScenario(id);
  return {
    ...evaluate(setup), shipName: 'SV Feeder 1200', scenario: 'thử', voyage: '', author: '', date: new Date(2026, 11, 23),
    sections: REPORT_SECTIONS.map((s) => s.id), containers: setup.containers, waiting: 0, density: setup.density,
    gz: (a) => Math.sin((a * Math.PI) / 90), ...extra,
  };
}

describe('báo cáo', () => {
  it('có đủ mục, đủ container và kết luận đạt với phương án chuẩn', () => {
    const html = buildReport(input('good'));
    REPORT_SECTIONS.forEach((s, i) => expect(html).toContain(`<h2>${i + 1}. ${s.label}</h2>`));
    expect(html).toContain('Đạt các tiêu chí của mô hình</b>');
    expect(html.match(/<td>(20|40) ft<\/td>/g)).toHaveLength(706);
    expect(html).not.toMatch(/undefined|NaN|\[object|>-0(,0+)?</);
    expect(html).toContain('8,60 m');
  });
  it('chỉ in các mục được chọn và đánh số lại từ 1', () => {
    const html = buildReport(input('good', { sections: ['cargo'] }));
    expect(html.match(/<h2>/g)).toHaveLength(1);
    expect(html).toContain('<h2>1. Hàng theo cảng và theo bay</h2>');
  });
  it.each([['quá tải', 1.6], ['che tầm nhìn', 1]] as const)('%s: báo chưa đạt và nêu lý do', (name, factor) => {
    const setup = buildScenario('good');
    const containers = setup.containers.map((c) => ({ ...c, weight: c.weight * factor, tier: c.zone === 'deck' && name === 'che tầm nhìn' ? c.tier + 2 : c.tier }));
    const html = buildReport({ ...input('good'), ...evaluate({ ...setup, containers }), containers });
    expect(html).toContain('Chưa đạt, cần điều chỉnh trước khi chạy');
    expect(html).toContain('<li><b class="fail">Không đạt</b>');
    expect(html).not.toMatch(/undefined|NaN|\[object/);
  });
  it('tàu chưa có hàng vẫn lập được báo cáo', () => {
    const html = buildReport(input('ballast', { gz: null }));
    expect(html).toContain('Tàu chưa có hàng.');
    expect(html).not.toMatch(/undefined|NaN|\[object/);
  });
  it('chữ người dùng nhập không thành mã HTML', () => {
    expect(buildReport(input('ballast', { author: '<img src=x>' }))).not.toContain('<img');
  });
});

it('danh sách Excel: mỗi container một dòng, số thập phân dùng dấu phẩy, không có công thức', () => {
  const { containers } = buildScenario('good');
  const csv = cargoCsv([{ ...containers[0], origin: '=1+1', weight: 12.5 }, ...containers.slice(1)]);
  expect(csv.split('\r\n')).toHaveLength(707);
  expect(csv).toContain('"12,5"');
  expect(csv).toContain(`"'=1+1"`);
});

it('chỉ còn việc trước khi rời bến thì ghi tàu ổn định khi nằm cầu, có mục khác thì vẫn là lưu ý', () => {
  const at = (...groups: ('departure' | 'attitude')[]) => buildReport(input('good', { safety: { level: 'warn',
    checks: groups.map((group, i) => ({ id: `c${i}`, group, level: 'warn' as const, message: 'Chân vịt chưa ngập hết' })) } as ReportInput['safety'] }));
  expect(at('departure')).toContain('<b class="pass">Tàu ổn định khi nằm cầu');
  expect(at('departure')).toContain('Trước khi rời bến: Chân vịt chưa ngập hết');
  expect(at('departure', 'attitude')).toContain('có điểm cần lưu ý');
});
