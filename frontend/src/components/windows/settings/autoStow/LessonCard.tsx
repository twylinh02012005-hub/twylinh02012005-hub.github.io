import clsx from 'clsx';
import { useAppDispatch } from '../../../../app/hooks';
import { applyLesson } from '../../../../features/stowage/stowageSlice';
import type { LESSONS } from '../../../../services/lessons';
import { Katex } from '../../../math/Katex';
import { MathText } from '../../../math/MathText';
import { Button } from '../../../ui';
import { WarnIcon } from '../../../ui/icons';

type Lesson = (typeof LESSONS)[number];

function Points({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <p className="font-medium text-slate-600 dark:text-slate-300">{title}</p>
      <ul className="ml-4 list-disc text-slate-500 dark:text-slate-400">{items.map((item) => <li key={item}><MathText>{item}</MathText></li>)}</ul>
    </div>
  );
}

/** Một bài học; bài đang mở hiện thêm việc cần quan sát, nhiệm vụ và công thức. */
export function LessonCard({ lesson, active }: { lesson: Lesson; active: boolean }) {
  const dispatch = useAppDispatch();
  return (
    <div className={clsx('rounded-lg border px-3 py-2', active ? 'border-cyan-500/60 bg-cyan-500/[0.06]' : 'border-slate-200 dark:border-white/10')}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200"><MathText>{lesson.title}</MathText></p>
          <p className="text-[10.5px] leading-snug text-slate-500 dark:text-slate-400"><MathText>{lesson.goal}</MathText></p>
          {lesson.wrong && <p className="mt-0.5 text-[10.5px] font-medium leading-snug text-rose-700 dark:text-rose-300"><WarnIcon /> <MathText>{lesson.wrong}</MathText></p>}
        </div>
        <Button variant={active ? 'primary' : 'outline'} size="sm" className="w-[76px] shrink-0 whitespace-nowrap" onClick={() => dispatch(applyLesson(lesson.id))}>
          {active ? 'Làm lại' : 'Áp dụng'}
        </Button>
      </div>
      {active && (
        <div className="mt-2 grid gap-2 border-t border-slate-200 pt-2 text-[11px] sm:grid-cols-2 dark:border-white/10">
          <Points title="Quan sát" items={lesson.watch} />
          <Points title="Nhiệm vụ" items={lesson.tasks} />
          <Katex block tex={lesson.formula} className="text-[13px] text-slate-700 sm:col-span-2 dark:text-slate-200" />
        </div>
      )}
    </div>
  );
}
