import { LESSONS, type Lesson } from './lessons';
import { SCENARIOS } from './scenarios';

/** Tên bài học không kèm "Bài 2 — ", để đặt chung danh sách với các kịch bản. */
export const lessonTitle = (title: string): string => title.replace(/^Bài\s+\d+\s+—\s*/, '');

const LESSON_CHOICES: Lesson[] = LESSONS.map((l) => ({ ...l, title: lessonTitle(l.title) }));
/** Các bài học luôn có trong ô chọn kịch bản. */
export const EXTRA_SCENARIOS = LESSON_CHOICES.filter((l) => ['fresh-water', 'voyage', 'bay-plan', 'practical-plan'].includes(l.id));

/**
 * Mục đang chọn trong ô kịch bản, theo mã kịch bản hoặc mã bài học. Luôn có đúng một trong hai: `preset` là
 * kịch bản có sẵn (kể cả bài học dùng lại kịch bản đó), `lesson` là bài học không có kịch bản cùng loại.
 */
export function scenarioChoice(id: string) {
  const found = LESSON_CHOICES.find((l) => l.id === id);
  const preset = SCENARIOS.find((s) => s.id === id) ?? SCENARIOS.find((s) => s.title === found?.title);
  if (preset) return { preset };
  return found ? { lesson: found } : { preset: SCENARIOS[0] };
}
