import { describe, expect, it } from 'vitest';
import { LESSONS } from '../lessons';
import { lessonTitle, scenarioChoice } from '../scenarioChoices';
import { SCENARIOS } from '../scenarios';

describe('ô chọn kịch bản nhận mọi mã kịch bản và mã bài học', () => {
  it.each(LESSONS.map((l) => [l.id, l.title] as const))('bài học %s', (id, title) => {
    const { preset, lesson } = scenarioChoice(id);
    expect((preset ?? lesson)?.title).toBe(SCENARIOS.find((s) => s.id === id)?.title ?? lessonTitle(title));
  });
  it.each(SCENARIOS.map((s) => s.id))('kịch bản %s', (id) => {
    expect(scenarioChoice(id).preset?.id).toBe(id);
  });
  it('mã lạ trở về kịch bản đầu tiên', () => {
    expect(scenarioChoice('khong-co')).toEqual({ preset: SCENARIOS[0] });
  });
});
